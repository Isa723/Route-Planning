import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import MapView from "../../components/MapView";

export default function PlanRoutes() {
    const [planId, setPlanId] = useState("");
    const [routes, setRoutes] = useState([]);
    const [err, setErr] = useState("");
    const [unserved, setUnserved] = useState([]);
    const [stations, setStations] = useState([]);

    // Palette for trucks
    const COLORS = ["red", "blue", "green", "purple", "orange", "teal", "magenta", "brown"];

    const toPoints = (pp) => (typeof pp === "string" ? JSON.parse(pp) : pp);

    async function load() {
        setErr("");
        setRoutes([]);
        setUnserved([]);

        try {
            const [detailsRes, unservedRes, stationsRes] = await Promise.all([
                api.get(`/plans/${planId}/details`),
                api.get(`/plans/${planId}/unserved-summary`),
                api.get("/stations"),
            ]);

            const rawRoutes = detailsRes.data.routes || [];
            // Assign colors
            const coloredRoutes = rawRoutes.map((r, i) => ({
                ...r,
                color: COLORS[i % COLORS.length]
            }));

            setRoutes(coloredRoutes);
            setUnserved(unservedRes.data.summary || []);
            setStations(stationsRes.data.stations || []);
        } catch (e2) {
            setErr(e2?.response?.data?.message || "Failed");
        }
    }

    // Calculations for the Cost Breakdown Table
    const totalDist = routes.reduce((s, r) => s + Number(r.distance_km), 0);
    const totalFuelCost = routes.reduce((s, r) => s + Number(r.fuel_cost), 0);

    // Rental Costs:
    // 1. Rental Truck Base Cost (e.g. 200 * count)
    // 2. Rental Fuel Cost (Fuel cost specifically for rented trucks)
    const rentalTrucks = routes.filter(r => r.is_rented);
    const rentalBaseCost = rentalTrucks.reduce((s, r) => s + Number(r.rental_cost), 0);
    const rentalFuelCost = rentalTrucks.reduce((s, r) => s + Number(r.fuel_cost), 0);

    const internalTrucks = routes.filter(r => !r.is_rented);
    const internalFuelCost = internalTrucks.reduce((s, r) => s + Number(r.fuel_cost), 0);

    const grandTotal = totalFuelCost + rentalBaseCost;

    // Get formatted plan date from the first route (since all routes belong to the same plan)
    const planDateStr = routes.length > 0 && routes[0].plan_date ? String(routes[0].plan_date).split('T')[0] : "";

    // Get problem type to condition warnings
    const problemType = routes.length > 0 ? routes[0].problem_type : "";

    return (
        <div className="container mt-4">
            <h3>Plan Routes (Admin)</h3>

            <div className="mb-3">
                <Link to="/admin" className="btn btn-secondary btn-sm">Back</Link>
            </div>

            <div className="row g-2 align-items-end">
                <div className="col-md-4">
                    <label className="form-label">Plan ID</label>
                    <input
                        className="form-control"
                        value={planId}
                        onChange={(e) => setPlanId(e.target.value)}
                    />
                </div>
                <div className="col-md-2">
                    <button className="btn btn-primary" onClick={load}>Load</button>
                </div>
            </div>

            {err && <div className="alert alert-danger mt-3">{err}</div>}

            {/* Warning only for Unlimited Mode where unserved means failure to rent enough */}
            {unserved.length > 0 && problemType && problemType.startsWith("Unlimited") && (
                <div className="alert alert-danger mt-3">
                    <strong>Critical Warning:</strong> Some items could not be served!
                    In Unlimited Mode, this means a <strong>single package is too heavy</strong> to fit into even the largest available Rental Truck.
                    Please check the "Unserved Cargo" table below.
                </div>
            )}

            {/* Info for Limited Mode */}
            {unserved.length > 0 && problemType && !problemType.startsWith("Unlimited") && (
                <div className="alert alert-warning mt-3">
                    <strong>Note:</strong> Some items remain unserved due to fleet capacity limits (Limited Mode).
                </div>
            )}

            {routes.length > 0 && (
                <>
                    {/* Cost Breakdown Table */}
                    <div className="card mb-4 border-primary">
                        <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                            <b>Cost Breakdown</b>
                            {planDateStr && <span className="badge bg-light text-primary">{planDateStr}</span>}
                        </div>
                        <div className="card-body">
                            <table className="table table-bordered mb-0">
                                <tbody>
                                    <tr>
                                        <th className="bg-light" style={{ width: '30%' }}>Total Distance</th>
                                        <td>{totalDist.toFixed(2)} km</td>
                                    </tr>
                                    <tr>
                                        <th className="bg-light">Internal Fleet Fuel Cost</th>
                                        <td>{internalFuelCost.toFixed(2)} unit</td>
                                    </tr>
                                    <tr>
                                        <th className="bg-light">Rental Fleet Cost</th>
                                        <td>
                                            Base: {rentalBaseCost} + Fuel: {rentalFuelCost.toFixed(2)} = <b>{(rentalBaseCost + rentalFuelCost).toFixed(2)} unit</b>
                                        </td>
                                    </tr>
                                    <tr>
                                        <th className="bg-light">Total Fuel Cost</th>
                                        <td>{totalFuelCost.toFixed(2)} unit</td>
                                    </tr>
                                    <tr className="table-active">
                                        <th><h3>GRAND TOTAL COST</h3></th>
                                        <td><h3>{grandTotal.toFixed(2)} unit</h3></td>
                                    </tr>
                                    <tr>
                                        <th className="bg-light">Total Cargo</th>
                                        <td>
                                            {routes.reduce((s, r) => s + Number(r.load_kg), 0).toFixed(2)} kg
                                            {" / "}
                                            {routes.reduce((s, r) => s + Number(r.load_packages), 0)} packages
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Summary table */}
                    <table className="table table-striped mt-3">
                        <thead>
                            <tr>
                                <th>Vehicle</th>
                                <th>Route Color</th>
                                <th>Capacity</th>
                                <th>Rented</th>
                                <th>Load (kg)</th>
                                <th>Load (packages)</th>
                                <th>Distance</th>
                                <th>Total Cost</th>
                            </tr>
                        </thead>
                        <tbody>
                            {routes.map((r) => (
                                <tr key={r.route_id}>
                                    <td>#{r.vehicle_number}</td>
                                    <td>
                                        <span
                                            style={{ display: 'inline-block', width: '15px', height: '15px', backgroundColor: r.color, borderRadius: '50%', marginRight: '5px' }}>
                                        </span>
                                        {r.color}
                                    </td>
                                    <td>{r.capacity_kg}</td>
                                    <td>{r.is_rented ? "Yes" : "No"}</td>
                                    <td>{r.load_kg}</td>
                                    <td>{r.load_packages}</td>
                                    <td>{r.distance_km}</td>
                                    <td>{r.total_cost}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Map */}
                    < MapView
                        routes={
                            routes.map((r) => ({
                                path_points: toPoints(r.path_points),
                                color: r.color
                            }))
                        }
                        stations={stations}
                    />

                    {/* Users inside each vehicle */}
                    {
                        routes.map((r) => (
                            <div className="card mt-3" key={r.route_id}>
                                <div className="card-header">
                                    <b>Vehicle #{r.vehicle_number}</b> | Capacity: {r.capacity_kg} | Distance: {r.distance_km} | Total Cost: {r.total_cost}
                                </div>
                                <div className="card-body">
                                    {r.shipments && r.shipments.length > 0 ? (
                                        <table className="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>User</th>
                                                    <th>Email</th>
                                                    <th>Station</th>
                                                    <th>Packages</th>
                                                    <th>Weight</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {r.shipments.map((x) => (
                                                    <tr key={x.order_id}>
                                                        <td>{x.user.full_name}</td>
                                                        <td>{x.user.email}</td>
                                                        <td>{x.station.name}</td>
                                                        <td>{x.package_count}</td>
                                                        <td>{x.total_weight}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <div className="text-muted">No shipments in this vehicle.</div>
                                    )}
                                </div>
                            </div>
                        ))
                    }
                </>
            )}
            {unserved.length > 0 && (
                <div className="mt-4">
                    <h5>Unserved Cargo (per Station)</h5>
                    <table className="table table-sm table-bordered">
                        <thead>
                            <tr>
                                <th>Station</th>
                                <th>Total Packages</th>
                                <th>Served Packages</th>
                                <th>Unserved Packages</th>
                                <th>Total Weight</th>
                                <th>Served Weight</th>
                                <th>Unserved Weight</th>
                            </tr>
                        </thead>
                        <tbody>
                            {unserved.map((s) => (
                                <tr key={s.station_id}>
                                    <td>{s.station_name}</td>
                                    <td>{s.total_packages}</td>
                                    <td>{s.served_packages}</td>
                                    <td>{s.unserved_packages}</td>
                                    <td>{s.total_weight}</td>
                                    <td>{s.served_weight}</td>
                                    <td>{s.unserved_weight}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
