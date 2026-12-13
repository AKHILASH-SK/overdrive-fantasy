import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchFantasyPool, saveFantasyPick } from "../api/fantasy.js";

function FantasyPick() {
  const { id: groupId, fixtureId } = useParams();
  const [pool, setPool] = useState(null);
  const [played, setPlayed] = useState(false);
  const [teams, setTeams] = useState({ home: "Home", away: "Away" });
  const [budget, setBudget] = useState(100);
  const [selected, setSelected] = useState([]);
  const [captain, setCaptain] = useState(null);
  const [viceCaptain, setViceCaptain] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchFantasyPool(groupId, fixtureId)
      .then((data) => {
        setPool(data.pool);
        setPlayed(data.played);
        setTeams(data.teams);
        setBudget(data.budget);
        if (data.yourPick) {
          setSelected(data.yourPick.players);
          setCaptain(data.yourPick.captain);
          setViceCaptain(data.yourPick.viceCaptain);
        }
      })
      .catch((err) => setError(err.message));
  }, [groupId, fixtureId]);

  if (!pool) {
    return (
      <div className="page-shell">
        {error && <div className="error-text">{error}</div>}
      </div>
    );
  }

  const byId = new Map(pool.map((player) => [player.id, player]));
  const totalPrice = selected.reduce((sum, id) => sum + (byId.get(id)?.price || 0), 0);
  const remaining = budget - totalPrice;
  const hasKeeper = selected.some((id) => byId.get(id)?.role === "wicketkeeper");
  const canSave = !played && selected.length === 11 && captain && viceCaptain && captain !== viceCaptain;

  function toggle(playerId) {
    setSaved(false);
    setSelected((prev) => {
      if (prev.includes(playerId)) {
        if (captain === playerId) setCaptain(null);
        if (viceCaptain === playerId) setViceCaptain(null);
        return prev.filter((id) => id !== playerId);
      }
      if (prev.length >= 11) return prev;
      const price = byId.get(playerId)?.price || 0;
      if (price > remaining) return prev;
      return [...prev, playerId];
    });
  }

  function pickCaptain(playerId) {
    setSaved(false);
    setCaptain(playerId);
    if (viceCaptain === playerId) setViceCaptain(null);
  }

  function pickViceCaptain(playerId) {
    setSaved(false);
    setViceCaptain(playerId);
    if (captain === playerId) setCaptain(null);
  }

  async function handleSave() {
    setError("");
    setSaving(true);
    try {
      await saveFantasyPick(groupId, fixtureId, { players: selected, captain, viceCaptain });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}/fixtures/${fixtureId}`} className="back-link">
        ← Back to fixture
      </Link>

      <div className="card fade-in" style={{ width: "100%", maxWidth: 760 }}>
        <h1 style={{ color: "var(--color-accent)", marginTop: 0 }}>Pick your fantasy XI</h1>
        {played && (
          <p role="status" style={{ color: "var(--color-text-dim)" }}>
            This match has been played. Fantasy picks are locked.
          </p>
        )}
        <p style={{ color: "var(--color-text-dim)" }}>
          Credits remaining: <strong>{remaining}</strong> / {budget} &middot; Players picked:{" "}
          <strong>{selected.length}</strong> / 11
        </p>
        {!hasKeeper && selected.length > 0 && (
          <p style={{ color: "var(--color-text-dim)" }}>
            (Tip: real matches need a wicketkeeper on your side to credit stumpings)
          </p>
        )}
        {error && <div className="error-text">{error}</div>}
        {saved && <div style={{ color: "var(--color-accent)", marginBottom: "0.75rem" }}>Pick saved!</div>}

        <div className="table-scroll">
          <table className="squad-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Side</th>
              <th>Role</th>
              <th>Skill</th>
              <th>Price</th>
              <th>Pick</th>
              <th>C</th>
              <th>VC</th>
            </tr>
          </thead>
          <tbody>
            {pool.map((player) => {
              const isSelected = selected.includes(player.id);
              const affordable = isSelected || player.price <= remaining;
              return (
                <tr key={player.id}>
                  <td>{player.name}</td>
                  <td>{teams[player.side]}</td>
                  <td>{player.role}</td>
                  <td>{player.effectiveSkill}</td>
                  <td>{player.price}</td>
                  <td>
                    <button
                      className={isSelected ? "btn-primary" : "btn-secondary"}
                      style={{ width: "auto", padding: "0.2rem 0.6rem" }}
                      onClick={() => toggle(player.id)}
                      disabled={played || (!isSelected && (selected.length >= 11 || !affordable))}
                    >
                      {isSelected ? "Remove" : "Add"}
                    </button>
                  </td>
                  <td>
                    {isSelected && (
                      <button
                        className={captain === player.id ? "btn-primary" : "btn-secondary"}
                        style={{ width: "auto", padding: "0.1rem 0.5rem" }}
                        onClick={() => pickCaptain(player.id)}
                        disabled={played}
                      >
                        C
                      </button>
                    )}
                  </td>
                  <td>
                    {isSelected && (
                      <button
                        className={viceCaptain === player.id ? "btn-primary" : "btn-secondary"}
                        style={{ width: "auto", padding: "0.1rem 0.5rem" }}
                        onClick={() => pickViceCaptain(player.id)}
                        disabled={played}
                      >
                        VC
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          </table>
        </div>

        {!played && (
          <button className="btn-primary" style={{ marginTop: "1.5rem" }} onClick={handleSave} disabled={!canSave || saving}>
            Save pick
          </button>
        )}
      </div>
    </div>
  );
}

export default FantasyPick;
