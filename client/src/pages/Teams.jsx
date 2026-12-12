import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchTeams } from "../api/teams.js";

function Teams() {
  const [teams, setTeams] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchTeams()
      .then(setTeams)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1.5rem" }}>
      <Link to="/" className="back-link">
        ← Home
      </Link>
      <h1 style={{ color: "var(--color-accent)" }}>Teams</h1>
      {error && <div className="error-text">{error}</div>}
      <div className="teams-grid">
        {teams.map((team) => (
          <Link
            key={team._id}
            to={`/teams/${team._id}`}
            className="team-card fade-in"
            style={{ "--team-color": team.colorHex }}
          >
            <div className="short-code">{team.shortCode}</div>
            <strong>{team.name}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default Teams;
