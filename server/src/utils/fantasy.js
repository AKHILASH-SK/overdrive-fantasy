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

module.exports = { defaultFantasyPick, BUDGET, SQUAD_SIZE };
