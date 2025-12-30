// backend/src/algorithms/planning.js

import { DEPOT } from "../config/depot.js";

function makeVehiclesForUnlimited() {
  return [
    { vehicle_number: 1, capacity_kg: 1000, is_rented: false, rental_cost: 0, orders: [] },
    { vehicle_number: 2, capacity_kg: 750, is_rented: false, rental_cost: 0, orders: [] },
    { vehicle_number: 3, capacity_kg: 500, is_rented: false, rental_cost: 0, orders: [] },
  ];
}

function makeVehiclesForLimited3() {
  return [
    { vehicle_number: 1, capacity_kg: 1000, is_rented: false, rental_cost: 0, orders: [] },
    { vehicle_number: 2, capacity_kg: 750, is_rented: false, rental_cost: 0, orders: [] },
    { vehicle_number: 3, capacity_kg: 500, is_rented: false, rental_cost: 0, orders: [] },
  ];
}

function vehicleLoadKg(v) {
  return v.orders.reduce((sum, o) => sum + Number(o.total_weight), 0);
}
function vehicleLoadPackages(v) {
  return v.orders.reduce((sum, o) => sum + Number(o.package_count), 0);
}
function remainingKg(v) {
  return v.capacity_kg - vehicleLoadKg(v);
}

function bestFitPlaceOrder(vehicles, order) {
  let bestIdx = -1;
  let bestRem = Infinity;
  for (let i = 0; i < vehicles.length; i++) {
    const rem = remainingKg(vehicles[i]);
    if (order.total_weight <= rem && rem < bestRem) {
      bestRem = rem;
      bestIdx = i;
    }
  }
  if (bestIdx >= 0) {
    vehicles[bestIdx].orders.push(order);
    return true;
  }
  return false;
}

// Simple Haversine only for scoring in limited problem (NOT for geometry)
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ========== UNLIMITED MIN COST PROBLEM ==========

export function planUnlimitedMinCost(orders, rentalCost = 200) {
  // First-Fit Decreasing by weight, rent vehicle when needed
  const sorted = [...orders].sort(
    (a, b) => Number(b.total_weight) - Number(a.total_weight)
  );
  const vehicles = makeVehiclesForUnlimited();

  let nextNum = 4;

  for (const o of sorted) {
    const ok = bestFitPlaceOrder(vehicles, o);
    if (ok) continue;

    // rent a 500kg vehicle
    const rented = {
      vehicle_number: nextNum++,
      capacity_kg: 500,
      is_rented: true,
      rental_cost: Number(rentalCost),
      orders: [o],
    };
    vehicles.push(rented);
  }

  return vehicles;
}

// ========== LIMITED VEHICLES: MAX PACKAGE / MAX WEIGHT ==========

export function planLimitedMax(orders, stationsById, mode) {
  // mode: "MAX_PACKAGE" or "MAX_WEIGHT"
  // Score = profit / (distance_to_depot + 1)
  const scored = orders.map((o) => {
    const st = stationsById.get(o.station_id);
    if (!st) return { ...o, __score: 0 };

    const d = haversineKm(DEPOT.lat, DEPOT.lng, st.latitude, st.longitude);
    const profit =
      mode === "MAX_PACKAGE"
        ? Number(o.package_count)
        : Number(o.total_weight);
    return { ...o, __score: profit / (d + 1) };
  });

  scored.sort((a, b) => b.__score - a.__score);

  const vehicles = makeVehiclesForLimited3();

  for (const o of scored) {
    // Greedy best-fit into 3 vehicles only
    bestFitPlaceOrder(vehicles, o);
  }

  return vehicles;
}

// ========== BUILD STOPS FOR ONE VEHICLE ==========

// Returns an array of station IDs in visit order (no depot id inside).
export function buildStopsForVehicle(orders, stationsById) {
  const set = new Set(orders.map((o) => o.station_id));
  const stops = Array.from(set);

  // simple: sort by station id (stable, deterministic)
  stops.sort((a, b) => a - b);
  return stops;
}
