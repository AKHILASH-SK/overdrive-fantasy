import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function CompleteProfile() {
  const { completeProfile } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await completeProfile(username);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="card fade-in" style={{ width: 360 }}>
        <h1 style={{ color: "var(--color-accent)", marginTop: 0, textAlign: "center" }}>
          Pick a username
        </h1>
        <p style={{ color: "var(--color-text-dim)", textAlign: "center" }}>
          This is what your friends will see on the leaderboard.
        </p>

        {error && <div className="error-text">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_]+"
              title="Letters, numbers and underscores only"
              required
            />
          </div>
          <button className="btn-primary" type="submit" disabled={submitting}>
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}

export default CompleteProfile;
