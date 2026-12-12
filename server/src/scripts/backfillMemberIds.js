require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Group = require("../models/Group");
const Fixture = require("../models/Fixture");

async function run() {
  await connectDB();

  // Read the raw stored data (not hydrated) - Mongoose auto-fills a
  // transient, never-persisted _id on hydrated subdocuments that lack one,
  // which would otherwise hide the very thing we're trying to detect.
  const groups = await Group.find().lean();
  let groupsFixed = 0;
  let fixturesCleared = 0;

  for (const raw of groups) {
    let needsFix = false;

    const fixedMembers = raw.members.map((member) => {
      if (member._id) {
        return member;
      }
      needsFix = true;
      return { ...member, _id: new mongoose.Types.ObjectId() };
    });

    if (!needsFix) {
      continue;
    }

    if (raw.fixturesGenerated) {
      const result = await Fixture.deleteMany({ group: raw._id });
      fixturesCleared += result.deletedCount;
    }

    await Group.updateOne(
      { _id: raw._id },
      { $set: { members: fixedMembers, fixturesGenerated: false } }
    );

    groupsFixed += 1;
    console.log(`Fixed group "${raw.name}" (${raw._id})`);
  }

  console.log(`Done. Groups fixed: ${groupsFixed}. Fixtures cleared: ${fixturesCleared}.`);
  process.exit(0);
}

run().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
