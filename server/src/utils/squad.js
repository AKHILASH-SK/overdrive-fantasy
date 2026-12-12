function defaultXI(players) {
  const bySkillDesc = [...players].sort((a, b) => b.skillRating - a.skillRating);
  const top11 = bySkillDesc.slice(0, 11);

  const hasKeeper = top11.some((player) => player.role === "wicketkeeper");
  if (!hasKeeper) {
    const bestKeeper = bySkillDesc.find((player) => player.role === "wicketkeeper");
    if (bestKeeper) {
      top11[top11.length - 1] = bestKeeper;
    }
  }

  return top11.map((player) => player._id);
}

function effectiveSkill(player, boosts) {
  const boost = boosts.find((b) => String(b.player) === String(player._id));
  const points = boost ? boost.points : 0;
  return Math.min(99, player.skillRating + points);
}

module.exports = { defaultXI, effectiveSkill };
