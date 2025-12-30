import bcrypt from "bcrypt";
import { z } from "zod";
import pool from "../db/db.js";
import { signToken } from "../utils/jwt.js";

const registerSchema = z.object({
  full_name: z.string().min(1).max(100),
  email: z.string().email().max(100),
  password: z.string().min(1), // ← allow ANY length >= 1
});

const loginSchema = z.object({
  email: z.string().email().max(100),
  password: z.string().min(1), // ← allow ANY length >= 1
});


export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid input" });
  }

  const { full_name, email, password } = parsed.data;

  try {
    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: "Email already exists" });
    }

    const password_hash = await bcrypt.hash(password, 10);

    // Default role: USER (necessary and simplest)
    const [result] = await pool.query(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'USER')",
      [full_name, email, password_hash]
    );

    const userId = result.insertId;
    const token = signToken({ id: userId, role: "USER" });

    return res.status(201).json({
      success: true,
      token,
      user: { id: userId, full_name, email, role: "USER" },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid input" });
  }

  const { email, password } = parsed.data;

  try {
    const [rows] = await pool.query(
      "SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?",
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const token = signToken({ id: user.id, role: user.role });

    return res.json({
      success: true,
      token,
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function me(req, res) {
  try {
    const [rows] = await pool.query(
      "SELECT id, full_name, email, role FROM users WHERE id = ?",
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.json({ success: true, user: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteMe(req, res) {
  try {
    const userId = req.user.id;
    // Optional: Check if admin? No, user deletes themselves.
    // If we have cascade delete on orders/route_orders, this is simple.
    // If not, we might fail or leave orphans. assuming constraint handles it or we don't care about order history if user is gone.
    // Ideally we might want to keep orders but nullify user_id, but usually "Delete Account" means Nuke it.

    await pool.query("DELETE FROM users WHERE id = ?", [userId]);

    return res.json({ success: true, message: "Account deleted successfully" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
