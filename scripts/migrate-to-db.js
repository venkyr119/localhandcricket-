const fs = require("fs");
const path = require("path");
const { loadEnvFile } = require("../server");
const db = require("../db");

loadEnvFile(path.join(__dirname, "..", ".env"));

const DATA_DIR = path.join(__dirname, "..", "data");

function readJson(filename, fallback) {
  const fullPath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) return fallback;
  const raw = fs.readFileSync(fullPath, "utf8").trim();
  return raw ? JSON.parse(raw) : fallback;
}

async function main() {
  if (!db.isEnabled()) {
    console.error("Set DATABASE_URL in .env or your shell before running this migration.");
    process.exit(1);
  }

  await db.initDb();

  const users = readJson("users.json", []);
  const matches = readJson("matches.json", []);

  for (const user of users) {
    await db.upsertUser(user);
  }
  for (const match of matches) {
    await db.insertMatch(match);
  }

  console.log(`Migrated ${users.length} user(s) and ${matches.length} match(es) to Postgres.`);
  await db.closeDb();
}

main().catch(async (err) => {
  console.error("Migration failed:", err.message);
  await db.closeDb();
  process.exit(1);
});
