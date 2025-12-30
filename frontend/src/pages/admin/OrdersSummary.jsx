import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";

export default function OrdersSummary() {
  const [shipDate, setShipDate] = useState("");
  const [summary, setSummary] = useState([]);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    try {
      const res = await api.get(`/orders/summary?shipDate=${shipDate}`);
      setSummary(res.data.summary || []);
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed");
    }
  }

  return (
    <div className="container mt-4">
      <h3>Orders Summary</h3>

      <div className="mb-3">
        <Link to="/admin" className="btn btn-secondary btn-sm">Back</Link>
      </div>

      <div className="row g-2 align-items-end">
        <div className="col-md-4">
          <label className="form-label">Ship Date</label>
          <input className="form-control" value={shipDate} onChange={(e) => setShipDate(e.target.value)} placeholder="YYYY-MM-DD" />
        </div>
        <div className="col-md-2">
          <button className="btn btn-primary" onClick={load}>Load</button>
        </div>
      </div>

      {err && <div className="alert alert-danger mt-3">{err}</div>}

      <table className="table table-striped mt-3">
        <thead>
          <tr>
            <th>Station</th>
            <th>Total Packages</th>
            <th>Total Weight</th>
            <th>User Count</th>
            <th>Order Count</th>
          </tr>
        </thead>
        <tbody>
          {summary.map((s) => (
            <tr key={s.station_id}>
              <td>{s.station_name}</td>
              <td>{s.total_packages}</td>
              <td>{s.total_weight}</td>
              <td>{s.user_count}</td>
              <td>{s.order_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
