const express = require("express");
const mongoose = require("mongoose");
const Group = require("../models/Group");
const Team = require("../models/Team");
const Player = require("../models/Player");
const Fixture = require("../models/Fixture");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const { defaultXI, effectiveSkill } = require("../utils/squad");
const { generateRoundRobin } = require("../utils/fixtures");
const { simulateMatch } = require("../utils/matchSimulator");
const { defaultFantasyPick, calculateFantasyTotal, BUDGET } = require("../utils/fantasy");
const { calculatePlayerPoints } = require("../config/fantasyScoring");
const {
  buildTeamStandings,
  knockoutWinner,
  knockoutWinnerSeed,
} = require("../utils/playoffs");

const router = express.Router();
router.use(requireAuth);

// Avoids visually ambiguous characters (O/0, I/1).
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

async function generateUniqueCode() {
  let code = randomCode();
  while (await Group.findOne({ code })) {
    code = randomCode();
  }
  return code;
}

function isMember(group, userId) {
  return group.members.some(
    (member) => member.user && String(member.user) === String(userId)
  );
}

function isCreator(group, userId) {
  return String(group.creator) === String(userId);
}

function findMemberIndex(group, userId) {
  return group.members.findIndex(
    (member) => member.user && String(member.user) === String(userId)
  );
}

async function resolveXIPlayers(member) {
  const players = await Player.find({ team: member.team });
  const byId = new Map(players.map((player) => [String(player._id), player]));
  const xiIds = member.customized
    ? member.playingXI.map(String)
    : defaultXI(players).map(String);

  return xiIds.map((id) => {
    const player = byId.get(id);
    return {
      id: String(player._id),
      name: player.name,
      role: player.role,
      form: player.form,
      price: player.price,
      effectiveSkill: effectiveSkill(player, member.boosts),
    };
  });
}

async function buildFantasyPool(homeMember, awayMember) {
  const [homeXI, awayXI] = await Promise.all([
    resolveXIPlayers(homeMember),
    resolveXIPlayers(awayMember),
  ]);
  const pool = [
    ...homeXI.map((player) => ({ ...player, side: "home" })),
    ...awayXI.map((player) => ({ ...player, side: "away" })),
  ];
  return { homeXI, awayXI, pool };
}

function fixtureParticipant(homeMember, awayMember, userId) {
  if (homeMember?.user && String(homeMember.user) === String(userId)) {
    return homeMember;
  }
  if (awayMember?.user && String(awayMember.user) === String(userId)) {
    return awayMember;
  }
  return null;
}

function pickSummary(pick) {
  if (!pick) return null;
  return {
    players: pick.players.map(String),
    captain: String(pick.captain),
    viceCaptain: String(pick.viceCaptain),
    total: pick.total ?? null,
  };
}

async function getTeamSeeds(group) {
  const leagueFixtures = await Fixture.find({
    group: group._id,
    $or: [{ stage: "league" }, { stage: { $exists: false } }],
  });
  const rows = buildTeamStandings(
    group.members.map((member) => member._id),
    leagueFixtures
  );
  return {
    rows,
    fixtureCount: leagueFixtures.length,
    playedCount: leagueFixtures.filter((fixture) => fixture.played).length,
  };
}

function contestSummary(fixture, userId, homeMember, awayMember) {
  const contest = fixture.coinContest;
  const homeUserId = homeMember?.user?._id || homeMember?.user;
  const awayUserId = awayMember?.user?._id || awayMember?.user;
  const side = String(homeUserId) === String(userId)
    ? "home"
    : String(awayUserId) === String(userId)
    ? "away"
    : null;
  return {
    stake: contest?.stake ?? null,
    homeAccepted: Boolean(contest?.homeAccepted),
    awayAccepted: Boolean(contest?.awayAccepted),
    yourAccepted: side ? Boolean(contest?.[`${side}Accepted`]) : false,
    opponentAccepted: side
      ? Boolean(contest?.[`${side === "home" ? "away" : "home"}Accepted`])
      : false,
    escrowed: Boolean(contest?.escrowed),
    settled: Boolean(contest?.settled),
    outcome: contest?.outcome || null,
    payout: contest?.payout || 0,
    available: Boolean(homeMember?.user && awayMember?.user),
  };
}

async function settleCoinContest(fixtureId, groupId, homeUserId, awayUserId) {
  const session = await mongoose.startSession();
  let settledFixture;
  try {
    await session.withTransaction(async () => {
      const fixture = await Fixture.findOne({ _id: fixtureId, group: groupId }).session(session);
      if (!fixture || !fixture.coinContest?.escrowed || fixture.coinContest.settled) return;
      const stake = fixture.coinContest.stake;
      const winner = fixture.fantasyWinner;
      if (winner === "tie") {
        await User.updateOne({ _id: homeUserId }, { $inc: { coins: stake } }, { session });
        await User.updateOne({ _id: awayUserId }, { $inc: { coins: stake } }, { session });
      } else {
        const winnerId = winner === "home" ? homeUserId : awayUserId;
        await User.updateOne({ _id: winnerId }, { $inc: { coins: stake * 2 } }, { session });
      }
      fixture.coinContest.settled = true;
      fixture.coinContest.outcome = winner;
      fixture.coinContest.payout = winner === "tie" ? stake : stake * 2;
      fixture.coinContest.settledAt = new Date();
      await fixture.save({ session });
      settledFixture = fixture;
    });
    return settledFixture;
  } finally {
    await session.endSession();
  }
}

router.post("/", async (req, res) => {
  try {
    const { name } = req.body;
    const trimmed = (name || "").trim();
    if (trimmed.length < 3 || trimmed.length > 40) {
      return res
        .status(400)
        .json({ error: "Group name must be 3-40 characters" });
    }

    const code = await generateUniqueCode();
    const group = await Group.create({
      name: trimmed,
      code,
      creator: req.userId,
      members: [{ user: req.userId }],
    });

    res.status(201).json({ id: group._id, name: group.name, code: group.code });
  } catch (error) {
    res.status(500).json({ error: "Could not create group" });
  }
});

router.post("/join", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: "Enter an invite code" });
    }

    const group = await Group.findOne({ code: code.toUpperCase().trim() });
    if (!group) {
      return res.status(404).json({ error: "No group with that code" });
    }
    if (group.started) {
      return res.status(409).json({ error: "This league has already started" });
    }
    if (isMember(group, req.userId)) {
      return res.status(409).json({ error: "You're already in this group" });
    }
    if (group.members.length >= 8) {
      return res.status(409).json({ error: "This group is full" });
    }

    group.members.push({ user: req.userId });
    await group.save();

    res.status(201).json({ id: group._id, name: group.name, code: group.code });
  } catch (error) {
    res.status(500).json({ error: "Could not join group" });
  }
});

router.post("/:id/bots", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isCreator(group, req.userId)) {
      return res.status(403).json({ error: "Only the creator can add bots" });
    }
    if (group.started) {
      return res.status(409).json({ error: "This league has already started" });
    }
    if (group.members.length >= 8) {
      return res.status(409).json({ error: "This group is full" });
    }

    const botNumber = group.members.filter((member) => member.isBot).length + 1;
    group.members.push({ isBot: true, botName: `Bot ${botNumber}` });
    await group.save();

    res.status(201).json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not add bot" });
  }
});

router.get("/mine", async (req, res) => {
  try {
    const groups = await Group.find({
      $or: [{ creator: req.userId }, { "members.user": req.userId }],
    }).sort({ createdAt: -1 });

    res.json(
      groups.map((group) => ({
        id: group._id,
        name: group.name,
        code: group.code,
        started: group.started,
        memberCount: group.members.length,
        creator: group.creator,
      }))
    );
  } catch (error) {
    res.status(500).json({ error: "Could not load your groups" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
      return res.status(403).json({ error: "You're not a member of this group" });
    }

    await group.populate([
      { path: "members.user", select: "username" },
      { path: "members.team", select: "name shortCode colorHex" },
    ]);

    res.json({
      id: group._id,
      name: group.name,
      code: group.code,
      started: group.started,
      fixturesGenerated: group.fixturesGenerated,
      creator: group.creator,
      members: group.members.map((member) => ({
        userId: member.user?._id || null,
        username: member.isBot ? member.botName : member.user?.username,
        isBot: member.isBot,
        customized: member.customized,
        team: member.team
          ? {
              id: member.team._id,
              name: member.team.name,
              shortCode: member.team.shortCode,
              colorHex: member.team.colorHex,
            }
          : null,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load group" });
  }
});

router.get("/:id/squad", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!group.started) {
      return res.status(400).json({ error: "The league hasn't started yet" });
    }

    const memberIndex = findMemberIndex(group, req.userId);
    if (memberIndex === -1) {
      return res.status(403).json({ error: "You're not a playing member of this group" });
    }

    const member = group.members[memberIndex];
    const team = await Team.findById(member.team);
    const players = await Player.find({ team: member.team }).sort({
      role: 1,
      skillRating: -1,
    });

    const playingXI = member.customized
      ? member.playingXI.map(String)
      : defaultXI(players).map(String);
    const pointsUsed = member.boosts.reduce((sum, b) => sum + b.points, 0);

    res.json({
      team: { id: team._id, name: team.name, shortCode: team.shortCode, colorHex: team.colorHex },
      customized: member.customized,
      trainingPointsUsed: pointsUsed,
      trainingPointsRemaining: 100 - pointsUsed,
      playingXI,
      players: players.map((player) => ({
        id: player._id,
        name: player.name,
        role: player.role,
        skillRating: player.skillRating,
        boost:
          (member.boosts.find((b) => String(b.player) === String(player._id)) || {})
            .points || 0,
        effectiveSkill: effectiveSkill(player, member.boosts),
        price: player.price,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load squad" });
  }
});

router.post("/:id/squad", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!group.started) {
      return res.status(400).json({ error: "The league hasn't started yet" });
    }

    const memberIndex = findMemberIndex(group, req.userId);
    if (memberIndex === -1) {
      return res.status(403).json({ error: "You're not a playing member of this group" });
    }

    const member = group.members[memberIndex];
    const squadPlayers = await Player.find({ team: member.team });
    const squadIds = new Set(squadPlayers.map((player) => String(player._id)));

    const { boosts, playingXI } = req.body;
    if (!Array.isArray(boosts) || !Array.isArray(playingXI)) {
      return res.status(400).json({ error: "Invalid squad data" });
    }

    let totalPoints = 0;
    const boostedPlayerIds = new Set();
    for (const boost of boosts) {
      const playerId = String(boost.playerId);
      if (!squadIds.has(playerId)) {
        return res.status(400).json({ error: "Boost refers to a player not on your team" });
      }
      if (boostedPlayerIds.has(playerId)) {
        return res.status(400).json({ error: "A player can only be boosted once" });
      }
      boostedPlayerIds.add(playerId);
      if (!Number.isInteger(boost.points) || boost.points < 0 || boost.points > 10) {
        return res.status(400).json({ error: "Each boost must be 0-10 points" });
      }
      totalPoints += boost.points;
    }
    if (totalPoints > 100) {
      return res.status(400).json({ error: "Training points can't exceed 100 total" });
    }

    const uniqueXI = new Set(playingXI.map(String));
    if (playingXI.length !== 11 || uniqueXI.size !== 11) {
      return res.status(400).json({ error: "Pick exactly 11 unique players for your XI" });
    }
    for (const id of uniqueXI) {
      if (!squadIds.has(id)) {
        return res.status(400).json({ error: "Playing XI includes a player not on your team" });
      }
    }
    const xiPlayers = squadPlayers.filter((player) => uniqueXI.has(String(player._id)));
    if (!xiPlayers.some((player) => player.role === "wicketkeeper")) {
      return res.status(400).json({ error: "Your playing XI needs at least one wicketkeeper" });
    }

    member.boosts = boosts.map((boost) => ({ player: boost.playerId, points: boost.points }));
    member.playingXI = playingXI;
    member.customized = true;
    await group.save();

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not save squad" });
  }
});

router.post("/:id/start", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isCreator(group, req.userId)) {
      return res.status(403).json({ error: "Only the creator can start the league" });
    }
    if (group.started) {
      return res.status(409).json({ error: "This league has already started" });
    }
    if (group.members.length < 2) {
      return res.status(400).json({ error: "Need at least 2 members to start" });
    }

    const teams = await Team.find();
    const shuffled = [...teams].sort(() => Math.random() - 0.5);

    group.members.forEach((member, index) => {
      member.team = shuffled[index]._id;
    });
    group.started = true;
    await group.save();

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not start the league" });
  }
});

router.post("/:id/fixtures", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isCreator(group, req.userId)) {
      return res.status(403).json({ error: "Only the creator can generate fixtures" });
    }
    if (!group.started) {
      return res.status(400).json({ error: "Start the league before generating fixtures" });
    }
    if (group.fixturesGenerated) {
      return res.status(409).json({ error: "Fixtures have already been generated" });
    }

    const legs = req.body.legs === 2 ? 2 : 1;
    const memberIds = group.members.map((member) => member._id);
    const pairings = generateRoundRobin(memberIds, legs);

    await Fixture.insertMany(
      pairings.map((pairing) => ({
        group: group._id,
        round: pairing.round,
        homeMemberId: pairing.homeMemberId,
        awayMemberId: pairing.awayMemberId,
      }))
    );

    group.fixturesGenerated = true;
    await group.save();

    res.status(201).json({ ok: true, count: pairings.length });
  } catch (error) {
    res.status(500).json({ error: "Could not generate fixtures" });
  }
});

router.get("/:id/fixtures", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
      return res.status(403).json({ error: "You're not a member of this group" });
    }

    await group.populate([
      { path: "members.user", select: "username" },
      { path: "members.team", select: "name shortCode colorHex" },
    ]);

    const memberMap = {};
    group.members.forEach((member) => {
      memberMap[String(member._id)] = {
        username: member.isBot ? member.botName : member.user?.username,
        team: member.team
          ? {
              id: member.team._id,
              name: member.team.name,
              shortCode: member.team.shortCode,
              colorHex: member.team.colorHex,
            }
          : null,
      };
    });

    const fixtures = await Fixture.find({ group: group._id }).sort({ createdAt: 1 });

    res.json(
      fixtures.map((fixture) => ({
        id: fixture._id,
        round: fixture.round,
        stage: fixture.stage || "league",
        played: fixture.played,
        result: fixture.result,
        home: memberMap[String(fixture.homeMemberId)] || null,
        away: memberMap[String(fixture.awayMemberId)] || null,
      }))
    );
  } catch (error) {
    res.status(500).json({ error: "Could not load fixtures" });
  }
});

router.get("/:id/standings", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
      return res.status(403).json({ error: "You're not a member of this group" });
    }

    await group.populate([
      { path: "members.user", select: "username" },
      { path: "members.team", select: "name shortCode colorHex" },
    ]);

    const standingsByMember = new Map(
      group.members.map((member) => [
        String(member._id),
        {
          memberId: String(member._id),
          username: member.isBot ? member.botName : member.user?.username,
          isBot: member.isBot,
          team: member.team
            ? {
                id: String(member.team._id),
                name: member.team.name,
                shortCode: member.team.shortCode,
                colorHex: member.team.colorHex,
              }
            : null,
          teamPoints: 0,
          fantasyPoints: 0,
          fantasyScore: 0,
          runsFor: 0,
          runsAgainst: 0,
          played: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          fantasyPlayed: 0,
          fantasyWins: 0,
          fantasyDraws: 0,
          fantasyLosses: 0,
        },
      ])
    );

    const fixtures = await Fixture.find({
      group: group._id,
      played: true,
      $or: [{ stage: "league" }, { stage: { $exists: false } }],
    });
    fixtures.forEach((fixture) => {
      const home = standingsByMember.get(String(fixture.homeMemberId));
      const away = standingsByMember.get(String(fixture.awayMemberId));
      if (!home || !away) return;

      const homeTeamPoints = fixture.teamResultPoints?.home || 0;
      const awayTeamPoints = fixture.teamResultPoints?.away || 0;
      const homeFantasyPoints = fixture.fantasyDuelPoints?.home || 0;
      const awayFantasyPoints = fixture.fantasyDuelPoints?.away || 0;
      const homeFantasyScore =
        fixture.fantasyPicks.find((pick) => String(pick.memberId) === home.memberId)?.total || 0;
      const awayFantasyScore =
        fixture.fantasyPicks.find((pick) => String(pick.memberId) === away.memberId)?.total || 0;

      home.teamPoints += homeTeamPoints;
      away.teamPoints += awayTeamPoints;
      home.fantasyPoints += homeFantasyPoints;
      away.fantasyPoints += awayFantasyPoints;
      home.fantasyScore += homeFantasyScore;
      away.fantasyScore += awayFantasyScore;
      home.runsFor += fixture.result?.homeRuns || 0;
      home.runsAgainst += fixture.result?.awayRuns || 0;
      away.runsFor += fixture.result?.awayRuns || 0;
      away.runsAgainst += fixture.result?.homeRuns || 0;
      home.played += 1;
      away.played += 1;
      home.fantasyPlayed += 1;
      away.fantasyPlayed += 1;

      if (fixture.result?.winner === "tie") {
        home.draws += 1;
        away.draws += 1;
      } else if (fixture.result?.winner === "home") {
        home.wins += 1;
        away.losses += 1;
      } else if (fixture.result?.winner === "away") {
        away.wins += 1;
        home.losses += 1;
      }

      if (fixture.fantasyWinner === "tie") {
        home.fantasyDraws += 1;
        away.fantasyDraws += 1;
      } else if (fixture.fantasyWinner === "home") {
        home.fantasyWins += 1;
        away.fantasyLosses += 1;
      } else if (fixture.fantasyWinner === "away") {
        away.fantasyWins += 1;
        home.fantasyLosses += 1;
      }
    });

    const rows = [...standingsByMember.values()];
    const team = [...rows].sort(
      (a, b) =>
        b.teamPoints - a.teamPoints ||
        (b.runsFor - b.runsAgainst) - (a.runsFor - a.runsAgainst) ||
        b.runsFor - a.runsFor
    );
    const fantasy = [...rows].sort(
      (a, b) => b.fantasyPoints - a.fantasyPoints || b.fantasyScore - a.fantasyScore
    );
    const overall = [...rows].sort(
      (a, b) =>
        b.teamPoints + b.fantasyPoints - (a.teamPoints + a.fantasyPoints) ||
        b.teamPoints - a.teamPoints ||
        b.fantasyScore - a.fantasyScore
    );

    res.json({
      team,
      fantasy,
      overall: overall.map((row) => ({
        ...row,
        overallPoints: row.teamPoints + row.fantasyPoints,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load standings" });
  }
});

router.get("/:id/playoffs", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
      return res.status(403).json({ error: "You're not a member of this group" });
    }

    await group.populate([
      { path: "members.user", select: "username" },
      { path: "members.team", select: "name shortCode colorHex" },
    ]);
    const { rows, fixtureCount, playedCount } = await getTeamSeeds(group);
    const memberById = new Map(
      group.members.map((member) => [
        String(member._id),
        {
          memberId: String(member._id),
          username: member.isBot ? member.botName : member.user?.username,
          isBot: member.isBot,
          team: member.team
            ? {
                name: member.team.name,
                shortCode: member.team.shortCode,
                colorHex: member.team.colorHex,
              }
            : null,
        },
      ])
    );
    const eligible =
      group.fixturesGenerated && fixtureCount > 0 && playedCount === fixtureCount && rows.length >= 2;
    const qualifierCount = rows.length <= 4 ? 2 : 4;
    const qualifiers = eligible
      ? rows.slice(0, qualifierCount).map((row, index) => ({
          ...memberById.get(row.memberId),
          seed: index + 1,
          teamPoints: row.teamPoints,
          runDifference: row.runsFor - row.runsAgainst,
        }))
      : [];
    const matches = await Fixture.find({
      group: group._id,
      stage: { $in: ["semifinal", "final"] },
    });
    matches.sort(
      (a, b) =>
        (a.stage === "final" ? 1 : 0) - (b.stage === "final" ? 1 : 0) ||
        a.homeSeed - b.homeSeed
    );
    const bracket = matches.map((fixture) => {
      const winnerId = fixture.played ? knockoutWinner(fixture) : null;
      return {
        id: String(fixture._id),
        stage: fixture.stage,
        played: fixture.played,
        homeSeed: fixture.homeSeed,
        awaySeed: fixture.awaySeed,
        home: memberById.get(String(fixture.homeMemberId)) || null,
        away: memberById.get(String(fixture.awayMemberId)) || null,
        result: fixture.result,
        winner: winnerId ? memberById.get(winnerId) || null : null,
      };
    });
    const final = matches.find((fixture) => fixture.stage === "final" && fixture.played);
    const champion = final ? memberById.get(knockoutWinner(final)) || null : null;

    res.json({
      eligible,
      started: group.playoffsStarted,
      reason: !group.fixturesGenerated
        ? "Generate league fixtures before starting playoffs."
        : fixtureCount === 0
        ? "There are no league fixtures to complete."
        : playedCount < fixtureCount
        ? `${fixtureCount - playedCount} league fixture(s) remain.`
        : rows.length < 2
        ? "At least two managers are required."
        : null,
      qualifierCount: eligible ? qualifierCount : 0,
      qualifiers,
      bracket,
      champion,
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load playoffs" });
  }
});

router.post("/:id/fixtures/:fixtureId/coin-contest", async (req, res) => {
  const { stake } = req.body;
  if (!Number.isInteger(stake) || stake < 1 || stake > 100) {
    return res.status(400).json({ error: "Stake must be a whole number from 1 to 100 coins" });
  }

  const session = await mongoose.startSession();
  let response;
  let failure;
  try {
    await session.withTransaction(async () => {
      const group = await Group.findById(req.params.id).session(session);
      if (!group) {
        failure = { status: 404, error: "Group not found" };
        return;
      }
      if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
        failure = { status: 403, error: "You're not a member of this group" };
        return;
      }

      const fixture = await Fixture.findOne({
        _id: req.params.fixtureId,
        group: group._id,
      }).session(session);
      if (!fixture) {
        failure = { status: 404, error: "Fixture not found" };
        return;
      }
      if (fixture.played) {
        failure = { status: 409, error: "Cannot accept a contest after the match is played" };
        return;
      }

      const homeMember = group.members.id(fixture.homeMemberId);
      const awayMember = group.members.id(fixture.awayMemberId);
      if (!homeMember?.user || !awayMember?.user) {
        failure = { status: 400, error: "Coin contests are available only between two human managers" };
        return;
      }
      const homeUserId = homeMember.user?._id || homeMember.user;
      const awayUserId = awayMember.user?._id || awayMember.user;
      const side = String(homeUserId) === String(req.userId)
        ? "home"
        : String(awayUserId) === String(req.userId)
        ? "away"
        : null;
      if (!side) {
        failure = { status: 403, error: "Only this fixture's managers can accept a coin contest" };
        return;
      }

      fixture.coinContest ||= {};
      if (fixture.coinContest[`${side}Accepted`]) {
        failure = { status: 409, error: "You have already accepted this contest" };
        return;
      }
      if (fixture.coinContest.stake != null && fixture.coinContest.stake !== stake) {
        failure = { status: 409, error: "Both managers must accept the same stake" };
        return;
      }

      fixture.coinContest.stake = stake;
      fixture.coinContest[`${side}Accepted`] = true;
      if (fixture.coinContest.homeAccepted && fixture.coinContest.awayAccepted) {
        const users = await User.find({ _id: { $in: [homeUserId, awayUserId] } }).session(session);
        const homeUser = users.find((user) => String(user._id) === String(homeUserId));
        const awayUser = users.find((user) => String(user._id) === String(awayUserId));
        if (!homeUser || !awayUser || homeUser.coins < stake || awayUser.coins < stake) {
          failure = { status: 400, error: "Both managers need enough coins to cover the stake" };
          return;
        }

        const homeDebit = await User.updateOne(
          { _id: homeUserId, coins: { $gte: stake } },
          { $inc: { coins: -stake } },
          { session }
        );
        const awayDebit = await User.updateOne(
          { _id: awayUserId, coins: { $gte: stake } },
          { $inc: { coins: -stake } },
          { session }
        );
        if (homeDebit.modifiedCount !== 1 || awayDebit.modifiedCount !== 1) {
          failure = { status: 400, error: "Both managers need enough coins to cover the stake" };
          return;
        }
        fixture.coinContest.escrowed = true;
      }
      await fixture.save({ session });
      response = contestSummary(fixture, req.userId, homeMember, awayMember);
    });
  } catch (error) {
    return res.status(500).json({ error: "Could not accept coin contest" });
  } finally {
    await session.endSession();
  }

  if (failure) return res.status(failure.status).json({ error: failure.error });
  res.json(response);
});

router.post("/:id/playoffs", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isCreator(group, req.userId)) {
      return res.status(403).json({ error: "Only the creator can start playoffs" });
    }
    if (group.playoffsStarted) {
      return res.status(409).json({ error: "Playoffs have already started" });
    }

    const { rows, fixtureCount, playedCount } = await getTeamSeeds(group);
    if (!group.fixturesGenerated || fixtureCount === 0 || playedCount !== fixtureCount) {
      return res.status(400).json({ error: "All league fixtures must be played before playoffs start" });
    }
    if (rows.length < 2) {
      return res.status(400).json({ error: "At least two managers are required" });
    }

    const qualifiers = rows.slice(0, rows.length <= 4 ? 2 : 4);
    const claimedGroup = await Group.findOneAndUpdate(
      { _id: group._id, playoffsStarted: { $ne: true } },
      { $set: { playoffsStarted: true } },
      { new: true }
    );
    if (!claimedGroup) {
      return res.status(409).json({ error: "Playoffs have already started" });
    }

    const fixtures =
      qualifiers.length === 2
        ? [
            {
              group: group._id,
              round: 1,
              stage: "final",
              homeMemberId: qualifiers[0].memberId,
              awayMemberId: qualifiers[1].memberId,
              homeSeed: 1,
              awaySeed: 2,
            },
          ]
        : [
            {
              group: group._id,
              round: 1,
              stage: "semifinal",
              homeMemberId: qualifiers[0].memberId,
              awayMemberId: qualifiers[3].memberId,
              homeSeed: 1,
              awaySeed: 4,
            },
            {
              group: group._id,
              round: 1,
              stage: "semifinal",
              homeMemberId: qualifiers[1].memberId,
              awayMemberId: qualifiers[2].memberId,
              homeSeed: 2,
              awaySeed: 3,
            },
          ];
    try {
      await Fixture.insertMany(fixtures);
    } catch (error) {
      await Group.updateOne({ _id: group._id }, { $set: { playoffsStarted: false } });
      throw error;
    }

    res.status(201).json({ ok: true, stage: qualifiers.length === 2 ? "final" : "semifinal" });
  } catch (error) {
    res.status(500).json({ error: "Could not start playoffs" });
  }
});

router.get("/:id/fixtures/:fixtureId", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    if (!isMember(group, req.userId) && !isCreator(group, req.userId)) {
      return res.status(403).json({ error: "You're not a member of this group" });
    }

    const fixture = await Fixture.findOne({ _id: req.params.fixtureId, group: group._id });
    if (!fixture) {
      return res.status(404).json({ error: "Fixture not found" });
    }

    await group.populate([
      { path: "members.user", select: "username" },
      { path: "members.team", select: "name shortCode colorHex" },
    ]);

    const homeMember = group.members.id(fixture.homeMemberId);
    const awayMember = group.members.id(fixture.awayMemberId);

    function describe(member) {
      if (!member) return null;
      return {
        username: member.isBot ? member.botName : member.user?.username,
        team: member.team
          ? {
              id: member.team._id,
              name: member.team.name,
              shortCode: member.team.shortCode,
              colorHex: member.team.colorHex,
            }
          : null,
      };
    }

    const homeUserId = homeMember?.user?._id || homeMember?.user;
    const awayUserId = awayMember?.user?._id || awayMember?.user;
    const isParticipantOrCreator =
      (homeUserId && String(homeUserId) === String(req.userId)) ||
      (awayUserId && String(awayUserId) === String(req.userId)) ||
      isCreator(group, req.userId);

    const homeReady =
      Boolean(homeMember?.isBot) ||
      fixture.fantasyPicks.some((p) => String(p.memberId) === String(homeMember?._id));
    const awayReady =
      Boolean(awayMember?.isBot) ||
      fixture.fantasyPicks.some((p) => String(p.memberId) === String(awayMember?._id));

    const isHomeUser = homeUserId && String(homeUserId) === String(req.userId);
    const isAwayUser = awayUserId && String(awayUserId) === String(req.userId);
    const yourMemberId = isHomeUser ? homeMember._id : isAwayUser ? awayMember._id : null;
    const yourPick = yourMemberId
      ? fixture.fantasyPicks.find((p) => String(p.memberId) === String(yourMemberId))
      : null;

    let fantasyPicks = null;
    if (fixture.played) {
      fantasyPicks = {
        home: pickSummary(
          fixture.fantasyPicks.find((p) => String(p.memberId) === String(homeMember?._id))
        ),
        away: pickSummary(
          fixture.fantasyPicks.find((p) => String(p.memberId) === String(awayMember?._id))
        ),
      };
    }

    const canPlay = !fixture.played && isParticipantOrCreator && homeReady && awayReady;

    res.json({
      id: fixture._id,
      round: fixture.round,
      played: fixture.played,
      canPlay,
      isFixtureManager: Boolean(isHomeUser || isAwayUser),
      fantasyReady: { home: homeReady, away: awayReady },
      yourFantasyPick: pickSummary(yourPick),
      fantasyPicks,
      home: describe(homeMember),
      away: describe(awayMember),
      pitch: fixture.pitch,
      commentary: fixture.commentary,
      result: fixture.result,
      playerStats: fixture.playerStats,
      fantasyWinner: fixture.fantasyWinner,
      teamResultPoints: fixture.teamResultPoints,
      fantasyDuelPoints: fixture.fantasyDuelPoints,
      coinContest: contestSummary(fixture, req.userId, homeMember, awayMember),
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load fixture" });
  }
});

router.post("/:id/fixtures/:fixtureId/play", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const fixture = await Fixture.findOne({ _id: req.params.fixtureId, group: group._id });
    if (!fixture) {
      return res.status(404).json({ error: "Fixture not found" });
    }
    const homeMember = group.members.id(fixture.homeMemberId);
    const awayMember = group.members.id(fixture.awayMemberId);
    if (!homeMember || !awayMember) {
      return res.status(404).json({ error: "Fixture members not found" });
    }

    const isParticipant =
      (homeMember.user && String(homeMember.user) === String(req.userId)) ||
      (awayMember.user && String(awayMember.user) === String(req.userId));
    if (!isParticipant && !isCreator(group, req.userId)) {
      return res
        .status(403)
        .json({ error: "Only the fixture's managers or the group creator can play this match" });
    }

    if (fixture.played) {
      if (fixture.coinContest?.escrowed && !fixture.coinContest.settled) {
        await settleCoinContest(
          fixture._id,
          group._id,
          homeMember.user,
          awayMember.user
        );
        return res.json({ ok: true, contestSettled: true });
      }
      return res.status(409).json({ error: "This fixture has already been played" });
    }

    const homeReady =
      homeMember.isBot ||
      fixture.fantasyPicks.some((p) => String(p.memberId) === String(homeMember._id));
    const awayReady =
      awayMember.isBot ||
      fixture.fantasyPicks.some((p) => String(p.memberId) === String(awayMember._id));

    if (!homeReady || !awayReady) {
      return res
        .status(400)
        .json({ error: "Waiting for both managers to submit their fantasy picks" });
    }

    const [homeTeam, awayTeam] = await Promise.all([
      Team.findById(homeMember.team),
      Team.findById(awayMember.team),
    ]);
    const { homeXI, awayXI, pool } = await buildFantasyPool(homeMember, awayMember);

    [homeMember, awayMember].forEach((member) => {
      const hasPick = fixture.fantasyPicks.some(
        (p) => String(p.memberId) === String(member._id)
      );
      if (member.isBot && !hasPick) {
        const pick = defaultFantasyPick(pool);
        fixture.fantasyPicks.push({
          memberId: member._id,
          players: pick.players,
          captain: pick.captain,
          viceCaptain: pick.viceCaptain,
        });
      }
    });

    const simulation = simulateMatch(homeXI, awayXI, homeTeam.name, awayTeam.name);

    const pointsByPlayerId = {};
    simulation.playerStats.forEach((stat) => {
      stat.fantasyPoints = calculatePlayerPoints(stat);
      pointsByPlayerId[String(stat.player)] = stat.fantasyPoints;
    });

    fixture.played = true;
    fixture.pitch = simulation.pitch;
    fixture.commentary = simulation.commentary;
    fixture.result = simulation.result;
    fixture.playerStats = simulation.playerStats;

    if (fixture.stage === "semifinal" || fixture.stage === "final") {
      fixture.playoffWinnerMemberId =
        simulation.result.winner === "home"
          ? homeMember._id
          : simulation.result.winner === "away"
          ? awayMember._id
          : fixture.homeSeed <= fixture.awaySeed
          ? homeMember._id
          : awayMember._id;
    }

    const homePick = fixture.fantasyPicks.find(
      (p) => String(p.memberId) === String(homeMember._id)
    );
    const awayPick = fixture.fantasyPicks.find(
      (p) => String(p.memberId) === String(awayMember._id)
    );
    homePick.total = calculateFantasyTotal(homePick, pointsByPlayerId);
    awayPick.total = calculateFantasyTotal(awayPick, pointsByPlayerId);

    fixture.fantasyWinner =
      homePick.total > awayPick.total ? "home" : awayPick.total > homePick.total ? "away" : "tie";

    function resultPoints(winner, side) {
      if (winner === "tie") return 1;
      return winner === side ? 2 : 0;
    }

    fixture.teamResultPoints = {
      home: resultPoints(simulation.result.winner, "home"),
      away: resultPoints(simulation.result.winner, "away"),
    };
    fixture.fantasyDuelPoints = {
      home: resultPoints(fixture.fantasyWinner, "home"),
      away: resultPoints(fixture.fantasyWinner, "away"),
    };

    await fixture.save();

    if (fixture.coinContest?.escrowed) {
      await settleCoinContest(
        fixture._id,
        group._id,
        homeMember.user,
        awayMember.user
      );
    }

    if (fixture.stage === "semifinal") {
      const semifinals = await Fixture.find({ group: group._id, stage: "semifinal" }).sort({
        homeSeed: 1,
      });
      if (semifinals.length === 2 && semifinals.every((match) => match.played)) {
        const claimedGroup = await Group.findOneAndUpdate(
          { _id: group._id, playoffFinalCreated: { $ne: true } },
          { $set: { playoffFinalCreated: true } },
          { new: true }
        );
        if (claimedGroup) {
          const [first, second] = semifinals;
          try {
            await Fixture.create({
              group: group._id,
              round: 1,
              stage: "final",
              homeMemberId: knockoutWinner(first),
              awayMemberId: knockoutWinner(second),
              homeSeed: knockoutWinnerSeed(first),
              awaySeed: knockoutWinnerSeed(second),
            });
          } catch (error) {
            await Group.updateOne(
              { _id: group._id },
              { $set: { playoffFinalCreated: false } }
            );
            throw error;
          }
        }
      }
    }

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not play the match" });
  }
});

router.get("/:id/fixtures/:fixtureId/fantasy-pick", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const fixture = await Fixture.findOne({ _id: req.params.fixtureId, group: group._id });
    if (!fixture) {
      return res.status(404).json({ error: "Fixture not found" });
    }

    const homeMember = group.members.id(fixture.homeMemberId);
    const awayMember = group.members.id(fixture.awayMemberId);
    const you = fixtureParticipant(homeMember, awayMember, req.userId);
    if (!you) {
      return res.status(403).json({ error: "Only this fixture's managers can set a fantasy team" });
    }

    const { pool } = await buildFantasyPool(homeMember, awayMember);
    const yourPick = fixture.fantasyPicks.find((p) => String(p.memberId) === String(you._id));
    const [homeTeam, awayTeam] = await Promise.all([
      Team.findById(homeMember.team).select("name"),
      Team.findById(awayMember.team).select("name"),
    ]);

    res.json({
      budget: BUDGET,
      pool,
      yourPick: pickSummary(yourPick),
      played: fixture.played,
      teams: {
        home: homeTeam?.name,
        away: awayTeam?.name,
      },
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load fantasy pool" });
  }
});

router.post("/:id/fixtures/:fixtureId/fantasy-pick", async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const fixture = await Fixture.findOne({ _id: req.params.fixtureId, group: group._id });
    if (!fixture) {
      return res.status(404).json({ error: "Fixture not found" });
    }
    if (fixture.played) {
      return res.status(409).json({ error: "This match has already been played - picks are locked" });
    }

    const homeMember = group.members.id(fixture.homeMemberId);
    const awayMember = group.members.id(fixture.awayMemberId);
    const you = fixtureParticipant(homeMember, awayMember, req.userId);
    if (!you) {
      return res.status(403).json({ error: "Only this fixture's managers can set a fantasy team" });
    }

    const { players, captain, viceCaptain } = req.body;
    if (!Array.isArray(players)) {
      return res.status(400).json({ error: "Invalid fantasy pick" });
    }

    const { pool } = await buildFantasyPool(homeMember, awayMember);
    const poolById = new Map(pool.map((player) => [player.id, player]));

    const uniquePlayers = new Set(players.map(String));
    if (uniquePlayers.size !== 11 || players.length !== 11) {
      return res.status(400).json({ error: "Pick exactly 11 unique players" });
    }

    let totalPrice = 0;
    for (const id of uniquePlayers) {
      const player = poolById.get(id);
      if (!player) {
        return res.status(400).json({ error: "Pick includes a player not in this fixture" });
      }
      totalPrice += player.price;
    }
    if (totalPrice > BUDGET) {
      return res.status(400).json({ error: `Your pick exceeds the ${BUDGET}-credit budget` });
    }

    if (!captain || !viceCaptain || captain === viceCaptain) {
      return res.status(400).json({ error: "Pick a captain and a different vice-captain" });
    }
    if (!uniquePlayers.has(String(captain)) || !uniquePlayers.has(String(viceCaptain))) {
      return res.status(400).json({ error: "Captain and vice-captain must be in your picked 11" });
    }

    fixture.fantasyPicks = fixture.fantasyPicks.filter(
      (p) => String(p.memberId) !== String(you._id)
    );
    fixture.fantasyPicks.push({ memberId: you._id, players, captain, viceCaptain });
    await fixture.save();

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not save fantasy pick" });
  }
});

module.exports = router;
