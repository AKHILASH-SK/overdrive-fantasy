const test = require("node:test");
const assert = require("node:assert/strict");
const { simulateMatch } = require("../src/utils/matchSimulator");
const { calculatePlayerPoints, POINTS } = require("../src/config/fantasyScoring");
const {
  defaultFantasyPick,
  calculateFantasyTotal,
  BUDGET,
  SQUAD_SIZE,
} = require("../src/utils/fantasy");
const { generateRoundRobin } = require("../src/utils/fixtures");
const { defaultXI, effectiveSkill } = require("../src/utils/squad");
const {
  buildTeamStandings,
  knockoutWinner,
  knockoutWinnerSeed,
} = require("../src/utils/playoffs");

function emptyStat(overrides = {}) {
  return {
    runs: 0,
    fours: 0,
    sixes: 0,
    out: false,
    wickets: 0,
    maidens: 0,
    catches: 0,
    stumpings: 0,
    runOuts: 0,
    ...overrides,
  };
}

test("match simulator returns consistent team and player results", () => {
  const homeXI = Array.from({ length: 11 }, (_, i) => ({
    id: `home-${i}`,
    name: `Home ${i}`,
    role: i === 0 ? "wicketkeeper" : "bowler",
    effectiveSkill: 80,
    form: 70,
  }));
  const awayXI = Array.from({ length: 11 }, (_, i) => ({
    id: `away-${i}`,
    name: `Away ${i}`,
    role: i === 0 ? "wicketkeeper" : "bowler",
    effectiveSkill: 75,
    form: 65,
  }));
  const originalRandom = Math.random;
  Math.random = () => 0;
  try {
    const match = simulateMatch(homeXI, awayXI, "Home", "Away");
    assert.equal(match.result.homeRuns, 0);
    assert.equal(match.result.awayRuns, 0);
    assert.equal(match.result.winner, "tie");
    assert.equal(match.playerStats.length, 22);
    assert.ok(match.commentary[0].startsWith("Pitch report:"));
  } finally {
    Math.random = originalRandom;
  }
});

test("fantasy scoring includes batting, milestones, duck, and fielding", () => {
  assert.equal(
    calculatePlayerPoints(emptyStat({
      runs: 50,
      fours: 5,
      sixes: 1,
      wickets: 2,
      maidens: 1,
      catches: 1,
      stumpings: 1,
      runOuts: 1,
    })),
    50 + 5 * POINTS.FOUR_BONUS + POINTS.SIX_BONUS + POINTS.FIFTY +
      2 * POINTS.WICKET + POINTS.MAIDEN + POINTS.CATCH +
      POINTS.STUMPING + POINTS.RUN_OUT
  );
  assert.equal(calculatePlayerPoints(emptyStat({ out: true })), POINTS.DUCK);
  assert.equal(calculatePlayerPoints(emptyStat()), 0);
  assert.equal(calculatePlayerPoints(emptyStat({ runs: 100 })), 100 + POINTS.HUNDRED);
});

test("fantasy total applies captain and vice-captain multipliers", () => {
  assert.equal(
    calculateFantasyTotal(
      { players: ["a", "b", "c"], captain: "a", viceCaptain: "b" },
      { a: 10, b: 10, c: 10 }
    ),
    45
  );
});

test("default fantasy pick respects XI size and credit budget", () => {
  const pool = Array.from({ length: 22 }, (_, i) => ({
    id: `p${i}`,
    effectiveSkill: 60 + i,
    price: 8,
  }));
  const pick = defaultFantasyPick(pool);
  assert.equal(pick.players.length, SQUAD_SIZE);
  assert.ok(pick.players.reduce((sum, id) => sum + pool.find((p) => p.id === id).price, 0) <= BUDGET);
  assert.notEqual(pick.captain, pick.viceCaptain);
});

test("round robin generates each pair once or twice with reversed second leg", () => {
  const oneLeg = generateRoundRobin(["a", "b", "c"]);
  assert.equal(oneLeg.length, 3);
  assert.ok(oneLeg.every((fixture) => fixture.round === 1));
  const twoLegs = generateRoundRobin(["a", "b", "c"], 2);
  assert.equal(twoLegs.length, 6);
  assert.ok(twoLegs.some((fixture) =>
    fixture.round === 2 && fixture.homeMemberId === "b" && fixture.awayMemberId === "a"
  ));
});

test("default XI includes the best keeper when needed", () => {
  const players = Array.from({ length: 12 }, (_, i) => ({
    _id: `p${i}`,
    skillRating: 99 - i,
    role: i === 11 ? "wicketkeeper" : "batter",
  }));
  const xi = defaultXI(players);
  assert.equal(xi.length, 11);
  assert.ok(xi.includes("p11"));
  assert.equal(effectiveSkill({ _id: "p", skillRating: 97 }, [{ player: "p", points: 10 }]), 99);
});

test("playoff standings use points, run difference, and runs scored; ignore unplayed fixtures", () => {
  const rows = buildTeamStandings(
    ["a", "b", "c", "d"],
    [
      {
        homeMemberId: "a",
        awayMemberId: "b",
        played: true,
        teamResultPoints: { home: 2, away: 0 },
        result: { homeRuns: 100, awayRuns: 80 },
      },
      {
        homeMemberId: "c",
        awayMemberId: "d",
        played: true,
        teamResultPoints: { home: 2, away: 0 },
        result: { homeRuns: 90, awayRuns: 80 },
      },
      {
        homeMemberId: "a",
        awayMemberId: "c",
        played: false,
        teamResultPoints: { home: 0, away: 0 },
        result: { homeRuns: 999, awayRuns: 0 },
      },
    ]
  );
  assert.deepEqual(rows.map((row) => row.memberId), ["a", "c", "d", "b"]);
});

test("playoff tie-break advances the higher seed and winner seed follows actual winner", () => {
  const tied = {
    homeMemberId: "seed-2",
    awayMemberId: "seed-3",
    homeSeed: 2,
    awaySeed: 3,
    result: { winner: "tie" },
  };
  assert.equal(knockoutWinner(tied), "seed-2");
  assert.equal(knockoutWinnerSeed(tied), 2);

  const upset = {
    homeMemberId: "seed-1",
    awayMemberId: "seed-4",
    homeSeed: 1,
    awaySeed: 4,
    result: { winner: "away" },
  };
  assert.equal(knockoutWinner(upset), "seed-4");
  assert.equal(knockoutWinnerSeed(upset), 4);
});
