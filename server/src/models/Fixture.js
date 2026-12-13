const mongoose = require("mongoose");

const fixtureSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },
    round: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    homeMemberId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    awayMemberId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    played: {
      type: Boolean,
      default: false,
    },
    pitch: {
      type: String,
      default: null,
    },
    commentary: {
      type: [String],
      default: [],
    },
    result: {
      homeRuns: Number,
      homeWickets: Number,
      awayRuns: Number,
      awayWickets: Number,
      winner: { type: String, enum: ["home", "away", "tie"] },
    },
    playerStats: {
      type: [
        {
          player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
          name: String,
          side: { type: String, enum: ["home", "away"] },
          runs: Number,
          balls: Number,
          out: { type: Boolean, default: false },
          fours: Number,
          sixes: Number,
          wickets: Number,
          catches: Number,
          runOuts: Number,
          stumpings: Number,
          oversBowled: Number,
          runsConceded: Number,
          maidens: Number,
          fantasyPoints: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    fantasyPicks: {
      type: [
        {
          memberId: { type: mongoose.Schema.Types.ObjectId, required: true },
          players: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
            required: true,
          },
          captain: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
          viceCaptain: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
          total: { type: Number, default: null },
        },
      ],
      default: [],
    },
    fantasyWinner: {
      type: String,
      enum: ["home", "away", "tie"],
      default: null,
    },
    teamResultPoints: {
      home: Number,
      away: Number,
    },
    fantasyDuelPoints: {
      home: Number,
      away: Number,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Fixture", fixtureSchema);
