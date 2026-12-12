require("dotenv").config();
const connectDB = require("../config/db");
const Team = require("../models/Team");
const Player = require("../models/Player");
const { buildLeague } = require("../data/leagueData");

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function calcPrice(skillRating) {
  const raw = 6 + ((skillRating - 40) / 59) * 4.5;
  return clamp(Math.round(raw * 2) / 2, 6, 10.5);
}

async function seed() {
  await connectDB();
  const league = buildLeague();

  await Player.deleteMany({});
  await Team.deleteMany({});

  let totalPlayers = 0;

  for (const teamData of league) {
    const team = await Team.create({
      name: teamData.name,
      shortCode: teamData.shortCode,
      colorHex: teamData.colorHex,
    });

    const players = teamData.players.map((player) => ({
      ...player,
      team: team._id,
      price: calcPrice(player.skillRating),
    }));

    await Player.insertMany(players);
    totalPlayers += players.length;
  }

  console.log(`Seeded ${league.length} teams and ${totalPlayers} players.`);
  process.exit(0);
}

seed().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});
