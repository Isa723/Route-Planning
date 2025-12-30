import pool from "../db/db.js";
import { z } from "zod";

const addStationSchema = z.object({
  name: z.string().min(1).max(100),
  latitude: z.number(),
  longitude: z.number(),
});

export async function addStation(req, res) {
  const parsed = addStationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid input" });
  }

  const { name, latitude, longitude } = parsed.data;

  try {
    // Check for duplicate name
    const [existing] = await pool.query(
      "SELECT id FROM stations WHERE name = ? AND is_active = TRUE",
      [name]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Station with name '${name}' already exists.`,
      });
    }

    const [result] = await pool.query(
      "INSERT INTO stations (name, latitude, longitude, is_active) VALUES (?, ?, ?, TRUE)",
      [name, latitude, longitude]
    );

    return res.status(201).json({ success: true, stationId: result.insertId });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteStation(req, res) {
  const { id } = req.params;
  try {
    // We do a soft delete or hard delete? Let's do a soft delete by setting is_active = FALSE
    await pool.query("UPDATE stations SET is_active = FALSE WHERE id = ?", [id]);
    return res.json({ success: true, message: "Station deleted" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getStations(req, res) {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, latitude, longitude FROM stations WHERE is_active = TRUE ORDER BY name ASC"
    );
    return res.json({ success: true, stations: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
