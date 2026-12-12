const express = require("express");
const Group = require("../models/Group");
const Team = require("../models/Team");
const requireAuth = require("../middleware/auth");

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
      creator: group.creator,
      members: group.members.map((member) => ({
        username: member.isBot ? member.botName : member.user?.username,
        isBot: member.isBot,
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

module.exports = router;
