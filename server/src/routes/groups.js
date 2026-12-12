const express = require("express");
const Group = require("../models/Group");
const Team = require("../models/Team");
const Player = require("../models/Player");
const Fixture = require("../models/Fixture");
const requireAuth = require("../middleware/auth");
const { defaultXI, effectiveSkill } = require("../utils/squad");
const { generateRoundRobin } = require("../utils/fixtures");
const { simulateMatch } = require("../utils/matchSimulator");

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
      effectiveSkill: effectiveSkill(player, member.boosts),
    };
  });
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
    for (const boost of boosts) {
      if (!squadIds.has(String(boost.playerId))) {
        return res.status(400).json({ error: "Boost refers to a player not on your team" });
      }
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

    const canPlay =
      !fixture.played &&
      ((homeMember?.user && String(homeMember.user) === String(req.userId)) ||
        (awayMember?.user && String(awayMember.user) === String(req.userId)) ||
        isCreator(group, req.userId));

    res.json({
      id: fixture._id,
      round: fixture.round,
      played: fixture.played,
      canPlay,
      home: describe(homeMember),
      away: describe(awayMember),
      pitch: fixture.pitch,
      commentary: fixture.commentary,
      result: fixture.result,
      playerStats: fixture.playerStats,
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
    if (fixture.played) {
      return res.status(409).json({ error: "This fixture has already been played" });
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

    const [homeTeam, awayTeam, homeXI, awayXI] = await Promise.all([
      Team.findById(homeMember.team),
      Team.findById(awayMember.team),
      resolveXIPlayers(homeMember),
      resolveXIPlayers(awayMember),
    ]);

    const simulation = simulateMatch(homeXI, awayXI, homeTeam.name, awayTeam.name);

    fixture.played = true;
    fixture.pitch = simulation.pitch;
    fixture.commentary = simulation.commentary;
    fixture.result = simulation.result;
    fixture.playerStats = simulation.playerStats;
    await fixture.save();

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not play the match" });
  }
});

module.exports = router;
