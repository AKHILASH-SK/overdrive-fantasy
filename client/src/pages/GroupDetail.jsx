import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { addBot, fetchGroup, startLeague } from "../api/groups.js";
import { generateFixtures } from "../api/fixtures.js";

function GroupDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [legs, setLegs] = useState(1);

  function load() {
    fetchGroup(id)
      .then(setGroup)
      .catch((err) => setError(err.message));
  }

  useEffect(load, [id]);

  async function handleAddBot() {
    setError("");
    setBusy(true);
    try {
      await addBot(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleStart() {
    setError("");
    setBusy(true);
    try {
      await startLeague(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateFixtures() {
    setError("");
    setBusy(true);
    try {
      await generateFixtures(id, legs);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleCopyCode() {
    navigator.clipboard.writeText(group.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!group) {
    return (
      <div className="page-shell">
        {error && <div className="error-text">{error}</div>}
      </div>
    );
  }

  const isCreator = user && String(group.creator) === String(user.id);

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to="/groups" className="back-link">
        ← All groups
      </Link>
      {error && <div className="error-text">{error}</div>}

      <div className="card fade-in" style={{ width: "100%", maxWidth: 600 }}>
        <h1 style={{ color: "var(--color-accent)", marginTop: 0 }}>{group.name}</h1>
        <p style={{ color: "var(--color-text-dim)" }}>
          Invite code: <strong>{group.code}</strong>{" "}
          <button className="btn-secondary" style={{ width: "auto", padding: "0.2rem 0.6rem" }} onClick={handleCopyCode}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </p>
        <p style={{ color: "var(--color-text-dim)" }}>
          Status: <strong>{group.started ? "Started" : "Waiting to start"}</strong>
        </p>

        <table className="squad-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Team</th>
              <th>Lineup</th>
            </tr>
          </thead>
          <tbody>
            {group.members.map((member, index) => {
              const isYou = user && member.userId && String(member.userId) === String(user.id);
              return (
                <tr key={index}>
                  <td>
                    {member.username} {member.isBot && "🤖"}
                  </td>
                  <td style={{ color: member.team?.colorHex || "var(--color-text-dim)" }}>
                    {member.team ? member.team.name : group.started ? "-" : "Waiting for team"}
                  </td>
                  <td>
                    {isYou && group.started ? (
                      <Link to={`/groups/${id}/squad`} style={{ color: "var(--color-accent)" }}>
                        {member.customized ? "Lineup set ✓" : "Set up your squad"}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {isCreator && !group.started && (
          <div style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <button className="btn-secondary" onClick={handleAddBot} disabled={busy || group.members.length >= 8}>
              Add bot
            </button>
            <button
              className="btn-primary"
              onClick={handleStart}
              disabled={busy || group.members.length < 2}
            >
              Start league
            </button>
          </div>
        )}

        {group.started && !group.fixturesGenerated && isCreator && (
          <div style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <label style={{ color: "var(--color-text-dim)" }}>
              <input
                type="radio"
                name="legs"
                checked={legs === 1}
                onChange={() => setLegs(1)}
              />{" "}
              Once
            </label>
            <label style={{ color: "var(--color-text-dim)" }}>
              <input
                type="radio"
                name="legs"
                checked={legs === 2}
                onChange={() => setLegs(2)}
              />{" "}
              Twice
            </label>
            <button className="btn-primary" onClick={handleGenerateFixtures} disabled={busy}>
              Generate fixtures
            </button>
          </div>
        )}

        {group.started && !group.fixturesGenerated && !isCreator && (
          <p style={{ color: "var(--color-text-dim)", marginTop: "1rem" }}>
            Waiting for the creator to generate fixtures.
          </p>
        )}

        {group.fixturesGenerated && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "1.5rem" }}>
            <Link to={`/groups/${id}/fixtures`} className="btn-primary" style={{ display: "block", textDecoration: "none", textAlign: "center" }}>
              View fixtures
            </Link>
            <Link to={`/groups/${id}/standings`} className="btn-secondary" style={{ display: "block", textDecoration: "none", textAlign: "center" }}>
              View standings
            </Link>
            <Link to={`/groups/${id}/playoffs`} className="btn-secondary" style={{ display: "block", textDecoration: "none", textAlign: "center" }}>
              Playoffs
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default GroupDetail;
