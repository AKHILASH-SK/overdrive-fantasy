const PITCH_CONDITIONS = [
  { name: "Batting paradise", adjust: 0.06 },
  { name: "Balanced pitch", adjust: 0 },
  { name: "Bowler's delight", adjust: -0.06 },
];

const BATTER_DIST = { 0: 0.15, 1: 0.25, 2: 0.1, 3: 0.03, 4: 0.25, 6: 0.15, W: 0.07 };
const BOWLER_DIST = { 0: 0.45, 1: 0.25, 2: 0.05, 3: 0.01, 4: 0.05, 6: 0.01, W: 0.18 };
const OUTCOME_KEYS = ["0", "1", "2", "3", "4", "6", "W"];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function power(player) {
  const formFactor = 0.7 + (player.form / 100) * 0.3;
  return player.effectiveSkill * formFactor;
}

function pickOutcome(batter, bowler, pitchAdjust) {
  const batPower = power(batter);
  const bowlPower = power(bowler);
  const r = clamp(batPower / (batPower + bowlPower) + pitchAdjust, 0.05, 0.95);

  const roll = Math.random();
  let cumulative = 0;
  for (const key of OUTCOME_KEYS) {
    const blended = BOWLER_DIST[key] * (1 - r) + BATTER_DIST[key] * r;
    cumulative += blended;
    if (roll <= cumulative) {
      return key;
    }
  }
  return "0";
}

function makeStatLine(player, side) {
  return {
    player: player.id,
    name: player.name,
    side,
    runs: 0,
    balls: 0,
    out: false,
    fours: 0,
    sixes: 0,
    wickets: 0,
    catches: 0,
    runOuts: 0,
    stumpings: 0,
    oversBowled: 0,
    runsConceded: 0,
    maidens: 0,
  };
}

function bowlingOrderFor(xi) {
  const bowlers = xi.filter((p) => p.role === "bowler" || p.role === "all-rounder");
  return bowlers.length > 0 ? bowlers : xi;
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function resolveDismissal(batter, bowler, bowlingXI, stats) {
  const roll = Math.random();
  const keeper = bowlingXI.find((p) => p.role === "wicketkeeper");

  if (roll < 0.4) {
    stats[bowler.id].wickets += 1;
    return `is bowled by ${bowler.name}`;
  }
  if (roll < 0.85) {
    const fielder = randomFrom(bowlingXI);
    stats[bowler.id].wickets += 1;
    stats[fielder.id].catches += 1;
    return `is caught by ${fielder.name} off ${bowler.name}`;
  }
  if (roll < 0.95) {
    const fielder = randomFrom(bowlingXI);
    stats[fielder.id].runOuts += 1;
    return `is run out (${fielder.name})`;
  }
  if (keeper) {
    stats[keeper.id].stumpings += 1;
    stats[bowler.id].wickets += 1;
    return `is stumped by ${keeper.name} off ${bowler.name}`;
  }
  stats[bowler.id].wickets += 1;
  return `is bowled by ${bowler.name}`;
}

function simulateInnings(battingXI, bowlingXI, pitchAdjust, label, commentary, stats) {
  const bowlingOrder = bowlingOrderFor(bowlingXI);
  let strikerIdx = 0;
  let nonStrikerIdx = 1;
  let nextBatterIdx = 2;
  let totalRuns = 0;
  let wickets = 0;

  commentary.push(`--- ${label} innings: ${battingXI[0]._teamName} batting ---`);

  oversLoop: for (let over = 0; over < 10; over++) {
    const bowler = bowlingOrder[over % bowlingOrder.length];
    let overRuns = 0;
    let ballsBowled = 0;

    for (let ball = 0; ball < 6; ball++) {
      if (wickets >= 10) break oversLoop;

      const batter = battingXI[strikerIdx];
      ballsBowled += 1;
      const outcome = pickOutcome(batter, bowler, pitchAdjust);
      const label6 = `${over + 1}.${ball + 1}`;

      if (outcome === "W") {
        wickets += 1;
        const text = resolveDismissal(batter, bowler, bowlingXI, stats);
        stats[batter.id].balls += 1;
        stats[batter.id].out = true;
        commentary.push(`${label6}: ${batter.name} ${text}. ${totalRuns}/${wickets}`);
        if (nextBatterIdx < battingXI.length) {
          strikerIdx = nextBatterIdx;
          nextBatterIdx += 1;
        } else {
          break;
        }
      } else {
        const runs = Number(outcome);
        totalRuns += runs;
        overRuns += runs;
        stats[batter.id].runs += runs;
        stats[batter.id].balls += 1;
        if (runs === 4) stats[batter.id].fours += 1;
        if (runs === 6) stats[batter.id].sixes += 1;

        const text =
          runs === 0
            ? "defends"
            : runs === 4
            ? "smashes a FOUR"
            : runs === 6
            ? "launches a SIX"
            : `takes ${runs}`;
        commentary.push(`${label6}: ${batter.name} ${text} off ${bowler.name}. ${totalRuns}/${wickets}`);

        if (runs % 2 === 1) {
          [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
        }
      }
    }

    stats[bowler.id].oversBowled += ballsBowled / 6;
    stats[bowler.id].runsConceded += overRuns;
    if (ballsBowled === 6 && overRuns === 0) stats[bowler.id].maidens += 1;

    if (wickets >= 10) break;
    [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
  }

  return { runs: totalRuns, wickets };
}

function simulateMatch(homeXI, awayXI, homeTeamName, awayTeamName) {
  const pitch = randomFrom(PITCH_CONDITIONS);
  const commentary = [`Pitch report: ${pitch.name}`];
  const stats = {};

  const taggedHome = homeXI.map((p) => ({ ...p, _teamName: homeTeamName }));
  const taggedAway = awayXI.map((p) => ({ ...p, _teamName: awayTeamName }));

  [...taggedHome, ...taggedAway].forEach((player, index) => {
    stats[player.id] = makeStatLine(player, index < taggedHome.length ? "home" : "away");
  });

  const home = simulateInnings(taggedHome, taggedAway, pitch.adjust, "Home", commentary, stats);
  const away = simulateInnings(taggedAway, taggedHome, pitch.adjust, "Away", commentary, stats);

  let winner = "tie";
  if (home.runs > away.runs) winner = "home";
  else if (away.runs > home.runs) winner = "away";

  commentary.push(
    winner === "tie"
      ? `Match tied! Both sides finished on ${home.runs}.`
      : `${winner === "home" ? homeTeamName : awayTeamName} won the match.`
  );

  return {
    pitch: pitch.name,
    commentary,
    result: {
      homeRuns: home.runs,
      homeWickets: home.wickets,
      awayRuns: away.runs,
      awayWickets: away.wickets,
      winner,
    },
    playerStats: Object.values(stats),
  };
}

module.exports = { simulateMatch };
