import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";

export default function CreateOrder() {
  const [stations, setStations] = useState([]);
  const [stationId, setStationId] = useState("");
  const [shipDate, setShipDate] = useState("");
  const [packageCount, setPackageCount] = useState(1);
  const [totalWeight, setTotalWeight] = useState(1);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get("/stations").then((res) => setStations(res.data.stations)).catch(() => { });
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setMsg(""); setErr("");

    try {
      await api.post("/orders", {
        stationId: Number(stationId),
        shipDate,
        packageCount: Number(packageCount),
        totalWeight: Number(totalWeight),
      });
      setMsg("Order created");
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed");
    }
  }

  return (
    <div className="container mt-4" style={{ maxWidth: 600 }}>
      <h3>Create Shipment</h3>

      <div className="mb-3">
        <Link to="/user" className="btn btn-secondary btn-sm">Back</Link>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <form onSubmit={onSubmit}>
        <div className="mb-3">
          <label className="form-label">Ship Date</label>
          <input type="date" className="form-control" value={shipDate} onChange={(e) => setShipDate(e.target.value)} />
        </div>

        <div className="mb-3">
          <label className="form-label">Station</label>
          <select className="form-select" value={stationId} onChange={(e) => setStationId(e.target.value)}>
            <option value="">Select station</option>
            {stations.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label">Package Count</label>
          <input className="form-control" type="number" min="1" value={packageCount} onChange={(e) => setPackageCount(e.target.value)} />
        </div>

        <div className="mb-3">
          <label className="form-label">Total Weight (kg)</label>
          <input className="form-control" type="number" min="1" value={totalWeight} onChange={(e) => setTotalWeight(e.target.value)} />
        </div>

        <button className="btn btn-primary">Submit</button>
      </form>
    </div>
  );
}
