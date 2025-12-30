import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/api";

export default function PlansHistory() {
  const nav = useNavigate();
  const [plans, setPlans] = useState([]);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    try {
      const res = await api.get("/plans");
      setPlans(res.data.plans || []);
    } catch (e) {
      setErr(e?.response?.data?.message || "Failed to load plans");
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this plan and all its associated routes? This cannot be undone.")) return;
    try {
      await api.delete(`/plans/${id}`);
      load();
    } catch (e) {
      alert(e?.response?.data?.message || "Delete failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="container mt-4">
      <h3>Plans History</h3>

      <div className="mb-3">
        <Link to="/admin" className="btn btn-secondary btn-sm">Back</Link>
        <button className="btn btn-outline-primary btn-sm ms-2" onClick={load}>Refresh</button>
      </div>

      {err && <div className="alert alert-danger">{err}</div>}

      <table className="table table-striped">
        <thead>
          <tr>
            <th>Plan ID</th>
            <th>Date</th>
            <th>Problem Type</th>
            <th>Created By</th>
            <th>Created At</th>
            <th>Open</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <tr key={p.id}>
              <td>{p.id}</td>
              <td>{String(p.plan_date).split('T')[0]}</td>
              <td>{p.problem_type}</td>
              <td>{p.created_by}</td>
              <td>{new Date(p.created_at).toLocaleString()}</td>
              <td>
                <div className="btn-group">
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => nav(`/admin/plan-routes?planId=${p.id}`)}
                  >
                    Open
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(p.id)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {plans.length === 0 && !err && (
        <div className="alert alert-warning">No plans yet.</div>
      )}
    </div>
  );
}
