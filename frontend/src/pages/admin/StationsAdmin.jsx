import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";

export default function StationsAdmin() {
  const [stations, setStations] = useState([]);
  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadStations() {
    try {
      const res = await api.get("/stations");
      setStations(res.data.stations || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadStations();
  }, []);

  async function addStation(e) {
    e.preventDefault();
    setMsg("");
    setErr("");

    try {
      await api.post("/stations", {
        name,
        latitude: Number(latitude),
        longitude: Number(longitude),
      });

      setMsg("Station added");
      setName("");
      setLatitude("");
      setLongitude("");
      await loadStations();
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed");
    }
  }

  async function deleteStation(id) {
    if (!window.confirm("Are you sure? This will remove the station from active list.")) return;
    try {
      await api.delete(`/stations/${id}`);
      loadStations();
    } catch (e2) {
      alert(e2?.response?.data?.message || "Failed to delete");
    }
  }

  async function seedKocaeli() {
    setMsg(""); setErr("");
    const districts = [
      { name: "Izmit", lat: 40.7667, lng: 29.9167 },
      { name: "Gebze", lat: 40.8022, lng: 29.4297 },
      { name: "Gölcük", lat: 40.7183, lng: 29.8183 },
      { name: "Derince", lat: 40.7583, lng: 29.8333 },
      { name: "Darica", lat: 40.7733, lng: 29.3583 },
      { name: "Körfez", lat: 40.7750, lng: 29.7333 },
      { name: "Kartepe", lat: 40.7533, lng: 30.0233 },
      { name: "Çayırova", lat: 40.8167, lng: 29.3833 },
      { name: "Başiskele", lat: 40.7083, lng: 29.9233 },
      { name: "Karamürsel", lat: 40.6900, lng: 29.6167 },
      { name: "Kandira", lat: 41.0700, lng: 30.1500 },
      { name: "Dilovasi", lat: 40.7850, lng: 29.5433 },
    ];

    const existingNames = new Set(stations.map(s => s.name));
    let addedCount = 0;

    try {
      for (const d of districts) {
        if (!existingNames.has(d.name)) {
          await api.post("/stations", { name: d.name, latitude: d.lat, longitude: d.lng });
          addedCount++;
        }
      }
      setMsg(`${addedCount} new districts added, ${districts.length - addedCount} skipped (already exist)`);
      await loadStations();
    } catch (e2) {
      setErr("Failed to seed some districts");
    }
  }

  return (
    <div className="container mt-4">
      <h3>Stations (Admin)</h3>

      <div className="mb-3 d-flex justify-content-between">
        <Link to="/admin" className="btn btn-secondary btn-sm">Back</Link>
        <button className="btn btn-info btn-sm text-white" onClick={seedKocaeli}>Seed Kocaeli Districts</button>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="card mb-4">
        <div className="card-header"><b>Add Station</b></div>
        <div className="card-body">
          <form onSubmit={addStation}>
            <div className="row g-2">
              <div className="col-md-4">
                <label className="form-label">Name</label>
                <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Latitude</label>
                <input className="form-control" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Longitude</label>
                <input className="form-control" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
              </div>
            </div>

            <button className="btn btn-primary mt-3">Add</button>
          </form>
        </div>
      </div>

      <h5>Active Stations</h5>
      <table className="table table-striped">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Lat</th>
            <th>Lng</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {stations.map((s) => (
            <tr key={s.id}>
              <td>{s.id}</td>
              <td>{s.name}</td>
              <td>{s.latitude}</td>
              <td>{s.longitude}</td>
              <td>
                <button className="btn btn-danger btn-sm" onClick={() => deleteStation(s.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
