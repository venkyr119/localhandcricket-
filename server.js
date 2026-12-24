const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { promisify } = require("util");
const db = require("./db");
const tf = require("./teamFight");

const scryptAsync = promisify(crypto.scrypt);

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const normalized = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf("=");
    if (eqIndex === -1) continue;
    const key = normalized.slice(0, eqIndex).trim();
    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile(path.join(__dirname, ".env"));

const HOST = (process.env.HOST || "0.0.0.0").trim();
const PORT = Number(process.env.PORT) || 3000;
const APP_URL = (
  process.env.APP_URL || `http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`
)
  .trim()
  .replace(/\/+$/, "");
const API_BASE_URL = (process.env.API_BASE_URL || "").trim().replace(/\/+$/, "");
const CORS_ORIGINS = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const DEFAULT_HOST_HEADER = (() => {
  try {
    return new URL(APP_URL).host;
  } catch {
    return `localhost:${PORT}`;
  }
})();

const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");
const CHALLENGES_FILE = path.join(DATA_DIR, "challenges.json");
const ROOMS_FILE = path.join(DATA_DIR, "rooms.json");
const TEAM_ROOMS_FILE = path.join(DATA_DIR, "team_rooms.json");
const MATCHES_FILE = path.join(DATA_DIR, "matches.json");

const SESSION_COOKIE = "sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ACTIVE_WINDOW_MS = 1000 * 15; // 15 seconds heartbeat window
const MAX_BODY_BYTES = 64 * 1024; // 64 KB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Hand Cricket timing & rules (configurable via .env)
const ROUND_DURATION_MS = Math.max(2000, Number(process.env.ROUND_DURATION_MS) || 10 * 1000); // 10s ball timer shown to players
const PICK_WINDOW_MS = Math.min(
  ROUND_DURATION_MS - 500,
  Math.max(1000, Number(process.env.PICK_WINDOW_MS) || 7 * 1000)
); // Players may pick until 3s remain on the 10s timer
const REVEAL_EARLY_MS = Math.max(500, Number(process.env.REVEAL_EARLY_MS) || 2500); // Brief reveal pause when both players pick early
const MAX_CONSECUTIVE_DEFAULTS = 3; // 3 default picks in a row forfeits the match
const MAX_BALL_HISTORY = 30;
const GAME_TIMING = {
  roundDurationMs: ROUND_DURATION_MS,
  pickWindowMs: PICK_WINDOW_MS,
  revealEarlyMs: REVEAL_EARLY_MS,
};

// In-memory store tuning for 100+ users & 50+ concurrent live battle rooms
const FLUSH_DEBOUNCE_MS = 300;
const PRUNE_INTERVAL_MS = 30 * 1000;
const GAME_TICK_MS = 500;
const SSE_HEARTBEAT_MS = 10 * 1000;
const MAX_CLOSED_ROOMS = 50;
const CLOSED_ROOM_TTL_MS = 60 * 60 * 1000; // 1 hour
const RESOLVED_CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// In-memory presence map: userId -> lastSeen timestamp (ms)
const activePresence = new Map();
// Active SSE streams: clientId -> { res, userId, roomId }
const sseClients = new Map();
let nextSseClientId = 1;
let cachedStats = null;
let lobbyBroadcastTimer = null;

// In-memory JSON store & flush coordination
const store = {
  users: [],
  sessions: {},
  challenges: [],
  rooms: [],
  teamRooms: [],
  matches: [],
  loaded: false,
};
const storeFiles = {
  users: USERS_FILE,
  sessions: SESSIONS_FILE,
  challenges: CHALLENGES_FILE,
  rooms: ROOMS_FILE,
  teamRooms: TEAM_ROOMS_FILE,
  matches: MATCHES_FILE,
};
const flushTimers = new Map();
const dirtyKeys = new Set();
let pruneTimer = null;
let gameTickTimer = null;
let sseHeartbeatTimer = null;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function ensureJsonFile(filePath, fallbackValue) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallbackValue, null, 2) + "\n", "utf8");
  }
}

function readJsonFile(filePath, fallbackValue) {
  ensureJsonFile(filePath, fallbackValue);
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) return fallbackValue;
  return JSON.parse(raw);
}

function writeJsonFile(filePath, data) {
  ensureJsonFile(filePath, data);
  const payload = JSON.stringify(data, null, 2) + "\n";
  const tempFile = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString("hex")}.tmp`;
  fs.writeFileSync(tempFile, payload, "utf8");

  // Retry briefly for transient Windows / OneDrive EPERM or EBUSY file locks
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      fs.renameSync(tempFile, filePath);
      return;
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EBUSY" || err.code === "EACCES")) {
        if (attempt < 2) continue;
      } else {
        break;
      }
    }
  }

  try {
    fs.writeFileSync(filePath, payload, "utf8");
  } finally {
    try {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch {
      // Ignore cleanup failure for temp file
    }
  }
}

function initStore() {
  const loadedUsers = readJsonFile(USERS_FILE, []);
  const loadedSessions = readJsonFile(SESSIONS_FILE, {});
  const loadedChallenges = readJsonFile(CHALLENGES_FILE, []);
  const loadedRooms = readJsonFile(ROOMS_FILE, []);
  const loadedTeamRooms = readJsonFile(TEAM_ROOMS_FILE, []);
  const loadedMatches = readJsonFile(MATCHES_FILE, []);

  store.users = Array.isArray(loadedUsers) ? loadedUsers : [];
  store.sessions =
    loadedSessions && typeof loadedSessions === "object" && !Array.isArray(loadedSessions)
      ? loadedSessions
      : {};
  store.challenges = Array.isArray(loadedChallenges) ? loadedChallenges : [];
  store.rooms = Array.isArray(loadedRooms) ? loadedRooms : [];
  store.teamRooms = Array.isArray(loadedTeamRooms) ? loadedTeamRooms : [];
  store.matches = Array.isArray(loadedMatches) ? loadedMatches : [];
  store.loaded = true;
}

function ensureStoreLoaded() {
  if (!store.loaded) {
    initStore();
  }
}

function flushKey(key) {
  if (flushTimers.has(key)) {
    clearTimeout(flushTimers.get(key));
    flushTimers.delete(key);
  }
  dirtyKeys.delete(key);
  // Skip local JSON disk writes for durable tables when Neon Postgres is enabled
  if (db.isEnabled() && (key === "users" || key === "sessions" || key === "matches")) {
    return;
  }
  try {
    writeJsonFile(storeFiles[key], store[key]);
  } catch (err) {
    dirtyKeys.add(key);
    console.error(`Failed to flush ${key}.json:`, err.message);
  }
}

function scheduleFlush(key) {
  dirtyKeys.add(key);
  if (flushTimers.has(key)) return;
  const timer = setTimeout(() => {
    flushTimers.delete(key);
    if (dirtyKeys.has(key)) {
      flushKey(key);
    }
  }, FLUSH_DEBOUNCE_MS);
  if (typeof timer.unref === "function") timer.unref();
  flushTimers.set(key, timer);
}

function flushAll() {
  for (const key of Object.keys(storeFiles)) {
    if (dirtyKeys.has(key) || flushTimers.has(key)) {
      flushKey(key);
    }
  }
}

function pruneStore(now = Date.now()) {
  ensureStoreLoaded();

  // Prune expired sessions
  let sessionsChanged = false;
  for (const [tokenHash, entry] of Object.entries(store.sessions)) {
    if (!entry || entry.expiresAt <= now) {
      delete store.sessions[tokenHash];
      sessionsChanged = true;
    }
  }
  if (sessionsChanged) {
    scheduleFlush("sessions");
    if (db.isEnabled()) {
      db.pruneExpiredSessions(now).catch((err) =>
        console.error("Failed to prune Postgres sessions:", err.message)
      );
    }
  }

  // Prune stale presence entries
  let presenceChanged = false;
  for (const [userId, lastSeen] of activePresence.entries()) {
    if (now - lastSeen > ACTIVE_WINDOW_MS) {
      activePresence.delete(userId);
      presenceChanged = true;
    }
  }
  if (presenceChanged) scheduleLobbyBroadcast();

  // Prune resolved challenges older than RESOLVED_CHALLENGE_TTL_MS
  const nextChallenges = store.challenges.filter((c) => {
    if (c.status === "pending") return true;
    const updatedMs = Date.parse(c.updatedAt || c.createdAt || "");
    return Number.isFinite(updatedMs) && now - updatedMs <= RESOLVED_CHALLENGE_TTL_MS;
  });
  if (nextChallenges.length !== store.challenges.length) {
    store.challenges = nextChallenges;
    scheduleFlush("challenges");
  }

  // Keep all active rooms; keep only recent closed rooms up to MAX_CLOSED_ROOMS
  const activeRooms = [];
  const closedRooms = [];
  for (const room of store.rooms) {
    if (room.status === "active") {
      activeRooms.push(room);
    } else {
      const closedMs = Date.parse(room.closedAt || room.createdAt || "");
      if (Number.isFinite(closedMs) && now - closedMs <= CLOSED_ROOM_TTL_MS) {
        closedRooms.push(room);
      }
    }
  }
  closedRooms.sort((a, b) => Date.parse(b.closedAt || 0) - Date.parse(a.closedAt || 0));
  const keptClosed = closedRooms.slice(0, MAX_CLOSED_ROOMS);
  const nextRooms = activeRooms.concat(keptClosed);
  if (nextRooms.length !== store.rooms.length) {
    store.rooms = nextRooms;
    scheduleFlush("rooms");
  }

  // Keep all open/playing team rooms; prune old finished/closed ones
  const nextTeamRooms = store.teamRooms.filter((r) => {
    if (r.status === "open" || r.status === "playing") return true;
    const endedMs = Date.parse(r.closedAt || r.createdAt || "");
    return Number.isFinite(endedMs) && now - endedMs <= CLOSED_ROOM_TTL_MS;
  });
  if (nextTeamRooms.length !== store.teamRooms.length) {
    store.teamRooms = nextTeamRooms;
    scheduleFlush("teamRooms");
  }
}

function readUsers() {
  ensureStoreLoaded();
  return store.users;
}

function saveUsers(users) {
  store.users = users;
  flushKey("users");
}

function saveUserRecord(user) {
  if (db.isEnabled()) {
    db.upsertUser(user).catch((err) => console.error("Failed to save user to Postgres:", err.message));
  }
}

function readSessions() {
  ensureStoreLoaded();
  return store.sessions;
}

function saveSessions(sessions) {
  store.sessions = sessions;
  flushKey("sessions");
}

function readChallenges() {
  ensureStoreLoaded();
  return store.challenges;
}

function saveChallenges(challenges) {
  store.challenges = challenges;
  scheduleFlush("challenges");
  scheduleLobbyBroadcast();
}

function readRooms() {
  ensureStoreLoaded();
  return store.rooms;
}

function saveRooms(rooms) {
  store.rooms = rooms;
  scheduleFlush("rooms");
  scheduleLobbyBroadcast();
}

function readTeamRooms() {
  ensureStoreLoaded();
  return store.teamRooms;
}

function saveTeamRooms(teamRooms) {
  store.teamRooms = teamRooms;
  scheduleFlush("teamRooms");
  scheduleLobbyBroadcast();
}

function getActiveTeamRoomForUser(userId, teamRooms = readTeamRooms()) {
  return (
    teamRooms.find(
      (r) => (r.status === "open" || r.status === "playing") && Boolean(tf.findUserSlot(r, userId))
    ) || null
  );
}

function broadcastTeamRoomUpdate(room, now = Date.now()) {
  if (!room || sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    if (client.teamRoomId === room.id) {
      writeSseEvent(client, "team_room", {
        room: tf.sanitizeTeamRoom(room, client.userId, now, GAME_TIMING),
      });
    }
  }
}

function writeSseEvent(client, eventName, payload) {
  try {
    client.res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    sseClients.delete(client.id);
  }
}

function scheduleLobbyBroadcast() {
  if (sseClients.size === 0 || lobbyBroadcastTimer) return;
  lobbyBroadcastTimer = setTimeout(() => {
    lobbyBroadcastTimer = null;
    for (const client of sseClients.values()) {
      if (!client.roomId) {
        writeSseEvent(client, "lobby", { ts: Date.now() });
      }
    }
  }, 50);
  if (typeof lobbyBroadcastTimer.unref === "function") lobbyBroadcastTimer.unref();
}

function broadcastRoomUpdate(room, now = Date.now()) {
  if (!room || sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    if (client.roomId === room.id) {
      writeSseEvent(client, "room", { room: sanitizeRoomForUser(room, client.userId, now) });
    }
  }
}

function broadcastRecordsUpdate() {
  if (sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    if (!client.roomId) {
      writeSseEvent(client, "records", { ts: Date.now() });
    }
  }
}

function getCachedRankings() {
  if (!cachedStats) {
    cachedStats = buildPlayerStatsList(readMatches());
  }
  return cachedStats;
}

function invalidateStatsCache() {
  cachedStats = null;
}

function readMatches() {
  ensureStoreLoaded();
  return store.matches;
}

function saveMatches(matches) {
  store.matches = matches;
  scheduleFlush("matches");
}

function recordFinishedMatch(room) {
  const game = room && room.game;
  if (!game || game.phase !== "finished" || game.recorded) return;

  const matches = readMatches();
  const nextMatchNumber = matches.length
    ? Math.max(...matches.map((m) => Number(m.matchNumber) || 0)) + 1
    : 1;
  const winnerPlayer = room.players.find((p) => p.id === game.winnerId) || null;
  const playerStats = game.playerStats || {};

  const record = {
    matchNumber: nextMatchNumber,
    roomId: room.id,
    matchType: "1v1",
    players: room.players.map((p) => {
      const s = playerStats[p.id] || {};
      return {
        id: p.id,
        name: p.name,
        runs: Number((game.scores && game.scores[p.id]) || 0),
        ballsFaced: Number(s.ballsFaced || 0),
        out: Boolean(s.out),
        ballsBowled: Number(s.ballsBowled || 0),
        runsConceded: Number(s.runsConceded || 0),
        wickets: Number(s.wickets || 0),
      };
    }),
    winnerId: winnerPlayer ? winnerPlayer.id : null,
    winnerName: winnerPlayer ? winnerPlayer.name : null,
    winReason: game.winReason || "Match completed.",
    completedAt: new Date().toISOString(),
    details: {
      ballLog: Array.isArray(game.ballLog) ? game.ballLog : [],
    },
  };

  matches.push(record);
  saveMatches(matches);
  invalidateStatsCache();
  game.recorded = true;
  if (db.isEnabled()) {
    db.insertMatch(record).catch((err) =>
      console.error("Failed to insert match into Postgres:", err.message)
    );
  }
  broadcastRecordsUpdate();
}

function recordFinishedTeamMatch(room) {
  const game = room && room.game;
  if (!game || room.status !== "finished" || game.phase !== "finished" || game.recorded) return;

  const matches = readMatches();
  const nextMatchNumber = matches.length
    ? Math.max(...matches.map((m) => Number(m.matchNumber) || 0)) + 1
    : 1;
  const [teamA, teamB] = room.teams;
  const statsMap = game.playerStats || {};
  const allStats = Object.values(statsMap);

  const record = {
    matchNumber: nextMatchNumber,
    roomId: room.id,
    matchType: "team",
    players: allStats.map((s) => ({
      id: s.id,
      name: s.name,
      teamId: s.teamId,
      teamName: s.teamId === "teamA" ? teamA.name : teamB.name,
      isCaptain: Boolean(s.isCaptain),
      runs: Number(s.runs || 0),
      ballsFaced: Number(s.ballsFaced || 0),
      out: Boolean(s.out),
      ballsBowled: Number(s.ballsBowled || 0),
      runsConceded: Number(s.runsConceded || 0),
      wickets: Number(s.wickets || 0),
    })),
    winnerId: game.winnerTeamId || null,
    winnerName: game.winnerTeamName || null,
    winReason: game.winReason || "Team match completed.",
    completedAt: new Date().toISOString(),
    details: {
      teams: [
        {
          id: teamA.id,
          name: teamA.name,
          score: Number(teamA.score || 0),
          wickets: Number(teamA.wickets || 0),
          captainId: game.captainIds ? game.captainIds.teamA : null,
          captainName: teamA.captainName || null,
        },
        {
          id: teamB.id,
          name: teamB.name,
          score: Number(teamB.score || 0),
          wickets: Number(teamB.wickets || 0),
          captainId: game.captainIds ? game.captainIds.teamB : null,
          captainName: teamB.captainName || null,
        },
      ],
      captainIds: game.captainIds || {},
      ballLog: Array.isArray(game.ballLog) ? game.ballLog : [],
    },
  };

  matches.push(record);
  saveMatches(matches);
  invalidateStatsCache();
  game.recorded = true;
  if (db.isEnabled()) {
    db.insertMatch(record).catch((err) =>
      console.error("Failed to insert team match into Postgres:", err.message)
    );
  }
  broadcastRecordsUpdate();
}

function calcEconomy(runsConceded, ballsBowled) {
  if (!ballsBowled || ballsBowled <= 0) return 0;
  return Number(((runsConceded / ballsBowled) * 6).toFixed(2));
}

function buildOversSummary(ballLog) {
  const inningsMap = new Map();
  for (const ball of Array.isArray(ballLog) ? ballLog : []) {
    const inn = Number(ball.innings) || 1;
    if (!inningsMap.has(inn)) inningsMap.set(inn, new Map());
    const oversMap = inningsMap.get(inn);
    const overNum = Number(ball.over) || 0;
    if (!oversMap.has(overNum)) oversMap.set(overNum, { overNumber: overNum + 1, runs: 0, wickets: 0, balls: [] });
    const over = oversMap.get(overNum);
    over.runs += Number(ball.runs) || 0;
    if (ball.outcome === "OUT") over.wickets += 1;
    over.balls.push(ball);
  }

  return Array.from(inningsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([innings, oversMap]) => ({
      innings,
      overs: Array.from(oversMap.values()).sort((a, b) => a.overNumber - b.overNumber),
    }));
}

function buildPlayerStatsList(matches, filterType = null) {
  const statsById = new Map();

  for (const match of matches) {
    const type = match.matchType || "1v1";
    if (filterType && type !== filterType) continue;
    if (!Array.isArray(match.players)) continue;
    for (const p of match.players) {
      let entry = statsById.get(p.id);
      if (!entry) {
        entry = {
          playerId: p.id,
          playerName: p.name,
          matchesPlayed: 0,
          totalRuns: 0,
          ballsFaced: 0,
          ballsBowled: 0,
          runsConceded: 0,
          wickets: 0,
          wins: 0,
          avgRuns: 0,
          economy: 0,
        };
        statsById.set(p.id, entry);
      }
      entry.playerName = p.name || entry.playerName;
      entry.matchesPlayed += 1;
      entry.totalRuns += Number(p.runs) || 0;
      entry.ballsFaced += Number(p.ballsFaced) || 0;
      entry.ballsBowled += Number(p.ballsBowled) || 0;
      entry.runsConceded += Number(p.runsConceded) || 0;
      entry.wickets += Number(p.wickets) || 0;
      if (type === "team") {
        if (match.winnerId && p.teamId && match.winnerId === p.teamId) {
          entry.wins += 1;
        }
      } else if (match.winnerId && match.winnerId === p.id) {
        entry.wins += 1;
      }
    }
  }

  return Array.from(statsById.values())
    .map((entry) => ({
      ...entry,
      avgRuns: entry.matchesPlayed > 0 ? Number((entry.totalRuns / entry.matchesPlayed).toFixed(2)) : 0,
      economy: calcEconomy(entry.runsConceded, entry.ballsBowled),
    }))
    .sort((a, b) => {
      if (b.avgRuns !== a.avgRuns) return b.avgRuns - a.avgRuns;
      if (b.totalRuns !== a.totalRuns) return b.totalRuns - a.totalRuns;
      return b.wins - a.wins;
    });
}

function buildCaptainStatsList(matches) {
  const capById = new Map();

  for (const match of matches) {
    if ((match.matchType || "1v1") !== "team") continue;
    if (!Array.isArray(match.players)) continue;
    for (const p of match.players) {
      if (!p.isCaptain) continue;
      let entry = capById.get(p.id);
      if (!entry) {
        entry = {
          playerId: p.id,
          playerName: p.name,
          matchesCaptained: 0,
          wins: 0,
          totalRuns: 0,
          ballsBowled: 0,
          runsConceded: 0,
          wickets: 0,
          avgRuns: 0,
          economy: 0,
        };
        capById.set(p.id, entry);
      }
      entry.playerName = p.name || entry.playerName;
      entry.matchesCaptained += 1;
      entry.totalRuns += Number(p.runs) || 0;
      entry.ballsBowled += Number(p.ballsBowled) || 0;
      entry.runsConceded += Number(p.runsConceded) || 0;
      entry.wickets += Number(p.wickets) || 0;
      if (match.winnerId && p.teamId && match.winnerId === p.teamId) {
        entry.wins += 1;
      }
    }
  }

  return Array.from(capById.values())
    .map((entry) => ({
      ...entry,
      avgRuns:
        entry.matchesCaptained > 0
          ? Number((entry.totalRuns / entry.matchesCaptained).toFixed(2))
          : 0,
      economy: calcEconomy(entry.runsConceded, entry.ballsBowled),
    }))
    .sort((a, b) => {
      if (b.totalRuns !== a.totalRuns) return b.totalRuns - a.totalRuns;
      if (b.avgRuns !== a.avgRuns) return b.avgRuns - a.avgRuns;
      return a.economy - b.economy;
    });
}

function touchPresence(userId) {
  const wasActive = isUserActive(userId);
  activePresence.set(userId, Date.now());
  if (!wasActive) {
    scheduleLobbyBroadcast();
  }
}

function removePresence(userId) {
  if (activePresence.delete(userId)) {
    scheduleLobbyBroadcast();
  }
}

function isUserActive(userId, now = Date.now()) {
  const lastSeen = activePresence.get(userId);
  if (!lastSeen) return false;
  if (now - lastSeen > ACTIVE_WINDOW_MS) {
    activePresence.delete(userId);
    return false;
  }
  return true;
}

function getActiveRoomForUser(userId, rooms = readRooms()) {
  return (
    rooms.find(
      (room) =>
        room.status === "active" &&
        Array.isArray(room.players) &&
        room.players.some((p) => p.id === userId)
    ) || null
  );
}

function createInitialGame(players) {
  const p0 = players[0].id;
  const p1 = players[1].id;
  return {
    phase: "toss_wait_flip", // toss_wait_flip | toss_wait_call | toss_result | ready_check | playing | finished
    tossFlipperId: p0,
    tossCallerId: p1,
    tossFlippedAt: null,
    tossCall: null,
    tossResult: null,
    tossWinnerId: null,
    tossChoice: null,
    firstBatterId: null,
    firstBowlerId: null,
    readyPlayerIds: [],
    rematchPlayerIds: [],
    innings: 1,
    inningsBalls: 0,
    batterId: null,
    bowlerId: null,
    scores: { [p0]: 0, [p1]: 0 },
    playerStats: {
      [p0]: { runs: 0, ballsFaced: 0, out: false, ballsBowled: 0, runsConceded: 0, wickets: 0 },
      [p1]: { runs: 0, ballsFaced: 0, out: false, ballsBowled: 0, runsConceded: 0, wickets: 0 },
    },
    target: null,
    round: 0,
    roundPhase: "picking", // picking | reveal
    roundStartedAt: null,
    roundPickDeadlineAt: null,
    roundEndsAt: null,
    revealEndsAt: null,
    currentPicks: {}, // playerId -> { number, isDefault, pickedAt }
    consecutiveDefaults: { [p0]: 0, [p1]: 0 },
    lastRoundResult: null,
    ballHistory: [],
    ballLog: [],
    winnerId: null,
    winReason: null,
  };
}

function startNewRound(game, now) {
  game.round += 1;
  game.roundPhase = "picking";
  game.roundStartedAt = now;
  game.roundPickDeadlineAt = now + PICK_WINDOW_MS;
  game.roundEndsAt = now + ROUND_DURATION_MS;
  game.revealEndsAt = null;
  game.currentPicks = {};
}

function resolveCurrentRound(room, now, resolvedByTimeout) {
  const game = room.game;
  const [p0, p1] = room.players;
  const picks = {};

  for (const player of room.players) {
    const existing = game.currentPicks[player.id];
    if (existing && typeof existing.number === "number") {
      picks[player.id] = {
        number: existing.number,
        isDefault: false,
        pickedAt: existing.pickedAt,
      };
      game.consecutiveDefaults[player.id] = 0;
    } else {
      picks[player.id] = {
        number: 1 + crypto.randomInt(6),
        isDefault: true,
        pickedAt: now,
      };
      game.consecutiveDefaults[player.id] = (game.consecutiveDefaults[player.id] || 0) + 1;
    }
  }

  game.currentPicks = picks;

  const p0Streak = game.consecutiveDefaults[p0.id] || 0;
  const p1Streak = game.consecutiveDefaults[p1.id] || 0;
  const batter = room.players.find((p) => p.id === game.batterId);
  const bowler = room.players.find((p) => p.id === game.bowlerId);
  const batterPick = picks[batter.id];
  const bowlerPick = picks[bowler.id];

  // Check 3 consecutive default picks forfeit rule first
  if (!game.playerStats) {
    game.playerStats = {
      [p0.id]: { runs: game.scores[p0.id] || 0, ballsFaced: 0, out: false, ballsBowled: 0, runsConceded: 0, wickets: 0 },
      [p1.id]: { runs: game.scores[p1.id] || 0, ballsFaced: 0, out: false, ballsBowled: 0, runsConceded: 0, wickets: 0 },
    };
  }
  if (!Array.isArray(game.ballLog)) game.ballLog = [];
  if (typeof game.inningsBalls !== "number") game.inningsBalls = 0;

  const inningsBefore = game.innings;
  const ballNumberInInnings = game.inningsBalls + 1;
  const overIndex = Math.floor((ballNumberInInnings - 1) / 6);
  const ballInOver = ((ballNumberInInnings - 1) % 6) + 1;

  if (p0Streak >= MAX_CONSECUTIVE_DEFAULTS || p1Streak >= MAX_CONSECUTIVE_DEFAULTS) {
    let winnerId = null;
    let winReason = "";

    if (p0Streak >= MAX_CONSECUTIVE_DEFAULTS && p1Streak >= MAX_CONSECUTIVE_DEFAULTS) {
      winnerId = null;
      winReason = "Both players had 3 default picks in a row — match drawn!";
    } else if (p0Streak >= MAX_CONSECUTIVE_DEFAULTS) {
      winnerId = p1.id;
      winReason = `${p0.name} had 3 default picks in a row — ${p1.name} wins!`;
    } else {
      winnerId = p0.id;
      winReason = `${p1.name} had 3 default picks in a row — ${p0.name} wins!`;
    }

    const result = {
      round: game.round,
      innings: inningsBefore,
      batterId: batter.id,
      batterName: batter.name,
      bowlerId: bowler.id,
      bowlerName: bowler.name,
      picks,
      outcome: "FORFEIT",
      runsScored: 0,
      note: winReason,
      resolvedAt: now,
    };

    game.lastRoundResult = result;
    game.ballHistory.push(result);
    if (game.ballHistory.length > MAX_BALL_HISTORY) {
      game.ballHistory = game.ballHistory.slice(-MAX_BALL_HISTORY);
    }
    game.ballLog.push({
      innings: inningsBefore,
      ballNumber: ballNumberInInnings,
      over: overIndex,
      ballInOver,
      batterId: batter.id,
      batterName: batter.name,
      bowlerId: bowler.id,
      bowlerName: bowler.name,
      batterPick: batterPick.number,
      bowlerPick: bowlerPick.number,
      batterDefault: batterPick.isDefault,
      bowlerDefault: bowlerPick.isDefault,
      outcome: "FORFEIT",
      runs: 0,
    });

    game.phase = "finished";
    game.winnerId = winnerId;
    game.winReason = winReason;
    game.rematchPlayerIds = [];
    recordFinishedMatch(room);
    return;
  }

  game.inningsBalls += 1;
  const batterStat = game.playerStats[batter.id];
  const bowlerStat = game.playerStats[bowler.id];
  if (batterStat) batterStat.ballsFaced += 1;
  if (bowlerStat) bowlerStat.ballsBowled += 1;

  let outcome = "RUNS";
  let runsScored = 0;
  let note = "";
  let matchEnded = false;

  if (batterPick.number === bowlerPick.number) {
    outcome = "OUT";
    if (batterStat) batterStat.out = true;
    if (bowlerStat) bowlerStat.wickets += 1;
    if (game.innings === 1) {
      game.target = game.scores[batter.id] + 1;
      note = `OUT! ${batter.name} scored ${game.scores[batter.id]}. ${bowler.name} needs ${game.target} to win!`;
      game.innings = 2;
      game.inningsBalls = 0;
      game.batterId = bowler.id;
      game.bowlerId = batter.id;
    } else {
      matchEnded = true;
      const chaserScore = game.scores[batter.id];
      const defenderScore = game.scores[bowler.id];
      if (chaserScore < defenderScore) {
        const margin = defenderScore - chaserScore;
        game.winnerId = bowler.id;
        game.winReason = `OUT! ${bowler.name} wins by ${margin} run${margin === 1 ? "" : "s"}!`;
      } else if (chaserScore === defenderScore) {
        game.winnerId = null;
        game.winReason = `OUT! Scores level at ${chaserScore} — Match tied!`;
      } else {
        game.winnerId = batter.id;
        game.winReason = `${batter.name} wins!`;
      }
      note = game.winReason;
    }
  } else {
    outcome = "RUNS";
    runsScored = batterPick.number;
    game.scores[batter.id] += runsScored;
    if (batterStat) batterStat.runs += runsScored;
    if (bowlerStat) bowlerStat.runsConceded += runsScored;
    note = `${batter.name} scored ${runsScored} run${runsScored === 1 ? "" : "s"}!`;

    if (game.innings === 2 && game.scores[batter.id] >= game.target) {
      matchEnded = true;
      game.winnerId = batter.id;
      game.winReason = `${batter.name} chased down the target of ${game.target} and wins!`;
      note = game.winReason;
    }
  }

  const result = {
    round: game.round,
    innings: inningsBefore,
    ballNumber: ballNumberInInnings,
    over: overIndex,
    ballInOver,
    batterId: batter.id,
    batterName: batter.name,
    bowlerId: bowler.id,
    bowlerName: bowler.name,
    picks,
    outcome,
    runsScored,
    note,
    resolvedAt: now,
  };

  game.lastRoundResult = result;
  game.ballHistory.push(result);
  if (game.ballHistory.length > MAX_BALL_HISTORY) {
    game.ballHistory = game.ballHistory.slice(-MAX_BALL_HISTORY);
  }
  game.ballLog.push({
    innings: inningsBefore,
    ballNumber: ballNumberInInnings,
    over: overIndex,
    ballInOver,
    batterId: batter.id,
    batterName: batter.name,
    bowlerId: bowler.id,
    bowlerName: bowler.name,
    batterPick: batterPick.number,
    bowlerPick: bowlerPick.number,
    batterDefault: batterPick.isDefault,
    bowlerDefault: bowlerPick.isDefault,
    outcome,
    runs: runsScored,
  });

  if (matchEnded) {
    game.phase = "finished";
    game.rematchPlayerIds = [];
    recordFinishedMatch(room);
  } else {
    game.roundPhase = "reveal";
    game.revealEndsAt = resolvedByTimeout
      ? Math.max(now + 1200, game.roundEndsAt)
      : Math.min(game.roundEndsAt, now + REVEAL_EARLY_MS);
  }
}

function advanceGameState(room, now = Date.now()) {
  const game = room && room.game;
  if (!game || room.status !== "active" || game.phase !== "playing") return false;

  let changed = false;

  if (game.roundPhase === "picking" && game.roundPickDeadlineAt && now >= game.roundPickDeadlineAt) {
    resolveCurrentRound(room, now, true);
    changed = true;
  }

  if (
    game.phase === "playing" &&
    game.roundPhase === "reveal" &&
    game.revealEndsAt &&
    now >= game.revealEndsAt
  ) {
    startNewRound(game, now);
    changed = true;
  }

  return changed;
}

function sanitizeRoomForUser(room, userId, now = Date.now()) {
  const game = room.game;
  const isParticipant = room.players.some((p) => p.id === userId);
  const opponent = room.players.find((p) => p.id !== userId) || null;
  let safeGame = null;

  if (game) {
    const myPick =
      isParticipant && game.currentPicks && game.currentPicks[userId]
        ? game.currentPicks[userId]
        : null;
    const opponentPicked =
      isParticipant && opponent && game.currentPicks
        ? Boolean(game.currentPicks[opponent.id])
        : false;
    const pickStatuses = {};
    for (const p of room.players) {
      pickStatuses[p.id] = Boolean(game.currentPicks && game.currentPicks[p.id]);
    }

    safeGame = {
      ...game,
      myPick,
      opponentPicked,
      pickStatuses,
      currentPicks:
        game.roundPhase === "reveal" || game.phase === "finished" ? game.currentPicks : undefined,
      config: {
        roundDurationMs: ROUND_DURATION_MS,
        pickWindowMs: PICK_WINDOW_MS,
        lockRemainingMs: ROUND_DURATION_MS - PICK_WINDOW_MS,
        maxConsecutiveDefaults: MAX_CONSECUTIVE_DEFAULTS,
      },
    };
  }

  return {
    id: room.id,
    players: room.players,
    status: room.status,
    isSpectator: !isParticipant,
    createdAt: room.createdAt,
    closedAt: room.closedAt,
    closedBy: room.closedBy,
    closeReason: room.closeReason || null,
    game: safeGame,
    serverNow: now,
  };
}

function closeActiveRoomsForUser(user) {
  const rooms = readRooms();
  let changed = false;
  const nowIso = new Date().toISOString();

  for (const room of rooms) {
    if (
      room.status === "active" &&
      Array.isArray(room.players) &&
      room.players.some((p) => p.id === user.id)
    ) {
      room.status = "closed";
      room.closedAt = nowIso;
      room.closedBy = user.name;
      room.closeReason = `${user.name} left the battle room.`;
      broadcastRoomUpdate(room);
      changed = true;
    }
  }

  if (changed) {
    saveRooms(rooms);
  }
}

function cancelPendingChallengesForUser(userId) {
  const challenges = readChallenges();
  let changed = false;
  const nowIso = new Date().toISOString();

  for (const challenge of challenges) {
    if (
      challenge.status === "pending" &&
      (challenge.fromUserId === userId || challenge.toUserId === userId)
    ) {
      challenge.status = challenge.fromUserId === userId ? "cancelled" : "declined";
      challenge.updatedAt = nowIso;
      changed = true;
    }
  }

  if (changed) {
    saveChallenges(challenges);
  }
}

function enrichChallenge(challenge, usersById) {
  const fromUser = usersById.get(challenge.fromUserId);
  const toUser = usersById.get(challenge.toUserId);
  return {
    id: challenge.id,
    fromUserId: challenge.fromUserId,
    fromUserName: fromUser ? fromUser.name : "Unknown",
    fromUserEmail: fromUser ? fromUser.email : "",
    toUserId: challenge.toUserId,
    toUserName: toUser ? toUser.name : "Unknown",
    toUserEmail: toUser ? toUser.email : "",
    status: challenge.status,
    roomId: challenge.roomId || null,
    createdAt: challenge.createdAt,
    updatedAt: challenge.updatedAt,
  };
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return { salt, hash: derived.toString("hex") };
}

async function verifyPassword(password, salt, expectedHash) {
  const derived = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function isSecureRequest(req) {
  if (!req) return false;
  if (req.socket && req.socket.encrypted) return true;
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return proto === "https";
}

function buildSessionCookie(token, maxAgeSeconds, req) {
  const secure = isSecureRequest(req) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const sessions = readSessions();
  const now = Date.now();

  for (const [key, entry] of Object.entries(sessions)) {
    if (!entry || entry.expiresAt <= now) {
      delete sessions[key];
    }
  }

  const session = {
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions[tokenHash] = session;
  saveSessions(sessions);
  if (db.isEnabled()) {
    db.upsertSession(tokenHash, session).catch((err) =>
      console.error("Failed to save session to Postgres:", err.message)
    );
  }
  return token;
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const tokenHash = hashToken(token);
  const sessions = readSessions();
  const session = sessions[tokenHash];
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    delete sessions[tokenHash];
    saveSessions(sessions);
    if (db.isEnabled()) {
      db.deleteSessionByHash(tokenHash).catch((err) =>
        console.error("Failed to delete expired session from Postgres:", err.message)
      );
    }
    return null;
  }

  const users = readUsers();
  const user = users.find((u) => u.id === session.userId);
  if (!user) return null;

  return { user, tokenHash };
}

function deleteSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return;

  const tokenHash = hashToken(token);
  const sessions = readSessions();
  if (sessions[tokenHash]) {
    delete sessions[tokenHash];
    saveSessions(sessions);
    if (db.isEnabled()) {
      db.deleteSessionByHash(tokenHash).catch((err) =>
        console.error("Failed to delete session from Postgres:", err.message)
      );
    }
  }
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error("Request body is too large.");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          const err = new Error("JSON body must be an object.");
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error("Invalid JSON payload.");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", reject);
  });
}

function serveStaticFile(req, res, pathname) {
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== path.join(PUBLIC_DIR, "index.html")) {
    sendJson(res, 403, { error: "Forbidden." });
    return;
  }

  fs.stat(resolvedPath, (err, stats) => {
    if (err || !stats.isFile()) {
      sendJson(res, 404, { error: "Not found." });
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "X-Content-Type-Options": "nosniff",
    });

    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(resolvedPath).pipe(res);
  });
}

async function handleApiRequest(req, res, pathname) {
  if (req.method === "POST" && pathname === "/api/signup") {
    const body = await readJsonBody(req);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 2) {
      return sendJson(res, 400, { error: "Please enter your full name (at least 2 characters)." });
    }
    if (!EMAIL_RE.test(email)) {
      return sendJson(res, 400, { error: "Please enter a valid email address." });
    }
    if (password.length < 6) {
      return sendJson(res, 400, { error: "Password must be at least 6 characters long." });
    }

    const users = readUsers();
    if (users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: "An account with this email already exists." });
    }

    const { salt, hash } = await hashPassword(password);
    const newUser = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    saveUsers(users);
    saveUserRecord(newUser);

    const token = createSession(newUser.id);
    touchPresence(newUser.id);
    const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
    return sendJson(
      res,
      201,
      { user: sanitizeUser(newUser), message: "Account created successfully." },
      { "Set-Cookie": buildSessionCookie(token, maxAgeSeconds, req) }
    );
  }

  if (req.method === "POST" && pathname === "/api/login") {
    const body = await readJsonBody(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!EMAIL_RE.test(email) || !password) {
      return sendJson(res, 400, { error: "Please enter your email and password." });
    }

    const users = readUsers();
    const user = users.find((u) => u.email === email);
    if (!user || !(await verifyPassword(password, user.passwordSalt, user.passwordHash))) {
      return sendJson(res, 401, { error: "Invalid email or password." });
    }

    const token = createSession(user.id);
    touchPresence(user.id);
    const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
    return sendJson(
      res,
      200,
      { user: sanitizeUser(user), message: "Signed in successfully." },
      { "Set-Cookie": buildSessionCookie(token, maxAgeSeconds, req) }
    );
  }

  if (req.method === "POST" && pathname === "/api/logout") {
    const auth = getAuthenticatedUser(req);
    if (auth) {
      closeActiveRoomsForUser(auth.user);
      const teamRooms = readTeamRooms();
      let teamChanged = false;
      for (const tr of teamRooms) {
        if ((tr.status === "open" || tr.status === "playing") && tf.leaveTeamRoom(tr, auth.user)) {
          teamChanged = true;
          broadcastTeamRoomUpdate(tr);
        }
      }
      if (teamChanged) saveTeamRooms(teamRooms);
      cancelPendingChallengesForUser(auth.user.id);
      removePresence(auth.user.id);
    }
    deleteSession(req);
    return sendJson(
      res,
      200,
      { message: "Signed out." },
      { "Set-Cookie": buildSessionCookie("", 0, req) }
    );
  }

  if (req.method === "GET" && pathname === "/api/me") {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      return sendJson(res, 401, { error: "Not authenticated." });
    }
    touchPresence(auth.user.id);
    return sendJson(res, 200, { user: sanitizeUser(auth.user) });
  }

  // All lobby, challenge, and room endpoints require authentication
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return sendJson(res, 401, { error: "Not authenticated." });
  }
  const currentUser = auth.user;
  touchPresence(currentUser.id);

  if (req.method === "GET" && pathname === "/api/events") {
    const requestUrl = new URL(req.url, `http://${req.headers.host || DEFAULT_HOST_HEADER}`);
    const roomIdParam = (requestUrl.searchParams.get("roomId") || "").trim() || null;
    const teamRoomIdParam = (requestUrl.searchParams.get("teamRoomId") || "").trim() || null;

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    const clientId = nextSseClientId++;
    const client = {
      id: clientId,
      res,
      userId: currentUser.id,
      roomId: roomIdParam,
      teamRoomId: teamRoomIdParam,
    };
    sseClients.set(clientId, client);
    writeSseEvent(client, "connected", { ts: Date.now() });

    if (roomIdParam) {
      const rooms = readRooms();
      const room = rooms.find((r) => r.id === roomIdParam);
      if (room) {
        const now = Date.now();
        if (advanceGameState(room, now)) {
          saveRooms(rooms);
          broadcastRoomUpdate(room, now);
        } else {
          writeSseEvent(client, "room", { room: sanitizeRoomForUser(room, currentUser.id, now) });
        }
      }
    } else if (teamRoomIdParam) {
      const teamRooms = readTeamRooms();
      const tr = teamRooms.find((r) => r.id === teamRoomIdParam);
      if (tr) {
        const now = Date.now();
        if (tf.advanceTeamGameState(tr, now, GAME_TIMING)) {
          saveTeamRooms(teamRooms);
          broadcastTeamRoomUpdate(tr, now);
        } else {
          writeSseEvent(client, "team_room", {
            room: tf.sanitizeTeamRoom(tr, currentUser.id, now, GAME_TIMING),
          });
        }
      }
    } else {
      writeSseEvent(client, "lobby", { ts: Date.now() });
    }

    req.on("close", () => {
      sseClients.delete(clientId);
    });
    return;
  }

  if (req.method === "GET" && pathname === "/api/lobby") {
    const now = Date.now();
    const users = readUsers();
    const usersById = new Map(users.map((u) => [u.id, u]));
    const rooms = readRooms();
    const challenges = readChallenges();

    const activePlayerIds = new Set();
    for (const room of rooms) {
      if (room.status === "active" && Array.isArray(room.players)) {
        for (const p of room.players) {
          activePlayerIds.add(p.id);
        }
      }
    }

    const teamRooms = readTeamRooms();
    let teamRoomsChanged = false;
    for (const tr of teamRooms) {
      if (tr.status === "playing" && tf.advanceTeamGameState(tr, now, GAME_TIMING)) {
        teamRoomsChanged = true;
        if (tr.status === "finished") recordFinishedTeamMatch(tr);
      }
      if (tr.status === "open" || tr.status === "playing") {
        for (const p of tf.getAllRoomPlayers(tr)) {
          activePlayerIds.add(p.id);
        }
      }
    }
    if (teamRoomsChanged) {
      saveTeamRooms(teamRooms);
    }

    const activeUsers = users
      .filter((u) => u.id !== currentUser.id && isUserActive(u.id, now))
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        inRoom: activePlayerIds.has(u.id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const incomingChallenges = challenges
      .filter((c) => c.status === "pending" && c.toUserId === currentUser.id)
      .map((c) => enrichChallenge(c, usersById));

    const outgoingChallenges = challenges
      .filter((c) => c.status === "pending" && c.fromUserId === currentUser.id)
      .map((c) => enrichChallenge(c, usersById));

    const rawActiveRoom = getActiveRoomForUser(currentUser.id, rooms);
    let roomsChanged = false;
    for (const room of rooms) {
      if (room.status === "active" && advanceGameState(room, now)) {
        roomsChanged = true;
      }
    }
    if (roomsChanged) {
      saveRooms(rooms);
    }
    const activeRoom = rawActiveRoom ? sanitizeRoomForUser(rawActiveRoom, currentUser.id, now) : null;

    const liveMatches = rooms
      .filter((r) => r.status === "active" && Array.isArray(r.players) && r.players.length === 2)
      .map((r) => {
        const g = r.game || {};
        return {
          id: r.id,
          players: r.players.map((p) => ({
            id: p.id,
            name: p.name,
            score: Number((g.scores && g.scores[p.id]) || 0),
            isBatting: g.phase === "playing" && g.batterId === p.id,
          })),
          phase: g.phase || "toss_wait_flip",
          innings: g.innings || 1,
          round: g.round || 0,
          target: g.target || null,
          winnerId: g.winnerId || null,
        };
      });

    const rawActiveTeamRoom = getActiveTeamRoomForUser(currentUser.id, teamRooms);
    const activeTeamRoom = rawActiveTeamRoom
      ? tf.sanitizeTeamRoom(rawActiveTeamRoom, currentUser.id, now, GAME_TIMING)
      : null;

    const openTeamRooms = teamRooms
      .filter((tr) => tr.status === "open")
      .map((tr) => tf.summarizeTeamRoomForLobby(tr));

    const liveTeamMatches = teamRooms
      .filter((tr) => tr.status === "playing")
      .map((tr) => tf.summarizeTeamRoomForLobby(tr));

    const teamInvites = teamRooms
      .filter(
        (tr) =>
          tr.status === "open" &&
          Array.isArray(tr.invitedUserIds) &&
          tr.invitedUserIds.includes(currentUser.id)
      )
      .map((tr) => tf.summarizeTeamRoomForLobby(tr));

    return sendJson(res, 200, {
      activeUsers,
      incomingChallenges,
      outgoingChallenges,
      liveMatches,
      activeRoom,
      openTeamRooms,
      liveTeamMatches,
      teamInvites,
      activeTeamRoom,
    });
  }

  if (req.method === "GET" && pathname === "/api/records") {
    const matches = readMatches();
    const oneVOneMatches = matches
      .filter((m) => (m.matchType || "1v1") === "1v1")
      .map((m) => ({ ...m, matchType: "1v1" }))
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0));
    const teamMatches = matches
      .filter((m) => m.matchType === "team")
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0));

    const rankings1v1 = buildPlayerStatsList(matches, "1v1");
    const topPlayers = rankings1v1.slice(0, 3);
    const captainStats = buildCaptainStatsList(matches);

    return sendJson(res, 200, {
      topPlayers,
      rankings: rankings1v1,
      matches: oneVOneMatches,
      teamMatches,
      captainStats,
    });
  }

  const matchDetailMatch = pathname.match(/^\/api\/matches\/(\d+)$/);
  if (req.method === "GET" && matchDetailMatch) {
    const matchNumber = Number(matchDetailMatch[1]);
    const match = readMatches().find((m) => Number(m.matchNumber) === matchNumber);
    if (!match) {
      return sendJson(res, 404, { error: "Match record not found." });
    }
    const ballLog = (match.details && Array.isArray(match.details.ballLog)) ? match.details.ballLog : [];
    const inningsOvers = buildOversSummary(ballLog);
    const enrichedPlayers = (match.players || []).map((p) => ({
      ...p,
      economy: calcEconomy(Number(p.runsConceded || 0), Number(p.ballsBowled || 0)),
    }));
    return sendJson(res, 200, {
      match: {
        ...match,
        matchType: match.matchType || "1v1",
        players: enrichedPlayers,
        inningsOvers,
        ballLog,
      },
    });
  }

  if (req.method === "GET" && pathname === "/api/mystats") {
    const matches = readMatches();
    const playerRuns = getCachedRankings();
    const captainStats = buildCaptainStatsList(matches);
    const myCaptainStats = captainStats.find((c) => c.playerId === currentUser.id) || null;
    const mySummary = playerRuns.find((entry) => entry.playerId === currentUser.id) || {
      playerId: currentUser.id,
      playerName: currentUser.name,
      matchesPlayed: 0,
      totalRuns: 0,
      ballsFaced: 0,
      ballsBowled: 0,
      runsConceded: 0,
      wickets: 0,
      wins: 0,
      avgRuns: 0,
      economy: 0,
    };

    const myMatches = matches
      .filter((m) => Array.isArray(m.players) && m.players.some((p) => p.id === currentUser.id))
      .map((m) => {
        const type = m.matchType || "1v1";
        const me = m.players.find((p) => p.id === currentUser.id);
        let opponentName = "Opponent";
        let opponentRuns = 0;
        let result = "Tie";

        if (type === "team") {
          const teams = (m.details && m.details.teams) || [];
          const oppTeam = teams.find((t) => t.id !== me.teamId);
          opponentName = oppTeam ? oppTeam.name : "Opponent Team";
          opponentRuns = oppTeam ? Number(oppTeam.score || 0) : 0;
          if (m.winnerId) {
            result = m.winnerId === me.teamId ? "Won" : "Lost";
          }
        } else {
          const opp = m.players.find((p) => p.id !== currentUser.id) || { name: "Opponent", runs: 0 };
          opponentName = opp.name;
          opponentRuns = Number(opp.runs) || 0;
          if (m.winnerId) {
            result = m.winnerId === currentUser.id ? "Won" : "Lost";
          }
        }

        return {
          matchNumber: m.matchNumber,
          matchType: type,
          opponentName,
          myRuns: Number(me.runs) || 0,
          opponentRuns,
          result,
          completedAt: m.completedAt,
        };
      })
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0));

    return sendJson(res, 200, {
      ...mySummary,
      myCaptainStats,
      captainStats,
      playerRuns,
      myMatches,
    });
  }

  if (req.method === "POST" && pathname === "/api/challenges") {
    const body = await readJsonBody(req);
    const toUserId = typeof body.toUserId === "string" ? body.toUserId.trim() : "";

    if (!toUserId) {
      return sendJson(res, 400, { error: "Target user is required." });
    }
    if (toUserId === currentUser.id) {
      return sendJson(res, 400, { error: "You cannot challenge yourself." });
    }

    const users = readUsers();
    const usersById = new Map(users.map((u) => [u.id, u]));
    const targetUser = usersById.get(toUserId);
    if (!targetUser) {
      return sendJson(res, 404, { error: "User not found." });
    }
    if (!isUserActive(toUserId)) {
      return sendJson(res, 409, { error: `${targetUser.name} is no longer active.` });
    }

    const rooms = readRooms();
    if (getActiveRoomForUser(currentUser.id, rooms)) {
      return sendJson(res, 409, { error: "You are already in a battle room." });
    }
    if (getActiveRoomForUser(toUserId, rooms)) {
      return sendJson(res, 409, { error: `${targetUser.name} is already in a battle room.` });
    }

    const challenges = readChallenges();
    const existing = challenges.find(
      (c) =>
        c.status === "pending" &&
        c.fromUserId === currentUser.id &&
        c.toUserId === toUserId
    );
    if (existing) {
      return sendJson(res, 200, {
        challenge: enrichChallenge(existing, usersById),
        message: "Challenge already sent.",
      });
    }

    const nowIso = new Date().toISOString();
    const challenge = {
      id: crypto.randomUUID(),
      fromUserId: currentUser.id,
      toUserId,
      status: "pending",
      roomId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    challenges.push(challenge);
    saveChallenges(challenges);

    return sendJson(res, 201, {
      challenge: enrichChallenge(challenge, usersById),
      message: `Challenge sent to ${targetUser.name}.`,
    });
  }

  const challengeActionMatch = pathname.match(/^\/api\/challenges\/([^/]+)\/(accept|decline|cancel)$/);
  if (req.method === "POST" && challengeActionMatch) {
    const challengeId = decodeURIComponent(challengeActionMatch[1]);
    const action = challengeActionMatch[2];
    const challenges = readChallenges();
    const challenge = challenges.find((c) => c.id === challengeId);

    if (!challenge) {
      return sendJson(res, 404, { error: "Challenge not found." });
    }
    if (challenge.status !== "pending") {
      return sendJson(res, 409, { error: `This challenge is already ${challenge.status}.` });
    }

    const users = readUsers();
    const usersById = new Map(users.map((u) => [u.id, u]));
    const nowIso = new Date().toISOString();

    if (action === "cancel") {
      if (challenge.fromUserId !== currentUser.id) {
        return sendJson(res, 403, { error: "Only the sender can cancel this challenge." });
      }
      challenge.status = "cancelled";
      challenge.updatedAt = nowIso;
      saveChallenges(challenges);
      return sendJson(res, 200, {
        challenge: enrichChallenge(challenge, usersById),
        message: "Challenge cancelled.",
      });
    }

    if (challenge.toUserId !== currentUser.id) {
      return sendJson(res, 403, { error: "Only the invited user can respond to this challenge." });
    }

    if (action === "decline") {
      challenge.status = "declined";
      challenge.updatedAt = nowIso;
      saveChallenges(challenges);
      return sendJson(res, 200, {
        challenge: enrichChallenge(challenge, usersById),
        message: "Challenge declined.",
      });
    }

    // action === "accept"
    const fromUser = usersById.get(challenge.fromUserId);
    if (!fromUser) {
      challenge.status = "cancelled";
      challenge.updatedAt = nowIso;
      saveChallenges(challenges);
      return sendJson(res, 404, { error: "Challenger no longer exists." });
    }

    const rooms = readRooms();
    if (getActiveRoomForUser(currentUser.id, rooms)) {
      return sendJson(res, 409, { error: "You are already in a battle room." });
    }
    if (getActiveRoomForUser(fromUser.id, rooms)) {
      challenge.status = "declined";
      challenge.updatedAt = nowIso;
      saveChallenges(challenges);
      return sendJson(res, 409, { error: `${fromUser.name} is already in another battle room.` });
    }

    const players = [
      { id: fromUser.id, name: fromUser.name },
      { id: currentUser.id, name: currentUser.name },
    ];
    const room = {
      id: crypto.randomUUID(),
      players,
      status: "active",
      createdAt: nowIso,
      closedAt: null,
      closedBy: null,
      closeReason: null,
      game: createInitialGame(players),
    };

    rooms.push(room);
    saveRooms(rooms);

    challenge.status = "accepted";
    challenge.roomId = room.id;
    challenge.updatedAt = nowIso;

    // Close any other pending challenges involving either player
    for (const other of challenges) {
      if (other.id === challenge.id || other.status !== "pending") continue;
      const involvesPlayer =
        other.fromUserId === fromUser.id ||
        other.toUserId === fromUser.id ||
        other.fromUserId === currentUser.id ||
        other.toUserId === currentUser.id;
      if (involvesPlayer) {
        other.status = "cancelled";
        other.updatedAt = nowIso;
      }
    }
    saveChallenges(challenges);

    return sendJson(res, 200, {
      challenge: enrichChallenge(challenge, usersById),
      room: sanitizeRoomForUser(room, currentUser.id),
      message: "Challenge accepted! Entering battle room.",
    });
  }

  const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
  if (req.method === "GET" && roomMatch) {
    const roomId = decodeURIComponent(roomMatch[1]);
    const rooms = readRooms();
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Battle room not found." });
    }
    const now = Date.now();
    if (!room.game) {
      room.game = createInitialGame(room.players);
      saveRooms(rooms);
    } else if (advanceGameState(room, now)) {
      saveRooms(rooms);
    }
    return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
  }

  const gameActionMatch = pathname.match(
    /^\/api\/rooms\/([^/]+)\/game\/(flip|call|choose|ready|pick|rematch)$/
  );
  if (req.method === "POST" && gameActionMatch) {
    const roomId = decodeURIComponent(gameActionMatch[1]);
    const action = gameActionMatch[2];
    const now = Date.now();
    const rooms = readRooms();
    const room = rooms.find((r) => r.id === roomId);

    if (!room) {
      return sendJson(res, 404, { error: "Battle room not found." });
    }
    if (!room.players.some((p) => p.id === currentUser.id)) {
      return sendJson(res, 403, { error: "You are not a participant in this room." });
    }
    if (room.status !== "active") {
      return sendJson(res, 409, { error: "This battle room has been closed." });
    }

    if (!room.game) {
      room.game = createInitialGame(room.players);
    }
    const game = room.game;
    const advanced = advanceGameState(room, now);

    if (action === "flip") {
      if (game.phase !== "toss_wait_flip") {
        return sendJson(res, 409, { error: "Coin has already been flipped." });
      }
      if (currentUser.id !== game.tossFlipperId) {
        return sendJson(res, 403, { error: "Only the assigned player can flip the coin." });
      }
      game.phase = "toss_wait_call";
      game.tossFlippedAt = now;
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "call") {
      const body = await readJsonBody(req);
      const call = typeof body.call === "string" ? body.call.trim().toLowerCase() : "";
      if (call !== "heads" && call !== "tails") {
        return sendJson(res, 400, { error: "Please choose heads or tails." });
      }
      if (game.phase !== "toss_wait_call") {
        return sendJson(res, 409, { error: "Waiting for the coin to be flipped first." });
      }
      if (currentUser.id !== game.tossCallerId) {
        return sendJson(res, 403, { error: "Only the other player can call heads or tails." });
      }

      const result = crypto.randomInt(2) === 0 ? "heads" : "tails";
      game.tossCall = call;
      game.tossResult = result;
      game.tossWinnerId = result === call ? game.tossCallerId : game.tossFlipperId;
      game.phase = "toss_result";
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "choose") {
      const body = await readJsonBody(req);
      const choice = typeof body.choice === "string" ? body.choice.trim().toLowerCase() : "";
      if (choice !== "bat" && choice !== "bowl") {
        return sendJson(res, 400, { error: "Please choose bat or bowl." });
      }
      if (game.phase !== "toss_result") {
        return sendJson(res, 409, { error: "Toss choice is not available right now." });
      }
      if (currentUser.id !== game.tossWinnerId) {
        return sendJson(res, 403, { error: "Only the toss winner can choose bat or bowl." });
      }

      const otherPlayer = room.players.find((p) => p.id !== currentUser.id);
      game.tossChoice = choice;
      game.firstBatterId = choice === "bat" ? currentUser.id : otherPlayer.id;
      game.firstBowlerId = choice === "bat" ? otherPlayer.id : currentUser.id;
      game.batterId = game.firstBatterId;
      game.bowlerId = game.firstBowlerId;
      game.readyPlayerIds = [];
      game.phase = "ready_check";
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "ready") {
      if (game.phase !== "ready_check") {
        return sendJson(res, 409, { error: "Match is not waiting for players to get ready." });
      }
      if (!game.readyPlayerIds.includes(currentUser.id)) {
        game.readyPlayerIds.push(currentUser.id);
      }
      if (game.readyPlayerIds.length >= 2) {
        game.phase = "playing";
        game.innings = 1;
        game.batterId = game.firstBatterId;
        game.bowlerId = game.firstBowlerId;
        game.scores = {
          [room.players[0].id]: 0,
          [room.players[1].id]: 0,
        };
        game.target = null;
        game.round = 0;
        game.consecutiveDefaults = {
          [room.players[0].id]: 0,
          [room.players[1].id]: 0,
        };
        game.lastRoundResult = null;
        game.ballHistory = [];
        game.winnerId = null;
        game.winReason = null;
        startNewRound(game, now);
      }
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "pick") {
      const body = await readJsonBody(req);
      const number = Number(body.number);
      if (!Number.isInteger(number) || number < 1 || number > 6) {
        return sendJson(res, 400, { error: "Please pick a number between 1 and 6." });
      }
      if (advanced) {
        saveRooms(rooms);
      }
      if (game.phase !== "playing" || game.roundPhase !== "picking") {
        return sendJson(res, 409, { error: "Selection window is closed for this ball." });
      }
      if (now >= game.roundPickDeadlineAt) {
        advanceGameState(room, now);
        saveRooms(rooms);
        broadcastRoomUpdate(room, now);
        return sendJson(res, 409, {
          error: "Selection window closed! Random default pick applied.",
          room: sanitizeRoomForUser(room, currentUser.id, now),
        });
      }

      game.currentPicks[currentUser.id] = {
        number,
        isDefault: false,
        pickedAt: now,
      };

      const bothPicked = room.players.every((p) => Boolean(game.currentPicks[p.id]));
      if (bothPicked) {
        resolveCurrentRound(room, now, false);
      }
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "rematch") {
      if (game.phase !== "finished") {
        return sendJson(res, 409, { error: "Match is not finished yet." });
      }
      if (!Array.isArray(game.rematchPlayerIds)) {
        game.rematchPlayerIds = [];
      }
      if (!game.rematchPlayerIds.includes(currentUser.id)) {
        game.rematchPlayerIds.push(currentUser.id);
      }
      if (game.rematchPlayerIds.length >= 2) {
        const nextPlayers = [room.players[1], room.players[0]];
        room.players = nextPlayers;
        room.game = createInitialGame(nextPlayers);
      }
      saveRooms(rooms);
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }
  }

  const roomLeaveMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/leave$/);
  if (req.method === "POST" && roomLeaveMatch) {
    const roomId = decodeURIComponent(roomLeaveMatch[1]);
    const rooms = readRooms();
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Battle room not found." });
    }
    if (!room.players.some((p) => p.id === currentUser.id)) {
      return sendJson(res, 403, { error: "You are not a participant in this room." });
    }

    if (room.status === "active") {
      room.status = "closed";
      room.closedAt = new Date().toISOString();
      room.closedBy = currentUser.name;
      room.closeReason = `${currentUser.name} left the battle room.`;
      saveRooms(rooms);
      broadcastRoomUpdate(room);
    }

    return sendJson(res, 200, {
      room: sanitizeRoomForUser(room, currentUser.id),
      message: "Left battle room.",
    });
  }

  // Team Fight endpoints
  if (req.method === "POST" && pathname === "/api/team-rooms") {
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const teamRooms = readTeamRooms();
    if (getActiveRoomForUser(currentUser.id, rooms) || getActiveTeamRoomForUser(currentUser.id, teamRooms)) {
      return sendJson(res, 409, { error: "Leave your current room before creating a Team Fight room." });
    }
    const newRoom = tf.createTeamRoom({
      creator: currentUser,
      teamAName: body.teamAName,
      teamBName: body.teamBName,
    });
    teamRooms.push(newRoom);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    return sendJson(res, 201, {
      room: tf.sanitizeTeamRoom(newRoom, currentUser.id, now, GAME_TIMING),
    });
  }

  const teamRoomMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)$/);
  if (req.method === "GET" && teamRoomMatch) {
    const roomId = decodeURIComponent(teamRoomMatch[1]);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    const now = Date.now();
    if (tf.advanceTeamGameState(room, now, GAME_TIMING)) {
      if (room.status === "finished") recordFinishedTeamMatch(room);
      saveTeamRooms(teamRooms);
    }
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, GAME_TIMING),
    });
  }

  const teamRoomJoinMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/join$/);
  if (req.method === "POST" && teamRoomJoinMatch) {
    const roomId = decodeURIComponent(teamRoomJoinMatch[1]);
    const body = await readJsonBody(req);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (getActiveRoomForUser(currentUser.id, readRooms())) {
      return sendJson(res, 409, { error: "You are already in a 1v1 battle room." });
    }
    const otherActiveTeam = teamRooms.find(
      (r) => r.id !== roomId && (r.status === "open" || r.status === "playing") && Boolean(tf.findUserSlot(r, currentUser.id))
    );
    if (otherActiveTeam) {
      return sendJson(res, 409, { error: "Leave your other Team Fight room first." });
    }
    tf.joinSlot(room, currentUser, body.teamId, body.slotIndex);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, GAME_TIMING),
    });
  }

  const teamRoomInviteMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/invite$/);
  if (req.method === "POST" && teamRoomInviteMatch) {
    const roomId = decodeURIComponent(teamRoomInviteMatch[1]);
    const body = await readJsonBody(req);
    const toUserId = typeof body.toUserId === "string" ? body.toUserId.trim() : "";
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (room.creatorId !== currentUser.id) {
      return sendJson(res, 403, { error: "Only the room creator can invite players." });
    }
    if (room.status !== "open") {
      return sendJson(res, 409, { error: "Invites are only allowed before the match starts." });
    }
    if (!toUserId || toUserId === currentUser.id) {
      return sendJson(res, 400, { error: "Choose another player to invite." });
    }
    const targetUser = readUsers().find((u) => u.id === toUserId);
    if (!targetUser) {
      return sendJson(res, 404, { error: "User not found." });
    }
    if (tf.findUserSlot(room, toUserId)) {
      return sendJson(res, 409, { error: `${targetUser.name} is already in this room.` });
    }
    if (!Array.isArray(room.invitedUserIds)) room.invitedUserIds = [];
    if (!room.invitedUserIds.includes(toUserId)) {
      room.invitedUserIds.push(toUserId);
      saveTeamRooms(teamRooms);
      broadcastTeamRoomUpdate(room);
    }
    return sendJson(res, 200, {
      message: `Invited ${targetUser.name} to ${room.teams[0].name} vs ${room.teams[1].name}.`,
      room: tf.sanitizeTeamRoom(room, currentUser.id, Date.now(), GAME_TIMING),
    });
  }

  const teamRoomDismissMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/dismiss-invite$/);
  if (req.method === "POST" && teamRoomDismissMatch) {
    const roomId = decodeURIComponent(teamRoomDismissMatch[1]);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (room && Array.isArray(room.invitedUserIds)) {
      room.invitedUserIds = room.invitedUserIds.filter((id) => id !== currentUser.id);
      saveTeamRooms(teamRooms);
    }
    return sendJson(res, 200, { message: "Invite dismissed." });
  }

  const teamRoomStartMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/start$/);
  if (req.method === "POST" && teamRoomStartMatch) {
    const roomId = decodeURIComponent(teamRoomStartMatch[1]);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    tf.startTeamMatch(room, currentUser);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, GAME_TIMING),
    });
  }

  const teamRoomLeaveMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/leave$/);
  if (req.method === "POST" && teamRoomLeaveMatch) {
    const roomId = decodeURIComponent(teamRoomLeaveMatch[1]);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (!tf.findUserSlot(room, currentUser.id)) {
      return sendJson(res, 403, { error: "You are not a member of this Team Fight room." });
    }
    tf.leaveTeamRoom(room, currentUser);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, GAME_TIMING),
    });
  }

  const teamGameActionMatch = pathname.match(
    /^\/api\/team-rooms\/([^/]+)\/game\/(flip|call|choose|pick|select-batter|select-bowler|respond-bowler)$/
  );
  if (req.method === "POST" && teamGameActionMatch) {
    const roomId = decodeURIComponent(teamGameActionMatch[1]);
    const action = teamGameActionMatch[2];
    const body = action === "flip" ? {} : await readJsonBody(req);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (!tf.findUserSlot(room, currentUser.id)) {
      return sendJson(res, 403, { error: "Spectators cannot perform match actions." });
    }
    const now = Date.now();
    tf.handleTeamGameAction(room, currentUser, action, body, now, GAME_TIMING);
    if (room.status === "finished") recordFinishedTeamMatch(room);
    saveTeamRooms(teamRooms);
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, GAME_TIMING),
    });
  }

  return sendJson(res, 404, { error: "API route not found." });
}

function getCorsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || CORS_ORIGINS.length === 0) return {};
  if (!CORS_ORIGINS.includes(origin) && !CORS_ORIGINS.includes("*")) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    Vary: "Origin",
  };
}

function serveConfigScript(req, res) {
  const config = {
    appUrl: APP_URL,
    apiBaseUrl: API_BASE_URL,
  };
  const body = `window.APP_CONFIG = Object.freeze(${JSON.stringify(config)});\n`;
  res.writeHead(200, {
    "Content-Type": "application/javascript; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function runGameTick() {
  const now = Date.now();
  const rooms = readRooms();
  let anyChanged = false;
  for (const room of rooms) {
    if (room.status === "active" && advanceGameState(room, now)) {
      anyChanged = true;
      broadcastRoomUpdate(room, now);
    }
  }
  if (anyChanged) {
    saveRooms(rooms);
  }

  const teamRooms = readTeamRooms();
  let anyTeamChanged = false;
  for (const tr of teamRooms) {
    if (tr.status === "playing" && tf.advanceTeamGameState(tr, now, GAME_TIMING)) {
      if (tr.status === "finished") recordFinishedTeamMatch(tr);
      anyTeamChanged = true;
      broadcastTeamRoomUpdate(tr, now);
    }
  }
  if (anyTeamChanged) {
    saveTeamRooms(teamRooms);
  }
}

function sendSseHeartbeat() {
  const now = Date.now();
  for (const client of sseClients.values()) {
    activePresence.set(client.userId, now);
    try {
      client.res.write(": keep-alive\n\n");
    } catch {
      sseClients.delete(client.id);
    }
  }
}

function createServer(options = {}) {
  if (!options.skipInitStore) {
    initStore();
    invalidateStatsCache();
  }
  pruneStore();

  if (!pruneTimer) {
    pruneTimer = setInterval(() => pruneStore(), PRUNE_INTERVAL_MS);
    if (typeof pruneTimer.unref === "function") pruneTimer.unref();
  }
  if (!gameTickTimer) {
    gameTickTimer = setInterval(runGameTick, GAME_TICK_MS);
    if (typeof gameTickTimer.unref === "function") gameTickTimer.unref();
  }
  if (!sseHeartbeatTimer) {
    sseHeartbeatTimer = setInterval(sendSseHeartbeat, SSE_HEARTBEAT_MS);
    if (typeof sseHeartbeatTimer.unref === "function") sseHeartbeatTimer.unref();
  }

  return http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url, `http://${req.headers.host || DEFAULT_HOST_HEADER}`);
      const pathname = requestUrl.pathname;

      if (pathname === "/health" && (req.method === "GET" || req.method === "HEAD")) {
        const rooms = readRooms();
        const activeRooms = rooms.filter((r) => r.status === "active").length;
        return sendJson(res, 200, {
          status: "ok",
          storage: db.isEnabled() ? "postgres" : "json",
          activeRooms,
          onlineUsers: activePresence.size,
          sseClients: sseClients.size,
        });
      }

      if (pathname.startsWith("/api/")) {
        const corsHeaders = getCorsHeaders(req);
        for (const [key, value] of Object.entries(corsHeaders)) {
          res.setHeader(key, value);
        }
        if (req.method === "OPTIONS") {
          res.writeHead(204);
          res.end();
          return;
        }
        await handleApiRequest(req, res, pathname);
        return;
      }

      if (req.method !== "GET" && req.method !== "HEAD") {
        sendJson(res, 405, { error: "Method not allowed." });
        return;
      }

      if (pathname === "/config.js") {
        serveConfigScript(req, res);
        return;
      }

      serveStaticFile(req, res, pathname);
    } catch (err) {
      const status = err.statusCode || 500;
      const message = status >= 500 ? "Internal server error." : err.message;
      if (status >= 500) {
        console.error(err);
      }
      if (!res.headersSent) {
        sendJson(res, status, { error: message });
      } else {
        res.end();
      }
    }
  });
}

async function startApp() {
  if (db.isEnabled()) {
    console.log("Connecting to Postgres database...");
    await db.initDb();
    const durable = await db.loadDurableData();
    store.users = durable.users;
    store.sessions = durable.sessions;
    store.matches = durable.matches;
    const loadedChallenges = readJsonFile(CHALLENGES_FILE, []);
    const loadedRooms = readJsonFile(ROOMS_FILE, []);
    const loadedTeamRooms = readJsonFile(TEAM_ROOMS_FILE, []);
    store.challenges = Array.isArray(loadedChallenges) ? loadedChallenges : [];
    store.rooms = Array.isArray(loadedRooms) ? loadedRooms : [];
    store.teamRooms = Array.isArray(loadedTeamRooms) ? loadedTeamRooms : [];
    store.loaded = true;
    invalidateStatsCache();
    console.log(
      `Postgres ready (${store.users.length} users, ${store.matches.length} matches loaded).`
    );
  } else {
    initStore();
    invalidateStatsCache();
    console.log("DATABASE_URL not set — using local JSON storage in data/.");
  }

  const server = createServer({ skipInitStore: true });
  const handleShutdown = async () => {
    for (const client of sseClients.values()) {
      try {
        client.res.end();
      } catch {
        // Ignore close error
      }
    }
    sseClients.clear();
    flushAll();
    await db.closeDb().catch(() => {});
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", handleShutdown);
  process.on("SIGTERM", handleShutdown);
  process.on("beforeExit", flushAll);

  server.listen(PORT, HOST, () => {
    console.log(`Server running at ${APP_URL} (listening on ${HOST}:${PORT})`);
  });
}

if (require.main === module) {
  startApp().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

module.exports = { createServer, loadEnvFile, flushAll, pruneStore };
