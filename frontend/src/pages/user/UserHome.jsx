import { Link, useNavigate } from "react-router-dom";
import { getUser, logout } from "../../auth/auth";
import api from "../../api/api";

export default function UserHome() {
  const nav = useNavigate();
  const user = getUser();

  function onLogout() {
    logout();
    nav("/login");
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Are you sure you want to delete your account? This cannot be undone.")) return;
    try {
      await api.delete("/auth/me");
      logout();
      nav("/login");
    } catch (e) {
      alert("Failed to delete account");
    }
  }

  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center">
        <h3>User Panel</h3>
        <div>
          <button className="btn btn-outline-danger me-2" onClick={handleDeleteAccount}>Delete Account</button>
          <button className="btn btn-secondary" onClick={onLogout}>Logout</button>
        </div>
      </div>

      <div className="mt-2 text-muted">Logged in as: {user?.email}</div>

      <div className="list-group mt-4">
        <Link className="list-group-item list-group-item-action" to="/user/create-order">
          Create Shipment
        </Link>
        <Link className="list-group-item list-group-item-action" to="/user/my-orders">
          My Orders
        </Link>
        <Link className="list-group-item list-group-item-action" to="/user/my-route">
          My Route
        </Link>
      </div>
    </div>
  );
}
