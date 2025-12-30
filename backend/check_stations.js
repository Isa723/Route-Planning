
import pool from "./src/db/db.js";

async function check() {
    const [rows] = await pool.query("SELECT name FROM stations");
    console.log("Stations:", rows.map(r => r.name).join(", "));
    process.exit();
}
check();
