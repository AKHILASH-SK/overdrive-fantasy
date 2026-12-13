import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { claimBailout, claimDailyCoins } from "../api/auth.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Home() {
  const { user, logout, refreshUser } = useAuth();
  const [status, setStatus] = useState("checking...");
  const [coinError, setCoinError] = useState("");
  const [coinNotice, setCoinNotice] = useState("");
  const [claiming, setClaiming] = useState(false);

  const now = new Date();
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const lastClaim = user?.lastDailyCoinClaimAt ? new Date(user.lastDailyCoinClaimAt) : null;
  const claimedToday =
    lastClaim &&
    Date.UTC(lastClaim.getUTCFullYear(), lastClaim.getUTCMonth(), lastClaim.getUTCDate()) === todayUTC;

  async function handleCoinClaim(claim, label) {
    setCoinError("");
    setCoinNotice("");
    setClaiming(true);
    try {
      await claim();
      await refreshUser();
      setCoinNotice(`${label} claimed successfully.`);
    } catch (err) {
      setCoinError(err.message);
    } finally {
      setClaiming(false);
    }
  }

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
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
          <button
            className="btn-secondary"
            onClick={() => handleCoinClaim(claimDailyCoins, "Daily coins")}
            disabled={claiming || claimedToday || user?.coins >= 1000}
          >
            {claimedToday ? "Daily coins claimed" : "Claim daily 100 coins"}
          </button>
          {user?.coins === 0 && !user?.bailoutClaimed && (
            <button
              className="btn-secondary"
              onClick={() => handleCoinClaim(claimBailout, "Bailout coins")}
              disabled={claiming}
            >
              Claim one-time 100-coin bailout
            </button>
          )}
        </div>
        {coinError && <p className="error-text">{coinError}</p>}
        {coinNotice && <p style={{ color: "var(--color-accent)" }}>{coinNotice}</p>}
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
