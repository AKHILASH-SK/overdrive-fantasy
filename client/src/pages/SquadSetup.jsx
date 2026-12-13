import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchSquad, saveSquad } from "../api/squad.js";

function SquadSetup() {
  const { id: groupId } = useParams();
  const [squad, setSquad] = useState(null);
  const [boosts, setBoosts] = useState({});
  const [xi, setXi] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchSquad(groupId)
      .then((data) => {
        setSquad(data);
        const initialBoosts = {};
        data.players.forEach((player) => {
          if (player.boost) initialBoosts[player.id] = player.boost;
        });
        setBoosts(initialBoosts);
        setXi(data.playingXI);
      })
      .catch((err) => setError(err.message));
  }, [groupId]);

  if (error && !squad) {
    return (
      <div className="page-shell">
        <div className="error-text">{error}</div>
      </div>
    );
  }
  if (!squad) {
    return <div className="page-shell" />;
  }

  const pointsUsed = Object.values(boosts).reduce((sum, points) => sum + points, 0);
  const hasKeeper = xi.some(
    (playerId) => squad.players.find((player) => player.id === playerId)?.role === "wicketkeeper"
  );
  const canSave = xi.length === 11 && hasKeeper;

  function changeBoost(playerId, delta) {
    setSaved(false);
    setBoosts((prev) => {
      const current = prev[playerId] || 0;
      const player = squad.players.find((item) => item.id === playerId);
      const maxBoost = Math.min(10, 99 - player.skillRating);
      const next = Math.max(0, Math.min(maxBoost, current + delta));
      const total = Object.entries(prev).reduce(
        (sum, [id, points]) => sum + (id === playerId ? next : points),
        0
      );
      if (total > 100) return prev;
      return { ...prev, [playerId]: next };
    });
  }

  function toggleXI(playerId) {
    setSaved(false);
    setXi((prev) => {
      if (prev.includes(playerId)) {
        return prev.filter((id) => id !== playerId);
      }
      if (prev.length >= 11) return prev;
      return [...prev, playerId];
    });
  }

  async function handleSave() {
    setError("");
    setSaving(true);
    try {
      const boostsPayload = Object.entries(boosts)
        .filter(([, points]) => points > 0)
        .map(([playerId, points]) => ({ playerId, points }));
      await saveSquad(groupId, { boosts: boostsPayload, playingXI: xi });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}`} className="back-link">
        ← Back to group
      </Link>

      <div className="card fade-in" style={{ width: "100%", maxWidth: 760 }}>
        <h1 style={{ color: squad.team.colorHex, marginTop: 0 }}>{squad.team.name}</h1>
        <p style={{ color: "var(--color-text-dim)" }}>
          Training points remaining: <strong>{100 - pointsUsed}</strong> / 100
        </p>
        <p style={{ color: "var(--color-text-dim)" }}>
          Playing XI: <strong>{xi.length}</strong> / 11{" "}
          {!hasKeeper && xi.length > 0 && (
            <span className="error-text" style={{ display: "inline", marginLeft: "0.5rem" }}>
              needs a wicketkeeper
            </span>
          )}
        </p>
        {error && <div className="error-text">{error}</div>}
        {saved && <div style={{ color: "var(--color-accent)", marginBottom: "0.75rem" }}>Squad saved!</div>}

        <table className="squad-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Skill</th>
              <th>Boost</th>
              <th>Playing XI</th>
            </tr>
          </thead>
          <tbody>
            {squad.players.map((player) => {
              const boost = boosts[player.id] || 0;
              const effective = Math.min(99, player.skillRating + boost);
              const position = xi.indexOf(player.id);

              return (
                <tr key={player.id}>
                  <td>{player.name}</td>
                  <td>{player.role}</td>
                  <td>
                    {player.skillRating}
                    {boost > 0 && (
                      <span style={{ color: "var(--color-accent)" }}> → {effective}</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="btn-secondary"
                      style={{ width: "auto", padding: "0.1rem 0.5rem" }}
                      onClick={() => changeBoost(player.id, -1)}
                      disabled={boost <= 0}
                    >
                      −
                    </button>{" "}
                    {boost}{" "}
                    <button
                      className="btn-secondary"
                      style={{ width: "auto", padding: "0.1rem 0.5rem" }}
                      onClick={() => changeBoost(player.id, 1)}
                      disabled={boost >= Math.min(10, 99 - player.skillRating)}
                    >
                      +
                    </button>
                  </td>
                  <td>
                    <button
                      className={position === -1 ? "btn-secondary" : "btn-primary"}
                      style={{ width: "auto", padding: "0.2rem 0.6rem" }}
                      onClick={() => toggleXI(player.id)}
                      disabled={position === -1 && xi.length >= 11}
                    >
                      {position === -1 ? "Add" : `#${position + 1}`}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <button
          className="btn-primary"
          style={{ marginTop: "1.5rem" }}
          onClick={handleSave}
          disabled={!canSave || saving}
        >
          Save squad
        </button>
      </div>
    </div>
  );
}

export default SquadSetup;
