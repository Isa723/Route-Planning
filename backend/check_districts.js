
import pool from "./src/db/db.js";

const REQUIRED = [
    "Başiskele", "Çayırova", "Darıca", "Derince", "Dilovası",
    "Gebze", "Gölcük", "Kandıra", "Karamürsel", "Kartepe",
    "Körfez", "İzmit"
];

async function check() {
    const [rows] = await pool.query("SELECT name FROM stations");
    const current = new Set(rows.map(r => r.name.trim()));

    const missing = REQUIRED.filter(r => !current.has(r));

    console.log("Current Stations count:", current.size);
    console.log("Missing Districts:", missing.length > 0 ? missing.join(", ") : "NONE (All present)");

    process.exit();
}
check();
