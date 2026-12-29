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
const TOURNAMENTS_FILE = path.join(DATA_DIR, "tournaments.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const MATCHES_FILE = path.join(DATA_DIR, "matches.json");

const SESSION_COOKIE = "sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ACTIVE_WINDOW_MS = 1000 * 15; // 15 seconds heartbeat window
const MAX_BODY_BYTES = 350 * 1024; // 350 KB (supports compressed avatar images)
const MAX_AVATAR_LEN = 260000;
const AVATAR_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Hand Cricket timing & rules (global organiser-configurable presets + fixed 3s warning/result window)
const ALLOWED_TIMER_PRESETS_SEC = [10, 15, 20, 30];
const DEFAULT_SELECTION_TIMER_SEC = 10;
const FIXED_WARNING_MS = 3000;
const ENV_ROUND_DURATION_SET = Boolean(process.env.ROUND_DURATION_MS);
const ROUND_DURATION_MS = Math.max(2000, Number(process.env.ROUND_DURATION_MS) || DEFAULT_SELECTION_TIMER_SEC * 1000);
const PICK_WINDOW_MS = Math.min(
  ROUND_DURATION_MS - 500,
  Math.max(1000, Number(process.env.PICK_WINDOW_MS) || (ROUND_DURATION_MS - FIXED_WARNING_MS))
);
const REVEAL_EARLY_MS = Math.max(500, Number(process.env.REVEAL_EARLY_MS) || FIXED_WARNING_MS); // Fixed 3s ball-result display
const SYNC_START_BUFFER_MS = Math.max(0, Number(process.env.SYNC_START_BUFFER_MS) || 0);
const MAX_CONSECUTIVE_DEFAULTS = 3; // 3 default picks in a row forfeits the match
const MAX_BALL_HISTORY = 30;

function getGameTiming() {
  const savedSec = store.settings && Number(store.settings.selectionTimerSec);
  if (ALLOWED_TIMER_PRESETS_SEC.includes(savedSec)) {
    const roundDurationMs = savedSec * 1000;
    const pickWindowMs = Math.max(1000, roundDurationMs - FIXED_WARNING_MS);
    return {
      selectionTimerSec: savedSec,
      roundDurationMs,
      pickWindowMs,
      lockRemainingMs: FIXED_WARNING_MS,
      revealEarlyMs: REVEAL_EARLY_MS,
      syncBufferMs: SYNC_START_BUFFER_MS,
    };
  }
  return {
    selectionTimerSec: Math.round(ROUND_DURATION_MS / 1000),
    roundDurationMs: ROUND_DURATION_MS,
    pickWindowMs: PICK_WINDOW_MS,
    lockRemainingMs: Math.max(500, ROUND_DURATION_MS - PICK_WINDOW_MS),
    revealEarlyMs: REVEAL_EARLY_MS,
    syncBufferMs: SYNC_START_BUFFER_MS,
  };
}

// In-memory store tuning for 100+ users & 50+ concurrent live battle rooms
const FLUSH_DEBOUNCE_MS = 300;
const PRUNE_INTERVAL_MS = 30 * 1000;
const GAME_TICK_MS = 250; // Crisp 250ms tick with lightweight (~1.5KB) avatar-URL payloads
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
let cachedLeaderboards = new Map();
let cachedAvatarMap = null;
let cachedUsersById = null;
let recordsBroadcastTimer = null;
let lobbyBroadcastTimer = null;
const LOBBY_BROADCAST_DEBOUNCE_MS = 50;
const RECORDS_ASYNC_REFRESH_MS = 400;

// In-memory global live chat ring buffer
const globalChatMessages = [];
const MAX_GLOBAL_CHAT_MESSAGES = 100;
const MAX_CHAT_MESSAGE_LEN = 300;

// In-memory JSON store & flush coordination
const store = {
  users: [],
  sessions: {},
  challenges: [],
  rooms: [],
  teamRooms: [],
  tournaments: [],
  settings: {},
  matches: [],
  loaded: false,
};
const storeFiles = {
  users: USERS_FILE,
  sessions: SESSIONS_FILE,
  challenges: CHALLENGES_FILE,
  rooms: ROOMS_FILE,
  teamRooms: TEAM_ROOMS_FILE,
  tournaments: TOURNAMENTS_FILE,
  settings: SETTINGS_FILE,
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
  const loadedTournaments = readJsonFile(TOURNAMENTS_FILE, []);
  const loadedSettings = readJsonFile(SETTINGS_FILE, {});
  const loadedMatches = readJsonFile(MATCHES_FILE, []);

  store.users = Array.isArray(loadedUsers) ? loadedUsers : [];
  store.sessions =
    loadedSessions && typeof loadedSessions === "object" && !Array.isArray(loadedSessions)
      ? loadedSessions
      : {};
  store.challenges = Array.isArray(loadedChallenges) ? loadedChallenges : [];
  store.rooms = Array.isArray(loadedRooms) ? loadedRooms : [];
  store.teamRooms = Array.isArray(loadedTeamRooms) ? loadedTeamRooms : [];
  store.tournaments = Array.isArray(loadedTournaments) ? loadedTournaments : [];
  store.settings =
    loadedSettings && typeof loadedSettings === "object" && !Array.isArray(loadedSettings)
      ? loadedSettings
      : {};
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
  if (
    db.isEnabled() &&
    (key === "users" ||
      key === "sessions" ||
      key === "matches" ||
      key === "tournaments" ||
      key === "settings")
  ) {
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
  cachedAvatarMap = null;
  cachedUsersById = null;
  cachedLeaderboards.clear();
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

function saveRooms(rooms, notifyLobby = true) {
  store.rooms = rooms;
  scheduleFlush("rooms");
  if (notifyLobby) scheduleLobbyBroadcast();
}

function readTeamRooms() {
  ensureStoreLoaded();
  return store.teamRooms;
}

function saveTeamRooms(teamRooms, notifyLobby = true) {
  store.teamRooms = teamRooms;
  scheduleFlush("teamRooms");
  if (notifyLobby) scheduleLobbyBroadcast();
}

function getActiveTeamRoomForUser(userId, teamRooms = readTeamRooms()) {
  return (
    teamRooms.find(
      (r) => (r.status === "open" || r.status === "playing") && Boolean(tf.findUserSlot(r, userId))
    ) || null
  );
}

function getUsersByIdMap() {
  if (!cachedUsersById) {
    cachedUsersById = new Map(readUsers().map((u) => [u.id, u]));
  }
  return cachedUsersById;
}

function getAvatarRef(user) {
  if (!user || !user.avatarUrl || typeof user.avatarUrl !== "string") return null;
  // Short deterministic cache-buster so updated photos refresh immediately across all devices
  let hash = 0;
  const s = user.avatarUrl;
  const step = Math.max(1, Math.floor(s.length / 64));
  for (let i = 0; i < s.length; i += step) {
    hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
  }
  const tag = `${s.length.toString(36)}_${(hash >>> 0).toString(36)}`;
  return `/api/avatar/${encodeURIComponent(user.id)}?v=${tag}`;
}

function getUsersAvatarMap() {
  if (!cachedAvatarMap) {
    const map = new Map();
    for (const u of readUsers()) {
      const ref = getAvatarRef(u);
      if (ref) map.set(u.id, ref);
    }
    cachedAvatarMap = map;
  }
  return cachedAvatarMap;
}

function bumpRoomSeq(room) {
  if (!room) return 0;
  room.seq = (Number(room.seq) || 0) + 1;
  return room.seq;
}

function broadcastTeamRoomUpdate(room, now = Date.now()) {
  if (!room) return;
  bumpRoomSeq(room);
  if (sseClients.size === 0) return;
  const avatarMap = getUsersAvatarMap();
  const timing = getGameTiming();
  for (const client of sseClients.values()) {
    if (client.teamRoomId === room.id) {
      writeSseEvent(client, "team_room", {
        room: tf.sanitizeTeamRoom(room, client.userId, now, timing, avatarMap),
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
      if (!client.roomId && !client.teamRoomId) {
        writeSseEvent(client, "lobby", { ts: Date.now() });
      }
    }
  }, LOBBY_BROADCAST_DEBOUNCE_MS);
  if (typeof lobbyBroadcastTimer.unref === "function") lobbyBroadcastTimer.unref();
}

function broadcastRoomUpdate(room, now = Date.now()) {
  if (!room) return;
  bumpRoomSeq(room);
  if (sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    if (client.roomId === room.id) {
      writeSseEvent(client, "room", { room: sanitizeRoomForUser(room, client.userId, now) });
    }
  }
}

function broadcastRecordsUpdate() {
  if (sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    if (!client.roomId && !client.teamRoomId) {
      writeSseEvent(client, "records", { ts: Date.now() });
    }
  }
}

// Asynchronous post-match records/leaderboard update so live gameplay is never blocked
function scheduleAsyncRecordsRefresh() {
  invalidateStatsCache();
  if (recordsBroadcastTimer) return;
  recordsBroadcastTimer = setTimeout(() => {
    recordsBroadcastTimer = null;
    // Warm caches asynchronously off the live gameplay turn
    setImmediate(() => {
      try {
        getCachedRankings();
        getCachedLeaderboard("overall");
      } catch (err) {
        console.error("Async records cache rebuild failed:", err.message);
      }
      broadcastRecordsUpdate();
    });
  }, RECORDS_ASYNC_REFRESH_MS);
  if (typeof recordsBroadcastTimer.unref === "function") recordsBroadcastTimer.unref();
}

function broadcastChatMessage(message) {
  if (sseClients.size === 0) return;
  for (const client of sseClients.values()) {
    writeSseEvent(client, "chat", { message });
  }
}

function broadcastSettingsUpdate() {
  if (sseClients.size === 0) return;
  const timing = getGameTiming();
  const payload = {
    selectionTimerSec: timing.selectionTimerSec,
    warningSec: FIXED_WARNING_MS / 1000,
    presets: ALLOWED_TIMER_PRESETS_SEC,
  };
  for (const client of sseClients.values()) {
    writeSseEvent(client, "settings", payload);
  }
}

function getCachedRankings() {
  if (!cachedStats) {
    cachedStats = buildPlayerStatsList(readMatches());
  }
  return cachedStats;
}

function getCachedLeaderboard(format = "overall") {
  const key = ["overall", "1v1", "team", "tournament"].includes(format) ? format : "overall";
  if (!cachedLeaderboards.has(key)) {
    const allMatches = readMatches().map((m) => ({ ...m, matchType: m.matchType || "1v1" }));
    const players = buildDetailedStats(allMatches, key);
    const filteredMatches = allMatches
      .filter((m) => (key === "overall" ? true : m.matchType === key))
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0))
      .map((m) => ({
        matchNumber: m.matchNumber,
        matchType: m.matchType,
        players: (m.players || []).map((p) => ({ name: p.name, runs: p.runs, teamId: p.teamId })),
        teams: m.details && Array.isArray(m.details.teams) ? m.details.teams : null,
        winnerName: m.winnerName || null,
        completedAt: m.completedAt,
      }));
    const avatarMap = getUsersAvatarMap();
    const payload = {
      format: key,
      players,
      matches: filteredMatches,
      thresholds: {
        minInningsForAvg: 2,
        minBallsForSR: 6,
        minWicketsForBowlAvg: 2,
        minBallsForEconomy: 6,
      },
      captainStats:
        key === "team" || key === "overall"
          ? buildCaptainStatsList(allMatches).map((c) => ({
              ...c,
              avatarUrl: avatarMap.get(c.playerId) || null,
            }))
          : [],
    };
    cachedLeaderboards.set(key, payload);
  }
  return cachedLeaderboards.get(key);
}

function invalidateStatsCache() {
  cachedStats = null;
  cachedLeaderboards.clear();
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

  const tMeta = room.tournamentMeta || null;
  const record = {
    matchNumber: nextMatchNumber,
    roomId: room.id,
    matchType: tMeta ? "tournament" : "1v1",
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
      ...(tMeta
        ? {
            tournamentId: tMeta.tournamentId,
            tournamentName: tMeta.tournamentName,
            scheduledMatchLabel: tMeta.label,
            subType: "1v1",
          }
        : {}),
    },
  };

  matches.push(record);
  game.recorded = true;
  // Defer persistence, cache rebuild, and records SSE broadcast until after live turn completes
  setImmediate(() => {
    saveMatches(matches);
    if (tMeta) {
      markTournamentMatchCompleted(room, record);
    }
    if (db.isEnabled()) {
      db.insertMatch(record).catch((err) =>
        console.error("Failed to insert match into Postgres:", err.message)
      );
    }
    scheduleAsyncRecordsRefresh();
  });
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

  const tMeta = room.tournamentMeta || null;
  const record = {
    matchNumber: nextMatchNumber,
    roomId: room.id,
    matchType: tMeta ? "tournament" : "team",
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
      ...(tMeta
        ? {
            tournamentId: tMeta.tournamentId,
            tournamentName: tMeta.tournamentName,
            scheduledMatchLabel: tMeta.label,
            subType: "team",
          }
        : {}),
    },
  };

  matches.push(record);
  game.recorded = true;
  // Defer persistence, cache rebuild, and records SSE broadcast until after live turn completes
  setImmediate(() => {
    saveMatches(matches);
    if (tMeta) {
      markTournamentMatchCompleted(room, record);
    }
    if (db.isEnabled()) {
      db.insertMatch(record).catch((err) =>
        console.error("Failed to insert team match into Postgres:", err.message)
      );
    }
    scheduleAsyncRecordsRefresh();
  });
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

function buildDetailedStats(matches, formatFilter = "overall") {
  const byId = new Map();
  const normalizedFilter = ["1v1", "team", "tournament"].includes(formatFilter)
    ? formatFilter
    : "overall";

  for (const match of matches) {
    const type = match.matchType || "1v1";
    if (normalizedFilter !== "overall" && type !== normalizedFilter) continue;
    if (!Array.isArray(match.players)) continue;

    const ballLog = match.details && Array.isArray(match.details.ballLog) ? match.details.ballLog : [];
    const foursByPlayer = new Map();
    const sixesByPlayer = new Map();
    for (const ball of ballLog) {
      if (ball && ball.outcome === "RUNS" && ball.batterId) {
        if (ball.runs === 4) {
          foursByPlayer.set(ball.batterId, (foursByPlayer.get(ball.batterId) || 0) + 1);
        } else if (ball.runs === 6) {
          sixesByPlayer.set(ball.batterId, (sixesByPlayer.get(ball.batterId) || 0) + 1);
        }
      }
    }

    for (const p of match.players) {
      if (!p || !p.id) continue;
      let entry = byId.get(p.id);
      if (!entry) {
        entry = {
          playerId: p.id,
          playerName: p.name || "Player",
          matches: 0,
          innings: 0,
          dismissals: 0,
          runs: 0,
          ballsFaced: 0,
          highestScore: 0,
          highestNotOut: false,
          hundreds: 0,
          fifties: 0,
          fours: 0,
          sixes: 0,
          ballsBowled: 0,
          runsConceded: 0,
          wickets: 0,
          wins: 0,
        };
        byId.set(p.id, entry);
      }

      const runs = Number(p.runs) || 0;
      const ballsFaced = Number(p.ballsFaced) || 0;
      const ballsBowled = Number(p.ballsBowled) || 0;
      const runsConceded = Number(p.runsConceded) || 0;
      const wickets = Number(p.wickets) || 0;
      const isOut = Boolean(p.out);
      const batted = ballsFaced > 0 || runs > 0 || isOut || type !== "team";

      entry.playerName = p.name || entry.playerName;
      entry.matches += 1;
      if (batted) {
        entry.innings += 1;
        if (isOut) entry.dismissals += 1;
        if (runs > entry.highestScore || (runs === entry.highestScore && !isOut && entry.highestNotOut === false)) {
          entry.highestScore = runs;
          entry.highestNotOut = !isOut;
        }
        if (runs >= 100) entry.hundreds += 1;
        else if (runs >= 50) entry.fifties += 1;
      }

      entry.runs += runs;
      entry.ballsFaced += ballsFaced;
      entry.fours += foursByPlayer.get(p.id) || 0;
      entry.sixes += sixesByPlayer.get(p.id) || 0;
      entry.ballsBowled += ballsBowled;
      entry.runsConceded += runsConceded;
      entry.wickets += wickets;

      if (type === "team") {
        if (match.winnerId && p.teamId && match.winnerId === p.teamId) entry.wins += 1;
      } else if (match.winnerId && match.winnerId === p.id) {
        entry.wins += 1;
      }
    }
  }

  const avatarMap = getUsersAvatarMap();
  return Array.from(byId.values()).map((e) => {
    const overs = `${Math.floor(e.ballsBowled / 6)}.${e.ballsBowled % 6}`;
    const battingAvg =
      e.dismissals > 0 ? Number((e.runs / e.dismissals).toFixed(2)) : e.runs > 0 ? e.runs : 0;
    const strikeRate =
      e.ballsFaced > 0 ? Number(((e.runs / e.ballsFaced) * 100).toFixed(2)) : 0;
    const bowlingAvg =
      e.wickets > 0 ? Number((e.runsConceded / e.wickets).toFixed(2)) : null;
    const economy =
      e.ballsBowled > 0 ? Number(((e.runsConceded / e.ballsBowled) * 6).toFixed(2)) : null;

    return {
      ...e,
      avatarUrl: avatarMap.get(e.playerId) || null,
      overs,
      battingAvg,
      strikeRate,
      bowlingAvg,
      economy,
    };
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
  const timing = getGameTiming();
  const syncAt = now + timing.syncBufferMs;
  game.round += 1;
  game.roundPhase = "picking";
  game.ballReadyIds = [];
  game.selectionSyncAt = syncAt;
  game.roundStartedAt = syncAt;
  game.roundPickDeadlineAt = syncAt + timing.pickWindowMs;
  game.selectionDeadlineAt = game.roundPickDeadlineAt;
  game.roundEndsAt = syncAt + timing.roundDurationMs;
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
    const timing = getGameTiming();
    game.roundPhase = "reveal";
    game.revealEndsAt = resolvedByTimeout
      ? Math.max(now + 1200, game.roundEndsAt)
      : Math.min(game.roundEndsAt, now + timing.revealEarlyMs);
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

  // Always keep `seq` moving forward whenever state advances, even with zero SSE room clients
  if (changed) bumpRoomSeq(room);
  return changed;
}

function sanitizeRoomForUser(room, userId, now = Date.now()) {
  const game = room.game;
  const isParticipant = room.players.some((p) => p.id === userId);
  const opponent = room.players.find((p) => p.id !== userId) || null;
  const avatarMap = getUsersAvatarMap();
  const playersWithAvatars = room.players.map((p) => ({
    ...p,
    avatarUrl: avatarMap.get(p.id) || null,
  }));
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

    const timing = getGameTiming();
    safeGame = {
      ...game,
      ballLog: undefined,
      ballHistory: Array.isArray(game.ballHistory) ? game.ballHistory.slice(-12) : [],
      myPick,
      opponentPicked,
      pickStatuses,
      currentPicks:
        game.roundPhase === "reveal" || game.phase === "finished" ? game.currentPicks : undefined,
      config: {
        roundDurationMs:
          game.roundEndsAt && game.selectionSyncAt
            ? Math.max(timing.roundDurationMs, game.roundEndsAt - game.selectionSyncAt)
            : timing.roundDurationMs,
        pickWindowMs:
          game.roundPickDeadlineAt && game.selectionSyncAt
            ? Math.max(1000, game.roundPickDeadlineAt - game.selectionSyncAt)
            : timing.pickWindowMs,
        lockRemainingMs:
          game.roundEndsAt && game.roundPickDeadlineAt
            ? Math.max(500, game.roundEndsAt - game.roundPickDeadlineAt)
            : timing.lockRemainingMs,
        selectionTimerSec: timing.selectionTimerSec,
        maxConsecutiveDefaults: MAX_CONSECUTIVE_DEFAULTS,
      },
    };
  }

  return {
    id: room.id,
    seq: Number(room.seq) || 0,
    players: playersWithAvatars,
    status: room.status,
    isSpectator: !isParticipant,
    isTournament: Boolean(room.tournamentMeta),
    tournamentMeta: room.tournamentMeta || null,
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
  const avatarMap = getUsersAvatarMap();
  return {
    id: challenge.id,
    fromUserId: challenge.fromUserId,
    fromUserName: fromUser ? fromUser.name : "Unknown",
    fromUserEmail: fromUser ? fromUser.email : "",
    fromUserAvatarUrl: fromUser ? avatarMap.get(fromUser.id) || null : null,
    toUserId: challenge.toUserId,
    toUserName: toUser ? toUser.name : "Unknown",
    toUserEmail: toUser ? toUser.email : "",
    toUserAvatarUrl: toUser ? avatarMap.get(toUser.id) || null : null,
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

function readTournaments() {
  ensureStoreLoaded();
  return store.tournaments;
}

function saveTournaments(tournaments) {
  store.tournaments = tournaments;
  scheduleFlush("tournaments");
  scheduleLobbyBroadcast();
}

function persistTournament(tournament) {
  if (db.isEnabled()) {
    db.upsertTournament(tournament).catch((err) =>
      console.error("Failed to save tournament to Postgres:", err.message)
    );
  }
}

function markTournamentMatchCompleted(room, matchRecord) {
  const meta = room && room.tournamentMeta;
  if (!meta || !meta.tournamentId || !meta.scheduledMatchId) return;
  const tournaments = readTournaments();
  const tournament = tournaments.find((t) => t.id === meta.tournamentId);
  if (!tournament || !Array.isArray(tournament.matches)) return;
  const scheduled = tournament.matches.find((m) => m.id === meta.scheduledMatchId);
  if (!scheduled) return;

  scheduled.status = "completed";
  scheduled.matchNumber = matchRecord.matchNumber;
  scheduled.winnerName = matchRecord.winnerName || "Tie";
  if (room.kind === "team" && Array.isArray(room.teams)) {
    scheduled.scoreSummary = `${room.teams[0].score}/${room.teams[0].wickets} - ${room.teams[1].score}/${room.teams[1].wickets}`;
  } else if (Array.isArray(matchRecord.players) && matchRecord.players.length === 2) {
    scheduled.scoreSummary = `${matchRecord.players[0].runs} - ${matchRecord.players[1].runs}`;
  }

  // Tournaments remain active so organisers can schedule follow-up fixtures (e.g. knockouts/finals)
  // until the organiser explicitly clicks "Mark Tournament as Completed".
  saveTournaments(tournaments);
  persistTournament(tournament);
}

function markTournamentMatchCancelled(room, reason) {
  const meta = room && room.tournamentMeta;
  if (!meta || !meta.tournamentId || !meta.scheduledMatchId) return;
  const tournaments = readTournaments();
  const tournament = tournaments.find((t) => t.id === meta.tournamentId);
  if (!tournament || !Array.isArray(tournament.matches)) return;
  const scheduled = tournament.matches.find((m) => m.id === meta.scheduledMatchId);
  if (!scheduled || scheduled.status === "completed") return;

  scheduled.status = "cancelled";
  scheduled.winnerName = "Cancelled";
  scheduled.scoreSummary = reason ? reason.slice(0, 40) : "Cancelled";

  saveTournaments(tournaments);
  persistTournament(tournament);
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "organiser" ? "organiser" : "player",
    avatarUrl: getAvatarRef(user),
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
      "Cache-Control": [".html", ".js", ".css"].includes(ext)
        ? "no-cache, must-revalidate"
        : "public, max-age=3600",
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

    // All newly created accounts strictly default to the Player role
    const { salt, hash } = await hashPassword(password);
    const newUser = {
      id: crypto.randomUUID(),
      name,
      email,
      role: "player",
      avatarUrl: null,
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

  // Cached binary avatar endpoint — eliminates sending large base64 strings inside every SSE/JSON update
  const avatarMatch = pathname.match(/^\/api\/avatar\/([^/]+)$/);
  if ((req.method === "GET" || req.method === "HEAD") && avatarMatch) {
    const userId = decodeURIComponent(avatarMatch[1]);
    const user = getUsersByIdMap().get(userId);
    if (!user || !user.avatarUrl || typeof user.avatarUrl !== "string") {
      res.writeHead(404, { "Cache-Control": "no-store" });
      res.end();
      return;
    }
    const commaIdx = user.avatarUrl.indexOf(",");
    const header = commaIdx > -1 ? user.avatarUrl.slice(0, commaIdx) : "";
    const mimeMatch = header.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64$/i);
    if (!mimeMatch || commaIdx === -1) {
      res.writeHead(404, { "Cache-Control": "no-store" });
      res.end();
      return;
    }
    const contentType = mimeMatch[1].toLowerCase() === "image/jpg" ? "image/jpeg" : mimeMatch[1].toLowerCase();
    const buf = Buffer.from(user.avatarUrl.slice(commaIdx + 1), "base64");
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": buf.length,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=604800, immutable",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(buf);
    return;
  }

  if (req.method === "GET" && pathname === "/api/me") {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      return sendJson(res, 401, { error: "Not authenticated." });
    }
    touchPresence(auth.user.id);
    return sendJson(res, 200, { user: sanitizeUser(auth.user) });
  }

  // Dedicated role promotion endpoint (Player -> Organiser)
  // Requires either an authenticated Organiser session OR a matching ROLE_UPDATE_SECRET (?key=... or x-admin-key)
  if (req.method === "GET" && pathname === "/api/updaterole") {
    const requestUrl = new URL(req.url, `http://${req.headers.host || DEFAULT_HOST_HEADER}`);
    const callerAuth = getAuthenticatedUser(req);
    const isOrganiserCaller = Boolean(callerAuth && callerAuth.user.role === "organiser");
    const configuredSecret = (process.env.ROLE_UPDATE_SECRET || "").trim();
    const providedKey = (
      requestUrl.searchParams.get("key") ||
      req.headers["x-admin-key"] ||
      ""
    ).toString().trim();

    let hasValidSecret = false;
    if (configuredSecret && providedKey) {
      const a = Buffer.from(providedKey);
      const b = Buffer.from(configuredSecret);
      hasValidSecret = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!isOrganiserCaller && !hasValidSecret) {
      return sendJson(
        res,
        callerAuth ? 403 : 401,
        {
          error:
            "Forbidden. Log in as an Organiser or provide a valid ROLE_UPDATE_SECRET key to update roles.",
        }
      );
    }

    const email = (requestUrl.searchParams.get("email") || "").trim().toLowerCase();
    const role = (requestUrl.searchParams.get("role") || "").trim().toLowerCase();

    if (!EMAIL_RE.test(email)) {
      return sendJson(res, 400, { error: "Please provide a valid email query parameter." });
    }
    if (role !== "organiser") {
      return sendJson(res, 400, { error: "Only role=organiser promotion is supported." });
    }

    const users = readUsers();
    const target = users.find((u) => u.email === email);
    if (!target) {
      return sendJson(res, 404, { error: `No user found with email ${email}.` });
    }

    target.role = "organiser";
    saveUsers(users);
    saveUserRecord(target);
    scheduleLobbyBroadcast();

    return sendJson(res, 200, {
      user: sanitizeUser(target),
      message: `${target.name} (${target.email}) is now an Organiser.`,
    });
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
    if (res.socket && typeof res.socket.setNoDelay === "function") {
      res.socket.setNoDelay(true);
    }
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
    const timing = getGameTiming();
    if (tf.advanceTeamGameState(tr, now, timing)) {
      saveTeamRooms(teamRooms);
      broadcastTeamRoomUpdate(tr, now);
    } else {
      writeSseEvent(client, "team_room", {
        room: tf.sanitizeTeamRoom(tr, currentUser.id, now, timing, getUsersAvatarMap()),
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
    const timing = getGameTiming();
    let teamRoomsChanged = false;
    for (const tr of teamRooms) {
      if (tr.status === "playing" && tf.advanceTeamGameState(tr, now, timing)) {
        teamRoomsChanged = true;
        if (tr.status === "finished") recordFinishedTeamMatch(tr);
        broadcastTeamRoomUpdate(tr, now);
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

    const avatarMap = getUsersAvatarMap();
    const activeUsers = users
      .filter((u) => u.id !== currentUser.id && isUserActive(u.id, now))
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        avatarUrl: avatarMap.get(u.id) || null,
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
        broadcastRoomUpdate(room, now);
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
            avatarUrl: avatarMap.get(p.id) || null,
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
      ? tf.sanitizeTeamRoom(rawActiveTeamRoom, currentUser.id, now, timing, getUsersAvatarMap())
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

  if (req.method === "GET" && pathname === "/api/leaderboards") {
    const requestUrl = new URL(req.url, `http://${req.headers.host || DEFAULT_HOST_HEADER}`);
    const rawFormat = (requestUrl.searchParams.get("format") || "overall").toLowerCase();
    return sendJson(res, 200, getCachedLeaderboard(rawFormat));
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
    const tournamentMatches = matches
      .filter((m) => m.matchType === "tournament")
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0));

    const rankings1v1 = buildPlayerStatsList(matches, "1v1");
    const usersAvatarMap = getUsersAvatarMap();
    const attachAvatar = (entry) => ({
      ...entry,
      avatarUrl: usersAvatarMap.get(entry.playerId) || null,
    });
    const topPlayers = rankings1v1.slice(0, 3).map(attachAvatar);
    const captainStats = buildCaptainStatsList(matches).map(attachAvatar);
    const tournamentStats = buildPlayerStatsList(matches, "tournament");

    return sendJson(res, 200, {
      topPlayers,
      rankings: rankings1v1.map(attachAvatar),
      matches: oneVOneMatches,
      teamMatches,
      tournamentMatches,
      tournamentTopPlayers: tournamentStats.slice(0, 3).map(attachAvatar),
      captainStats,
    });
  }

  if (req.method === "GET" && pathname === "/api/history") {
    const requestUrl = new URL(req.url, `http://${req.headers.host || DEFAULT_HOST_HEADER}`);
    const filter = (requestUrl.searchParams.get("type") || "all").toLowerCase();
    const matches = readMatches()
      .map((m) => ({ ...m, matchType: m.matchType || "1v1" }))
      .filter((m) => (filter === "all" ? true : m.matchType === filter))
      .sort((a, b) => (b.matchNumber || 0) - (a.matchNumber || 0));
    return sendJson(res, 200, { matches });
  }

  if (req.method === "GET" && pathname === "/api/players") {
    const now = Date.now();
    const users = readUsers();
    const rooms = readRooms();
    const teamRooms = readTeamRooms();

    const activePlayerIds = new Set();
    for (const room of rooms) {
      if (room.status === "active" && Array.isArray(room.players)) {
        for (const p of room.players) activePlayerIds.add(p.id);
      }
    }
    for (const tr of teamRooms) {
      if (tr.status === "open" || tr.status === "playing") {
        for (const p of tf.getAllRoomPlayers(tr)) activePlayerIds.add(p.id);
      }
    }

    const avatarMap = getUsersAvatarMap();
    const players = users
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role === "organiser" ? "organiser" : "player",
        avatarUrl: avatarMap.get(u.id) || null,
        isOnline: isUserActive(u.id, now),
        inRoom: activePlayerIds.has(u.id),
        createdAt: u.createdAt,
      }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === "organiser" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return sendJson(res, 200, { players });
  }

  // Organiser-only: permanently delete a player account
  const deletePlayerMatch = pathname.match(/^\/api\/players\/([^/]+)$/);
  if (req.method === "DELETE" && deletePlayerMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can delete player accounts." });
    }
    const targetId = decodeURIComponent(deletePlayerMatch[1]);
    if (targetId === currentUser.id) {
      return sendJson(res, 400, { error: "You cannot delete your own account." });
    }

    const users = readUsers();
    const targetIndex = users.findIndex((u) => u.id === targetId);
    if (targetIndex === -1) {
      return sendJson(res, 404, { error: "Player account not found." });
    }
    const targetUser = users[targetIndex];

    // Clean up active 1v1 rooms, Team Fight rooms, challenges, sessions, presence, and SSE streams
    closeActiveRoomsForUser(targetUser);
    const teamRooms = readTeamRooms();
    let teamChanged = false;
    for (const tr of teamRooms) {
      if ((tr.status === "open" || tr.status === "playing") && tf.leaveTeamRoom(tr, targetUser)) {
        teamChanged = true;
        broadcastTeamRoomUpdate(tr);
      }
    }
    if (teamChanged) saveTeamRooms(teamRooms);
    cancelPendingChallengesForUser(targetUser.id);

    const sessions = readSessions();
    let sessionsChanged = false;
    for (const [tokenHash, entry] of Object.entries(sessions)) {
      if (entry && entry.userId === targetUser.id) {
        delete sessions[tokenHash];
        sessionsChanged = true;
      }
    }
    if (sessionsChanged) saveSessions(sessions);

    removePresence(targetUser.id);
    for (const [cid, client] of sseClients.entries()) {
      if (client.userId === targetUser.id) {
        try {
          client.res.end();
        } catch {
          // Ignore close failure
        }
        sseClients.delete(cid);
      }
    }

    users.splice(targetIndex, 1);
    saveUsers(users);
    if (db.isEnabled()) {
      db.deleteUserById(targetUser.id).catch((err) =>
        console.error("Failed to delete user from Postgres:", err.message)
      );
    }
    scheduleLobbyBroadcast();

    return sendJson(res, 200, {
      deletedId: targetUser.id,
      message: `${targetUser.name} has been permanently deleted.`,
    });
  }

  // Global live chat endpoints (available to all authenticated users across every screen)
  if (req.method === "GET" && pathname === "/api/chat") {
    const avatarMap = getUsersAvatarMap();
    const messages = globalChatMessages.map((m) => ({
      ...m,
      userAvatarUrl: avatarMap.get(m.userId) || null,
    }));
    return sendJson(res, 200, { messages });
  }

  if (req.method === "POST" && pathname === "/api/chat") {
    const body = await readJsonBody(req);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) {
      return sendJson(res, 400, { error: "Message cannot be empty." });
    }
    if (text.length > MAX_CHAT_MESSAGE_LEN) {
      return sendJson(res, 400, {
        error: `Message must be ${MAX_CHAT_MESSAGE_LEN} characters or fewer.`,
      });
    }

    const msg = {
      id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role === "organiser" ? "organiser" : "player",
      userAvatarUrl: getUsersAvatarMap().get(currentUser.id) || null,
      text,
      sentAt: new Date().toISOString(),
    };

    globalChatMessages.push(msg);
    if (globalChatMessages.length > MAX_GLOBAL_CHAT_MESSAGES) {
      globalChatMessages.splice(0, globalChatMessages.length - MAX_GLOBAL_CHAT_MESSAGES);
    }

    broadcastChatMessage(msg);
    return sendJson(res, 201, { message: msg });
  }

  // Global App Timer settings (read by all authenticated users, updated by Organisers only)
  if (req.method === "GET" && pathname === "/api/settings") {
    const timing = getGameTiming();
    return sendJson(res, 200, {
      selectionTimerSec: timing.selectionTimerSec,
      warningSec: FIXED_WARNING_MS / 1000,
      presets: ALLOWED_TIMER_PRESETS_SEC,
    });
  }

  if (req.method === "POST" && pathname === "/api/settings/timer") {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can update the global App Timer." });
    }
    const body = await readJsonBody(req);
    const nextSec = Number(body.selectionTimerSec);
    if (!ALLOWED_TIMER_PRESETS_SEC.includes(nextSec)) {
      return sendJson(res, 400, {
        error: `Timer must be one of: ${ALLOWED_TIMER_PRESETS_SEC.join(", ")} seconds.`,
      });
    }
    store.settings = { ...(store.settings || {}), selectionTimerSec: nextSec };
    flushKey("settings");
    if (db.isEnabled()) {
      db.upsertSetting("selectionTimerSec", nextSec).catch((err) =>
        console.error("Failed to save setting to Postgres:", err.message)
      );
    }
    broadcastSettingsUpdate();
    const timing = getGameTiming();
    return sendJson(res, 200, {
      selectionTimerSec: timing.selectionTimerSec,
      warningSec: FIXED_WARNING_MS / 1000,
      presets: ALLOWED_TIMER_PRESETS_SEC,
      message: `Global App Timer set to ${nextSec} sec (3s warning & result display fixed).`,
    });
  }

  if (req.method === "GET" && pathname === "/api/profile") {
    return sendJson(res, 200, { user: sanitizeUser(currentUser) });
  }

  if (req.method === "POST" && pathname === "/api/profile") {
    const body = await readJsonBody(req);
    const users = readUsers();
    const target = users.find((u) => u.id === currentUser.id);
    if (!target) {
      return sendJson(res, 404, { error: "User not found." });
    }

    const currentRole = target.role === "organiser" ? "organiser" : "player";
    if (body.role !== undefined && body.role !== currentRole) {
      return sendJson(res, 403, { error: "You cannot change your own role." });
    }

    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        target.avatarUrl = null;
      } else if (
        typeof body.avatarUrl === "string" &&
        body.avatarUrl.length <= MAX_AVATAR_LEN &&
        AVATAR_DATA_RE.test(body.avatarUrl)
      ) {
        target.avatarUrl = body.avatarUrl;
      } else {
        return sendJson(res, 400, { error: "Invalid profile image (must be PNG/JPG/WebP/GIF under 200KB)." });
      }
      saveUsers(users);
      saveUserRecord(target);
      scheduleLobbyBroadcast();
      // Push updated avatar immediately to any live 1v1 or Team Fight room containing this user
      const nowTs = Date.now();
      for (const room of readRooms()) {
        if (room.status === "active" && room.players.some((p) => p.id === target.id)) {
          broadcastRoomUpdate(room, nowTs);
        }
      }
      for (const tr of readTeamRooms()) {
        if ((tr.status === "open" || tr.status === "playing") && tf.findUserSlot(tr, target.id)) {
          broadcastTeamRoomUpdate(tr, nowTs);
        }
      }
    }

    return sendJson(res, 200, {
      user: sanitizeUser(target),
      message:
        body.avatarUrl === null || body.avatarUrl === ""
          ? "Profile photo removed."
          : "Profile photo updated.",
    });
  }

  // Tournament endpoints
  if (req.method === "GET" && pathname === "/api/tournaments") {
    const tournaments = [...readTournaments()].sort(
      (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
    );
    const avatarMap = getUsersAvatarMap();
    const allUsers = readUsers().map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role === "organiser" ? "organiser" : "player",
      avatarUrl: avatarMap.get(u.id) || null,
    }));
    return sendJson(res, 200, { tournaments, users: allUsers });
  }

  if (req.method === "POST" && pathname === "/api/tournaments") {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can create tournaments." });
    }
    const body = await readJsonBody(req);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const format = body.format === "team" ? "team" : "1v1";
    if (name.length < 3 || name.length > 48) {
      return sendJson(res, 400, { error: "Tournament name must be 3–48 characters." });
    }

    const tournament = {
      id: crypto.randomUUID(),
      name,
      format,
      organiserId: currentUser.id,
      organiserName: currentUser.name,
      status: "active",
      matches: [],
      createdAt: new Date().toISOString(),
    };

    const tournaments = readTournaments();
    tournaments.unshift(tournament);
    saveTournaments(tournaments);
    persistTournament(tournament);
    return sendJson(res, 201, { tournament });
  }

  const tournScheduleMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/matches$/);
  if (req.method === "POST" && tournScheduleMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can schedule tournament matches." });
    }
    const tournamentId = decodeURIComponent(tournScheduleMatch[1]);
    const tournaments = readTournaments();
    const tournament = tournaments.find((t) => t.id === tournamentId);
    if (!tournament) {
      return sendJson(res, 404, { error: "Tournament not found." });
    }
    if (tournament.organiserId !== currentUser.id) {
      return sendJson(res, 403, { error: "Only this tournament's organiser can schedule matches." });
    }

    const body = await readJsonBody(req);
    const format = body.format === "team" ? "team" : tournament.format === "team" ? "team" : "1v1";
    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 40)
        : `Match ${(tournament.matches || []).length + 1}`;
    const scheduledFor =
      typeof body.scheduledFor === "string" ? body.scheduledFor.trim().slice(0, 40) : "";

    let sideA;
    let sideB;
    if (format === "1v1") {
      const users = readUsers();
      const uA = users.find((u) => u.id === body.sideAId);
      const uB = users.find((u) => u.id === body.sideBId);
      if (!uA || !uB) {
        return sendJson(res, 400, { error: "Select two registered players for a 1v1 match." });
      }
      if (uA.id === uB.id) {
        return sendJson(res, 400, { error: "Please select two different players." });
      }
      sideA = { id: uA.id, name: uA.name };
      sideB = { id: uB.id, name: uB.name };
    } else {
      const nameA = typeof body.sideAName === "string" ? body.sideAName.trim().slice(0, 24) : "";
      const nameB = typeof body.sideBName === "string" ? body.sideBName.trim().slice(0, 24) : "";
      if (nameA.length < 2 || nameB.length < 2) {
        return sendJson(res, 400, { error: "Enter names for both teams (min 2 chars)." });
      }
      sideA = { id: null, name: nameA };
      sideB = { id: null, name: nameB };
    }

    const scheduledMatch = {
      id: crypto.randomUUID(),
      label,
      format,
      sideA,
      sideB,
      scheduledFor,
      status: "scheduled",
      roomId: null,
      matchNumber: null,
      winnerName: null,
      scoreSummary: null,
    };
    tournament.matches.push(scheduledMatch);
    saveTournaments(tournaments);
    persistTournament(tournament);
    return sendJson(res, 201, { tournament, match: scheduledMatch });
  }

  const tournStartMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/matches\/([^/]+)\/start$/);
  if (req.method === "POST" && tournStartMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can start scheduled matches." });
    }
    const tournamentId = decodeURIComponent(tournStartMatch[1]);
    const matchId = decodeURIComponent(tournStartMatch[2]);
    const tournaments = readTournaments();
    const tournament = tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return sendJson(res, 404, { error: "Tournament not found." });
    if (tournament.organiserId !== currentUser.id) {
      return sendJson(res, 403, { error: "Only this tournament's organiser can start matches." });
    }
    const scheduled = tournament.matches.find((m) => m.id === matchId);
    if (!scheduled) return sendJson(res, 404, { error: "Scheduled match not found." });
    if (scheduled.status !== "scheduled") {
      return sendJson(res, 409, { error: `Match is already ${scheduled.status}.` });
    }

    const nowIso = new Date().toISOString();
    const tournamentMeta = {
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      scheduledMatchId: scheduled.id,
      label: scheduled.label,
    };

    if (scheduled.format === "team") {
      const teamRooms = readTeamRooms();
      const teamRoom = tf.createTeamRoom({
        creator: currentUser,
        teamAName: scheduled.sideA.name,
        teamBName: scheduled.sideB.name,
      });
      teamRoom.tournamentMeta = tournamentMeta;
      teamRooms.push(teamRoom);
      saveTeamRooms(teamRooms);
      scheduled.status = "live";
      scheduled.roomId = teamRoom.id;
      saveTournaments(tournaments);
      persistTournament(tournament);
      return sendJson(res, 201, {
        kind: "team",
        room: tf.sanitizeTeamRoom(teamRoom, currentUser.id, Date.now(), getGameTiming(), getUsersAvatarMap()),
        tournament,
      });
    }

    const rooms = readRooms();
    const players = [
      { id: scheduled.sideA.id, name: scheduled.sideA.name },
      { id: scheduled.sideB.id, name: scheduled.sideB.name },
    ];
    const room = {
      id: crypto.randomUUID(),
      players,
      status: "active",
      createdAt: nowIso,
      closedAt: null,
      closedBy: null,
      closeReason: null,
      tournamentMeta,
      game: createInitialGame(players),
    };
    rooms.push(room);
    saveRooms(rooms);
    scheduled.status = "live";
    scheduled.roomId = room.id;
    saveTournaments(tournaments);
    persistTournament(tournament);
    return sendJson(res, 201, {
      kind: "1v1",
      room: sanitizeRoomForUser(room, currentUser.id),
      tournament,
    });
  }

  const tournCancelMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/matches\/([^/]+)\/cancel$/);
  if (req.method === "POST" && tournCancelMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can cancel tournament matches." });
    }
    const tournamentId = decodeURIComponent(tournCancelMatch[1]);
    const matchId = decodeURIComponent(tournCancelMatch[2]);
    const tournaments = readTournaments();
    const tournament = tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return sendJson(res, 404, { error: "Tournament not found." });
    const scheduled = tournament.matches.find((m) => m.id === matchId);
    if (!scheduled) return sendJson(res, 404, { error: "Scheduled match not found." });
    if (scheduled.status === "completed") {
      return sendJson(res, 409, { error: "Completed matches cannot be cancelled." });
    }

    const body = await readJsonBody(req);
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 80)
        : `Cancelled by Organiser ${currentUser.name}`;

    // Also close linked live room if one exists
    if (scheduled.status === "live" && scheduled.roomId) {
      if (scheduled.format === "team") {
        const teamRooms = readTeamRooms();
        const tr = teamRooms.find((r) => r.id === scheduled.roomId);
        if (tr && (tr.status === "open" || tr.status === "playing")) {
          tr.status = "closed";
          tr.closedAt = new Date().toISOString();
          tr.closedBy = currentUser.name;
          tr.closeReason = reason;
          saveTeamRooms(teamRooms);
          broadcastTeamRoomUpdate(tr);
        }
      } else {
        const rooms = readRooms();
        const rm = rooms.find((r) => r.id === scheduled.roomId);
        if (rm && rm.status === "active") {
          rm.status = "closed";
          rm.closedAt = new Date().toISOString();
          rm.closedBy = currentUser.name;
          rm.closeReason = reason;
          saveRooms(rooms);
          broadcastRoomUpdate(rm);
        }
      }
    }

    scheduled.status = "cancelled";
    scheduled.winnerName = "Cancelled";
    scheduled.scoreSummary = "Cancelled";
    saveTournaments(tournaments);
    persistTournament(tournament);
    return sendJson(res, 200, { tournament, match: scheduled, message: "Tournament match cancelled." });
  }

  const tournCompleteMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/complete$/);
  if (req.method === "POST" && tournCompleteMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can mark a tournament as completed." });
    }
    const tournamentId = decodeURIComponent(tournCompleteMatch[1]);
    const tournaments = readTournaments();
    const tournament = tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return sendJson(res, 404, { error: "Tournament not found." });
    if (tournament.status === "completed") {
      return sendJson(res, 409, { error: "Tournament is already marked as completed." });
    }
    tournament.status = "completed";
    tournament.completedAt = new Date().toISOString();
    tournament.completedBy = currentUser.name;
    saveTournaments(tournaments);
    persistTournament(tournament);
    return sendJson(res, 200, {
      tournament,
      message: `${tournament.name} marked as completed.`,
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
    const usersAvatarMap = getUsersAvatarMap();
    const playerRuns = getCachedRankings().map((entry) => ({
      ...entry,
      avatarUrl: usersAvatarMap.get(entry.playerId) || null,
    }));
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
      saveRooms(rooms, false);
      broadcastRoomUpdate(room, now);
    } else if (advanceGameState(room, now)) {
      saveRooms(rooms, false);
      broadcastRoomUpdate(room, now);
    }
    return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
  }

  const gameActionMatch = pathname.match(
    /^\/api\/rooms\/([^/]+)\/game\/(flip|call|choose|ready|ball-ready|pick|rematch)$/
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

    if (action === "ball-ready") {
      if (game.phase !== "playing" || game.roundPhase !== "picking") {
        return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
      }
      if (!Array.isArray(game.ballReadyIds)) game.ballReadyIds = [];
      if (!game.ballReadyIds.includes(currentUser.id)) {
        game.ballReadyIds.push(currentUser.id);
      }
      const bothReady = room.players.every((p) => game.ballReadyIds.includes(p.id));
      if (bothReady && game.selectionSyncAt && now < game.selectionSyncAt) {
        const timing = getGameTiming();
        game.selectionSyncAt = now;
        game.roundStartedAt = now;
        game.roundPickDeadlineAt = now + timing.pickWindowMs;
        game.selectionDeadlineAt = game.roundPickDeadlineAt;
        game.roundEndsAt = now + timing.roundDurationMs;
        saveRooms(rooms, false);
        broadcastRoomUpdate(room, now);
      } else {
        saveRooms(rooms, false);
      }
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "pick") {
      const body = await readJsonBody(req);
      const number = Number(body.number);
      if (!Number.isInteger(number) || number < 1 || number > 6) {
        return sendJson(res, 400, { error: "Please pick a number between 1 and 6." });
      }
      if (advanced) {
        saveRooms(rooms, false);
      }
      if (game.phase !== "playing" || game.roundPhase !== "picking") {
        return sendJson(res, 409, { error: "Selection window is closed for this ball." });
      }
      if (now >= game.roundPickDeadlineAt) {
        advanceGameState(room, now);
        saveRooms(rooms, false);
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
      saveRooms(rooms, game.phase === "finished");
      broadcastRoomUpdate(room, now);
      return sendJson(res, 200, { room: sanitizeRoomForUser(room, currentUser.id, now) });
    }

    if (action === "rematch") {
      if (room.tournamentMeta) {
        return sendJson(res, 403, { error: "Tournament matches cannot be replayed directly." });
      }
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

  // Organiser administrative controls for 1v1 matches
  const roomAdminCancelMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/admin\/cancel$/);
  if (req.method === "POST" && roomAdminCancelMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can cancel a match." });
    }
    const roomId = decodeURIComponent(roomAdminCancelMatch[1]);
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Battle room not found." });
    }
    if (room.status !== "active") {
      return sendJson(res, 409, { error: "Match is already closed." });
    }
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 120)
        : `Cancelled by Organiser ${currentUser.name}.`;
    room.status = "closed";
    room.closedAt = new Date().toISOString();
    room.closedBy = currentUser.name;
    room.closeReason = reason;
    markTournamentMatchCancelled(room, reason);
    saveRooms(rooms);
    const now = Date.now();
    broadcastRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: sanitizeRoomForUser(room, currentUser.id, now),
      message: "Match cancelled.",
    });
  }

  const roomAdminDecideMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/admin\/decide$/);
  if (req.method === "POST" && roomAdminDecideMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can declare a match result." });
    }
    const roomId = decodeURIComponent(roomAdminDecideMatch[1]);
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Battle room not found." });
    }
    if (room.status !== "active") {
      return sendJson(res, 409, { error: "Cannot decide a closed match." });
    }
    if (!room.game) {
      room.game = createInitialGame(room.players);
    }
    if (room.game.phase === "finished") {
      return sendJson(res, 409, { error: "Match result has already been decided." });
    }

    const winnerId = body.winnerId === null || body.winnerId === "" ? null : String(body.winnerId);
    let winnerPlayer = null;
    if (winnerId !== null) {
      winnerPlayer = room.players.find((p) => p.id === winnerId) || null;
      if (!winnerPlayer) {
        return sendJson(res, 400, { error: "Winner must be one of the match players or Tie." });
      }
    }

    const customReason = typeof body.reason === "string" ? body.reason.trim().slice(0, 120) : "";
    room.game.phase = "finished";
    room.game.winnerId = winnerPlayer ? winnerPlayer.id : null;
    room.game.winReason = customReason
      ? `${customReason} (Declared by Organiser ${currentUser.name})`
      : winnerPlayer
      ? `${winnerPlayer.name} declared winner by Organiser ${currentUser.name}.`
      : `Match declared a Tie by Organiser ${currentUser.name}.`;
    room.game.rematchPlayerIds = [];
    recordFinishedMatch(room);
    saveRooms(rooms);
    const now = Date.now();
    broadcastRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: sanitizeRoomForUser(room, currentUser.id, now),
      message: "Match result declared.",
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
      room: tf.sanitizeTeamRoom(newRoom, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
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
    const timing = getGameTiming();
    if (tf.advanceTeamGameState(room, now, timing)) {
      if (room.status === "finished") recordFinishedTeamMatch(room);
      saveTeamRooms(teamRooms, room.status === "finished");
      broadcastTeamRoomUpdate(room, now);
    }
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, timing, getUsersAvatarMap()),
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
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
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
      room: tf.sanitizeTeamRoom(room, currentUser.id, Date.now(), getGameTiming(), getUsersAvatarMap()),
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
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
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
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
    });
  }

  const teamGameActionMatch = pathname.match(
    /^\/api\/team-rooms\/([^/]+)\/game\/(flip|call|choose|ball-ready|pick|select-batter|select-bowler|respond-bowler)$/
  );
  if (req.method === "POST" && teamGameActionMatch) {
    const roomId = decodeURIComponent(teamGameActionMatch[1]);
    const action = teamGameActionMatch[2];
    const body = action === "flip" || action === "ball-ready" ? {} : await readJsonBody(req);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (!tf.findUserSlot(room, currentUser.id)) {
      return sendJson(res, 403, { error: "Spectators cannot perform match actions." });
    }
    const now = Date.now();
    const timing = getGameTiming();
    tf.handleTeamGameAction(room, currentUser, action, body, now, timing);
    if (room.status === "finished") recordFinishedTeamMatch(room);
    saveTeamRooms(teamRooms, room.status === "finished");
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, timing, getUsersAvatarMap()),
    });
  }

  // Organiser administrative controls for Team Fight matches
  const teamAdminCancelMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/admin\/cancel$/);
  if (req.method === "POST" && teamAdminCancelMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can cancel a Team Fight match." });
    }
    const roomId = decodeURIComponent(teamAdminCancelMatch[1]);
    const body = await readJsonBody(req);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (room.status === "closed" || room.status === "finished") {
      return sendJson(res, 409, { error: "Team Fight room is already closed or finished." });
    }
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 120)
        : `Cancelled by Organiser ${currentUser.name}.`;
    room.status = "closed";
    room.closedAt = new Date().toISOString();
    room.closedBy = currentUser.name;
    room.closeReason = reason;
    markTournamentMatchCancelled(room, reason);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
      message: "Team Fight match cancelled.",
    });
  }

  const teamAdminDecideMatch = pathname.match(/^\/api\/team-rooms\/([^/]+)\/admin\/decide$/);
  if (req.method === "POST" && teamAdminDecideMatch) {
    if ((currentUser.role || "player") !== "organiser") {
      return sendJson(res, 403, { error: "Only Organisers can declare a Team Fight match result." });
    }
    const roomId = decodeURIComponent(teamAdminDecideMatch[1]);
    const body = await readJsonBody(req);
    const teamRooms = readTeamRooms();
    const room = teamRooms.find((r) => r.id === roomId);
    if (!room) {
      return sendJson(res, 404, { error: "Team Fight room not found." });
    }
    if (room.status === "closed" || room.status === "finished") {
      return sendJson(res, 409, { error: "Team Fight match is already closed or finished." });
    }

    const winnerTeamId =
      body.winnerTeamId === null || body.winnerTeamId === "" ? null : String(body.winnerTeamId);
    let winnerTeam = null;
    if (winnerTeamId !== null) {
      winnerTeam = room.teams.find((t) => t.id === winnerTeamId) || null;
      if (!winnerTeam) {
        return sendJson(res, 400, { error: "Winner team must be teamA, teamB, or Tie." });
      }
    }

    if (!room.game) {
      const capA = tf.getTeamCaptain(room.teams[0]);
      const capB = tf.getTeamCaptain(room.teams[1]);
      const playerStats = {};
      for (const t of room.teams) {
        const cap = tf.getTeamCaptain(t);
        for (const p of (t.slots || []).filter(Boolean)) {
          playerStats[p.id] = {
            id: p.id,
            name: p.name,
            teamId: t.id,
            isCaptain: Boolean(cap && cap.id === p.id),
            runs: 0,
            ballsFaced: 0,
            out: false,
            ballsBowled: 0,
            runsConceded: 0,
            wickets: 0,
          };
        }
      }
      room.game = {
        phase: "finished",
        captainIds: {
          teamA: capA ? capA.id : null,
          teamB: capB ? capB.id : null,
        },
        innings: 1,
        inningsBalls: 0,
        round: 0,
        playerStats,
        ballLog: [],
        ballHistory: [],
      };
    }

    const customReason = typeof body.reason === "string" ? body.reason.trim().slice(0, 120) : "";
    room.status = "finished";
    room.closedAt = new Date().toISOString();
    room.game.phase = "finished";
    room.game.winnerTeamId = winnerTeam ? winnerTeam.id : null;
    room.game.winnerTeamName = winnerTeam ? winnerTeam.name : null;
    room.game.winReason = customReason
      ? `${customReason} (Declared by Organiser ${currentUser.name})`
      : winnerTeam
      ? `${winnerTeam.name} declared winner by Organiser ${currentUser.name}.`
      : `Match declared a Tie by Organiser ${currentUser.name}.`;
    recordFinishedTeamMatch(room);
    saveTeamRooms(teamRooms);
    const now = Date.now();
    broadcastTeamRoomUpdate(room, now);
    return sendJson(res, 200, {
      room: tf.sanitizeTeamRoom(room, currentUser.id, now, getGameTiming(), getUsersAvatarMap()),
      message: "Team Fight match result declared.",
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
    saveRooms(rooms, false);
  }

  const teamRooms = readTeamRooms();
  const timing = getGameTiming();
  let anyTeamChanged = false;
  for (const tr of teamRooms) {
    if (tr.status === "playing" && tf.advanceTeamGameState(tr, now, timing)) {
      if (tr.status === "finished") recordFinishedTeamMatch(tr);
      anyTeamChanged = true;
      broadcastTeamRoomUpdate(tr, now);
    }
  }
  if (anyTeamChanged) {
    saveTeamRooms(teamRooms, false);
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
        return sendJson(res, 200, {
          status: "ok",
          timestamp: new Date().toISOString(),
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
    store.tournaments = Array.isArray(durable.tournaments) ? durable.tournaments : [];
    store.settings =
      durable.settings && typeof durable.settings === "object" ? durable.settings : {};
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
