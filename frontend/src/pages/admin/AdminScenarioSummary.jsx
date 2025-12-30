import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function AdminScenarioSummary() {
  const [overview, setOverview] = useState([]);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    try {
      const res = await api.get("/plans/overview");
      setOverview(res.data.overview || []);
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed to load overview");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const labels = overview.map(
    (p) => `#${p.plan_id} ${p.problem_type} (${p.plan_date})`
  );
  const costData = overview.map((p) => p.total_cost);
  const distData = overview.map((p) => p.total_distance_km);

  const chartData = {
    labels,
    datasets: [
      {
        label: "Total Cost",
        data: costData,
      },
      {
        label: "Total Distance (km)",
        data: distData,
      },
    ],
  };

  return (
    <div className="container mt-4">
      <h3>Scenario Summary (Plans Overview)</h3>

      <div className="mb-3">
        <Link to="/admin" className="btn btn-secondary btn-sm">
          Back
        </Link>
        <button className="btn btn-outline-primary btn-sm ms-2" onClick={load}>
          Refresh
        </button>
      </div>

      {err && <div className="alert alert-danger">{err}</div>}

      {/* Table */}
      <table className="table table-striped">
        <thead>
          <tr>
            <th>Plan ID</th>
            <th>Date</th>
            <th>Problem Type</th>
            <th>Vehicles</th>
            <th>Total Load (kg)</th>
            <th>Total Packages</th>
            <th>Total Distance (km)</th>
            <th>Total Cost</th>
          </tr>
        </thead>
        <tbody>
          {overview.map((p) => (
            <tr key={p.plan_id}>
              <td>{p.plan_id}</td>
              <td>{p.plan_date}</td>
              <td>{p.problem_type}</td>
              <td>{p.vehicle_count}</td>
              <td>{p.total_load_kg}</td>
              <td>{p.total_load_packages}</td>
              <td>{p.total_distance_km}</td>
              <td>{p.total_cost}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Graph */}
      {overview.length > 0 && (
        <div className="mt-4">
          <h5>Total Cost and Distance by Plan</h5>
          <Bar data={chartData} />
        </div>
      )}

      {overview.length === 0 && !err && (
        <div className="alert alert-warning mt-3">No plans yet.</div>
      )}
    </div>
  );
}
