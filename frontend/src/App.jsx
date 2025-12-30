import { Routes, Route, Navigate } from "react-router-dom";
import { getUser } from "./auth/auth";
import Login from "./pages/Login";
import Register from "./pages/Register";
import UserHome from "./pages/user/UserHome";
import CreateOrder from "./pages/user/CreateOrder";
import MyOrders from "./pages/user/MyOrders";
import MyRoute from "./pages/user/MyRoute";
import AdminHome from "./pages/admin/AdminHome";
import OrdersSummary from "./pages/admin/OrdersSummary";
import CreatePlan from "./pages/admin/CreatePlan";
import PlanRoutes from "./pages/admin/PlanRoutes";
import StationsAdmin from "./pages/admin/StationsAdmin";
import PlansHistory from "./pages/admin/PlansHistory";
import AdminScenarioSummary from "./pages/admin/AdminScenarioSummary";

function PrivateRoute({ children }) {
  const user = getUser();
  return user ? children : <Navigate to="/login" />;
}

function RoleRoute({ role, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" />;
  return user.role === role ? children : <Navigate to="/" />;
}

export default function App() {
  const user = getUser();

  return (
    <Routes>
      <Route path="/" element={user ? (user.role === "ADMIN" ? <Navigate to="/admin" /> : <Navigate to="/user" />) : <Navigate to="/login" />} />

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* USER */}
      <Route path="/user" element={<PrivateRoute><RoleRoute role="USER"><UserHome /></RoleRoute></PrivateRoute>} />
      <Route path="/user/create-order" element={<PrivateRoute><RoleRoute role="USER"><CreateOrder /></RoleRoute></PrivateRoute>} />
      <Route path="/user/my-orders" element={<PrivateRoute><RoleRoute role="USER"><MyOrders /></RoleRoute></PrivateRoute>} />
      <Route path="/user/my-route" element={<PrivateRoute><RoleRoute role="USER"><MyRoute /></RoleRoute></PrivateRoute>} />

      {/* ADMIN */}
      <Route path="/admin" element={<PrivateRoute><RoleRoute role="ADMIN"><AdminHome /></RoleRoute></PrivateRoute>} />
      <Route path="/admin/orders-summary" element={<PrivateRoute><RoleRoute role="ADMIN"><OrdersSummary /></RoleRoute></PrivateRoute>} />
      <Route path="/admin/create-plan" element={<PrivateRoute><RoleRoute role="ADMIN"><CreatePlan /></RoleRoute></PrivateRoute>} />
      <Route path="/admin/plan-routes" element={<PrivateRoute><RoleRoute role="ADMIN"><PlanRoutes /></RoleRoute></PrivateRoute>} />

      <Route path="*" element={<Navigate to="/" />} />
      <Route path="/admin/stations" element={<PrivateRoute><RoleRoute role="ADMIN"><StationsAdmin /></RoleRoute></PrivateRoute>} />
      <Route path="/admin/plans-history"
        element={
          <PrivateRoute>
            <RoleRoute role="ADMIN">
              <PlansHistory />
            </RoleRoute>
          </PrivateRoute>
        }
      />
      <Route
        path="/admin/scenario-summary"
        element={
          <PrivateRoute>
            <RoleRoute role="ADMIN">
              <AdminScenarioSummary />
            </RoleRoute>
          </PrivateRoute>
        }
      />


    </Routes>
  );
}
