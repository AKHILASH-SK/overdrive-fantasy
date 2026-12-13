const BUDGET = 100;
const SQUAD_SIZE = 11;

function defaultFantasyPick(pool) {
  // Greedy by skill-per-credit so the budget reliably stretches to 11
  // picks, rather than greedily taking the highest-skill players and
  // potentially running out of budget before reaching 11.
  const byValue = [...pool].sort(
    (a, b) => b.effectiveSkill / b.price - a.effectiveSkill / a.price
  );

  const picked = [];
  let total = 0;

  for (const player of byValue) {
    if (picked.length >= SQUAD_SIZE) break;
    if (total + player.price <= BUDGET) {
      picked.push(player);
      total += player.price;
    }
  }

  const bySkillDesc = [...picked].sort((a, b) => b.effectiveSkill - a.effectiveSkill);

  return {
    players: picked.map((p) => p.id),
    captain: bySkillDesc[0]?.id,
    viceCaptain: bySkillDesc[1]?.id,
  };
}

function calculateFantasyTotal(pick, pointsByPlayerId) {
  return pick.players.reduce((total, playerId) => {
    const base = pointsByPlayerId[String(playerId)] || 0;
    const id = String(playerId);
    if (id === String(pick.captain)) {
      return total + base * 2;
    }
    if (id === String(pick.viceCaptain)) {
      return total + base * 1.5;
    }
    return total + base;
  }, 0);
}

module.exports = { defaultFantasyPick, calculateFantasyTotal, BUDGET, SQUAD_SIZE };
