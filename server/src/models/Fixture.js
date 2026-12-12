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
  },
  { timestamps: true }
);

module.exports = mongoose.model("Fixture", fixtureSchema);
