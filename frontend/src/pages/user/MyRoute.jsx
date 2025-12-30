import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import MapView from "../../components/MapView";

export default function MyRoute() {
  const [planDate, setPlanDate] = useState("");
  const [routes, setRoutes] = useState([]);
  const [stations, setStations] = useState([]);
  const [err, setErr] = useState("");

  const toPoints = (pp) =>
    typeof pp === "string" ? JSON.parse(pp) : pp;

  async function load() {
    setErr("");
    setRoutes([]);

    try {
      const [res, stationsRes] = await Promise.all([
        api.get(`/plans/by-date/my-route?planDate=${planDate}`),
        api.get("/stations"),
      ]);

      setRoutes(res.data.myRoutes || []);
      setStations(stationsRes.data.stations || []);
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed");
    }
  }

  return (
    <div className="container mt-4">
      <h3>My Routes (by Date)</h3>

      <div className="mb-3">
        <Link to="/user" className="btn btn-secondary btn-sm">
          Back
        </Link>
      </div>

      <div className="row g-2 align-items-end">
        <div className="col-md-4">
          <label className="form-label">Plan Date</label>
          <input
            type="date"
            className="form-control"
            value={planDate}
            onChange={(e) => setPlanDate(e.target.value)}
          />
        </div>
        <div className="col-md-2">
          <button className="btn btn-primary" onClick={load}>
            Load
          </button>
        </div>
      </div>

      {err && <div className="alert alert-danger mt-3">{err}</div>}

      {routes.length > 0 && (
        <>
          <div className="alert alert-info mt-3 d-flex justify-content-between align-items-center">
            <span>
              <strong>My Total Cargo:</strong> {routes.reduce((s, r) => s + Number(r.my_weight || 0), 0).toFixed(2)} kg
              {" / "}
              {routes.reduce((s, r) => s + Number(r.my_packages || 0), 0)} packages
            </span>
            <span className="badge bg-secondary">
              Plan Date: {planDate}
            </span>
          </div>
          {routes.map((r) => (
            <div className="card mt-3" key={r.route_id}>
              <div className="card-body">
                <div>
                  <b>Plan:</b> #{r.plan_id} ({r.problem_type})
                </div>
                <div>
                  <b>Date:</b> {String(r.plan_date).split('T')[0]}
                </div>
                <div>
                  <b>Vehicle:</b> #{r.vehicle_number}
                </div>
                <div>
                  <b>Capacity:</b> {r.capacity_kg} kg
                </div>
                <div>
                  <b>Rented:</b> {r.is_rented ? "Yes" : "No"}
                </div>
                <div>
                  <b>Distance:</b> {r.distance_km} km
                </div>
                <div>
                  <b>Total cost:</b> {r.total_cost}
                </div>
              </div>
            </div>
          ))}

          <MapView
            routes={routes.map((r) => ({
              path_points: toPoints(r.path_points),
              vehicle_number: r.vehicle_number,
            }))}
            stations={stations}
          />
        </>
      )}
    </div>
  );
}
