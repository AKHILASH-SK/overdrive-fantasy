import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchFixtures } from "../api/fixtures.js";

function Fixtures() {
  const { id: groupId } = useParams();
  const [fixtures, setFixtures] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchFixtures(groupId)
      .then(setFixtures)
      .catch((err) => setError(err.message));
  }, [groupId]);

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}`} className="back-link">
        ← Back to group
      </Link>
      <h1 style={{ color: "var(--color-accent)" }}>Fixtures</h1>
      {error && <div className="error-text">{error}</div>}

      <div style={{ width: "100%", maxWidth: 600, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {fixtures?.length === 0 && (
          <p style={{ color: "var(--color-text-dim)" }}>No fixtures yet.</p>
        )}
        {fixtures?.map((fixture) => (
          <Link
            key={fixture.id}
            to={`/groups/${groupId}/fixtures/${fixture.id}`}
            className="card fade-in"
            style={{ padding: "1rem 1.5rem", color: "inherit", textDecoration: "none" }}
          >
            {fixture.round === 2 && (
              <div style={{ color: "var(--color-text-dim)", fontSize: "0.75rem" }}>LEG 2</div>
            )}
            {(fixture.stage === "semifinal" || fixture.stage === "final") && (
              <div className="fixture-stage-badge">
                {fixture.stage === "semifinal" ? "Semifinal" : "Final"}
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: fixture.home?.team?.colorHex }}>
                {fixture.home?.team?.name} <span style={{ color: "var(--color-text-dim)" }}>({fixture.home?.username})</span>
              </span>
              <span style={{ color: "var(--color-text-dim)" }}>vs</span>
              <span style={{ color: fixture.away?.team?.colorHex }}>
                {fixture.away?.team?.name} <span style={{ color: "var(--color-text-dim)" }}>({fixture.away?.username})</span>
              </span>
            </div>
            <div style={{ textAlign: "center", marginTop: "0.5rem", color: "var(--color-text-dim)" }}>
              {fixture.played
                ? `FT: ${fixture.result.homeRuns}/${fixture.result.homeWickets} - ${fixture.result.awayRuns}/${fixture.result.awayWickets}`
                : "Not played"}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default Fixtures;
