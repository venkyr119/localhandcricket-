const shell = document.getElementById("shell");
const authView = document.getElementById("auth-view");
const dashboardView = document.getElementById("dashboard-view");
const roomView = document.getElementById("room-view");

const alertBox = document.getElementById("alert");
const lobbyAlert = document.getElementById("lobby-alert");
const roomAlert = document.getElementById("room-alert");

const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const loginSubmit = document.getElementById("login-submit");
const signupSubmit = document.getElementById("signup-submit");
const logoutBtn = document.getElementById("logout-btn");

const userAvatar = document.getElementById("user-avatar");
const userName = document.getElementById("user-name");
const userEmail = document.getElementById("user-email");

// Global nav & pages
const navButtons = Array.from(document.querySelectorAll(".nav-btn"));
const navInviteBadge = document.getElementById("nav-invite-badge");
const pageHome = document.getElementById("page-home");
const pageChallenge = document.getElementById("page-challenge");
const pageRecords = document.getElementById("page-records");
const pageMystats = document.getElementById("page-mystats");
const goChallengeBtn = document.getElementById("go-challenge-btn");

// Invites & Home (Live Matches)
const invitesSection = document.getElementById("invites-section");
const invitesCount = document.getElementById("invites-count");
const invitesList = document.getElementById("invites-list");
const liveCount = document.getElementById("live-count");
const liveMatchesList = document.getElementById("live-matches-list");
const emptyLive = document.getElementById("empty-live");

// Challenge (Available Players)
const activeCount = document.getElementById("active-count");
const activeUsersList = document.getElementById("active-users-list");
const emptyUsers = document.getElementById("empty-users");

// Records
const topPlayersGrid = document.getElementById("top-players-grid");
const emptyTopPlayers = document.getElementById("empty-top-players");
const historyCount = document.getElementById("history-count");
const historyTableWrap = document.getElementById("history-table-wrap");
const recordsHistoryBody = document.getElementById("records-history-body");
const emptyRecordsHistory = document.getElementById("empty-records-history");

// My Stats
const statTotalRuns = document.getElementById("stat-total-runs");
const statMatchesPlayed = document.getElementById("stat-matches-played");
const statAvgRuns = document.getElementById("stat-avg-runs");
const statWins = document.getElementById("stat-wins");
const playerRunsWrap = document.getElementById("player-runs-wrap");
const playerRunsBody = document.getElementById("player-runs-body");
const emptyPlayerRuns = document.getElementById("empty-player-runs");
const myMatchesWrap = document.getElementById("my-matches-wrap");
const myMatchesBody = document.getElementById("my-matches-body");
const emptyMyMatches = document.getElementById("empty-my-matches");

// Battle room
const roomStatusPill = document.getElementById("room-status-pill");
const roomStatusText = document.getElementById("room-status-text");
const spectatorPill = document.getElementById("spectator-pill");
const roomPlayersLabel = document.getElementById("room-players-label");
const leaveRoomBtn = document.getElementById("leave-room-btn");

const tossStage = document.getElementById("toss-stage");
const coinDisc = document.getElementById("coin-disc");
const coinFace = document.getElementById("coin-face");
const tossHeading = document.getElementById("toss-heading");
const tossMessage = document.getElementById("toss-message");
const tossActions = document.getElementById("toss-actions");

const readyStage = document.getElementById("ready-stage");
const readyMatchup = document.getElementById("ready-matchup");
const readyBadges = document.getElementById("ready-badges");
const readyBtn = document.getElementById("ready-btn");

const playStage = document.getElementById("play-stage");
const inningsBadge = document.getElementById("innings-badge");
const ballBadge = document.getElementById("ball-badge");
const targetBadge = document.getElementById("target-badge");

const scoreCardMe = document.getElementById("score-card-me");
const scoreNameMe = document.getElementById("score-name-me");
const scoreRoleMe = document.getElementById("score-role-me");
const scoreValMe = document.getElementById("score-val-me");
const defaultsMe = document.getElementById("defaults-me");

const scoreCardOpp = document.getElementById("score-card-opp");
const scoreNameOpp = document.getElementById("score-name-opp");
const scoreRoleOpp = document.getElementById("score-role-opp");
const scoreValOpp = document.getElementById("score-val-opp");
const defaultsOpp = document.getElementById("defaults-opp");

const timerLabel = document.getElementById("timer-label");
const timerValue = document.getElementById("timer-value");
const timerBar = document.getElementById("timer-bar");

const revealPanel = document.getElementById("reveal-panel");
const revealWhoMe = document.getElementById("reveal-who-me");
const revealNumMe = document.getElementById("reveal-num-me");
const revealTagMe = document.getElementById("reveal-tag-me");
const revealWhoOpp = document.getElementById("reveal-who-opp");
const revealNumOpp = document.getElementById("reveal-num-opp");
const revealTagOpp = document.getElementById("reveal-tag-opp");
const revealOutcome = document.getElementById("reveal-outcome");
const revealNote = document.getElementById("reveal-note");

const pickerPanel = document.getElementById("picker-panel");
const myPickStatus = document.getElementById("my-pick-status");
const oppPickStatus = document.getElementById("opp-pick-status");
const digitGrid = document.getElementById("digit-grid");
const digitButtons = Array.from(document.querySelectorAll(".digit-btn"));
const historyStrip = document.getElementById("history-strip");

const finishStage = document.getElementById("finish-stage");
const finishBadge = document.getElementById("finish-badge");
const finishTitle = document.getElementById("finish-title");
const finishReason = document.getElementById("finish-reason");
const finalNameMe = document.getElementById("final-name-me");
const finalScoreMe = document.getElementById("final-score-me");
const finalNameOpp = document.getElementById("final-name-opp");
const finalScoreOpp = document.getElementById("final-score-opp");
const finishHistory = document.getElementById("finish-history");
const rematchBtn = document.getElementById("rematch-btn");

const BASE_TITLE = document.title;
const FALLBACK_LOBBY_POLL_MS = 5000;
const FALLBACK_ROOM_POLL_MS = 2500;
const TIMER_TICK_MS = 100;

const API_BASE_URL = (
  window.APP_CONFIG && typeof window.APP_CONFIG.apiBaseUrl === "string"
    ? window.APP_CONFIG.apiBaseUrl
    : ""
).replace(/\/+$/, "");

let currentUser = null;
let currentPage = "home"; // home | challenge | records | mystats
let currentRoomId = null;
let currentRoom = null;
let isSpectating = false;
let serverClockOffset = 0;
let pollTimer = null;
let countdownTimer = null;
let eventSource = null;
let isPolling = false;
let lastLobbySignature = "";
let lastRoomUiSignature = "";
let outgoingChallengesById = new Map();
let actionInFlight = false;

function setBanner(el, message, type = "error") {
  el.textContent = message;
  el.className = `alert is-${type}`;
  el.hidden = false;
}

function clearBanner(el) {
  el.hidden = true;
  el.textContent = "";
}

function switchTab(mode) {
  const isLogin = mode === "login";
  tabLogin.classList.toggle("is-active", isLogin);
  tabLogin.setAttribute("aria-selected", String(isLogin));
  tabSignup.classList.toggle("is-active", !isLogin);
  tabSignup.setAttribute("aria-selected", String(!isLogin));

  loginForm.hidden = !isLogin;
  signupForm.hidden = isLogin;
  clearBanner(alertBox);
}

function setActivePage(page) {
  currentPage = page;
  navButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.page === page);
  });

  pageHome.hidden = page !== "home";
  pageChallenge.hidden = page !== "challenge";
  pageRecords.hidden = page !== "records";
  pageMystats.hidden = page !== "mystats";
  invitesSection.hidden =
    (page !== "home" && page !== "challenge") || invitesList.children.length === 0;

  clearBanner(lobbyAlert);

  if (page === "records") {
    refreshRecords();
  } else if (page === "mystats") {
    refreshMyStats();
  } else {
    lastLobbySignature = "";
    refreshLobby();
  }
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startPolling(intervalMs) {
  stopPolling();
  pollTimer = setInterval(runPollTick, intervalMs);
}

function startCountdown() {
  stopCountdown();
  countdownTimer = setInterval(updateTimerVisual, TIMER_TICK_MS);
}

function getInitial(name) {
  return (name || "U").trim().charAt(0).toUpperCase() || "U";
}

function getServerNow() {
  return Date.now() + serverClockOffset;
}

function formatPhaseLabel(match) {
  if (match.phase === "toss_wait_flip") return "Coin toss — waiting for flip";
  if (match.phase === "toss_wait_call") return "Coin toss — calling Heads/Tails";
  if (match.phase === "toss_result") return "Toss complete — choosing Bat/Bowl";
  if (match.phase === "ready_check") return "Waiting for players to ready up";
  if (match.phase === "finished") return "Match finished";
  const targetText = match.innings === 2 && match.target != null ? ` · Target ${match.target}` : "";
  return `Innings ${match.innings} · Ball ${match.round}${targetText}`;
}

function closeEventStream() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
}

function connectEventStream(roomId = null) {
  closeEventStream();
  if (!currentUser || typeof window.EventSource !== "function") {
    startPolling(roomId ? FALLBACK_ROOM_POLL_MS : FALLBACK_LOBBY_POLL_MS);
    return;
  }

  const query = roomId ? `?roomId=${encodeURIComponent(roomId)}` : "";
  const url = `${API_BASE_URL}/api/events${query}`;
  const es = new EventSource(url, { withCredentials: Boolean(API_BASE_URL) });
  eventSource = es;

  es.addEventListener("open", () => {
    // Connected via real-time push — stop fallback polling to save mobile battery/data
    stopPolling();
  });

  es.addEventListener("lobby", () => {
    if (!currentRoomId) {
      refreshLobby();
    }
  });

  es.addEventListener("room", (event) => {
    if (!currentRoomId) return;
    try {
      const payload = JSON.parse(event.data);
      if (payload && payload.room) {
        renderRoom(payload.room);
      }
    } catch {
      refreshRoom();
    }
  });

  es.addEventListener("records", () => {
    if (currentRoomId) return;
    if (currentPage === "records") {
      refreshRecords();
    } else if (currentPage === "mystats") {
      refreshMyStats();
    }
  });

  es.addEventListener("error", () => {
    // Fall back to lightweight polling while EventSource reconnects
    if (!pollTimer && currentUser) {
      startPolling(currentRoomId ? FALLBACK_ROOM_POLL_MS : FALLBACK_LOBBY_POLL_MS);
    }
  });
}

function showAuth() {
  stopPolling();
  stopCountdown();
  closeEventStream();
  currentUser = null;
  currentRoomId = null;
  currentRoom = null;
  isSpectating = false;
  lastLobbySignature = "";
  lastRoomUiSignature = "";
  outgoingChallengesById.clear();
  document.title = BASE_TITLE;

  shell.classList.remove("is-wide");
  dashboardView.hidden = true;
  roomView.hidden = true;
  authView.hidden = false;
  clearBanner(alertBox);
  clearBanner(lobbyAlert);
  clearBanner(roomAlert);
}

function showHub(user, page = currentPage || "home") {
  if (user) currentUser = user;
  currentRoomId = null;
  currentRoom = null;
  isSpectating = false;
  lastRoomUiSignature = "";
  lastLobbySignature = "";
  stopCountdown();

  shell.classList.add("is-wide");
  authView.hidden = true;
  roomView.hidden = true;
  dashboardView.hidden = false;

  userAvatar.textContent = getInitial(currentUser.name);
  userName.textContent = currentUser.name;
  userEmail.textContent = currentUser.email;

  setActivePage(page);
  connectEventStream(null);
}

function showRoom(room) {
  currentRoomId = room.id;
  isSpectating = Boolean(room.isSpectator);
  lastLobbySignature = "";
  lastRoomUiSignature = "";
  outgoingChallengesById.clear();
  document.title = BASE_TITLE;

  shell.classList.add("is-wide");
  authView.hidden = true;
  dashboardView.hidden = true;
  roomView.hidden = false;
  clearBanner(roomAlert);

  renderRoom(room);
  connectEventStream(room.id);
  startCountdown();
}

async function apiRequest(url, options = {}) {
  const targetUrl = /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url}`;
  const response = await fetch(targetUrl, {
    credentials: API_BASE_URL ? "include" : "same-origin",
    headers: {
      "Content-Type": "application/json",
      "ngrok-skip-browser-warning": "true",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || "Something went wrong. Please try again.");
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

function createButton(label, className, onClick, disabled = false) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className;
  btn.textContent = label;
  btn.disabled = disabled;
  if (onClick) btn.addEventListener("click", onClick);
  return btn;
}

async function openSpectatorRoom(roomId) {
  clearBanner(lobbyAlert);
  try {
    const res = await apiRequest(`/api/rooms/${encodeURIComponent(roomId)}`);
    showRoom(res.room);
  } catch (err) {
    setBanner(lobbyAlert, err.message, "error");
    refreshLobby();
  }
}

function renderLobby(data) {
  const {
    activeUsers = [],
    incomingChallenges = [],
    outgoingChallenges = [],
    liveMatches = [],
  } = data;

  const availableUsers = activeUsers.filter((u) => !u.inRoom);

  if (incomingChallenges.length > 0) {
    document.title = `(${incomingChallenges.length}) Challenge Invite! — ${BASE_TITLE}`;
    navInviteBadge.textContent = String(incomingChallenges.length);
    navInviteBadge.hidden = false;
  } else {
    document.title = BASE_TITLE;
    navInviteBadge.hidden = true;
  }

  const nextOutgoingMap = new Map(outgoingChallenges.map((c) => [c.id, c]));
  for (const [oldId, oldChallenge] of outgoingChallengesById.entries()) {
    if (!nextOutgoingMap.has(oldId)) {
      setBanner(lobbyAlert, `Challenge to ${oldChallenge.toUserName} was declined or cancelled.`, "info");
    }
  }
  outgoingChallengesById = nextOutgoingMap;

  const signature = JSON.stringify({
    page: currentPage,
    availableUsers,
    incomingChallenges,
    outgoingChallenges,
    liveMatches,
  });
  if (signature === lastLobbySignature) return;
  lastLobbySignature = signature;

  // Incoming challenge invites (shown on Home & Challenge)
  invitesCount.textContent = String(incomingChallenges.length);
  invitesList.textContent = "";
  invitesSection.hidden =
    incomingChallenges.length === 0 || (currentPage !== "home" && currentPage !== "challenge");

  for (const invite of incomingChallenges) {
    const li = document.createElement("li");
    li.className = "user-row is-invite";

    const meta = document.createElement("div");
    meta.className = "user-meta";

    const avatar = document.createElement("div");
    avatar.className = "brand-mark sm";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getInitial(invite.fromUserName);

    const text = document.createElement("div");
    text.className = "user-text";

    const title = document.createElement("div");
    title.className = "user-title";
    title.textContent = invite.fromUserName;

    const sub = document.createElement("div");
    sub.className = "user-sub";
    sub.textContent = "Invited you to a battle room";

    text.append(title, sub);
    meta.append(avatar, text);

    const actions = document.createElement("div");
    actions.className = "row-actions";

    const acceptBtn = createButton("Accept", "btn-primary btn-sm", async () => {
      acceptBtn.disabled = true;
      declineBtn.disabled = true;
      clearBanner(lobbyAlert);
      try {
        const res = await apiRequest(`/api/challenges/${encodeURIComponent(invite.id)}/accept`, {
          method: "POST",
        });
        showRoom(res.room);
      } catch (err) {
        setBanner(lobbyAlert, err.message, "error");
        refreshLobby();
      }
    });

    const declineBtn = createButton("Decline", "btn-secondary btn-sm", async () => {
      acceptBtn.disabled = true;
      declineBtn.disabled = true;
      clearBanner(lobbyAlert);
      try {
        await apiRequest(`/api/challenges/${encodeURIComponent(invite.id)}/decline`, {
          method: "POST",
        });
        setBanner(lobbyAlert, `Declined challenge from ${invite.fromUserName}.`, "info");
        refreshLobby();
      } catch (err) {
        setBanner(lobbyAlert, err.message, "error");
        refreshLobby();
      }
    });

    actions.append(acceptBtn, declineBtn);
    li.append(meta, actions);
    invitesList.appendChild(li);
  }

  // HOME: Live Matches list for spectators
  liveCount.textContent = `${liveMatches.length} live`;
  liveMatchesList.textContent = "";
  emptyLive.hidden = liveMatches.length > 0;

  for (const match of liveMatches) {
    const [p1, p2] = match.players || [];
    const li = document.createElement("li");
    li.className = "match-row";

    const info = document.createElement("div");
    info.className = "match-info";

    const title = document.createElement("div");
    title.className = "match-title";
    title.textContent = p1 && p2 ? `${p1.name} vs ${p2.name}` : "Live Match";

    const sub = document.createElement("div");
    sub.className = "match-sub";
    const scoreText = p1 && p2 ? `Score: ${p1.score} - ${p2.score} · ` : "";
    sub.textContent = `${scoreText}${formatPhaseLabel(match)}`;

    info.append(title, sub);

    const watchBtn = createButton("Spectate", "btn-primary btn-sm", () => {
      openSpectatorRoom(match.id);
    });

    li.append(info, watchBtn);
    liveMatchesList.appendChild(li);
  }

  // CHALLENGE: Only active users who are NOT in any battle room
  activeCount.textContent = `${availableUsers.length} available`;
  activeUsersList.textContent = "";
  emptyUsers.hidden = availableUsers.length > 0;

  const outgoingByTarget = new Map(outgoingChallenges.map((c) => [c.toUserId, c]));
  const incomingBySender = new Map(incomingChallenges.map((c) => [c.fromUserId, c]));

  for (const user of availableUsers) {
    const li = document.createElement("li");
    li.className = "user-row";

    const meta = document.createElement("div");
    meta.className = "user-meta";

    const avatar = document.createElement("div");
    avatar.className = "brand-mark sm";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getInitial(user.name);

    const text = document.createElement("div");
    text.className = "user-text";

    const title = document.createElement("div");
    title.className = "user-title";
    title.textContent = user.name;

    const outgoing = outgoingByTarget.get(user.id);
    const incoming = incomingBySender.get(user.id);

    const sub = document.createElement("div");
    sub.className = "user-sub";
    if (incoming) {
      sub.textContent = "Sent you a challenge";
    } else if (outgoing) {
      sub.textContent = "Waiting for response...";
    } else {
      sub.textContent = "Available";
    }

    text.append(title, sub);
    meta.append(avatar, text);

    const actions = document.createElement("div");
    actions.className = "row-actions";

    if (incoming) {
      actions.appendChild(
        createButton("Accept invite", "btn-primary btn-sm", async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          clearBanner(lobbyAlert);
          try {
            const res = await apiRequest(`/api/challenges/${encodeURIComponent(incoming.id)}/accept`, {
              method: "POST",
            });
            showRoom(res.room);
          } catch (err) {
            setBanner(lobbyAlert, err.message, "error");
            refreshLobby();
          }
        })
      );
    } else if (outgoing) {
      actions.appendChild(
        createButton("Cancel", "btn-secondary btn-sm", async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          clearBanner(lobbyAlert);
          try {
            await apiRequest(`/api/challenges/${encodeURIComponent(outgoing.id)}/cancel`, {
              method: "POST",
            });
            outgoingChallengesById.delete(outgoing.id);
            setBanner(lobbyAlert, `Cancelled challenge to ${user.name}.`, "info");
            refreshLobby();
          } catch (err) {
            setBanner(lobbyAlert, err.message, "error");
            refreshLobby();
          }
        })
      );
    } else {
      actions.appendChild(
        createButton("Challenge", "btn-primary btn-sm", async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = "Sending...";
          clearBanner(lobbyAlert);
          try {
            const res = await apiRequest("/api/challenges", {
              method: "POST",
              body: JSON.stringify({ toUserId: user.id }),
            });
            setBanner(lobbyAlert, res.message || `Challenge sent to ${user.name}.`, "success");
            refreshLobby();
          } catch (err) {
            setBanner(lobbyAlert, err.message, "error");
            refreshLobby();
          }
        })
      );
    }

    li.append(meta, actions);
    activeUsersList.appendChild(li);
  }
}

function renderRecords(data) {
  const topPlayers = Array.isArray(data.topPlayers) ? data.topPlayers : [];
  const matches = Array.isArray(data.matches) ? data.matches : [];

  topPlayersGrid.hidden = topPlayers.length === 0;
  emptyTopPlayers.hidden = topPlayers.length > 0;
  topPlayersGrid.textContent = "";

  topPlayers.forEach((p, idx) => {
    const rank = idx + 1;
    const card = document.createElement("div");
    card.className = `rank-card rank-${rank}`;

    const badge = document.createElement("div");
    badge.className = "rank-badge";
    badge.textContent = `#${rank}`;

    const name = document.createElement("div");
    name.className = "rank-name";
    name.textContent = p.playerName;

    const avg = document.createElement("div");
    avg.className = "rank-avg";
    avg.textContent = `${Number(p.avgRuns).toFixed(2)} avg`;

    const meta = document.createElement("div");
    meta.className = "rank-meta";
    meta.textContent = `${p.totalRuns} runs · ${p.matchesPlayed} match${p.matchesPlayed === 1 ? "" : "es"} · ${p.wins} win${p.wins === 1 ? "" : "s"}`;

    card.append(badge, name, avg, meta);
    topPlayersGrid.appendChild(card);
  });

  historyCount.textContent = `${matches.length} match${matches.length === 1 ? "" : "es"}`;
  historyTableWrap.hidden = matches.length === 0;
  emptyRecordsHistory.hidden = matches.length > 0;
  recordsHistoryBody.textContent = "";

  for (const m of matches) {
    const [p1, p2] = m.players || [{ name: "Player A", runs: 0 }, { name: "Player B", runs: 0 }];
    const tr = document.createElement("tr");

    const tdNum = document.createElement("td");
    tdNum.textContent = `#${m.matchNumber}`;

    const tdMatch = document.createElement("td");
    tdMatch.textContent = `${p1.name} vs ${p2.name}`;

    const tdScores = document.createElement("td");
    tdScores.textContent = `${p1.runs} - ${p2.runs}`;

    const tdWinner = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `result-pill ${m.winnerName ? "is-won" : "is-tie"}`;
    pill.textContent = m.winnerName ? m.winnerName : "Tie";
    tdWinner.appendChild(pill);

    tr.append(tdNum, tdMatch, tdScores, tdWinner);
    recordsHistoryBody.appendChild(tr);
  }
}

function renderMyStats(data) {
  statTotalRuns.textContent = String(data.totalRuns || 0);
  statMatchesPlayed.textContent = String(data.matchesPlayed || 0);
  statAvgRuns.textContent = Number(data.avgRuns || 0).toFixed(2);
  statWins.textContent = String(data.wins || 0);

  const playerRuns = Array.isArray(data.playerRuns) ? data.playerRuns : [];
  playerRunsWrap.hidden = playerRuns.length === 0;
  emptyPlayerRuns.hidden = playerRuns.length > 0;
  playerRunsBody.textContent = "";

  for (const p of playerRuns) {
    const tr = document.createElement("tr");
    if (currentUser && p.playerId === currentUser.id) {
      tr.className = "is-me";
    }

    const tdName = document.createElement("td");
    tdName.textContent = currentUser && p.playerId === currentUser.id ? `${p.playerName} (You)` : p.playerName;

    const tdMatches = document.createElement("td");
    tdMatches.textContent = String(p.matchesPlayed);

    const tdRuns = document.createElement("td");
    tdRuns.textContent = String(p.totalRuns);

    const tdAvg = document.createElement("td");
    tdAvg.textContent = Number(p.avgRuns).toFixed(2);

    tr.append(tdName, tdMatches, tdRuns, tdAvg);
    playerRunsBody.appendChild(tr);
  }

  const myMatches = Array.isArray(data.myMatches) ? data.myMatches : [];
  myMatchesWrap.hidden = myMatches.length === 0;
  emptyMyMatches.hidden = myMatches.length > 0;
  myMatchesBody.textContent = "";

  for (const m of myMatches) {
    const tr = document.createElement("tr");

    const tdNum = document.createElement("td");
    tdNum.textContent = `#${m.matchNumber}`;

    const tdOpp = document.createElement("td");
    tdOpp.textContent = m.opponentName;

    const tdScore = document.createElement("td");
    tdScore.textContent = `${m.myRuns} - ${m.opponentRuns}`;

    const tdResult = document.createElement("td");
    const pill = document.createElement("span");
    const cls = m.result === "Won" ? "is-won" : m.result === "Lost" ? "is-lost" : "is-tie";
    pill.className = `result-pill ${cls}`;
    pill.textContent = m.result;
    tdResult.appendChild(pill);

    tr.append(tdNum, tdOpp, tdScore, tdResult);
    myMatchesBody.appendChild(tr);
  }
}

async function sendGameAction(action, payload = null) {
  if (!currentRoomId || isSpectating || actionInFlight) return;
  actionInFlight = true;
  clearBanner(roomAlert);
  try {
    const res = await apiRequest(
      `/api/rooms/${encodeURIComponent(currentRoomId)}/game/${action}`,
      {
        method: "POST",
        body: payload ? JSON.stringify(payload) : undefined,
      }
    );
    if (res.room) {
      renderRoom(res.room);
    }
  } catch (err) {
    setBanner(roomAlert, err.message, "error");
    if (err.data && err.data.room) {
      renderRoom(err.data.room);
    } else {
      refreshRoom();
    }
  } finally {
    actionInFlight = false;
  }
}

function renderMissDots(container, count, max = 3) {
  container.textContent = "";
  for (let i = 0; i < max; i += 1) {
    const dot = document.createElement("span");
    dot.className = `miss-dot${i < count ? " is-filled" : ""}`;
    container.appendChild(dot);
  }
}

function renderBallHistory(container, ballHistory) {
  const recent = (Array.isArray(ballHistory) ? ballHistory : []).slice(-12);
  container.hidden = recent.length === 0;
  container.textContent = "";
  for (const ball of recent) {
    const chip = document.createElement("span");
    chip.className = "ball-chip";
    if (ball.outcome === "OUT") {
      chip.classList.add("is-out");
      chip.textContent = "OUT";
    } else if (ball.outcome === "FORFEIT") {
      chip.classList.add("is-out");
      chip.textContent = "3x DEF";
    } else {
      if (ball.runsScored >= 4) chip.classList.add("is-big");
      chip.textContent = String(ball.runsScored);
    }
    container.appendChild(chip);
  }
}

function updateTimerVisual() {
  if (!currentRoom || !currentRoom.game || currentRoom.game.phase !== "playing") return;
  const game = currentRoom.game;
  const now = getServerNow();
  const durationMs = (game.config && game.config.roundDurationMs) || 10000;
  const lockRemainingMs = (game.config && game.config.lockRemainingMs) || 3000;

  if (game.roundPhase === "reveal") {
    const remainingReveal = Math.max(0, (game.revealEndsAt || 0) - now);
    const ratio = Math.min(100, Math.max(0, (remainingReveal / durationMs) * 100));
    timerLabel.textContent = "Next ball in...";
    timerLabel.classList.remove("is-locked");
    timerValue.textContent = `${(remainingReveal / 1000).toFixed(1)}s`;
    timerBar.style.width = `${ratio}%`;
    timerBar.className = "timer-bar is-warn";
    digitButtons.forEach((btn) => {
      btn.disabled = true;
    });
    return;
  }

  const remainingMs = Math.max(0, (game.roundEndsAt || 0) - now);
  const pickLocked = now >= (game.roundPickDeadlineAt || 0) || remainingMs <= lockRemainingMs;
  const pct = Math.min(100, Math.max(0, (remainingMs / durationMs) * 100));

  timerValue.textContent = `${(remainingMs / 1000).toFixed(1)}s`;
  timerBar.style.width = `${pct}%`;

  if (pickLocked) {
    timerLabel.textContent = "Selection locked (3s limit reached)";
    timerLabel.classList.add("is-locked");
    timerBar.className = "timer-bar is-danger";
  } else if (remainingMs <= lockRemainingMs + 2000) {
    timerLabel.textContent = "Hurry! Locks at 3.0s remaining";
    timerLabel.classList.remove("is-locked");
    timerBar.className = "timer-bar is-warn";
  } else {
    timerLabel.textContent = isSpectating
      ? "Players picking before 3.0s left..."
      : "Pick before 3.0s left (else random)";
    timerLabel.classList.remove("is-locked");
    timerBar.className = "timer-bar";
  }

  const alreadyPicked = Boolean(game.myPick);
  digitButtons.forEach((btn) => {
    btn.disabled = isSpectating || pickLocked || alreadyPicked || currentRoom.status !== "active";
  });
}

function renderRoom(room) {
  currentRoom = room;
  isSpectating = Boolean(room.isSpectator);
  if (typeof room.serverNow === "number") {
    serverClockOffset = room.serverNow - Date.now();
  }

  const players = Array.isArray(room.players) ? room.players : [];
  const leftPlayer = isSpectating
    ? players[0] || { id: "", name: "Player 1" }
    : players.find((p) => p.id === currentUser.id) || players[0] || { id: "", name: "You" };
  const rightPlayer = isSpectating
    ? players[1] || { id: "", name: "Player 2" }
    : players.find((p) => p.id !== currentUser.id) || players[1] || { id: "", name: "Opponent" };
  const playerById = (id) => players.find((p) => p.id === id) || { id, name: "Player" };

  roomPlayersLabel.textContent = `${leftPlayer.name} vs ${rightPlayer.name}`;
  spectatorPill.hidden = !isSpectating;

  const isActive = room.status === "active";
  roomStatusPill.classList.toggle("is-closed", !isActive);
  roomStatusText.textContent = isActive ? "Live" : "Closed";
  leaveRoomBtn.textContent = isSpectating
    ? "Back to Home"
    : isActive
    ? "Leave room"
    : "Back to Home";

  if (!isActive) {
    setBanner(roomAlert, room.closeReason || `${room.closedBy || "A player"} left the battle room.`, "info");
  }

  const game = room.game;
  if (!game) return;

  const uiSignature = JSON.stringify({
    status: room.status,
    isSpectating,
    phase: game.phase,
    tossCall: game.tossCall,
    tossResult: game.tossResult,
    tossWinnerId: game.tossWinnerId,
    tossChoice: game.tossChoice,
    readyPlayerIds: game.readyPlayerIds,
    rematchPlayerIds: game.rematchPlayerIds,
    innings: game.innings,
    round: game.round,
    roundPhase: game.roundPhase,
    batterId: game.batterId,
    scores: game.scores,
    target: game.target,
    myPick: game.myPick,
    opponentPicked: game.opponentPicked,
    pickStatuses: game.pickStatuses,
    consecutiveDefaults: game.consecutiveDefaults,
    lastRoundId: game.lastRoundResult ? game.lastRoundResult.round : 0,
    winnerId: game.winnerId,
  });

  if (uiSignature === lastRoomUiSignature) {
    updateTimerVisual();
    return;
  }
  lastRoomUiSignature = uiSignature;

  tossStage.hidden = !["toss_wait_flip", "toss_wait_call", "toss_result"].includes(game.phase);
  readyStage.hidden = game.phase !== "ready_check";
  playStage.hidden = game.phase !== "playing";
  finishStage.hidden = game.phase !== "finished";

  // TOSS PHASES
  if (game.phase === "toss_wait_flip" || game.phase === "toss_wait_call" || game.phase === "toss_result") {
    const flipper = playerById(game.tossFlipperId);
    const caller = playerById(game.tossCallerId);
    const isFlipper = !isSpectating && currentUser.id === game.tossFlipperId;
    const isCaller = !isSpectating && currentUser.id === game.tossCallerId;
    tossActions.textContent = "";

    if (game.phase === "toss_wait_flip") {
      coinDisc.classList.remove("is-flipping");
      coinFace.textContent = "?";
      tossHeading.textContent = "Coin Toss";
      if (isFlipper) {
        tossMessage.textContent = `Flip the coin so ${caller.name} can call Heads or Tails.`;
        tossActions.appendChild(
          createButton("Flip Coin", "btn-primary btn-lg", () => sendGameAction("flip"), !isActive)
        );
      } else {
        tossMessage.textContent = `Waiting for ${flipper.name} to flip the coin...`;
      }
    } else if (game.phase === "toss_wait_call") {
      coinDisc.classList.add("is-flipping");
      coinFace.textContent = "H/T";
      tossHeading.textContent = "Coin is flipping!";
      if (isCaller) {
        tossMessage.textContent = `${flipper.name} flipped the coin! Pick Heads or Tails.`;
        tossActions.append(
          createButton("Heads", "btn-primary btn-lg", () => sendGameAction("call", { call: "heads" }), !isActive),
          createButton("Tails", "btn-secondary btn-lg", () => sendGameAction("call", { call: "tails" }), !isActive)
        );
      } else {
        tossMessage.textContent = `Waiting for ${caller.name} to choose Heads or Tails...`;
      }
    } else {
      const winner = playerById(game.tossWinnerId);
      const isWinner = !isSpectating && currentUser.id === game.tossWinnerId;
      const callLabel = game.tossCall === "heads" ? "Heads" : "Tails";
      const resultLabel = game.tossResult === "heads" ? "Heads" : "Tails";

      coinDisc.classList.remove("is-flipping");
      coinFace.textContent = game.tossResult === "heads" ? "H" : "T";
      tossHeading.textContent = isWinner ? "You won the toss!" : `${winner.name} won the toss!`;
      tossMessage.textContent = `${caller.name} called ${callLabel} · Result: ${resultLabel}.`;

      if (isWinner) {
        tossActions.append(
          createButton("Bat First", "btn-primary btn-lg", () => sendGameAction("choose", { choice: "bat" }), !isActive),
          createButton("Bowl First", "btn-secondary btn-lg", () => sendGameAction("choose", { choice: "bowl" }), !isActive)
        );
      } else {
        tossMessage.textContent += ` Waiting for ${winner.name} to choose Bat or Bowl...`;
      }
    }
    return;
  }

  // READY CHECK PHASE
  if (game.phase === "ready_check") {
    const firstBatter = playerById(game.firstBatterId);
    const firstBowler = playerById(game.firstBowlerId);
    readyMatchup.textContent = `${firstBatter.name} bats first · ${firstBowler.name} bowls first`;

    const readyIds = Array.isArray(game.readyPlayerIds) ? game.readyPlayerIds : [];
    const amReady = readyIds.includes(currentUser.id);
    readyBadges.textContent = "";

    for (const p of players) {
      const isReady = readyIds.includes(p.id);
      const chip = document.createElement("span");
      chip.className = `ready-chip${isReady ? " is-ready" : ""}`;
      const labelName = !isSpectating && p.id === currentUser.id ? "You" : p.name;
      chip.textContent = `${labelName}: ${isReady ? "Ready" : "Waiting..."}`;
      readyBadges.appendChild(chip);
    }

    readyBtn.hidden = isSpectating;
    readyBtn.disabled = amReady || !isActive;
    readyBtn.textContent = amReady ? "Waiting for opponent..." : "I'm Ready!";
    return;
  }

  // PLAYING PHASE
  if (game.phase === "playing") {
    const maxDefaults = (game.config && game.config.maxConsecutiveDefaults) || 3;
    const leftBatting = game.batterId === leftPlayer.id;
    const leftScore = (game.scores && game.scores[leftPlayer.id]) || 0;
    const rightScore = (game.scores && game.scores[rightPlayer.id]) || 0;
    const leftDefaults = (game.consecutiveDefaults && game.consecutiveDefaults[leftPlayer.id]) || 0;
    const rightDefaults = (game.consecutiveDefaults && game.consecutiveDefaults[rightPlayer.id]) || 0;

    inningsBadge.textContent = `Innings ${game.innings}`;
    ballBadge.textContent = `Ball ${game.round}`;
    if (game.innings === 2 && game.target != null) {
      targetBadge.hidden = false;
      targetBadge.textContent = `Target: ${game.target}`;
    } else {
      targetBadge.hidden = true;
    }

    scoreNameMe.textContent = isSpectating ? leftPlayer.name : `${leftPlayer.name} (You)`;
    scoreNameOpp.textContent = rightPlayer.name;
    scoreValMe.textContent = String(leftScore);
    scoreValOpp.textContent = String(rightScore);

    scoreCardMe.classList.toggle("is-batting", leftBatting);
    scoreCardOpp.classList.toggle("is-batting", !leftBatting);

    scoreRoleMe.textContent = leftBatting ? "BAT" : "BOWL";
    scoreRoleMe.className = `role-badge${leftBatting ? "" : " is-bowl"}`;
    scoreRoleOpp.textContent = !leftBatting ? "BAT" : "BOWL";
    scoreRoleOpp.className = `role-badge${!leftBatting ? "" : " is-bowl"}`;

    renderMissDots(defaultsMe, leftDefaults, maxDefaults);
    renderMissDots(defaultsOpp, rightDefaults, maxDefaults);

    const showReveal = game.roundPhase === "reveal" && game.lastRoundResult;
    revealPanel.hidden = !showReveal;
    pickerPanel.hidden = showReveal;

    if (showReveal) {
      const res = game.lastRoundResult;
      const leftPick = (res.picks && res.picks[leftPlayer.id]) || { number: "-", isDefault: false };
      const rightPick = (res.picks && res.picks[rightPlayer.id]) || { number: "-", isDefault: false };

      revealWhoMe.textContent = isSpectating ? leftPlayer.name : "You";
      revealNumMe.textContent = String(leftPick.number);
      revealTagMe.hidden = !leftPick.isDefault;
      revealWhoOpp.textContent = rightPlayer.name;
      revealNumOpp.textContent = String(rightPick.number);
      revealTagOpp.hidden = !rightPick.isDefault;

      revealPanel.classList.remove("is-out", "is-runs");
      if (res.outcome === "OUT") {
        revealPanel.classList.add("is-out");
        revealOutcome.textContent = "OUT!";
      } else {
        revealPanel.classList.add("is-runs");
        revealOutcome.textContent = `+${res.runsScored}`;
      }
      revealNote.textContent = res.note;
    } else {
      digitGrid.hidden = isSpectating;
      if (isSpectating) {
        const ps = game.pickStatuses || {};
        myPickStatus.textContent = `${leftPlayer.name}: ${ps[leftPlayer.id] ? "Locked in!" : "thinking..."}`;
        oppPickStatus.textContent = `${rightPlayer.name}: ${ps[rightPlayer.id] ? "Locked in!" : "thinking..."}`;
      } else {
        const pickedNum = game.myPick ? game.myPick.number : null;
        myPickStatus.textContent = pickedNum
          ? `You picked ${pickedNum} — waiting...`
          : leftBatting
          ? "Batting: choose 1–6"
          : "Bowling: choose 1–6";
        oppPickStatus.textContent = game.opponentPicked
          ? `${rightPlayer.name}: Locked in!`
          : `${rightPlayer.name}: thinking...`;

        digitButtons.forEach((btn) => {
          const num = Number(btn.dataset.num);
          btn.classList.toggle("is-selected", pickedNum === num);
        });
      }
    }

    renderBallHistory(historyStrip, game.ballHistory);
    updateTimerVisual();
    return;
  }

  // FINISHED PHASE
  if (game.phase === "finished") {
    const isTie = !game.winnerId;
    const winner = playerById(game.winnerId);
    finishBadge.classList.remove("is-win", "is-lose");

    if (isTie) {
      finishBadge.textContent = "=";
      finishTitle.textContent = "Match Tied!";
    } else if (isSpectating) {
      finishBadge.classList.add("is-win");
      finishBadge.textContent = "W";
      finishTitle.textContent = `${winner.name} Won!`;
    } else if (game.winnerId === currentUser.id) {
      finishBadge.classList.add("is-win");
      finishBadge.textContent = "W";
      finishTitle.textContent = "You Won!";
    } else {
      finishBadge.classList.add("is-lose");
      finishBadge.textContent = "L";
      finishTitle.textContent = "You Lost";
    }

    finishReason.textContent = game.winReason || "Match completed.";
    finalNameMe.textContent = isSpectating ? leftPlayer.name : `${leftPlayer.name} (You)`;
    finalScoreMe.textContent = String((game.scores && game.scores[leftPlayer.id]) || 0);
    finalNameOpp.textContent = rightPlayer.name;
    finalScoreOpp.textContent = String((game.scores && game.scores[rightPlayer.id]) || 0);

    renderBallHistory(finishHistory, game.ballHistory);

    rematchBtn.hidden = isSpectating;
    const rematchIds = Array.isArray(game.rematchPlayerIds) ? game.rematchPlayerIds : [];
    const wantRematch = rematchIds.includes(currentUser.id);
    rematchBtn.disabled = wantRematch || !isActive;
    rematchBtn.textContent = wantRematch ? "Waiting for opponent..." : "Play Again";
  }
}

async function refreshLobby() {
  if (!currentUser || currentRoomId) return;
  try {
    const data = await apiRequest("/api/lobby");
    // Auto-redirect directly into the live match if this user is a participant
    if (data.activeRoom) {
      showRoom(data.activeRoom);
      return;
    }
    renderLobby(data);
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    setBanner(lobbyAlert, err.message, "error");
  }
}

async function refreshRecords() {
  if (!currentUser || currentRoomId) return;
  try {
    const data = await apiRequest("/api/records");
    renderRecords(data);
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    setBanner(lobbyAlert, err.message, "error");
  }
}

async function refreshMyStats() {
  if (!currentUser || currentRoomId) return;
  try {
    const data = await apiRequest("/api/mystats");
    renderMyStats(data);
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    setBanner(lobbyAlert, err.message, "error");
  }
}

async function refreshRoom() {
  if (!currentUser || !currentRoomId) return;
  try {
    const data = await apiRequest(`/api/rooms/${encodeURIComponent(currentRoomId)}`);
    renderRoom(data.room);
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    if (err.status === 404 || err.status === 403) {
      showHub(null, "home");
      return;
    }
    setBanner(roomAlert, err.message, "error");
  }
}

async function runPollTick() {
  if (isPolling || !currentUser) return;
  isPolling = true;
  try {
    if (currentRoomId) {
      await refreshRoom();
    } else if (currentPage === "records") {
      await refreshRecords();
    } else if (currentPage === "mystats") {
      await refreshMyStats();
    } else {
      await refreshLobby();
    }
  } finally {
    isPolling = false;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !currentUser) return;
  if (currentRoomId) {
    refreshRoom();
    if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
      connectEventStream(currentRoomId);
    }
  } else {
    refreshLobby();
    if (currentPage === "records") refreshRecords();
    if (currentPage === "mystats") refreshMyStats();
    if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
      connectEventStream(null);
    }
  }
});

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => setActivePage(btn.dataset.page));
});
goChallengeBtn.addEventListener("click", () => setActivePage("challenge"));

tabLogin.addEventListener("click", () => switchTab("login"));
tabSignup.addEventListener("click", () => switchTab("signup"));

document.querySelectorAll("[data-switch]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.switch));
});

document.querySelectorAll(".toggle-pw").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "Hide" : "Show";
    btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  });
});

readyBtn.addEventListener("click", () => sendGameAction("ready"));
rematchBtn.addEventListener("click", () => sendGameAction("rematch"));

digitButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const num = Number(btn.dataset.num);
    if (num >= 1 && num <= 6) {
      sendGameAction("pick", { number: num });
    }
  });
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearBanner(alertBox);

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    setBanner(alertBox, "Please enter your email and password.");
    return;
  }

  loginSubmit.disabled = true;
  loginSubmit.textContent = "Logging in...";
  try {
    const data = await apiRequest("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    loginForm.reset();
    showHub(data.user, "home");
  } catch (err) {
    setBanner(alertBox, err.message);
  } finally {
    loginSubmit.disabled = false;
    loginSubmit.textContent = "Log in";
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearBanner(alertBox);

  const name = document.getElementById("signup-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const confirmPassword = document.getElementById("signup-confirm").value;

  if (name.length < 2) {
    setBanner(alertBox, "Please enter your full name (at least 2 characters).");
    return;
  }
  if (!email) {
    setBanner(alertBox, "Please enter a valid email address.");
    return;
  }
  if (password.length < 6) {
    setBanner(alertBox, "Password must be at least 6 characters long.");
    return;
  }
  if (password !== confirmPassword) {
    setBanner(alertBox, "Passwords do not match.");
    return;
  }

  signupSubmit.disabled = true;
  signupSubmit.textContent = "Creating account...";
  try {
    const data = await apiRequest("/api/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    signupForm.reset();
    showHub(data.user, "home");
  } catch (err) {
    setBanner(alertBox, err.message);
  } finally {
    signupSubmit.disabled = false;
    signupSubmit.textContent = "Create account";
  }
});

logoutBtn.addEventListener("click", async () => {
  logoutBtn.disabled = true;
  try {
    await apiRequest("/api/logout", { method: "POST" });
  } finally {
    logoutBtn.disabled = false;
    switchTab("login");
    showAuth();
  }
});

leaveRoomBtn.addEventListener("click", async () => {
  const roomId = currentRoomId;
  if (!roomId || isSpectating) {
    showHub(null, "home");
    return;
  }
  leaveRoomBtn.disabled = true;
  try {
    await apiRequest(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
      method: "POST",
    });
  } catch {
    // Ignore errors when leaving; return to home regardless
  } finally {
    leaveRoomBtn.disabled = false;
    showHub(null, "home");
    setBanner(lobbyAlert, "You left the battle room.", "info");
  }
});

async function bootstrap() {
  try {
    const data = await apiRequest("/api/me");
    showHub(data.user, "home");
  } catch {
    showAuth();
  }
}

bootstrap();
