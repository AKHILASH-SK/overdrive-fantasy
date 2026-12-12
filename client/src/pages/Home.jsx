import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Home() {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState("checking...");

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((res) => res.json())
      .then((data) => setStatus(data.status))
      .catch(() => setStatus("unreachable"));
  }, []);

  return (
    <div className="page-shell">
      <div className="card fade-in" style={{ textAlign: "center", width: 360 }}>
        <h1 style={{ color: "var(--color-accent)" }}>OverDrive Fantasy</h1>
        <p>
          Welcome, <strong>{user?.username}</strong> 👋
        </p>
        <p style={{ color: "var(--color-text-dim)" }}>
          Coins: <strong>{user?.coins}</strong>
        </p>
        <p style={{ color: "var(--color-text-dim)" }}>
          Server status: <strong>{status}</strong>
        </p>
        <Link
          to="/teams"
          className="btn-primary"
          style={{
            display: "block",
            marginBottom: "0.75rem",
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          View Teams
        </Link>
        <Link
          to="/groups"
          className="btn-secondary"
          style={{
            display: "block",
            marginBottom: "0.75rem",
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          My Groups
        </Link>
        <button className="btn-secondary" onClick={logout}>
          Log out
        </button>
      </div>
    </div>
  );
}

export default Home;
