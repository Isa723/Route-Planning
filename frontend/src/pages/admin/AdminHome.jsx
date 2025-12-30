import { Link, useNavigate } from "react-router-dom";
import { getUser, logout } from "../../auth/auth";

export default function AdminHome() {
    const nav = useNavigate();
    const user = getUser();

    function onLogout() {
        logout();
        nav("/login");
    }

    return (
        <div className="container mt-4">
            <div className="d-flex justify-content-between align-items-center">
                <h3>Admin Panel</h3>
                <button className="btn btn-outline-danger" onClick={onLogout}>Logout</button>
            </div>

            <div className="mt-2 text-muted">Logged in as: {user?.email}</div>

            <div className="list-group mt-4">
                <Link className="list-group-item list-group-item-action" to="/admin/orders-summary">Orders Summary</Link>
                <Link className="list-group-item list-group-item-action" to="/admin/create-plan">Create Plan</Link>
                <Link className="list-group-item list-group-item-action" to="/admin/plan-routes">View Plan Routes (by Plan ID)</Link>
                <Link className="list-group-item list-group-item-action" to="/admin/stations">Stations</Link>
                <Link className="list-group-item list-group-item-action" to="/admin/plans-history">Plans History</Link>
                <Link
                    className="list-group-item list-group-item-action"
                    to="/admin/scenario-summary"
                >
                    Scenario Summary (Tables & Graphs)
                </Link>


            </div>
        </div>
    );
}
