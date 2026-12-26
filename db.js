const { Pool } = require("pg");

let pool = null;

function isEnabled() {
  return Boolean((process.env.DATABASE_URL || "").trim());
}

function shouldUseSsl(connectionString) {
  if (/sslmode=disable/i.test(connectionString)) return false;
  if (/localhost|127\.0\.0\.1/i.test(connectionString)) return false;
  return true;
}

function getPool() {
  if (!isEnabled()) return null;
  if (!pool) {
    const connectionString = process.env.DATABASE_URL.trim();
    pool = new Pool({
      connectionString,
      max: 5, // Friendly for Neon free tier & < 50 concurrent users
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
    });
    pool.on("error", (err) => {
      console.error("Postgres pool error:", err.message);
    });
  }
  return pool;
}

async function initDb() {
  const db = getPool();
  if (!db) return false;

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      avatar_url TEXT
    );
  `);

  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'player';`);
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '1v1',
      organiser_id TEXT NOT NULL,
      organiser_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      matches JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL,
      expires_at BIGINT NOT NULL
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS matches (
      match_number INTEGER PRIMARY KEY,
      room_id TEXT NOT NULL,
      players JSONB NOT NULL,
      winner_id TEXT,
      winner_name TEXT,
      win_reason TEXT NOT NULL,
      completed_at TIMESTAMPTZ NOT NULL,
      match_type TEXT NOT NULL DEFAULT '1v1',
      details JSONB
    );
  `);

  await db.query(`ALTER TABLE matches ADD COLUMN IF NOT EXISTS match_type TEXT NOT NULL DEFAULT '1v1';`);
  await db.query(`ALTER TABLE matches ADD COLUMN IF NOT EXISTS details JSONB;`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );
  `);

  return true;
}

async function loadDurableData(now = Date.now()) {
  const db = getPool();
  if (!db) return null;

  await db.query("DELETE FROM sessions WHERE expires_at <= $1", [now]);

  const [usersRes, sessionsRes, matchesRes, tournamentsRes, settingsRes] = await Promise.all([
    db.query(
      "SELECT id, name, email, password_salt, password_hash, created_at, role, avatar_url FROM users ORDER BY created_at ASC"
    ),
    db.query("SELECT token_hash, user_id, created_at, expires_at FROM sessions"),
    db.query(
      "SELECT match_number, room_id, players, winner_id, winner_name, win_reason, completed_at, match_type, details FROM matches ORDER BY match_number ASC"
    ),
    db.query(
      "SELECT id, name, format, organiser_id, organiser_name, status, matches, created_at FROM tournaments ORDER BY created_at DESC"
    ),
    db.query("SELECT key, value FROM settings"),
  ]);

  const settings = {};
  for (const r of settingsRes.rows) {
    settings[r.key] = r.value;
  }

  const users = usersRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    passwordSalt: r.password_salt,
    passwordHash: r.password_hash,
    createdAt: new Date(r.created_at).toISOString(),
    role: r.role === "organiser" ? "organiser" : "player",
    avatarUrl: r.avatar_url || null,
  }));

  const tournaments = tournamentsRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    format: r.format === "team" ? "team" : "1v1",
    organiserId: r.organiser_id,
    organiserName: r.organiser_name,
    status: r.status || "active",
    matches: Array.isArray(r.matches) ? r.matches : [],
    createdAt: new Date(r.created_at).toISOString(),
  }));

  const sessions = {};
  for (const r of sessionsRes.rows) {
    sessions[r.token_hash] = {
      userId: r.user_id,
      createdAt: new Date(r.created_at).toISOString(),
      expiresAt: Number(r.expires_at),
    };
  }

  const matches = matchesRes.rows.map((r) => ({
    matchNumber: Number(r.match_number),
    roomId: r.room_id,
    matchType: r.match_type || "1v1",
    players: Array.isArray(r.players) ? r.players : [],
    winnerId: r.winner_id || null,
    winnerName: r.winner_name || null,
    winReason: r.win_reason,
    completedAt: new Date(r.completed_at).toISOString(),
    details: r.details || null,
  }));

  return { users, sessions, matches, tournaments, settings };
}

async function upsertSetting(key, value) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO settings (key, value, updated_at)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (key) DO UPDATE SET
       value = EXCLUDED.value,
       updated_at = EXCLUDED.updated_at`,
    [key, JSON.stringify(value), new Date().toISOString()]
  );
}

async function upsertUser(user) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO users (id, name, email, password_salt, password_hash, created_at, role, avatar_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       email = EXCLUDED.email,
       password_salt = EXCLUDED.password_salt,
       password_hash = EXCLUDED.password_hash,
       role = EXCLUDED.role,
       avatar_url = EXCLUDED.avatar_url`,
    [
      user.id,
      user.name,
      user.email,
      user.passwordSalt,
      user.passwordHash,
      user.createdAt,
      user.role === "organiser" ? "organiser" : "player",
      user.avatarUrl || null,
    ]
  );
}

async function upsertTournament(tournament) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO tournaments (id, name, format, organiser_id, organiser_name, status, matches, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       format = EXCLUDED.format,
       status = EXCLUDED.status,
       matches = EXCLUDED.matches`,
    [
      tournament.id,
      tournament.name,
      tournament.format === "team" ? "team" : "1v1",
      tournament.organiserId,
      tournament.organiserName,
      tournament.status || "active",
      JSON.stringify(tournament.matches || []),
      tournament.createdAt,
    ]
  );
}

async function upsertSession(tokenHash, session) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (token_hash) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       expires_at = EXCLUDED.expires_at`,
    [tokenHash, session.userId, session.createdAt, session.expiresAt]
  );
}

async function deleteSessionByHash(tokenHash) {
  const db = getPool();
  if (!db) return;
  await db.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
}

async function deleteUserById(userId) {
  const db = getPool();
  if (!db) return;
  await db.query("DELETE FROM users WHERE id = $1", [userId]);
}

async function pruneExpiredSessions(now = Date.now()) {
  const db = getPool();
  if (!db) return;
  await db.query("DELETE FROM sessions WHERE expires_at <= $1", [now]);
}

async function insertMatch(match) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO matches (match_number, room_id, players, winner_id, winner_name, win_reason, completed_at, match_type, details)
     VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9::jsonb)
     ON CONFLICT (match_number) DO NOTHING`,
    [
      match.matchNumber,
      match.roomId,
      JSON.stringify(match.players),
      match.winnerId || null,
      match.winnerName || null,
      match.winReason,
      match.completedAt,
      match.matchType || "1v1",
      match.details ? JSON.stringify(match.details) : null,
    ]
  );
}

async function closeDb() {
  if (pool) {
    const active = pool;
    pool = null;
    await active.end();
  }
}

module.exports = {
  isEnabled,
  initDb,
  loadDurableData,
  upsertUser,
  upsertTournament,
  upsertSetting,
  upsertSession,
  deleteSessionByHash,
  deleteUserById,
  pruneExpiredSessions,
  insertMatch,
  closeDb,
};
