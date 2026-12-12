import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createGroup, fetchMyGroups, joinGroup } from "../api/groups.js";

function Groups() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function loadGroups() {
    fetchMyGroups()
      .then(setGroups)
      .catch((err) => setError(err.message));
  }

  useEffect(loadGroups, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const group = await createGroup(groupName);
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const group = await joinGroup(joinCode);
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1.5rem" }}>
      <Link to="/" className="back-link">
        ← Home
      </Link>
      <h1 style={{ color: "var(--color-accent)" }}>Groups</h1>

      {error && <div className="error-text">{error}</div>}

      <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
        <form className="card fade-in" style={{ width: 300 }} onSubmit={handleCreate}>
          <h3 style={{ marginTop: 0 }}>Create a group</h3>
          <div className="form-field">
            <label htmlFor="groupName">Group name</label>
            <input
              id="groupName"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              minLength={3}
              maxLength={40}
              required
            />
          </div>
          <button className="btn-primary" type="submit" disabled={submitting}>
            Create
          </button>
        </form>

        <form className="card fade-in" style={{ width: 300 }} onSubmit={handleJoin}>
          <h3 style={{ marginTop: 0 }}>Join with a code</h3>
          <div className="form-field">
            <label htmlFor="joinCode">Invite code</label>
            <input
              id="joinCode"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={6}
              required
            />
          </div>
          <button className="btn-primary" type="submit" disabled={submitting}>
            Join
          </button>
        </form>
      </div>

      <div style={{ width: "100%", maxWidth: 620 }}>
        <h3>Your groups</h3>
        {groups.length === 0 && (
          <p style={{ color: "var(--color-text-dim)" }}>No groups yet - create one or join with a code.</p>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {groups.map((group) => (
            <Link
              key={group.id}
              to={`/groups/${group.id}`}
              className="team-card"
              style={{ "--team-color": "var(--color-accent)" }}
            >
              <strong>{group.name}</strong>
              <div style={{ color: "var(--color-text-dim)", fontSize: "0.85rem" }}>
                Code: {group.code} · {group.memberCount} member(s) ·{" "}
                {group.started ? "Started" : "Waiting to start"}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Groups;
