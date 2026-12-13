import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchStandings } from "../api/groups.js";

function Standings() {
  const { id: groupId } = useParams();
  const [standings, setStandings] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchStandings(groupId)
      .then(setStandings)
      .catch((err) => setError(err.message));
  }, [groupId]);

  function displayName(row) {
    return `${row.username || "Manager"}${row.team?.name ? ` · ${row.team.name}` : ""}${row.isBot ? " 🤖" : ""}`;
  }

  function table(title, rows, columns) {
    return (
      <section className="card standings-card">
        <h2 style={{ color: "var(--color-accent)", marginTop: 0 }}>{title}</h2>
        <div className="table-scroll">
          <table className="squad-table standings-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Manager · Team</th>
                {columns.map((column) => <th key={column.key}>{column.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.memberId}>
                  <td>{index + 1}</td>
                  <td>{displayName(row)}</td>
                  {columns.map((column) => <td key={column.key}>{column.value(row)}</td>)}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={columns.length + 2}>No group members yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}`} className="back-link">← Back to group</Link>
      <h1 style={{ color: "var(--color-accent)" }}>League standings</h1>
      {error && <div className="error-text">{error}</div>}
      {!standings && !error && <p style={{ color: "var(--color-text-dim)" }}>Loading standings...</p>}
      {standings && (
        <div className="standings-list">
          {table("Team table", standings.team, [
            { key: "record", label: "W-D-L", value: (row) => `${row.wins}-${row.draws}-${row.losses}` },
            { key: "points", label: "Points", value: (row) => row.teamPoints },
            { key: "runs", label: "Runs for / against", value: (row) => `${row.runsFor} / ${row.runsAgainst}` },
          ])}
          {table("Fantasy leaderboard", standings.fantasy, [
            { key: "record", label: "W-D-L", value: (row) => `${row.fantasyWins}-${row.fantasyDraws}-${row.fantasyLosses}` },
            { key: "points", label: "Points", value: (row) => row.fantasyPoints },
            { key: "score", label: "Fantasy score", value: (row) => row.fantasyScore },
          ])}
          {table("Overall standings", standings.overall, [
            { key: "team", label: "Team pts", value: (row) => row.teamPoints },
            { key: "fantasy", label: "Fantasy pts", value: (row) => row.fantasyPoints },
            { key: "overall", label: "Overall pts", value: (row) => row.overallPoints },
          ])}
        </div>
      )}
    </div>
  );
}

export default Standings;
