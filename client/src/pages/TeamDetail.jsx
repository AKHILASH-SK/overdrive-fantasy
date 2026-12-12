import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTeam } from "../api/teams.js";

function TeamDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchTeam(id)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [id]);

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to="/teams" className="back-link">
        ← All teams
      </Link>
      {error && <div className="error-text">{error}</div>}
      {data && (
        <div className="card fade-in" style={{ width: "100%", maxWidth: 700 }}>
          <h1 style={{ color: data.team.colorHex, marginTop: 0 }}>
            {data.team.name} <span style={{ color: "var(--color-text-dim)" }}>({data.team.shortCode})</span>
          </h1>
          <table className="squad-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Skill</th>
                <th>Form</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {data.players.map((player) => (
                <tr key={player._id}>
                  <td>{player.name}</td>
                  <td>{player.role}</td>
                  <td>{player.skillRating}</td>
                  <td>{player.form}</td>
                  <td>{player.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default TeamDetail;
