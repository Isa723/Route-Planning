import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/api";
import { saveAuth } from "../auth/auth";

export default function Login() {
    const nav = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");

    async function onSubmit(e) {
        e.preventDefault();
        setErr("");

        try {
            const res = await api.post("/auth/login", { email, password });
            saveAuth(res.data.token, res.data.user);

            // IMPORTANT: hard redirect so App reads localStorage fresh
            window.location.replace("/");

            nav("/");
        } catch (e2) {
            console.log("LOGIN ERROR:", e2);
            setErr(
                e2?.response?.data?.message ||
                e2?.message ||
                "Login failed"
            );
        }
    }

    return (
        <div className="container mt-5" style={{ maxWidth: 420 }}>
            <h3 className="mb-3">Login</h3>

            {err && <div className="alert alert-danger">{err}</div>}

            <form onSubmit={onSubmit}>
                <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>

                <div className="mb-3">
                    <label className="form-label">Password</label>
                    <input className="form-control" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>

                <button className="btn btn-primary w-100">Log In</button>
            </form>

            <div className="mt-3">
                No account? <Link to="/register">Register</Link>
            </div>
        </div>
    );
}
