
import pool from "./src/db/db.js";

async function migrate() {
    console.log("Starting migration: Expanding plans.problem_type column...");
    const conn = await pool.getConnection();
    try {
        await conn.query("ALTER TABLE plans MODIFY COLUMN problem_type VARCHAR(50) NOT NULL");
        console.log("SUCCESS: plans.problem_type is now VARCHAR(50)");
    } catch (err) {
        console.error("MIGRATION FAILED:", err);
    } finally {
        conn.release();
        process.exit();
    }
}

migrate();
