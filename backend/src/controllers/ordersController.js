import { z } from "zod";
import pool from "../db/db.js";

const createOrderSchema = z.object({
  stationId: z.number().int().positive(),
  shipDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
  packageCount: z.number().int().positive(),
  totalWeight: z.number().positive(),
});

export async function createOrder(req, res) {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid input" });
  }

  const { stationId, shipDate, packageCount, totalWeight } = parsed.data;

  try {
    // station must exist and active
    const [st] = await pool.query(
      "SELECT id FROM stations WHERE id = ? AND is_active = TRUE",
      [stationId]
    );
    if (st.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid station" });
    }

    const [result] = await pool.query(
      `INSERT INTO orders (user_id, station_id, ship_date, package_count, total_weight)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, stationId, shipDate, packageCount, totalWeight]
    );

    return res.status(201).json({
      success: true,
      orderId: result.insertId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getMyOrders(req, res) {
  const shipDate = req.query.shipDate;
  if (!shipDate || !/^\d{4}-\d{2}-\d{2}$/.test(shipDate)) {
    return res.status(400).json({ success: false, message: "shipDate is required (YYYY-MM-DD)" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT 
         o.id, o.ship_date, o.package_count, o.total_weight, o.created_at,
         s.id AS station_id, s.name AS station_name
       FROM orders o
       JOIN stations s ON s.id = o.station_id
       WHERE o.user_id = ? AND o.ship_date = ?
       ORDER BY o.created_at DESC`,
      [req.user.id, shipDate]
    );

    return res.json({ success: true, orders: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getOrdersSummary(req, res) {
  const shipDate = req.query.shipDate;
  if (!shipDate || !/^\d{4}-\d{2}-\d{2}$/.test(shipDate)) {
    return res.status(400).json({ success: false, message: "shipDate is required (YYYY-MM-DD)" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT 
         s.id AS station_id,
         s.name AS station_name,
         SUM(o.package_count) AS total_packages,
         SUM(o.total_weight) AS total_weight,
         COUNT(DISTINCT o.user_id) AS user_count,
         COUNT(*) AS order_count
       FROM orders o
       JOIN stations s ON s.id = o.station_id
       WHERE o.ship_date = ?
       GROUP BY s.id, s.name
       ORDER BY s.name ASC`,
      [shipDate]
    );

    return res.json({ success: true, summary: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteMyOrder(req, res) {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ success: false, message: "Invalid order id" });
  }

  try {
    // 1) Check if order is already assigned to a route
    const [planned] = await pool.query(
      "SELECT id FROM route_orders WHERE order_id = ?",
      [orderId]
    );

    if (planned.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete order because it is already planned into a vehicle route.",
      });
    }

    // 2) Delete if it belongs to the user
    const [result] = await pool.query(
      "DELETE FROM orders WHERE id = ? AND user_id = ?",
      [orderId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    return res.json({ success: true, message: "Order deleted successfully" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
