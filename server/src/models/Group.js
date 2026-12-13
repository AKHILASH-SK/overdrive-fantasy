const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isBot: {
      type: Boolean,
      default: false,
    },
    botName: {
      type: String,
      default: null,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },
    boosts: {
      type: [
        {
          player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
          points: { type: Number, min: 0, max: 10 },
        },
      ],
      default: [],
    },
    playingXI: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
      default: [],
    },
    customized: {
      type: Boolean,
      default: false,
    },
  }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    started: {
      type: Boolean,
      default: false,
    },
    fixturesGenerated: {
      type: Boolean,
      default: false,
    },
    playoffsStarted: {
      type: Boolean,
      default: false,
    },
    playoffFinalCreated: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Group", groupSchema);
