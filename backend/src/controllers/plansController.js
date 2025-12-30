// backend/src/controllers/plansController.js

import { z } from "zod";
import pool from "../db/db.js";
import {
  buildStopsForVehicle,
} from "../algorithms/planning.js";
import { buildGeometryWithOsrm, fetchDistanceMatrix } from "../algorithms/osrmGeometry.js";
import { DEPOT } from "../config/depot.js";
import { solveVrpWithSavings } from "../algorithms/savings.js";

const createPlanSchema = z.object({
  planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  problemType: z.enum([
    "UNLIMITED_MIN_COST",
    "LIMITED_MAX_PACKAGE",
    "LIMITED_MAX_PACKAGES", // Allow plural too just in case, or standarize. 
    // Wait, the frontend sends "LIMITED_MAX_PACKAGES". The enum above was "LIMITED_MAX_PACKAGE" (singular). 
    // I should support both or match frontend. Frontend sends "LIMITED_MAX_PACKAGES".
    "LIMITED_MAX_WEIGHT",
  ]),
  fuelCost: z.number().positive().optional(),
  rentalCost: z.number().nonnegative().optional(),
  truckCapacities: z.array(z.number().positive()).optional(),
  rentalCapacity: z.number().positive().optional(),
});

export async function createPlan(req, res) {
  const parsed = createPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid input", errors: parsed.error.issues });
  }

  const {
    planDate,
    problemType,
    fuelCost = 1,
    rentalCost = 200,
    truckCapacities = [1000, 750, 500],
    rentalCapacity = 500
  } = parsed.data;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) Load stations
    const [stations] = await conn.query(
      "SELECT id, name, latitude, longitude FROM stations WHERE is_active = TRUE"
    );
    const stationsById = new Map(stations.map((s) => [s.id, s]));

    // 2) Load orders for that date
    const [orders] = await conn.query(
      `SELECT id, user_id, station_id, ship_date, package_count, total_weight
       FROM orders
       WHERE ship_date = ?`,
      [planDate]
    );

    if (orders.length === 0) {
      await conn.rollback();
      return res
        .status(400)
        .json({ success: false, message: "No orders for this date" });
    }

    // 3) Create plan row
    const [planInsert] = await conn.query(
      `INSERT INTO plans (plan_date, problem_type, created_by_admin)
       VALUES (?, ?, ?)`,
      [planDate, problemType, req.user.id]
    );
    const planId = planInsert.insertId;

    // 4) Build vehicles using Savings Algorithm with dynamic fleet

    // NEW: Fetch Road Distance Matrix (OSRM) for accurate routing (Bay Crossing Fix)
    // Coords Array: Index 0 = Depot. Index 1..N = Stations (mapped by activeStationIds order)
    // However, savings.js uses `stationsById.get(id)`. 
    // We need to pass the matrix AND a way to map StationID -> MatrixIndex.

    // Let's rely on the order of `stations` array from the query above.
    // stations array: [{id, name, lat, lng}, ...]
    // Matrix Indices: 0 = Depot, i+1 = stations[i]

    const matrixCoords = [
      { lat: DEPOT.lat, lng: DEPOT.lng },
      ...stations.map(s => ({ lat: s.latitude, lng: s.longitude }))
    ];

    let distanceMatrix = null;
    try {
      console.log(`Fetching Road Matrix for ${matrixCoords.length} points...`);
      distanceMatrix = await fetchDistanceMatrix(matrixCoords);
    } catch (matrixErr) {
      console.error("Matrix Fetch Failed, falling back to Haversine:", matrixErr.message);
      // distanceMatrix remains null, savings.js handles fallback
    }

    // Map Station ID -> Matrix Index
    const stationIdToIndex = new Map();
    stations.forEach((s, i) => stationIdToIndex.set(s.id, i + 1)); // i+1 because 0 is depot

    const initialFleet = truckCapacities.map((cap, idx) => ({
      vehicle_number: idx + 1,
      capacity_kg: cap,
      is_rented: false,
      rental_cost: 0
    }));

    let resultVehicles;
    // Pass matrix + index map to algorithm
    if (problemType === "UNLIMITED_MIN_COST") {
      resultVehicles = solveVrpWithSavings(orders, initialFleet, stationsById, rentalCost, rentalCapacity, false, "MAX_PACKAGE", distanceMatrix, stationIdToIndex);
    } else {
      // Determine Limited Mode Sub-type
      const mode = (problemType === "LIMITED_MAX_PACKAGES" || problemType === "LIMITED_MAX_PACKAGE") ? "MAX_PACKAGE" : "MAX_WEIGHT";
      resultVehicles = solveVrpWithSavings(orders, initialFleet, stationsById, rentalCost, rentalCapacity, true, mode, distanceMatrix, stationIdToIndex);
    }

    // 5) Save vehicles + routes + route_orders
    for (const v of resultVehicles) {
      if (!v.orders || v.orders.length === 0) continue;

      const loadKg = v.orders.reduce(
        (s, o) => s + Number(o.total_weight),
        0
      );
      const loadPk = v.orders.reduce(
        (s, o) => s + Number(o.package_count),
        0
      );

      const [vehInsert] = await conn.query(
        `INSERT INTO vehicles
         (plan_id, vehicle_number, capacity_kg, is_rented, rental_cost, load_kg, load_packages)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          planId,
          v.vehicle_number,
          v.capacity_kg,
          v.is_rented,
          v.rental_cost,
          loadKg,
          loadPk,
        ]
      );
      const vehicleId = vehInsert.insertId;

      // Decide visit order for this vehicle
      const orderedStationIds = buildStopsForVehicle(
        v.orders,
        stationsById
      );

      // Use OSRM for real ROAD geometry (curved lines) between the stops
      // Note: The stop order is decided by our Savings Algorithm (v.stations)
      const { path_points, distance_km } = await buildGeometryWithOsrm(
        orderedStationIds,
        stationsById
      );

      const fuelCostPerKm = Number(fuelCost);
      const fuelCostValue = Number((distance_km * fuelCostPerKm).toFixed(2));
      const totalCostValue = fuelCostValue + Number(v.rental_cost || 0);

      const [routeInsert] = await conn.query(
        `INSERT INTO routes
         (vehicle_id, ordered_station_ids, path_points, distance_km, fuel_cost, total_cost)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          vehicleId,
          JSON.stringify(orderedStationIds),
          JSON.stringify(path_points),
          distance_km,
          fuelCostValue,
          totalCostValue,
        ]
      );
      const routeId = routeInsert.insertId;

      // Map orders to this route
      for (const o of v.orders) {
        await conn.query(
          `INSERT INTO route_orders (route_id, order_id, delivered_weight, delivered_packages) VALUES (?, ?, ?, ?)`,
          [routeId, o.id, o.total_weight, o.package_count]
        );
      }
    }

    await conn.commit();
    return res.status(201).json({ success: true, planId });
  } catch (err) {
    await conn.rollback();
    return res
      .status(500)
      .json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
}

export async function getPlanRoutesAdmin(req, res) {
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid plan id" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT
         p.id AS plan_id, p.plan_date, p.problem_type,
         v.id AS vehicle_id, v.vehicle_number, v.capacity_kg, v.is_rented, v.rental_cost, v.load_kg, v.load_packages,
         r.id AS route_id, r.ordered_station_ids, r.path_points, r.distance_km, r.fuel_cost, r.total_cost
       FROM plans p
       JOIN vehicles v ON v.plan_id = p.id
       JOIN routes r ON r.vehicle_id = v.id
       WHERE p.id = ?
       ORDER BY v.vehicle_number ASC`,
      [planId]
    );

    return res.json({ success: true, routes: rows });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function getMyRoute(req, res) {
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid plan id" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT DISTINCT
         v.vehicle_number, v.capacity_kg, v.is_rented, v.rental_cost, v.load_kg, v.load_packages,
         r.id AS route_id, r.ordered_station_ids, r.path_points, r.distance_km, r.fuel_cost, r.total_cost
       FROM plans p
       JOIN vehicles v ON v.plan_id = p.id
       JOIN routes r ON r.vehicle_id = v.id
       JOIN route_orders ro ON ro.route_id = r.id
       JOIN orders o ON o.id = ro.order_id
       WHERE p.id = ? AND o.user_id = ?`,
      [planId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No route for this user in this plan",
      });
    }

    return res.json({ success: true, myRoute: rows[0] });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function getPlanDetailsAdmin(req, res) {
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid plan id" });
  }

  try {
    const [routes] = await pool.query(
      `SELECT
         p.plan_date,
         p.problem_type,
         v.vehicle_number, v.capacity_kg, v.is_rented, v.rental_cost, v.load_kg, v.load_packages,
         r.id AS route_id, r.ordered_station_ids, r.path_points, r.distance_km, r.fuel_cost, r.total_cost
       FROM vehicles v
       JOIN routes r ON r.vehicle_id = v.id
       JOIN plans p ON p.id = v.plan_id
       WHERE v.plan_id = ?
       ORDER BY v.vehicle_number ASC`,
      [planId]
    );

    const [items] = await pool.query(
      `SELECT
          r.id AS route_id,
          o.id AS order_id, 
          COALESCE(NULLIF(ro.delivered_packages, 0), o.package_count) AS package_count,
          COALESCE(NULLIF(ro.delivered_weight, 0), o.total_weight) AS total_weight,
          u.id AS user_id, u.full_name, u.email,
          s.id AS station_id, s.name AS station_name
        FROM vehicles v
        JOIN routes r ON r.vehicle_id = v.id
        JOIN route_orders ro ON ro.route_id = r.id
        JOIN orders o ON o.id = ro.order_id
        JOIN users u ON u.id = o.user_id
        JOIN stations s ON s.id = o.station_id
        WHERE v.plan_id = ?
        ORDER BY r.id ASC, u.id ASC, o.id ASC`,
      [planId]
    );

    const map = new Map();
    for (const r of routes) {
      map.set(r.route_id, { ...r, shipments: [] });
    }
    for (const it of items) {
      const target = map.get(it.route_id);
      if (target) {
        target.shipments.push({
          order_id: it.order_id,
          package_count: it.package_count,
          total_weight: it.total_weight,
          user: { id: it.user_id, full_name: it.full_name, email: it.email },
          station: { id: it.station_id, name: it.station_name },
        });
      }
    }

    return res.json({ success: true, routes: Array.from(map.values()) });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function listPlansAdmin(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT
         p.id,
         p.plan_date,
         p.problem_type,
         p.created_at,
         u.full_name AS created_by
       FROM plans p
       JOIN users u ON u.id = p.created_by_admin
       ORDER BY p.created_at DESC
       LIMIT 200`
    );

    return res.json({ success: true, plans: rows });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function getMyRouteByDate(req, res) {
  const planDate = req.query.planDate;
  if (!planDate || !/^\d{4}-\d{2}-\d{2}$/.test(planDate)) {
    return res.status(400).json({
      success: false,
      message: "planDate is required (YYYY-MM-DD)",
    });
  }

  try {
    const [rows] = await pool.query(
      `SELECT
         p.id AS plan_id,
         p.plan_date,
         p.problem_type,
         v.vehicle_number,
         v.capacity_kg,
         v.is_rented,
         v.rental_cost,
         v.load_kg,
         v.load_packages,
         r.id AS route_id,
         r.ordered_station_ids,
         r.path_points,
         r.distance_km,
         r.fuel_cost,
         r.total_cost,
         SUM(o.total_weight) as my_weight,
         SUM(o.package_count) as my_packages
       FROM plans p
       JOIN vehicles v ON v.plan_id = p.id
       JOIN routes r ON r.vehicle_id = v.id
       JOIN route_orders ro ON ro.route_id = r.id
       JOIN orders o ON o.id = ro.order_id
       WHERE p.plan_date = ? AND o.user_id = ?
       GROUP BY r.id
       ORDER BY v.vehicle_number ASC`,
      [planDate, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No route for this user on this date",
      });
    }

    return res.json({ success: true, myRoutes: rows });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function getPlansOverviewAdmin(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT
         p.id AS plan_id,
         p.plan_date,
         p.problem_type,
         p.created_at,
         COUNT(DISTINCT v.id) AS vehicle_count,
         SUM(r.distance_km) AS total_distance_km,
         SUM(r.total_cost) AS total_cost,
         SUM(v.load_kg) AS total_load_kg,
         SUM(v.load_packages) AS total_load_packages
       FROM plans p
       JOIN vehicles v ON v.plan_id = p.id
       JOIN routes r ON r.vehicle_id = v.id
       GROUP BY
         p.id, p.plan_date, p.problem_type, p.created_at
       ORDER BY p.created_at DESC
       LIMIT 200`
    );

    return res.json({ success: true, overview: rows });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: err.message });
  }
}

export async function getUnservedSummaryAdmin(req, res) {
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return res.status(400).json({ success: false, message: "Invalid plan id" });
  }

  try {
    const [planRows] = await pool.query(
      "SELECT plan_date FROM plans WHERE id = ?",
      [planId]
    );
    if (planRows.length === 0) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }
    const planDate = planRows[0].plan_date;

    const [rows] = await pool.query(
      `SELECT
         s.id AS station_id,
         s.name AS station_name,
         COALESCE(ords.total_p, 0) AS total_packages,
         COALESCE(ords.total_w, 0) AS total_weight,
         COALESCE(serv.served_p, 0) AS served_packages,
         COALESCE(serv.served_w, 0) AS served_weight,
         COALESCE(ords.total_p, 0) - COALESCE(serv.served_p, 0) AS unserved_packages,
         COALESCE(ords.total_w, 0) - COALESCE(serv.served_w, 0) AS unserved_weight
       FROM stations s
       LEFT JOIN (
         SELECT station_id, SUM(total_weight) as total_w, SUM(package_count) as total_p
         FROM orders WHERE ship_date = ? GROUP BY station_id
       ) ords ON ords.station_id = s.id
       LEFT JOIN (
         SELECT o.station_id, SUM(ro.delivered_weight) as served_w, SUM(ro.delivered_packages) as served_p
         FROM route_orders ro
         JOIN orders o ON o.id = ro.order_id
         JOIN routes r ON r.id = ro.route_id
         JOIN vehicles v ON v.id = r.vehicle_id
         WHERE v.plan_id = ?
         GROUP BY o.station_id
       ) serv ON serv.station_id = s.id
       WHERE ords.total_w > 0
       ORDER BY s.name ASC`,
      [planDate, planId]
    );

    return res.json({ success: true, summary: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function deletePlan(req, res) {
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId) || planId <= 0) {
    return res.status(400).json({ success: false, message: "Invalid plan id" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) Find routes associated with this plan
    const [routes] = await conn.query(
      "SELECT id FROM routes WHERE vehicle_id IN (SELECT id FROM vehicles WHERE plan_id = ?)",
      [planId]
    );

    if (routes.length > 0) {
      const routeIds = routes.map((r) => r.id);

      // 2) Delete route_orders
      await conn.query("DELETE FROM route_orders WHERE route_id IN (?)", [
        routeIds,
      ]);

      // 3) Delete routes
      await conn.query("DELETE FROM routes WHERE id IN (?)", [routeIds]);
    }

    // 4) Delete vehicles
    await conn.query("DELETE FROM vehicles WHERE plan_id = ?", [planId]);

    // 5) Delete plan
    const [result] = await conn.query("DELETE FROM plans WHERE id = ?", [
      planId,
    ]);

    if (result.affectedRows === 0) {
      await conn.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Plan not found" });
    }

    await conn.commit();
    return res.json({ success: true, message: "Plan deleted successfully" });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
}
