import express from "express";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();

import pool from "./db/db.js";
import authRoutes from "./routes/authRoutes.js";
import stationsRoutes from "./routes/stationsRoutes.js";
import ordersRoutes from "./routes/ordersRoutes.js";
import plansRoutes from "./routes/plansRoutes.js";


const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use((req, res, next) => {
  const method = req.method.toUpperCase();
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    return express.json()(req, res, next);
  }
  next();
});

app.use("/api/stations", stationsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/plans", plansRoutes);

app.get("/api/test-db", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ success: true, message: "DB connected" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.use("/api/auth", authRoutes);
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body" });
  }
  return res.status(500).json({ success: false, message: "Server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
