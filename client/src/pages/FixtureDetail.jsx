import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { acceptCoinContest, fetchFixture, playFixture } from "../api/fixtures.js";

function FixtureDetail() {
  const { id: groupId, fixtureId } = useParams();
  const { refreshUser } = useAuth();
  const [fixture, setFixture] = useState(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);
  const [animateCommentary, setAnimateCommentary] = useState(false);
  const [stake, setStake] = useState("");
  const [contestBusy, setContestBusy] = useState(false);
  const intervalRef = useRef(null);

  async function load(animate = false) {
    const data = await fetchFixture(groupId, fixtureId);
    setFixture(data);
    setRevealedCount(animate ? 0 : data.played ? data.commentary.length : 0);
    setAnimateCommentary(animate && data.played);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [groupId, fixtureId]);

  useEffect(() => {
    if (animateCommentary && fixture?.played && fixture.commentary?.length) {
      intervalRef.current = setInterval(() => {
        setRevealedCount((count) => {
          if (count >= fixture.commentary.length) {
            clearInterval(intervalRef.current);
            return count;
          }
          return count + 1;
        });
      }, 200);
    }
    return () => clearInterval(intervalRef.current);
  }, [animateCommentary, fixture?.played, fixture?.commentary]);

  useEffect(() => {
    if (animateCommentary && revealedCount >= (fixture?.commentary?.length || 0)) {
      clearInterval(intervalRef.current);
      setAnimateCommentary(false);
    }
  }, [animateCommentary, revealedCount, fixture?.commentary]);

  async function handlePlay() {
    setError("");
    setPlaying(true);
    try {
      await playFixture(groupId, fixtureId);
      await load(true);
      await refreshUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setPlaying(false);
    }
  }

  async function handleAcceptContest() {
    setError("");
    setContestBusy(true);
    try {
      const selectedStake = fixture.coinContest.stake ?? Number(stake);
      await acceptCoinContest(groupId, fixtureId, selectedStake);
      await load();
      await refreshUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setContestBusy(false);
    }
  }

  function skipToResult() {
    clearInterval(intervalRef.current);
    setAnimateCommentary(false);
    setRevealedCount(fixture.commentary.length);
  }

  if (!fixture) {
    return (
      <div className="page-shell">
        {error && <div className="error-text">{error}</div>}
      </div>
    );
  }

  const homeStats = fixture.playerStats?.filter((s) => s.side === "home") || [];
  const awayStats = fixture.playerStats?.filter((s) => s.side === "away") || [];

  function statFor(playerId) {
    return fixture.playerStats?.find((s) => String(s.player) === String(playerId));
  }

  function nameFor(playerId) {
    return statFor(playerId)?.name || playerId;
  }

  function fantasyPickList(pick) {
    if (!pick) return <p style={{ color: "var(--color-text-dim)" }}>No pick recorded.</p>;
    return (
      <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
        {pick.players.map((id) => {
          const base = statFor(id)?.fantasyPoints || 0;
          const isCaptain = id === pick.captain;
          const isViceCaptain = id === pick.viceCaptain;
          const multiplier = isCaptain ? 2 : isViceCaptain ? 1.5 : 1;
          return (
            <li key={id}>
              {nameFor(id)}
              {isCaptain && " (C)"}
              {isViceCaptain && " (VC)"} — {base * multiplier} pts
            </li>
          );
        })}
      </ul>
    );
  }

  function statsTable(stats) {
    return (
      <div className="table-scroll">
        <table className="squad-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
              <th>O</th>
              <th>RC</th>
              <th>W</th>
              <th>Ct</th>
              <th>RO</th>
              <th>St</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.player}>
                <td>{s.name}</td>
                <td>{s.runs}</td>
                <td>{s.balls}</td>
                <td>{s.fours}</td>
                <td>{s.sixes}</td>
                <td>{s.oversBowled}</td>
                <td>{s.runsConceded}</td>
                <td>{s.wickets}</td>
                <td>{s.catches}</td>
                <td>{s.runOuts}</td>
                <td>{s.stumpings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="page-shell" style={{ flexDirection: "column", gap: "1rem" }}>
      <Link to={`/groups/${groupId}/fixtures`} className="back-link">
        ← All fixtures
      </Link>
      {error && <div className="error-text">{error}</div>}

      <div className="card fade-in" style={{ width: "100%", maxWidth: 700 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ color: fixture.home?.team?.colorHex }}>
            {fixture.home?.team?.name} <span style={{ color: "var(--color-text-dim)" }}>({fixture.home?.username})</span>
          </span>
          <span style={{ color: "var(--color-text-dim)" }}>vs</span>
          <span style={{ color: fixture.away?.team?.colorHex }}>
            {fixture.away?.team?.name} <span style={{ color: "var(--color-text-dim)" }}>({fixture.away?.username})</span>
          </span>
        </div>

        {!fixture.played && (
          <div style={{ marginTop: "1.5rem", textAlign: "center" }}>
            {fixture.isFixtureManager && fixture.coinContest?.available && (
              <section className="contest-panel">
                <h3 style={{ marginTop: 0 }}>Fantasy duel coin contest</h3>
                {!fixture.coinContest.escrowed ? (
                  <>
                    <p style={{ color: "var(--color-text-dim)" }}>
                      Both managers must accept the same stake. Each can stake 1–100 coins.
                    </p>
                    {fixture.coinContest.stake != null && (
                      <p>
                        Stake selected: <strong>{fixture.coinContest.stake} coins each</strong>
                        {" · "}
                        {fixture.coinContest.opponentAccepted ? "Opponent accepted" : "Waiting for opponent"}
                      </p>
                    )}
                    {!fixture.coinContest.yourAccepted && (
                      <div className="contest-actions">
                        {fixture.coinContest.stake == null && (
                          <label>
                            Stake
                            <input
                              type="number"
                              min="1"
                              max="100"
                              step="1"
                              value={stake}
                              onChange={(event) => setStake(event.target.value)}
                            />
                          </label>
                        )}
                        <button
                          className="btn-primary"
                          onClick={handleAcceptContest}
                          disabled={contestBusy || (fixture.coinContest.stake == null && (!Number.isInteger(Number(stake)) || Number(stake) < 1 || Number(stake) > 100))}
                        >
                          {contestBusy
                            ? "Accepting..."
                            : `Accept ${fixture.coinContest.stake ?? (stake || "stake")}-coin stake`}
                        </button>
                      </div>
                    )}
                    {fixture.coinContest.yourAccepted && (
                      <p style={{ color: "var(--color-accent)" }}>
                        Your {fixture.coinContest.stake}-coin stake is locked in. Waiting for the other manager.
                      </p>
                    )}
                  </>
                ) : (
                  <p style={{ color: "var(--color-accent)" }}>
                    Contest active: {fixture.coinContest.stake} coins each ({fixture.coinContest.stake * 2}-coin pot).
                  </p>
                )}
              </section>
            )}
            {fixture.isFixtureManager && (
              <Link
                to={`/groups/${groupId}/fixtures/${fixtureId}/fantasy`}
                className="btn-secondary"
                style={{ display: "inline-block", marginBottom: "1rem", textDecoration: "none" }}
              >
                {fixture.yourFantasyPick ? "Edit your fantasy team" : "Set your fantasy team"}
              </Link>
            )}
            <div>
              {fixture.canPlay ? (
                <button className="btn-primary" onClick={handlePlay} disabled={playing}>
                  {playing ? "Playing..." : "Play match"}
                </button>
              ) : (
                <p style={{ color: "var(--color-text-dim)" }}>
                  {!fixture.fantasyReady?.home || !fixture.fantasyReady?.away
                    ? "Waiting for both managers to submit their fantasy picks."
                    : "Waiting for one of the two managers (or the creator) to play this match."}
                </p>
              )}
            </div>
          </div>
        )}

        {fixture.played && (
          <>
            <div
              className="card"
              style={{
                maxHeight: 220,
                overflowY: "auto",
                background: "var(--color-bg)",
                animation: "none",
                fontSize: "0.9rem",
              }}
            >
              {fixture.commentary.slice(0, revealedCount).map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>

            {revealedCount < fixture.commentary.length && (
              <button className="btn-secondary" style={{ marginTop: "0.75rem" }} onClick={skipToResult}>
                Skip to result
              </button>
            )}

            {revealedCount >= fixture.commentary.length && (
              <>
                <h2 style={{ color: "var(--color-accent)", textAlign: "center", marginTop: "1.5rem" }}>
                  {fixture.result.homeRuns}/{fixture.result.homeWickets} — {fixture.result.awayRuns}/
                  {fixture.result.awayWickets}
                </h2>
                <p style={{ textAlign: "center", color: "var(--color-text-dim)" }}>
                  {fixture.result.winner === "tie"
                    ? "Match tied"
                    : fixture.result.winner === "home"
                    ? `${fixture.home?.team?.name} won`
                    : `${fixture.away?.team?.name} won`}
                </p>
                {fixture.coinContest?.settled && (
                  <p className="contest-settlement" role="status">
                    {fixture.coinContest.outcome === "tie"
                      ? `Coin contest tied — ${fixture.coinContest.payout} coins refunded to each manager.`
                      : `${fixture.coinContest.outcome === "home" ? fixture.home?.username : fixture.away?.username} won the coin contest and received ${fixture.coinContest.payout} coins.`}
                  </p>
                )}

                <h3 style={{ marginTop: "1.5rem" }}>{fixture.home?.team?.name}</h3>
                {statsTable(homeStats)}
                <h3 style={{ marginTop: "1.5rem" }}>{fixture.away?.team?.name}</h3>
                {statsTable(awayStats)}

                <h2 style={{ color: "var(--color-accent)", textAlign: "center", marginTop: "1.5rem" }}>
                  {fixture.fantasyPicks?.home?.total ?? 0} — {fixture.fantasyPicks?.away?.total ?? 0}
                </h2>
                <p style={{ textAlign: "center", color: "var(--color-text-dim)" }}>
                  Fantasy duel:{" "}
                  {fixture.fantasyWinner === "tie"
                    ? "tied"
                    : fixture.fantasyWinner === "home"
                    ? `${fixture.home?.username} won`
                    : `${fixture.away?.username} won`}
                </p>
                <p style={{ textAlign: "center", color: "var(--color-text-dim)" }}>
                  Team result points: {fixture.teamResultPoints?.home}-{fixture.teamResultPoints?.away}
                  {" · "}
                  Fantasy duel points: {fixture.fantasyDuelPoints?.home}-{fixture.fantasyDuelPoints?.away}
                </p>

                <h3 style={{ marginTop: "1.5rem" }}>Fantasy teams</h3>
                <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
                  <div>
                    <strong>
                      {fixture.home?.username} — {fixture.fantasyPicks?.home?.total ?? 0} pts
                    </strong>
                    {fantasyPickList(fixture.fantasyPicks?.home)}
                  </div>
                  <div>
                    <strong>
                      {fixture.away?.username} — {fixture.fantasyPicks?.away?.total ?? 0} pts
                    </strong>
                    {fantasyPickList(fixture.fantasyPicks?.away)}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default FixtureDetail;
