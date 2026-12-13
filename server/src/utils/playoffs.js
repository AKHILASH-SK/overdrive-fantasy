function buildTeamStandings(memberIds, fixtures) {
  const rows = memberIds.map((memberId) => ({
    memberId: String(memberId),
    teamPoints: 0,
    runsFor: 0,
    runsAgainst: 0,
  }));
  const rowsByMember = new Map(rows.map((row) => [row.memberId, row]));

  fixtures.filter((fixture) => fixture.played).forEach((fixture) => {
    const home = rowsByMember.get(String(fixture.homeMemberId));
    const away = rowsByMember.get(String(fixture.awayMemberId));
    if (!home || !away) return;
    home.teamPoints += fixture.teamResultPoints?.home || 0;
    away.teamPoints += fixture.teamResultPoints?.away || 0;
    home.runsFor += fixture.result?.homeRuns || 0;
    home.runsAgainst += fixture.result?.awayRuns || 0;
    away.runsFor += fixture.result?.awayRuns || 0;
    away.runsAgainst += fixture.result?.homeRuns || 0;
  });

  rows.sort(compareTeamStandings);
  return rows;
}

function compareTeamStandings(a, b) {
  return (
    b.teamPoints - a.teamPoints ||
    (b.runsFor - b.runsAgainst) - (a.runsFor - a.runsAgainst) ||
    b.runsFor - a.runsFor ||
    a.memberId.localeCompare(b.memberId)
  );
}

function knockoutWinner(fixture) {
  if (fixture.playoffWinnerMemberId) return String(fixture.playoffWinnerMemberId);
  if (fixture.result?.winner === "home") return String(fixture.homeMemberId);
  if (fixture.result?.winner === "away") return String(fixture.awayMemberId);
  return fixture.homeSeed <= fixture.awaySeed
    ? String(fixture.homeMemberId)
    : String(fixture.awayMemberId);
}

function knockoutWinnerSeed(fixture) {
  const winner = knockoutWinner(fixture);
  return winner === String(fixture.homeMemberId)
    ? fixture.homeSeed
    : fixture.awaySeed;
}

module.exports = {
  buildTeamStandings,
  compareTeamStandings,
  knockoutWinner,
  knockoutWinnerSeed,
};
