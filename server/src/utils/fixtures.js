function generateRoundRobin(memberIds, legs = 1) {
  const fixtures = [];

  for (let i = 0; i < memberIds.length; i++) {
    for (let j = i + 1; j < memberIds.length; j++) {
      fixtures.push({ round: 1, homeMemberId: memberIds[i], awayMemberId: memberIds[j] });
      if (legs === 2) {
        fixtures.push({ round: 2, homeMemberId: memberIds[j], awayMemberId: memberIds[i] });
      }
    }
  }

  return fixtures;
}

module.exports = { generateRoundRobin };
