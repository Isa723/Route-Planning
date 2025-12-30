
import pool from "./src/db/db.js";

const DISTRICTS = [
    { name: "Başiskele", lat: 40.7133, lng: 29.9329 },
    { name: "Çayırova", lat: 40.8177, lng: 29.3732 },
    { name: "Darıca", lat: 40.7725, lng: 29.4005 },
    { name: "Derince", lat: 40.7561, lng: 29.8306 },
    { name: "Dilovası", lat: 40.7875, lng: 29.5444 },
    { name: "Gebze", lat: 40.8027, lng: 29.4309 },
    { name: "Gölcük", lat: 40.7181, lng: 29.8211 },
    { name: "Kandıra", lat: 41.0700, lng: 30.1491 },
    { name: "Karamürsel", lat: 40.6922, lng: 29.6158 },
    { name: "Kartepe", lat: 40.7538, lng: 30.0165 },
    { name: "Körfez", lat: 40.7719, lng: 29.7408 },
    { name: "İzmit", lat: 40.7654, lng: 29.9406 }
];

async function seed() {
    console.log("Seeding Kocaeli Districts...");
    const conn = await pool.getConnection();
    try {
        for (const d of DISTRICTS) {
            // Check if exists
            const [rows] = await conn.query("SELECT id FROM stations WHERE name = ?", [d.name]);
            if (rows.length === 0) {
                await conn.query("INSERT INTO stations (name, latitude, longitude, is_active) VALUES (?, ?, ?, TRUE)",
                    [d.name, d.lat, d.lng]
                );
                console.log(`+ Added: ${d.name}`);
            } else {
                console.log(`  Exists: ${d.name}`);
            }
        }
    } catch (err) {
        console.error("Seed error:", err);
    } finally {
        conn.release();
        process.exit();
    }
}
seed();
