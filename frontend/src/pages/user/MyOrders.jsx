import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";

export default function MyOrders() {
  const [shipDate, setShipDate] = useState("");
  const [orders, setOrders] = useState([]);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    try {
      const res = await api.get(`/orders/my?shipDate=${shipDate}`);
      setOrders(res.data.orders || []);
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed");
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this order?")) return;
    try {
      await api.delete(`/orders/${id}`);
      load();
    } catch (e2) {
      alert(e2?.response?.data?.message || "Failed to delete");
    }
  }

  return (
    <div className="container mt-4">
      <h3>My Orders</h3>

      <div className="mb-3">
        <Link to="/user" className="btn btn-secondary btn-sm">Back</Link>
      </div>

      <div className="row g-2 align-items-end">
        <div className="col-md-4">
          <label className="form-label">Ship Date</label>
          <input
            type="date"
            className="form-control"
            value={shipDate}
            onChange={(e) => setShipDate(e.target.value)}
          />
        </div>
        <div className="col-md-2">
          <button className="btn btn-primary" onClick={load}>Load</button>
        </div>
      </div>

      {err && <div className="alert alert-danger mt-3">{err}</div>}

      {orders.length > 0 && (
        <div className="alert alert-info mt-3">
          <strong>Total:</strong> {orders.reduce((s, o) => s + Number(o.total_weight), 0).toFixed(2)} kg
          {" / "}
          {orders.reduce((s, o) => s + Number(o.package_count), 0)} packages
        </div>
      )}

      <table className="table table-striped mt-3">
        <thead>
          <tr>
            <th>ID</th>
            <th>Station</th>
            <th>Packages</th>
            <th>Weight</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td>{o.id}</td>
              <td>{o.station_name}</td>
              <td>{o.package_count}</td>
              <td>{o.total_weight}</td>
              <td>{String(o.ship_date).split('T')[0]}</td>
              <td>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(o.id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
