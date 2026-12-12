// All team and player names below are entirely made up for this game -
// no real teams, players, or logos.

const TEAMS = [
  { name: "Velocity Vultures", shortCode: "VEL", colorHex: "#ff4d4d", strength: 8 },
  { name: "Shadow Strikers", shortCode: "SHD", colorHex: "#7c3aed", strength: 4 },
  { name: "Thunder Riders", shortCode: "THU", colorHex: "#facc15", strength: 0 },
  { name: "Crimson Falcons", shortCode: "CRF", colorHex: "#dc2626", strength: -2 },
  { name: "Iron Wolves", shortCode: "IRW", colorHex: "#64748b", strength: 2 },
  { name: "Desert Scorpions", shortCode: "DSC", colorHex: "#f97316", strength: -4 },
  { name: "Northern Lights", shortCode: "NOR", colorHex: "#22d3ee", strength: 6 },
  { name: "Royal Cobras", shortCode: "ROC", colorHex: "#16a34a", strength: -6 },
];

const FIRST_NAMES = [
  "Arav", "Vihaan", "Kiran", "Rohan", "Dev", "Yash", "Aarav", "Sahil",
  "Nikhil", "Varun", "Aditya", "Karan", "Zaid", "Imran", "Farhan", "Rajat",
  "Sameer", "Vikram", "Harsh", "Manav", "Tarun", "Aryan", "Dhruv", "Kabir",
  "Ishaan", "Pranav", "Ritvik", "Suhail", "Omar", "Rayyan",
];

const LAST_NAMES = [
  "Mehta", "Rawal", "Chauhan", "Deshmukh", "Kapoor", "Khanna", "Bhatt",
  "Solanki", "Thakur", "Nair", "Pillai", "Reddy", "Iyer", "Malhotra",
  "Sethi", "Oberoi", "Bakshi", "Trivedi", "Shetty", "Ranga", "Verma",
  "Saxena", "Joshi", "Pandey", "Choudhary", "Siddiqui", "Qureshi",
  "Hussain", "Dalvi", "Rathore",
];

const SQUAD_ROLES = [
  "wicketkeeper", "wicketkeeper",
  "batter", "batter", "batter", "batter", "batter",
  "all-rounder", "all-rounder", "all-rounder", "all-rounder",
  "bowler", "bowler", "bowler", "bowler",
];

const ROLE_BASELINE_SKILL = {
  wicketkeeper: 65,
  batter: 70,
  "all-rounder": 68,
  bowler: 70,
};

// Fixed-seed RNG so the league is reproducible across re-seeds (same
// "random" teams every time `npm run seed` runs), not truly random.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildLeague() {
  const rng = mulberry32(2024);
  const usedNames = new Set();

  function nextName() {
    let name;
    do {
      const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
      const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
      name = `${first} ${last}`;
    } while (usedNames.has(name));
    usedNames.add(name);
    return name;
  }

  return TEAMS.map((team) => {
    const players = SQUAD_ROLES.map((role) => {
      const baseline = ROLE_BASELINE_SKILL[role];
      const variance = Math.floor(rng() * 21) - 10; // -10..+10
      const skillRating = clamp(baseline + team.strength + variance, 40, 99);
      const form = clamp(Math.floor(50 + rng() * 50), 50, 100);

      return {
        name: nextName(),
        role,
        skillRating,
        form,
      };
    });

    return {
      name: team.name,
      shortCode: team.shortCode,
      colorHex: team.colorHex,
      players,
    };
  });
}

module.exports = { buildLeague };
