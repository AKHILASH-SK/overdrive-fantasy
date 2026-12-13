const express = require("express");
const mongoose = require("mongoose");
const Team = require("../models/Team");
const Player = require("../models/Player");

const router = express.Router();

router.get("/", async (req, res) => {
  const teams = await Team.find().sort({ name: 1 });
  res.json(teams);
});

router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid team ID" });
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: "Team not found" });
    }

    const players = await Player.find({ team: team._id }).sort({
      role: 1,
      skillRating: -1,
    });

    res.json({ team, players });
  } catch (error) {
    res.status(500).json({ error: "Could not load team" });
  }
});

module.exports = router;
