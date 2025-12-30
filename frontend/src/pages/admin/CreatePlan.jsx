import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/api";
import { Trash2, Plus } from "lucide-react";

export default function CreatePlan() {
  const nav = useNavigate();
  const [planDate, setPlanDate] = useState("");
  const [problemType, setProblemType] = useState("UNLIMITED_MIN_COST");
  const [fuelCost, setFuelCost] = useState(1);
  const [rentalCost, setRentalCost] = useState(200);

  // Dynamic Fleet State
  // Default: 3 Standard Trucks
  const [trucks, setTrucks] = useState([
    { id: 1, capacity: 1000, active: true },
    { id: 2, capacity: 750, active: true },
    { id: 3, capacity: 500, active: true }
  ]);

  const [rentalCap, setRentalCap] = useState(500);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const addTruck = () => {
    const nextId = trucks.length > 0 ? Math.max(...trucks.map(t => t.id)) + 1 : 1;
    setTrucks([...trucks, { id: nextId, capacity: 500, active: true }]);
  };

  const removeTruck = (id) => {
    setTrucks(trucks.filter(t => t.id !== id));
  };

  const updateTruck = (id, field, val) => {
    setTrucks(trucks.map(t => t.id === id ? { ...t, [field]: val } : t));
  };

  async function generate() {
    setErr(""); setMsg("");
    try {
      // Filter capacities based on active state
      const activeCapacities = trucks
        .filter(t => t.active)
        .map(t => Number(t.capacity));

      if (activeCapacities.length === 0) {
        setErr("Please enable at least one truck.");
        return;
      }

      const res = await api.post("/plans", {
        planDate,
        problemType,
        fuelCost: Number(fuelCost),
        rentalCost: Number(rentalCost),
        truckCapacities: activeCapacities,
        rentalCapacity: Number(rentalCap),
      });
      setMsg(`Plan created successfully. Plan ID: ${res.data.planId}`);
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Failed to generate plan");
    }
  }

  return (
    <div className="container mt-4" style={{ maxWidth: 700 }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3>Create New Delivery Plan</h3>
        <Link to="/admin" className="btn btn-outline-secondary btn-sm">
          Back to Dashboard
        </Link>
      </div>

      <div className="card shadow-sm">
        <div className="card-body">
          {msg && <div className="alert alert-success">{msg}</div>}
          {err && <div className="alert alert-danger">{err}</div>}

          <div className="row">
            <div className="col-md-6 mb-3">
              <label className="form-label fw-bold">Plan Date</label>
              <input
                type="date"
                className="form-control"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
              />
            </div>

            <div className="col-md-6 mb-3">
              <label className="form-label fw-bold">Scenario Mode</label>
              <select
                className="form-select"
                value={problemType}
                onChange={(e) => setProblemType(e.target.value)}
              >
                <option value="UNLIMITED_MIN_COST">Scenario 1: Unlimited Vehicles (Minimize Cost)</option>
                <option value="LIMITED_MAX_WEIGHT">Scenario 2a: Limited Vehicles (Maximize Weight)</option>
                <option value="LIMITED_MAX_PACKAGES">Scenario 2b: Limited Vehicles (Maximize Package Count)</option>
              </select>
            </div>
          </div>

          <hr />
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="m-0">Internal Fleet Configuration</h5>
            <button className="btn btn-sm btn-outline-primary" onClick={addTruck}>
              <Plus size={16} className="me-1" /> Add Truck
            </button>
          </div>

          <div className="row g-2 mb-4">
            {trucks.map((t, idx) => (
              <div key={t.id} className="col-md-4">
                <div className="input-group input-group-sm">
                  <div className="input-group-text bg-light">
                    <input
                      type="checkbox"
                      className="form-check-input mt-0"
                      checked={t.active}
                      onChange={e => updateTruck(t.id, 'active', e.target.checked)}
                    />
                    <span className="ms-2 small fw-bold">#{idx + 1}</span>
                  </div>
                  <input
                    type="number"
                    className="form-control"
                    value={t.capacity}
                    onChange={e => updateTruck(t.id, 'capacity', e.target.value)}
                    disabled={!t.active}
                    placeholder="Cap (kg)"
                  />
                  <button className="btn btn-outline-danger" onClick={() => removeTruck(t.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-3 bg-light p-3 rounded border">
            <div className="col-md-4">
              <label className="form-label fw-bold small">Rental Capacity (kg)</label>
              <input type="number" className="form-control form-control-sm" value={rentalCap} onChange={(e) => setRentalCap(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold small">Rental Cost (unit)</label>
              <input type="number" className="form-control form-control-sm" value={rentalCost} onChange={(e) => setRentalCost(e.target.value)} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold small">Fuel Cost (unit/km)</label>
              <input type="number" step="0.1" className="form-control form-control-sm" value={fuelCost} onChange={(e) => setFuelCost(e.target.value)} />
            </div>
          </div>

          <div className="d-grid mt-4">
            <button className="btn btn-primary btn-lg" onClick={generate}>
              Run Optimization
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
