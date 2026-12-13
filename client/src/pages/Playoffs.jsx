import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchGroup, fetchPlayoffs, startPlayoffs } from "../api/groups.js";

function Playoffs() {
  const { id: groupId } = useParams();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [playoffs, setPlayoffs] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [groupData, playoffData] = await Promise.all([
      fetchGroup(groupId),
      fetchPlayoffs(groupId),
    ]);
    setGroup(groupData);
    setPlayoffs(playoffData);
  }, [groupId]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

  async function handleStart() {
    setError("");
    setBusy(true);
    try {
      await startPlayoffs(groupId);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!playoffs || !group) {
    return (
      <div className="page-shell">
        {error ? <div className="error-text">{error}</div> : <p>Loading playoffs...</p>}
      </div>
    );
  }

  const isCreator = user && String(group.creator) === String(user.id);
  const stageTitle = (stage) => stage === "final" ? "Final" : "Semifinal";
  const managerTeam = (member) =>
    `${member?.username || "TBD"}${member?.team?.name ? ` · ${member.team.name}` : ""}${member?.isBot ? " 🤖" : ""}`;

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}`} className="back-link">← Back to group</Link>
      <h1 style={{ color: "var(--color-accent)" }}>{group.name} playoffs</h1>
      {error && <div className="error-text">{error}</div>}

      {!playoffs.eligible && (
        <section className="card playoff-card">
          <h2 style={{ marginTop: 0 }}>Qualification pending</h2>
          <p style={{ color: "var(--color-text-dim)" }}>{playoffs.reason}</p>
        </section>
      )}

      {playoffs.eligible && (
        <section className="card playoff-card">
          <h2 style={{ color: "var(--color-accent)", marginTop: 0 }}>Qualified teams</h2>
          <ol className="qualifier-list">
            {playoffs.qualifiers.map((qualifier) => (
              <li key={qualifier.memberId}>
                <strong>Seed {qualifier.seed}: {managerTeam(qualifier)}</strong>
                <span>{qualifier.teamPoints} team points · run difference {qualifier.runDifference}</span>
              </li>
            ))}
          </ol>
          {!playoffs.started && isCreator && (
            <button className="btn-primary" onClick={handleStart} disabled={busy}>
              {busy ? "Starting playoffs..." : "Start playoffs"}
            </button>
          )}
          {!playoffs.started && !isCreator && (
            <p style={{ color: "var(--color-text-dim)" }}>Waiting for the group creator to start playoffs.</p>
          )}
        </section>
      )}

      {playoffs.bracket.length > 0 && (
        <section className="card playoff-card">
          <h2 style={{ color: "var(--color-accent)", marginTop: 0 }}>Bracket</h2>
          <div className="playoff-matches">
            {playoffs.bracket.map((match) => (
              <article className="playoff-match" key={match.id}>
                <div className="playoff-match-heading">
                  <strong>{stageTitle(match.stage)}</strong>
                  <span>{match.played ? "Complete" : "Ready to play"}</span>
                </div>
                <p>{match.homeSeed}. {managerTeam(match.home)}</p>
                {match.played && (
                  <p className="playoff-score">
                    {match.result.homeRuns}/{match.result.homeWickets} — {match.result.awayRuns}/{match.result.awayWickets}
                  </p>
                )}
                <p>{match.awaySeed}. {managerTeam(match.away)}</p>
                {match.winner && <p className="playoff-winner">Advances: {managerTeam(match.winner)}</p>}
                <Link to={`/groups/${groupId}/fixtures/${match.id}`} className="btn-secondary playoff-link">
                  {match.played ? "View match" : "Open match"}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      {playoffs.champion && (
        <section className="card champion-card">
          <span>🏆 League champion</span>
          <strong>{managerTeam(playoffs.champion)}</strong>
        </section>
      )}
    </div>
  );
}

export default Playoffs;
