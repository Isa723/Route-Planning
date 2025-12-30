import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/api";
import { saveAuth } from "../auth/auth";

export default function Register() {
  const nav = useNavigate();
  const [full_name, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    try {
      const res = await api.post("/auth/register", { full_name, email, password });
      saveAuth(res.data.token, res.data.user);
      window.location.replace("/");
      nav("/");
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Register failed");
    }
  }

  return (
    <div className="container mt-5" style={{ maxWidth: 420 }}>
      <h3 className="mb-3">Register</h3>

      {err && <div className="alert alert-danger">{err}</div>}

      <form onSubmit={onSubmit}>
        <div className="mb-3">
          <label className="form-label">Full name</label>
          <input className="form-control" value={full_name} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="mb-3">
          <label className="form-label">Email</label>
          <input className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="mb-3">
          <label className="form-label">Password</label>
          <input className="form-control" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        <button className="btn btn-success w-100">Create Account</button>
      </form>

      <div className="mt-3">
        Have account? <Link to="/login">Login</Link>
      </div>
    </div>
  );
}
