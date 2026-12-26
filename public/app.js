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
const userRolePill = document.getElementById("user-role-pill");
const headerProfileBtn = document.getElementById("header-profile-btn");

// Global nav & pages
const navButtons = Array.from(document.querySelectorAll(".nav-btn"));
const navInviteBadge = document.getElementById("nav-invite-badge");
const pageHome = document.getElementById("page-home");
const pageChallenge = document.getElementById("page-challenge");
const pageRecords = document.getElementById("page-records");
const pagePlayers = document.getElementById("page-players");
const pageProfile = document.getElementById("page-profile");
const goChallengeBtn = document.getElementById("go-challenge-btn");

// Players directory
const playersCount = document.getElementById("players-count");
const playersFilterButtons = Array.from(document.querySelectorAll(".players-filter-pill"));
const playersDirectoryList = document.getElementById("players-directory-list");
const emptyPlayersDirectory = document.getElementById("empty-players-directory");

// Merged History tab inside Records
const historyFilterButtons = Array.from(document.querySelectorAll(".filter-pill:not(.players-filter-pill)"));
const allHistoryList = document.getElementById("all-history-list");
const emptyAllHistory = document.getElementById("empty-all-history");

// Profile tab (read-only details card + photo)
const profileTabAccount = document.getElementById("profile-tab-account");
const profileTabStats = document.getElementById("profile-tab-stats");
const profilePanelAccount = document.getElementById("profile-panel-account");
const profilePanelStats = document.getElementById("profile-panel-stats");
const profileAvatarPreview = document.getElementById("profile-avatar-preview");
const avatarFileInput = document.getElementById("avatar-file-input");
const avatarRemoveBtn = document.getElementById("avatar-remove-btn");
const profileAlert = document.getElementById("profile-alert");
const profileNameDisplay = document.getElementById("profile-name-display");
const profileEmailDisplay = document.getElementById("profile-email-display");
const profileRoleBadge = document.getElementById("profile-role-badge");
const organiserTimerCard = document.getElementById("organiser-timer-card");
const timerPresetButtons = Array.from(document.querySelectorAll(".timer-preset-btn"));
const timerSettingsStatus = document.getElementById("timer-settings-status");

// Organiser match controls (1v1 bar + shared modal)
const soloAdminBar = document.getElementById("solo-admin-bar");
const soloAdminDecideBtn = document.getElementById("solo-admin-decide-btn");
const soloAdminCancelBtn = document.getElementById("solo-admin-cancel-btn");
const adminDecideModal = document.getElementById("admin-decide-modal");
const adminModalTitle = document.getElementById("admin-modal-title");
const adminModalClose = document.getElementById("admin-modal-close");
const adminModalDesc = document.getElementById("admin-modal-desc");
const adminModalOptions = document.getElementById("admin-modal-options");
const adminModalReason = document.getElementById("admin-modal-reason");
const adminModalActions = document.getElementById("admin-modal-actions");

// 1v1 hero duel cards
const soloDuelBatterAvatar = document.getElementById("solo-duel-batter-avatar");
const soloDuelBatter = document.getElementById("solo-duel-batter");
const soloDuelBatterState = document.getElementById("solo-duel-batter-state");
const soloDuelBowlerAvatar = document.getElementById("solo-duel-bowler-avatar");
const soloDuelBowler = document.getElementById("solo-duel-bowler");
const soloDuelBowlerState = document.getElementById("solo-duel-bowler-state");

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
const recordsTab1v1 = document.getElementById("records-tab-1v1");
const recordsTabTeam = document.getElementById("records-tab-team");
const recordsTabTournament = document.getElementById("records-tab-tournament");
const recordsTabAll = document.getElementById("records-tab-all");
const recordsPanel1v1 = document.getElementById("records-panel-1v1");
const recordsPanelTeam = document.getElementById("records-panel-team");
const recordsPanelTournament = document.getElementById("records-panel-tournament");
const recordsPanelAll = document.getElementById("records-panel-all");
const tournamentTopGrid = document.getElementById("tournament-top-grid");
const emptyTournamentTop = document.getElementById("empty-tournament-top");
const tournamentHistoryCount = document.getElementById("tournament-history-count");
const tournamentHistoryTableWrap = document.getElementById("tournament-history-table-wrap");
const tournamentRecordsHistoryBody = document.getElementById("tournament-records-history-body");
const emptyTournamentRecordsHistory = document.getElementById("empty-tournament-records-history");
const topPlayersGrid = document.getElementById("top-players-grid");
const emptyTopPlayers = document.getElementById("empty-top-players");
const historyCount = document.getElementById("history-count");
const historyTableWrap = document.getElementById("history-table-wrap");
const recordsHistoryBody = document.getElementById("records-history-body");
const emptyRecordsHistory = document.getElementById("empty-records-history");
const captainStatsWrap = document.getElementById("captain-stats-wrap");
const captainStatsBody = document.getElementById("captain-stats-body");
const emptyCaptainStats = document.getElementById("empty-captain-stats");
const teamHistoryCount = document.getElementById("team-history-count");
const teamHistoryTableWrap = document.getElementById("team-history-table-wrap");
const teamRecordsHistoryBody = document.getElementById("team-records-history-body");
const emptyTeamRecordsHistory = document.getElementById("empty-team-records-history");

// My Stats
const statTotalRuns = document.getElementById("stat-total-runs");
const statMatchesPlayed = document.getElementById("stat-matches-played");
const statAvgRuns = document.getElementById("stat-avg-runs");
const statEconomy = document.getElementById("stat-economy");
const statWins = document.getElementById("stat-wins");
const myCaptainCard = document.getElementById("my-captain-card");
const capStatRuns = document.getElementById("cap-stat-runs");
const capStatAvg = document.getElementById("cap-stat-avg");
const capStatEcon = document.getElementById("cap-stat-econ");
const capStatWins = document.getElementById("cap-stat-wins");
const playerRunsWrap = document.getElementById("player-runs-wrap");
const playerRunsBody = document.getElementById("player-runs-body");
const emptyPlayerRuns = document.getElementById("empty-player-runs");
const myMatchesWrap = document.getElementById("my-matches-wrap");
const myMatchesBody = document.getElementById("my-matches-body");
const emptyMyMatches = document.getElementById("empty-my-matches");

// Cricbuzz-style Scorecard View
const scorecardView = document.getElementById("scorecard-view");
const scTitle = document.getElementById("sc-title");
const scTypePill = document.getElementById("sc-type-pill");
const scSubtitle = document.getElementById("sc-subtitle");
const scBackBtn = document.getElementById("sc-back-btn");
const scResultBanner = document.getElementById("sc-result-banner");
const scPlayersBody = document.getElementById("sc-players-body");
const scOversContainer = document.getElementById("sc-overs-container");
const scNoBalls = document.getElementById("sc-no-balls");
const scCommentarySection = document.getElementById("sc-commentary-section");
const scCommentaryList = document.getElementById("sc-commentary-list");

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
const timerLockMarker = document.getElementById("timer-lock-marker");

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
let currentTeamRoomId = null;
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

let currentHistoryFilter = "all";
let currentRecordsMode = "1v1";
let currentPlayersFilter = "all";
let latestDirectoryPlayers = [];
let globalSelectionTimerSec = 10;
let lastAckedSoloRoundKey = "";

function renderTimerPresetButtons() {
  if (!organiserTimerCard) return;
  organiserTimerCard.hidden = !isOrganiserUser();
  timerPresetButtons.forEach((btn) => {
    const sec = Number(btn.dataset.sec);
    btn.classList.toggle("is-active", sec === globalSelectionTimerSec);
  });
}

async function refreshGlobalSettings() {
  if (!currentUser) return;
  try {
    const res = await apiRequest("/api/settings");
    if (Number.isFinite(Number(res.selectionTimerSec))) {
      globalSelectionTimerSec = Number(res.selectionTimerSec);
      renderTimerPresetButtons();
    }
  } catch {
    // Non-blocking
  }
}

function renderAvatarElement(el, user) {
  if (!el) return;
  el.textContent = "";
  if (user && user.avatarUrl) {
    const img = document.createElement("img");
    img.src = user.avatarUrl;
    img.alt = user.name || "Avatar";
    el.appendChild(img);
  } else {
    el.textContent = getInitial(user && user.name);
  }
}

function isOrganiserUser(user = currentUser) {
  return Boolean(user && user.role === "organiser");
}

function updateUserChrome(user) {
  if (!user) return;
  currentUser = user;
  renderAvatarElement(userAvatar, user);
  userName.textContent = user.name;
  userEmail.textContent = user.email;
  const isOrg = isOrganiserUser(user);
  userRolePill.textContent = isOrg ? "Organiser" : "Player";
  userRolePill.classList.toggle("is-organiser", isOrg);

  renderAvatarElement(profileAvatarPreview, user);
  avatarRemoveBtn.hidden = !user.avatarUrl;
  profileNameDisplay.textContent = user.name || "-";
  profileEmailDisplay.textContent = user.email || "-";
  profileRoleBadge.textContent = isOrg ? "Organiser" : "Player";
  profileRoleBadge.classList.toggle("is-organiser", isOrg);
  renderTimerPresetButtons();
  if (window.TournamentsUI) window.TournamentsUI.render();
}

function openConfirmModal({ title, description, confirmLabel, isDanger = false, onConfirm }) {
  adminModalTitle.textContent = title || "Confirm Action";
  adminModalDesc.textContent = description || "Are you sure?";
  adminModalOptions.textContent = "";
  adminModalReason.value = "";
  adminModalReason.parentElement.hidden = true;
  adminModalActions.textContent = "";

  const cancelBtn = createButton("Cancel", "btn-secondary btn-sm", closeAdminModal);
  const confirmBtn = createButton(
    confirmLabel || "Confirm",
    isDanger ? "btn-primary btn-sm btn-danger-outline" : "btn-primary btn-sm",
    async () => {
      confirmBtn.disabled = true;
      try {
        await onConfirm();
        closeAdminModal();
      } catch (err) {
        confirmBtn.disabled = false;
        setBanner(currentRoomId ? roomAlert : lobbyAlert, err.message, "error");
      }
    }
  );
  adminModalActions.append(cancelBtn, confirmBtn);
  adminDecideModal.hidden = false;
}

function closeAdminModal() {
  adminDecideModal.hidden = true;
  adminModalOptions.textContent = "";
  adminModalActions.textContent = "";
  adminModalReason.value = "";
  adminModalReason.parentElement.hidden = false;
}

function openAdminCancelModal({ title, description, onConfirm }) {
  adminModalTitle.textContent = title || "Cancel Match";
  adminModalDesc.textContent = description || "Cancel this match immediately? Both sides will be notified.";
  adminModalOptions.textContent = "";
  adminModalReason.value = "";
  adminModalActions.textContent = "";

  const keepBtn = createButton("Keep Match", "btn-secondary btn-sm", closeAdminModal);
  const confirmBtn = createButton("Cancel Match", "btn-primary btn-sm btn-danger-outline", async () => {
    confirmBtn.disabled = true;
    try {
      await onConfirm(adminModalReason.value.trim());
      closeAdminModal();
    } catch (err) {
      confirmBtn.disabled = false;
      setBanner(currentRoomId ? roomAlert : lobbyAlert, err.message, "error");
    }
  });
  adminModalActions.append(keepBtn, confirmBtn);
  adminDecideModal.hidden = false;
}

function openAdminDecideModal({ title, description, options, onConfirm }) {
  adminModalTitle.textContent = title || "Declare Match Result";
  adminModalDesc.textContent = description || "Select the winning side or declare a Tie.";
  adminModalOptions.textContent = "";
  adminModalReason.value = "";
  adminModalActions.textContent = "";

  let selectedValue = options.length > 0 ? options[0].value : null;
  const optButtons = [];
  for (const opt of options) {
    const btn = createButton(opt.label, "admin-modal-option", () => {
      selectedValue = opt.value;
      optButtons.forEach((b, i) => b.classList.toggle("is-selected", options[i].value === selectedValue));
    });
    if (opt.value === selectedValue) btn.classList.add("is-selected");
    optButtons.push(btn);
    adminModalOptions.appendChild(btn);
  }

  const cancelBtn = createButton("Close", "btn-secondary btn-sm", closeAdminModal);
  const saveBtn = createButton("Confirm Result", "btn-primary btn-sm", async () => {
    saveBtn.disabled = true;
    try {
      await onConfirm(selectedValue, adminModalReason.value.trim());
      closeAdminModal();
    } catch (err) {
      saveBtn.disabled = false;
      setBanner(currentRoomId ? roomAlert : lobbyAlert, err.message, "error");
    }
  });
  adminModalActions.append(cancelBtn, saveBtn);
  adminDecideModal.hidden = false;
}

function setProfileSubTab(sub) {
  const isStats = sub === "stats";
  profileTabAccount.classList.toggle("is-active", !isStats);
  profileTabStats.classList.toggle("is-active", isStats);
  profilePanelAccount.hidden = isStats;
  profilePanelStats.hidden = !isStats;
  if (isStats) refreshMyStats();
}

function setActivePage(page) {
  currentPage = page;
  navButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.page === page);
  });

  pageHome.hidden = page !== "home";
  pageChallenge.hidden = page !== "challenge";
  pageRecords.hidden = page !== "records";
  pagePlayers.hidden = page !== "players";
  pageProfile.hidden = page !== "profile";
  invitesSection.hidden =
    (page !== "home" && page !== "challenge") || invitesList.children.length === 0;

  clearBanner(lobbyAlert);

  if (page === "records") {
    if (currentRecordsMode === "all") refreshHistory();
    else refreshRecords();
  } else if (page === "players") {
    refreshPlayersDirectory();
  } else if (page === "profile") {
    clearBanner(profileAlert);
    updateUserChrome(currentUser);
    refreshGlobalSettings();
    if (!profilePanelStats.hidden) refreshMyStats();
  } else {
    lastLobbySignature = "";
    refreshLobby();
    if (page === "challenge" && window.TournamentsUI) {
      window.TournamentsUI.refresh();
    }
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
  countdownTimer = setInterval(() => {
    if (currentTeamRoomId && window.TeamFightUI) {
      window.TeamFightUI.updateTeamTimer();
    } else {
      updateTimerVisual();
    }
  }, TIMER_TICK_MS);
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

function connectEventStream(roomId = null, teamRoomId = null) {
  closeEventStream();
  if (!currentUser || typeof window.EventSource !== "function") {
    startPolling(roomId || teamRoomId ? FALLBACK_ROOM_POLL_MS : FALLBACK_LOBBY_POLL_MS);
    return;
  }

  let query = "";
  if (roomId) query = `?roomId=${encodeURIComponent(roomId)}`;
  else if (teamRoomId) query = `?teamRoomId=${encodeURIComponent(teamRoomId)}`;
  const url = `${API_BASE_URL}/api/events${query}`;
  const es = new EventSource(url, { withCredentials: Boolean(API_BASE_URL) });
  eventSource = es;

  es.addEventListener("open", () => {
    stopPolling();
  });

  es.addEventListener("lobby", () => {
    if (!currentRoomId && !currentTeamRoomId) {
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

  es.addEventListener("team_room", (event) => {
    if (!currentTeamRoomId || !window.TeamFightUI) return;
    try {
      const payload = JSON.parse(event.data);
      if (payload && payload.room) {
        window.TeamFightUI.renderTeamRoom(payload.room);
      }
    } catch {
      window.TeamFightUI.refreshTeamRoom();
    }
  });

  es.addEventListener("records", () => {
    if (currentRoomId || currentTeamRoomId) return;
    if (currentPage === "records") {
      if (currentRecordsMode === "all") refreshHistory();
      else refreshRecords();
    } else if (currentPage === "profile" && !profilePanelStats.hidden) {
      refreshMyStats();
    }
  });

  es.addEventListener("chat", (event) => {
    if (!window.GlobalChatUI) return;
    try {
      const payload = JSON.parse(event.data);
      if (payload && payload.message) {
        window.GlobalChatUI.onMessage(payload.message);
      }
    } catch {
      // Ignore malformed chat payload
    }
  });

  es.addEventListener("settings", (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload && Number.isFinite(Number(payload.selectionTimerSec))) {
        globalSelectionTimerSec = Number(payload.selectionTimerSec);
        renderTimerPresetButtons();
      }
    } catch {
      // Ignore malformed settings payload
    }
  });

  es.addEventListener("error", () => {
    if (!pollTimer && currentUser) {
      startPolling(currentRoomId || currentTeamRoomId ? FALLBACK_ROOM_POLL_MS : FALLBACK_LOBBY_POLL_MS);
    }
  });
}

function showAuth() {
  stopPolling();
  stopCountdown();
  closeEventStream();
  currentUser = null;
  currentRoomId = null;
  currentTeamRoomId = null;
  currentRoom = null;
  isSpectating = false;
  lastLobbySignature = "";
  lastRoomUiSignature = "";
  outgoingChallengesById.clear();
  document.title = BASE_TITLE;
  if (window.TeamFightUI) window.TeamFightUI.hide();
  if (window.BallAnimationOverlay) window.BallAnimationOverlay.hide();
  if (window.GlobalChatUI) window.GlobalChatUI.hide();

  shell.classList.remove("is-wide");
  dashboardView.hidden = true;
  roomView.hidden = true;
  scorecardView.hidden = true;
  authView.hidden = false;
  clearBanner(alertBox);
  clearBanner(lobbyAlert);
  clearBanner(roomAlert);
}

function showHub(user, page = currentPage || "home") {
  if (user) currentUser = user;
  currentRoomId = null;
  currentTeamRoomId = null;
  currentRoom = null;
  isSpectating = false;
  lastRoomUiSignature = "";
  lastLobbySignature = "";
  stopCountdown();
  if (window.TeamFightUI) window.TeamFightUI.hide();
  if (window.BallAnimationOverlay) window.BallAnimationOverlay.hide();

  shell.classList.add("is-wide");
  authView.hidden = true;
  roomView.hidden = true;
  scorecardView.hidden = true;
  dashboardView.hidden = false;

  updateUserChrome(currentUser);

  setActivePage(page);
  connectEventStream(null, null);
  if (window.GlobalChatUI) window.GlobalChatUI.show();
}

function showRoom(room) {
  currentRoomId = room.id;
  currentTeamRoomId = null;
  isSpectating = Boolean(room.isSpectator);
  lastLobbySignature = "";
  lastRoomUiSignature = "";
  outgoingChallengesById.clear();
  document.title = BASE_TITLE;
  if (window.TeamFightUI) window.TeamFightUI.hide();

  shell.classList.add("is-wide");
  authView.hidden = true;
  dashboardView.hidden = true;
  scorecardView.hidden = true;
  roomView.hidden = false;
  clearBanner(roomAlert);

  renderRoom(room);
  connectEventStream(room.id, null);
  startCountdown();
  if (window.GlobalChatUI) window.GlobalChatUI.show();
}

function showTeamRoom(room) {
  currentRoomId = null;
  currentTeamRoomId = room.id;
  isSpectating = Boolean(room.isSpectator);
  lastLobbySignature = "";
  lastRoomUiSignature = "";
  outgoingChallengesById.clear();
  document.title = BASE_TITLE;

  shell.classList.add("is-wide");
  authView.hidden = true;
  dashboardView.hidden = true;
  roomView.hidden = true;

  if (window.TeamFightUI) {
    window.TeamFightUI.show(room);
  }
  connectEventStream(null, room.id);
  startCountdown();
  if (window.GlobalChatUI) window.GlobalChatUI.show();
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
    openTeamRooms = [],
    liveTeamMatches = [],
    teamInvites = [],
  } = data;

  const availableUsers = activeUsers.filter((u) => !u.inRoom);
  const totalInvites = incomingChallenges.length + teamInvites.length;

  if (totalInvites > 0) {
    document.title = `(${totalInvites}) Challenge Invite! — ${BASE_TITLE}`;
    navInviteBadge.textContent = String(totalInvites);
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

  if (window.TeamFightUI) {
    window.TeamFightUI.renderLobbyData({ openTeamRooms, activeUsers });
  }

  const signature = JSON.stringify({
    page: currentPage,
    availableUsers,
    incomingChallenges,
    outgoingChallenges,
    liveMatches,
    liveTeamMatches,
    teamInvites,
  });
  if (signature === lastLobbySignature) return;
  lastLobbySignature = signature;

  // Incoming challenge invites (1v1 + Team Fight, shown on Home & Challenge)
  invitesCount.textContent = String(totalInvites);
  invitesList.textContent = "";
  invitesSection.hidden =
    totalInvites === 0 || (currentPage !== "home" && currentPage !== "challenge");

  for (const invite of teamInvites) {
    const [tA, tB] = invite.teams;
    const li = document.createElement("li");
    li.className = "user-row is-invite";

    const meta = document.createElement("div");
    meta.className = "user-meta";
    const avatar = document.createElement("div");
    avatar.className = "brand-mark sm";
    avatar.textContent = "TF";
    const text = document.createElement("div");
    text.className = "user-text";
    const title = document.createElement("div");
    title.className = "user-title";
    title.textContent = `${tA.name} vs ${tB.name}`;
    const sub = document.createElement("div");
    sub.className = "user-sub";
    sub.textContent = `${invite.creatorName} invited you to Team Fight`;
    text.append(title, sub);
    meta.append(avatar, text);

    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      createButton("Join", "btn-primary btn-sm", () => {
        if (window.TeamFightUI) window.TeamFightUI.openRoomById(invite.id);
      }),
      createButton("Dismiss", "btn-secondary btn-sm", async () => {
        await apiRequest(`/api/team-rooms/${encodeURIComponent(invite.id)}/dismiss-invite`, {
          method: "POST",
        });
        refreshLobby();
      })
    );
    li.append(meta, actions);
    invitesList.appendChild(li);
  }

  for (const invite of incomingChallenges) {
    const li = document.createElement("li");
    li.className = "user-row is-invite";

    const meta = document.createElement("div");
    meta.className = "user-meta";

    const avatar = document.createElement("div");
    avatar.className = "brand-mark sm";
    avatar.setAttribute("aria-hidden", "true");
    renderAvatarElement(avatar, {
      name: invite.fromUserName,
      avatarUrl: invite.fromUserAvatarUrl,
    });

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

  // HOME: Live Matches list (1v1 + Team Fight) for spectators
  const totalLive = liveMatches.length + liveTeamMatches.length;
  liveCount.textContent = `${totalLive} live`;
  liveMatchesList.textContent = "";
  emptyLive.hidden = totalLive > 0;

  for (const match of liveTeamMatches) {
    const [tA, tB] = match.teams || [];
    const li = document.createElement("li");
    li.className = "match-row";

    const info = document.createElement("div");
    info.className = "match-info";

    const title = document.createElement("div");
    title.className = "match-title";
    const tag = document.createElement("span");
    tag.className = "match-tag is-team";
    tag.textContent = "TEAM FIGHT";
    title.append(tag, document.createTextNode(`${tA.name} vs ${tB.name}`));

    const sub = document.createElement("div");
    sub.className = "match-sub";
    sub.textContent = `Score: ${tA.score}/${tA.wickets} - ${tB.score}/${tB.wickets} · ${formatPhaseLabel(match)}`;

    info.append(title, sub);
    const actions = document.createElement("div");
    actions.className = "match-row-actions";
    const watchBtn = createButton("Spectate", "btn-primary btn-sm", () => {
      if (window.TeamFightUI) window.TeamFightUI.openRoomById(match.id);
    });
    actions.appendChild(watchBtn);
    if (isOrganiserUser()) {
      actions.append(
        createButton("Decide", "btn-secondary btn-sm", () => {
          openAdminDecideModal({
            title: "Declare Team Result",
            description: `${tA.name} vs ${tB.name}`,
            options: [
              { label: `${tA.name} Wins`, value: tA.id },
              { label: `${tB.name} Wins`, value: tB.id },
              { label: "Declare Tie", value: null },
            ],
            onConfirm: async (winnerTeamId, reason) => {
              await apiRequest(`/api/team-rooms/${encodeURIComponent(match.id)}/admin/decide`, {
                method: "POST",
                body: JSON.stringify({ winnerTeamId, reason }),
              });
              setBanner(lobbyAlert, "Match result declared.", "success");
              refreshLobby();
            },
          });
        }),
        createButton("Cancel", "btn-secondary btn-sm btn-danger-outline", () => {
          openAdminCancelModal({
            title: "Cancel Team Fight",
            description: `Cancel ${tA.name} vs ${tB.name}?`,
            onConfirm: async (reason) => {
              await apiRequest(`/api/team-rooms/${encodeURIComponent(match.id)}/admin/cancel`, {
                method: "POST",
                body: JSON.stringify({ reason }),
              });
              setBanner(lobbyAlert, "Team Fight match cancelled.", "info");
              refreshLobby();
            },
          });
        })
      );
    }
    li.append(info, actions);
    liveMatchesList.appendChild(li);
  }

  for (const match of liveMatches) {
    const [p1, p2] = match.players || [];
    const li = document.createElement("li");
    li.className = "match-row";

    const info = document.createElement("div");
    info.className = "match-info";

    const title = document.createElement("div");
    title.className = "match-title";
    const tag = document.createElement("span");
    tag.className = "match-tag";
    tag.textContent = "1v1";
    title.append(tag, document.createTextNode(p1 && p2 ? `${p1.name} vs ${p2.name}` : "Live Match"));

    const sub = document.createElement("div");
    sub.className = "match-sub";
    const scoreText = p1 && p2 ? `Score: ${p1.score} - ${p2.score} · ` : "";
    sub.textContent = `${scoreText}${formatPhaseLabel(match)}`;

    info.append(title, sub);

    const actions = document.createElement("div");
    actions.className = "match-row-actions";
    const watchBtn = createButton("Spectate", "btn-primary btn-sm", () => {
      openSpectatorRoom(match.id);
    });
    actions.appendChild(watchBtn);
    if (isOrganiserUser() && p1 && p2) {
      actions.append(
        createButton("Decide", "btn-secondary btn-sm", () => {
          openAdminDecideModal({
            title: "Declare 1v1 Result",
            description: `${p1.name} vs ${p2.name}`,
            options: [
              { label: `${p1.name} Wins`, value: p1.id },
              { label: `${p2.name} Wins`, value: p2.id },
              { label: "Declare Tie", value: null },
            ],
            onConfirm: async (winnerId, reason) => {
              await apiRequest(`/api/rooms/${encodeURIComponent(match.id)}/admin/decide`, {
                method: "POST",
                body: JSON.stringify({ winnerId, reason }),
              });
              setBanner(lobbyAlert, "Match result declared.", "success");
              refreshLobby();
            },
          });
        }),
        createButton("Cancel", "btn-secondary btn-sm btn-danger-outline", () => {
          openAdminCancelModal({
            title: "Cancel 1v1 Match",
            description: `Cancel ${p1.name} vs ${p2.name}?`,
            onConfirm: async (reason) => {
              await apiRequest(`/api/rooms/${encodeURIComponent(match.id)}/admin/cancel`, {
                method: "POST",
                body: JSON.stringify({ reason }),
              });
              setBanner(lobbyAlert, "Match cancelled.", "info");
              refreshLobby();
            },
          });
        })
      );
    }

    li.append(info, actions);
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
    renderAvatarElement(avatar, user);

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

function setRecordsMode(mode) {
  currentRecordsMode = mode;
  const is1v1 = mode === "1v1";
  const isTeam = mode === "team";
  const isTournament = mode === "tournament";
  const isAll = mode === "all";
  recordsTab1v1.classList.toggle("is-active", is1v1);
  recordsTab1v1.setAttribute("aria-selected", String(is1v1));
  recordsTabTeam.classList.toggle("is-active", isTeam);
  recordsTabTeam.setAttribute("aria-selected", String(isTeam));
  recordsTabTournament.classList.toggle("is-active", isTournament);
  recordsTabTournament.setAttribute("aria-selected", String(isTournament));
  recordsTabAll.classList.toggle("is-active", isAll);
  recordsTabAll.setAttribute("aria-selected", String(isAll));
  recordsPanel1v1.hidden = !is1v1;
  recordsPanelTeam.hidden = !isTeam;
  recordsPanelTournament.hidden = !isTournament;
  recordsPanelAll.hidden = !isAll;
  if (isAll) refreshHistory();
  else refreshRecords();
}

function renderPlayersDirectory() {
  const filtered = latestDirectoryPlayers.filter((p) =>
    currentPlayersFilter === "all" ? true : p.role === currentPlayersFilter
  );
  const orgCount = latestDirectoryPlayers.filter((p) => p.role === "organiser").length;
  const playerCount = latestDirectoryPlayers.length - orgCount;
  playersCount.textContent = `${latestDirectoryPlayers.length} total · ${orgCount} org · ${playerCount} players`;
  playersDirectoryList.textContent = "";
  emptyPlayersDirectory.hidden = filtered.length > 0;

  for (const p of filtered) {
    const li = document.createElement("li");
    li.className = "user-row";

    const meta = document.createElement("div");
    meta.className = "user-meta";

    const avatar = document.createElement("div");
    avatar.className = "brand-mark sm";
    renderAvatarElement(avatar, p);

    const text = document.createElement("div");
    text.className = "user-text";

    const title = document.createElement("div");
    title.className = "user-title-inline";
    const nameEl = document.createElement("span");
    nameEl.className = "user-title";
    nameEl.textContent = currentUser && p.id === currentUser.id ? `${p.name} (You)` : p.name;
    const roleEl = document.createElement("span");
    roleEl.className = `role-pill${p.role === "organiser" ? " is-organiser" : ""}`;
    roleEl.textContent = p.role === "organiser" ? "Organiser" : "Player";
    title.append(nameEl, roleEl);

    const sub = document.createElement("div");
    sub.className = "user-sub";
    sub.textContent = p.email;

    text.append(title, sub);
    meta.append(avatar, text);

    const status = document.createElement("span");
    status.className = "player-row-status";
    const dot = document.createElement("span");
    dot.className = `player-dot${p.isOnline ? " is-online" : ""}`;
    status.append(dot, document.createTextNode(p.inRoom ? "In Match" : p.isOnline ? "Online" : "Offline"));

    const rightWrap = document.createElement("div");
    rightWrap.className = "player-row-right";
    rightWrap.appendChild(status);

    if (isOrganiserUser() && currentUser && p.id !== currentUser.id) {
      rightWrap.appendChild(
        createButton("Delete", "btn-secondary btn-sm btn-danger-outline", () => {
          openConfirmModal({
            title: "Delete Player Account",
            description: `Permanently delete ${p.name} (${p.email})? This cannot be undone.`,
            confirmLabel: "Delete Permanently",
            isDanger: true,
            onConfirm: async () => {
              const res = await apiRequest(`/api/players/${encodeURIComponent(p.id)}`, {
                method: "DELETE",
              });
              setBanner(lobbyAlert, res.message || `${p.name} deleted.`, "info");
              await refreshPlayersDirectory();
            },
          });
        })
      );
    }

    li.append(meta, rightWrap);
    playersDirectoryList.appendChild(li);
  }
}

async function refreshPlayersDirectory() {
  if (!currentUser || currentRoomId || currentTeamRoomId) return;
  try {
    const data = await apiRequest("/api/players");
    latestDirectoryPlayers = Array.isArray(data.players) ? data.players : [];
    renderPlayersDirectory();
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    setBanner(lobbyAlert, err.message, "error");
  }
}

async function refreshHistory() {
  if (!currentUser || currentRoomId || currentTeamRoomId) return;
  try {
    const data = await apiRequest(`/api/history?type=${encodeURIComponent(currentHistoryFilter)}`);
    renderHistory(data.matches || []);
  } catch (err) {
    if (err.status === 401) {
      showAuth();
      return;
    }
    setBanner(lobbyAlert, err.message, "error");
  }
}

function renderHistory(matches) {
  allHistoryList.textContent = "";
  emptyAllHistory.hidden = matches.length > 0;

  for (const m of matches) {
    const type = m.matchType || "1v1";
    const card = document.createElement("div");
    card.className = "history-card";
    card.addEventListener("click", () => openScorecard(m.matchNumber));

    const top = document.createElement("div");
    top.className = "history-card-top";
    const tagWrap = document.createElement("span");
    const tag = document.createElement("span");
    tag.className = `match-tag${type === "team" ? " is-team" : type === "tournament" ? " is-tournament" : ""}`;
    tag.textContent = type === "team" ? "TEAM FIGHT" : type === "tournament" ? "TOURNAMENT" : "1v1";
    tagWrap.append(tag, document.createTextNode(`Match #${m.matchNumber}`));
    const dateSpan = document.createElement("span");
    const d = m.completedAt ? new Date(m.completedAt) : null;
    dateSpan.textContent = d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString() : "";
    top.append(tagWrap, dateSpan);

    const title = document.createElement("div");
    title.className = "history-card-title";
    let scoreText = "";
    if (m.details && Array.isArray(m.details.teams) && m.details.teams.length >= 2) {
      const [tA, tB] = m.details.teams;
      title.textContent = `${tA.name} vs ${tB.name}`;
      scoreText = `${tA.score}/${tA.wickets} - ${tB.score}/${tB.wickets}`;
    } else {
      const [p1, p2] = m.players || [{ name: "Player A", runs: 0 }, { name: "Player B", runs: 0 }];
      title.textContent = `${p1.name} vs ${p2.name}`;
      scoreText = `${p1.runs} - ${p2.runs}`;
    }

    const bottom = document.createElement("div");
    bottom.className = "history-card-bottom";
    const sc = document.createElement("span");
    sc.textContent = `Score: ${scoreText}`;
    const winPill = document.createElement("span");
    winPill.className = `result-pill ${m.winnerName ? "is-won" : "is-tie"}`;
    winPill.textContent = m.winnerName ? `Winner: ${m.winnerName}` : "Tie";
    bottom.append(sc, winPill);

    card.append(top, title, bottom);
    allHistoryList.appendChild(card);
  }
}

function makeBallChip(ball) {
  const chip = document.createElement("span");
  chip.className = "cb-ball";
  if (ball.outcome === "OUT") {
    chip.classList.add("is-wicket");
    chip.textContent = "W";
  } else if (ball.outcome === "FORFEIT") {
    chip.classList.add("is-wicket");
    chip.textContent = "F";
  } else {
    if (ball.runs === 4) chip.classList.add("is-four");
    else if (ball.runs === 6) chip.classList.add("is-six");
    chip.textContent = String(ball.runs);
  }
  return chip;
}

async function openScorecard(matchNumber) {
  clearBanner(lobbyAlert);
  try {
    const res = await apiRequest(`/api/matches/${encodeURIComponent(matchNumber)}`);
    renderScorecard(res.match);
    dashboardView.hidden = true;
    roomView.hidden = true;
    scorecardView.hidden = false;
  } catch (err) {
    setBanner(lobbyAlert, err.message, "error");
  }
}

function renderScorecard(match) {
  const isTeam = match.matchType === "team";
  scTypePill.textContent = isTeam ? "TEAM FIGHT" : "1v1";
  scTypePill.className = `match-tag${isTeam ? " is-team" : ""}`;
  scTitle.textContent = `Match #${match.matchNumber}`;

  if (isTeam && match.details && Array.isArray(match.details.teams)) {
    const [tA, tB] = match.details.teams;
    scSubtitle.textContent = `${tA.name} (${tA.score}/${tA.wickets}) vs ${tB.name} (${tB.score}/${tB.wickets})`;
  } else {
    const [p1, p2] = match.players || [];
    scSubtitle.textContent = p1 && p2 ? `${p1.name} (${p1.runs}) vs ${p2.name} (${p2.runs})` : "";
  }
  scResultBanner.textContent = match.winReason || (match.winnerName ? `${match.winnerName} won` : "Match tied");

  // Batting & Bowling summary table
  scPlayersBody.textContent = "";
  for (const p of match.players || []) {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    const label = `${p.name}${p.isCaptain ? " (C)" : ""}${p.out ? " • out" : ""}`;
    tdName.textContent = isTeam && p.teamName ? `${label} — ${p.teamName}` : label;

    const tdR = document.createElement("td");
    tdR.textContent = String(p.runs || 0);
    const tdB = document.createElement("td");
    tdB.textContent = String(p.ballsFaced || 0);
    const tdW = document.createElement("td");
    tdW.textContent = String(p.wickets || 0);
    const tdEcon = document.createElement("td");
    tdEcon.textContent = p.ballsBowled > 0 ? Number(p.economy || 0).toFixed(2) : "-";

    tr.append(tdName, tdR, tdB, tdW, tdEcon);
    scPlayersBody.appendChild(tr);
  }

  // Over-by-over Cricbuzz-style bubbles
  const inningsOvers = Array.isArray(match.inningsOvers) ? match.inningsOvers : [];
  scOversContainer.textContent = "";
  scNoBalls.hidden = inningsOvers.length > 0;

  for (const inn of inningsOvers) {
    const title = document.createElement("div");
    title.className = "cb-innings-title";
    title.textContent = `Innings ${inn.innings}`;
    scOversContainer.appendChild(title);

    for (const over of inn.overs || []) {
      const card = document.createElement("div");
      card.className = "cb-over-card";

      const head = document.createElement("div");
      head.className = "cb-over-head";
      const oLabel = document.createElement("span");
      oLabel.textContent = `Over ${over.overNumber}`;
      const oRuns = document.createElement("span");
      oRuns.className = "cb-over-runs";
      oRuns.textContent = `${over.runs} run${over.runs === 1 ? "" : "s"}${over.wickets ? ` · ${over.wickets} wkt` : ""}`;
      head.append(oLabel, oRuns);

      const ballsRow = document.createElement("div");
      ballsRow.className = "cb-balls-row";
      for (const ball of over.balls || []) {
        ballsRow.appendChild(makeBallChip(ball));
      }

      card.append(head, ballsRow);
      scOversContainer.appendChild(card);
    }
  }

  // Ball-by-ball commentary (newest first, Cricbuzz style)
  const ballLog = Array.isArray(match.ballLog) ? match.ballLog : [];
  scCommentarySection.hidden = ballLog.length === 0;
  scCommentaryList.textContent = "";
  for (const b of [...ballLog].reverse()) {
    const li = document.createElement("li");
    li.className = "cb-comm-item";
    const overSpan = document.createElement("span");
    overSpan.className = "cb-over-label";
    overSpan.textContent = `${b.over}.${b.ballInOver}`;
    const chip = makeBallChip(b);
    chip.classList.add("is-sm");
    const text = document.createElement("span");
    if (b.outcome === "OUT") {
      text.textContent = `${b.bowlerName} to ${b.batterName}, OUT! (${b.batterPick} vs ${b.bowlerPick})`;
    } else if (b.outcome === "FORFEIT") {
      text.textContent = `${b.bowlerName} to ${b.batterName}, 3 consecutive defaults — match ended.`;
    } else {
      text.textContent = `${b.bowlerName} to ${b.batterName}, ${b.runs} run${b.runs === 1 ? "" : "s"} (${b.batterPick} vs ${b.bowlerPick})`;
    }
    li.append(overSpan, chip, text);
    scCommentaryList.appendChild(li);
  }
}

function renderRecords(data) {
  const topPlayers = Array.isArray(data.topPlayers) ? data.topPlayers : [];
  const matches = Array.isArray(data.matches) ? data.matches : [];
  const teamMatches = Array.isArray(data.teamMatches) ? data.teamMatches : [];
  const captainStats = Array.isArray(data.captainStats) ? data.captainStats : [];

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

    const rankAvatar = document.createElement("div");
    rankAvatar.className = "brand-mark sm rank-avatar";
    renderAvatarElement(rankAvatar, { name: p.playerName, avatarUrl: p.avatarUrl });

    const name = document.createElement("div");
    name.className = "rank-name";
    name.textContent = p.playerName;

    const avg = document.createElement("div");
    avg.className = "rank-avg";
    avg.textContent = `${Number(p.avgRuns).toFixed(2)} avg`;

    const meta = document.createElement("div");
    meta.className = "rank-meta";
    meta.textContent = `${p.totalRuns} runs · ${p.matchesPlayed} match${p.matchesPlayed === 1 ? "" : "es"} · ${p.wins} win${p.wins === 1 ? "" : "s"}`;

    card.append(badge, rankAvatar, name, avg, meta);
    topPlayersGrid.appendChild(card);
  });

  historyCount.textContent = `${matches.length} match${matches.length === 1 ? "" : "es"}`;
  historyTableWrap.hidden = matches.length === 0;
  emptyRecordsHistory.hidden = matches.length > 0;
  recordsHistoryBody.textContent = "";

  for (const m of matches) {
    const [p1, p2] = m.players || [{ name: "Player A", runs: 0 }, { name: "Player B", runs: 0 }];
    const tr = document.createElement("tr");
    tr.className = "clickable-row";
    tr.addEventListener("click", () => openScorecard(m.matchNumber));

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

  // Captain Stats leaderboard
  captainStatsWrap.hidden = captainStats.length === 0;
  emptyCaptainStats.hidden = captainStats.length > 0;
  captainStatsBody.textContent = "";
  for (const c of captainStats) {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    tdName.textContent = c.playerName;
    const tdRuns = document.createElement("td");
    tdRuns.textContent = String(c.totalRuns);
    const tdAvg = document.createElement("td");
    tdAvg.textContent = Number(c.avgRuns).toFixed(2);
    const tdEcon = document.createElement("td");
    tdEcon.textContent = c.ballsBowled > 0 ? Number(c.economy).toFixed(2) : "-";
    tr.append(tdName, tdRuns, tdAvg, tdEcon);
    captainStatsBody.appendChild(tr);
  }

  // Separate Team Match History
  teamHistoryCount.textContent = `${teamMatches.length} match${teamMatches.length === 1 ? "" : "es"}`;
  teamHistoryTableWrap.hidden = teamMatches.length === 0;
  emptyTeamRecordsHistory.hidden = teamMatches.length > 0;
  teamRecordsHistoryBody.textContent = "";

  for (const m of teamMatches) {
    const teams = (m.details && Array.isArray(m.details.teams)) ? m.details.teams : [];
    const [tA, tB] = teams.length >= 2 ? teams : [{ name: "Team A", score: 0, wickets: 0 }, { name: "Team B", score: 0, wickets: 0 }];
    const tr = document.createElement("tr");
    tr.className = "clickable-row";
    tr.addEventListener("click", () => openScorecard(m.matchNumber));

    const tdNum = document.createElement("td");
    tdNum.textContent = `#${m.matchNumber}`;
    const tdTeams = document.createElement("td");
    tdTeams.textContent = `${tA.name} vs ${tB.name}`;
    const tdScores = document.createElement("td");
    tdScores.textContent = `${tA.score}/${tA.wickets} - ${tB.score}/${tB.wickets}`;
    const tdWinner = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `result-pill ${m.winnerName ? "is-won" : "is-tie"}`;
    pill.textContent = m.winnerName ? m.winnerName : "Tie";
    tdWinner.appendChild(pill);

    tr.append(tdNum, tdTeams, tdScores, tdWinner);
    teamRecordsHistoryBody.appendChild(tr);
  }
  const tournamentMatches = Array.isArray(data.tournamentMatches) ? data.tournamentMatches : [];
  const tournamentTopPlayers = Array.isArray(data.tournamentTopPlayers) ? data.tournamentTopPlayers : [];

  tournamentTopGrid.hidden = tournamentTopPlayers.length === 0;
  emptyTournamentTop.hidden = tournamentTopPlayers.length > 0;
  tournamentTopGrid.textContent = "";
  tournamentTopPlayers.forEach((p, idx) => {
    const rank = idx + 1;
    const card = document.createElement("div");
    card.className = `rank-card rank-${rank}`;
    const badge = document.createElement("div");
    badge.className = "rank-badge";
    badge.textContent = `#${rank}`;
    const rankAvatar = document.createElement("div");
    rankAvatar.className = "brand-mark sm rank-avatar";
    renderAvatarElement(rankAvatar, { name: p.playerName, avatarUrl: p.avatarUrl });
    const name = document.createElement("div");
    name.className = "rank-name";
    name.textContent = p.playerName;
    const avg = document.createElement("div");
    avg.className = "rank-avg";
    avg.textContent = `${Number(p.avgRuns).toFixed(2)} avg`;
    const meta = document.createElement("div");
    meta.className = "rank-meta";
    meta.textContent = `${p.totalRuns} runs · ${p.matchesPlayed} match${p.matchesPlayed === 1 ? "" : "es"}`;
    card.append(badge, rankAvatar, name, avg, meta);
    tournamentTopGrid.appendChild(card);
  });

  tournamentHistoryCount.textContent = `${tournamentMatches.length} match${tournamentMatches.length === 1 ? "" : "es"}`;
  tournamentHistoryTableWrap.hidden = tournamentMatches.length === 0;
  emptyTournamentRecordsHistory.hidden = tournamentMatches.length > 0;
  tournamentRecordsHistoryBody.textContent = "";

  for (const m of tournamentMatches) {
    const tr = document.createElement("tr");
    tr.className = "clickable-row";
    tr.addEventListener("click", () => openScorecard(m.matchNumber));
    const tdNum = document.createElement("td");
    tdNum.textContent = `#${m.matchNumber}`;
    const tdMatch = document.createElement("td");
    const tdScores = document.createElement("td");
    if (m.details && Array.isArray(m.details.teams) && m.details.teams.length >= 2) {
      const [tA, tB] = m.details.teams;
      tdMatch.textContent = `${tA.name} vs ${tB.name}`;
      tdScores.textContent = `${tA.score}/${tA.wickets} - ${tB.score}/${tB.wickets}`;
    } else {
      const [p1, p2] = m.players || [{ name: "A", runs: 0 }, { name: "B", runs: 0 }];
      tdMatch.textContent = `${p1.name} vs ${p2.name}`;
      tdScores.textContent = `${p1.runs} - ${p2.runs}`;
    }
    const tdWinner = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `result-pill ${m.winnerName ? "is-won" : "is-tie"}`;
    pill.textContent = m.winnerName || "Tie";
    tdWinner.appendChild(pill);
    tr.append(tdNum, tdMatch, tdScores, tdWinner);
    tournamentRecordsHistoryBody.appendChild(tr);
  }
}

function renderMyStats(data) {
  statTotalRuns.textContent = String(data.totalRuns || 0);
  statMatchesPlayed.textContent = String(data.matchesPlayed || 0);
  statAvgRuns.textContent = Number(data.avgRuns || 0).toFixed(2);
  statEconomy.textContent = data.ballsBowled > 0 ? Number(data.economy || 0).toFixed(2) : "0.00";
  statWins.textContent = String(data.wins || 0);

  if (data.myCaptainStats) {
    myCaptainCard.hidden = false;
    capStatRuns.textContent = String(data.myCaptainStats.totalRuns || 0);
    capStatAvg.textContent = Number(data.myCaptainStats.avgRuns || 0).toFixed(2);
    capStatEcon.textContent =
      data.myCaptainStats.ballsBowled > 0 ? Number(data.myCaptainStats.economy || 0).toFixed(2) : "0.00";
    capStatWins.textContent = String(data.myCaptainStats.wins || 0);
  } else {
    myCaptainCard.hidden = true;
  }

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

    const tdEcon = document.createElement("td");
    tdEcon.textContent = p.ballsBowled > 0 ? Number(p.economy || 0).toFixed(2) : "-";

    tr.append(tdName, tdMatches, tdRuns, tdAvg, tdEcon);
    playerRunsBody.appendChild(tr);
  }

  const myMatches = Array.isArray(data.myMatches) ? data.myMatches : [];
  myMatchesWrap.hidden = myMatches.length === 0;
  emptyMyMatches.hidden = myMatches.length > 0;
  myMatchesBody.textContent = "";

  for (const m of myMatches) {
    const tr = document.createElement("tr");
    tr.className = "clickable-row";
    tr.addEventListener("click", () => openScorecard(m.matchNumber));

    const tdNum = document.createElement("td");
    tdNum.textContent = `#${m.matchNumber}`;

    const tdOpp = document.createElement("td");
    tdOpp.textContent = m.matchType === "team" ? `${m.opponentName} (TF)` : m.opponentName;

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
  const lockPct = Math.min(80, Math.max(5, (lockRemainingMs / durationMs) * 100));
  if (timerLockMarker) {
    timerLockMarker.style.left = `${lockPct}%`;
  }

  if (game.roundPhase === "reveal") {
    const remainingReveal = Math.max(0, (game.revealEndsAt || 0) - now);
    const ratio = Math.min(100, Math.max(0, (remainingReveal / Math.max(1000, lockRemainingMs)) * 100));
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

  // Pre-start synchronization buffer: both players see the 1–6 pad together before countdown ticks
  if (game.selectionSyncAt && now < game.selectionSyncAt) {
    timerLabel.textContent = "Syncing players… get ready!";
    timerLabel.classList.remove("is-locked");
    timerValue.textContent = `${(durationMs / 1000).toFixed(1)}s`;
    timerBar.style.width = "100%";
    timerBar.className = "timer-bar";
    const alreadyPicked = Boolean(game.myPick);
    digitButtons.forEach((btn) => {
      btn.disabled = isSpectating || alreadyPicked || currentRoom.status !== "active";
    });
    return;
  }

  const remainingMs = Math.max(0, (game.roundEndsAt || 0) - now);
  const deadline = game.selectionDeadlineAt || game.roundPickDeadlineAt || 0;
  const pickLocked = now >= deadline || remainingMs <= lockRemainingMs;
  const pct = Math.min(100, Math.max(0, (remainingMs / durationMs) * 100));

  timerValue.textContent = `${(remainingMs / 1000).toFixed(1)}s`;
  timerBar.style.width = `${pct}%`;

  if (pickLocked) {
    timerLabel.textContent = "Selection locked (3s limit reached)";
    timerLabel.classList.add("is-locked");
    timerBar.className = "timer-bar is-danger";
  } else if (remainingMs <= lockRemainingMs + 2000) {
    timerLabel.textContent = `Hurry! Locks at ${(lockRemainingMs / 1000).toFixed(1)}s remaining`;
    timerLabel.classList.remove("is-locked");
    timerBar.className = "timer-bar is-warn";
  } else {
    timerLabel.textContent = isSpectating
      ? `Players picking before ${(lockRemainingMs / 1000).toFixed(1)}s left...`
      : `Pick before ${(lockRemainingMs / 1000).toFixed(1)}s left (else random)`;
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
  soloAdminBar.hidden = !isOrganiserUser() || !isActive || (game && game.phase === "finished");
  if (!game) return;

    const uiSignature = JSON.stringify({
      status: room.status,
      isSpectating,
      isTournament: Boolean(room.isTournament || room.tournamentMeta),
      playerAvatars: players.map((p) => p.avatarUrl || ""),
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
    selectionSyncAt: game.selectionSyncAt || 0,
    selectionDeadlineAt: game.selectionDeadlineAt || game.roundPickDeadlineAt || 0,
    roundEndsAt: game.roundEndsAt || 0,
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

    const batterPlayer = playerById(game.batterId);
    const bowlerPlayer = playerById(game.bowlerId);
    const psHero = game.pickStatuses || {};
    renderAvatarElement(soloDuelBatterAvatar, batterPlayer);
    soloDuelBatter.textContent = batterPlayer.name;
    soloDuelBatterState.textContent = psHero[batterPlayer.id] ? "Locked in" : "Picking…";
    soloDuelBatter.parentElement.classList.toggle("is-locked", Boolean(psHero[batterPlayer.id]));
    renderAvatarElement(soloDuelBowlerAvatar, bowlerPlayer);
    soloDuelBowler.textContent = bowlerPlayer.name;
    soloDuelBowlerState.textContent = psHero[bowlerPlayer.id] ? "Locked in" : "Picking…";
    soloDuelBowler.parentElement.classList.toggle("is-locked", Boolean(psHero[bowlerPlayer.id]));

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

      if (window.BallAnimationOverlay && res.picks) {
        const batPick = res.picks[res.batterId] ? res.picks[res.batterId].number : null;
        const bowlPick = res.picks[res.bowlerId] ? res.picks[res.bowlerId].number : null;
        const ageMs = res.resolvedAt ? getServerNow() - res.resolvedAt : 0;
        if (batPick && bowlPick && ageMs < 6000) {
          window.BallAnimationOverlay.play({
            key: `1v1:${room.id}:${res.round}:${res.resolvedAt || ""}`,
            outcome: res.outcome,
            batterPick: batPick,
            bowlerPick: bowlPick,
            batterName: res.batterName,
            bowlerName: res.bowlerName,
          });
        }
      }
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

    // Send lightweight ball-ready ack so server starts the shared countdown the moment both players receive the 1–6 pad
    if (!isSpectating && game.roundPhase === "picking" && isActive) {
      const roundKey = `${room.id}:${game.round}`;
      const readyIds = Array.isArray(game.ballReadyIds) ? game.ballReadyIds : [];
      if (
        lastAckedSoloRoundKey !== roundKey &&
        !readyIds.includes(currentUser.id) &&
        game.selectionSyncAt &&
        getServerNow() < game.selectionSyncAt
      ) {
        lastAckedSoloRoundKey = roundKey;
        apiRequest(`/api/rooms/${encodeURIComponent(room.id)}/game/ball-ready`, {
          method: "POST",
        })
          .then((res) => {
            if (res && res.room) renderRoom(res.room);
          })
          .catch(() => {});
      }
    }
    return;
  }

  // FINISHED PHASE
  if (game.phase === "finished") {
    if (window.BallAnimationOverlay && game.lastRoundResult && game.lastRoundResult.picks) {
      const res = game.lastRoundResult;
      const batPick = res.picks[res.batterId] ? res.picks[res.batterId].number : null;
      const bowlPick = res.picks[res.bowlerId] ? res.picks[res.bowlerId].number : null;
      const ageMs = res.resolvedAt ? getServerNow() - res.resolvedAt : 99999;
      if (batPick && bowlPick && ageMs < 5000) {
        window.BallAnimationOverlay.play({
          key: `1v1:${room.id}:${res.round}:${res.resolvedAt || ""}`,
          outcome: res.outcome,
          batterPick: batPick,
          bowlerPick: bowlPick,
          batterName: res.batterName,
          bowlerName: res.bowlerName,
        });
      }
    }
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

    const isTournamentMatch = Boolean(room.isTournament || room.tournamentMeta);
    rematchBtn.hidden = isSpectating || isTournamentMatch;
    const rematchIds = Array.isArray(game.rematchPlayerIds) ? game.rematchPlayerIds : [];
    const wantRematch = rematchIds.includes(currentUser.id);
    rematchBtn.disabled = wantRematch || !isActive || isTournamentMatch;
    rematchBtn.textContent = wantRematch ? "Waiting for opponent..." : "Play Again";
  }
}

async function refreshLobby() {
  if (!currentUser || currentRoomId || currentTeamRoomId) return;
  try {
    const data = await apiRequest("/api/lobby");
    // Auto-redirect directly into the live 1v1 or Team Fight room if this user is a participant
    if (data.activeRoom) {
      showRoom(data.activeRoom);
      return;
    }
    if (data.activeTeamRoom) {
      showTeamRoom(data.activeTeamRoom);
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
    } else if (currentTeamRoomId && window.TeamFightUI) {
      await window.TeamFightUI.refreshTeamRoom();
    } else if (currentPage === "records") {
      if (currentRecordsMode === "all") await refreshHistory();
      else await refreshRecords();
    } else if (currentPage === "players") {
      await refreshPlayersDirectory();
    } else if (currentPage === "profile" && !profilePanelStats.hidden) {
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
      connectEventStream(currentRoomId, null);
    }
  } else if (currentTeamRoomId && window.TeamFightUI) {
    window.TeamFightUI.refreshTeamRoom();
    if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
      connectEventStream(null, currentTeamRoomId);
    }
  } else {
    refreshLobby();
    if (currentPage === "records") {
      if (currentRecordsMode === "all") refreshHistory();
      else refreshRecords();
    }
    if (currentPage === "players") refreshPlayersDirectory();
    if (currentPage === "profile" && !profilePanelStats.hidden) refreshMyStats();
    if (!eventSource || eventSource.readyState === EventSource.CLOSED) {
      connectEventStream(null, null);
    }
  }
});

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => setActivePage(btn.dataset.page));
});
headerProfileBtn.addEventListener("click", () => setActivePage("profile"));
goChallengeBtn.addEventListener("click", () => setActivePage("challenge"));
recordsTab1v1.addEventListener("click", () => setRecordsMode("1v1"));
recordsTabTeam.addEventListener("click", () => setRecordsMode("team"));
recordsTabTournament.addEventListener("click", () => setRecordsMode("tournament"));
recordsTabAll.addEventListener("click", () => setRecordsMode("all"));
profileTabAccount.addEventListener("click", () => setProfileSubTab("account"));
profileTabStats.addEventListener("click", () => setProfileSubTab("stats"));
historyFilterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentHistoryFilter = btn.dataset.hfilter || "all";
    historyFilterButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
    refreshHistory();
  });
});
playersFilterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentPlayersFilter = btn.dataset.rfilter || "all";
    playersFilterButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
    renderPlayersDirectory();
  });
});

adminModalClose.addEventListener("click", closeAdminModal);
adminDecideModal.addEventListener("click", (e) => {
  if (e.target === adminDecideModal) closeAdminModal();
});

soloAdminCancelBtn.addEventListener("click", () => {
  if (!currentRoom) return;
  const [p1, p2] = currentRoom.players || [];
  openAdminCancelModal({
    title: "Cancel Match",
    description: p1 && p2 ? `Cancel ${p1.name} vs ${p2.name}?` : "Cancel this match?",
    onConfirm: async (reason) => {
      const res = await apiRequest(`/api/rooms/${encodeURIComponent(currentRoom.id)}/admin/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      if (res.room) renderRoom(res.room);
    },
  });
});

soloAdminDecideBtn.addEventListener("click", () => {
  if (!currentRoom) return;
  const [p1, p2] = currentRoom.players || [];
  if (!p1 || !p2) return;
  openAdminDecideModal({
    title: "Declare Match Result",
    description: `${p1.name} vs ${p2.name}`,
    options: [
      { label: `${p1.name} Wins`, value: p1.id },
      { label: `${p2.name} Wins`, value: p2.id },
      { label: "Declare Tie", value: null },
    ],
    onConfirm: async (winnerId, reason) => {
      const res = await apiRequest(`/api/rooms/${encodeURIComponent(currentRoom.id)}/admin/decide`, {
        method: "POST",
        body: JSON.stringify({ winnerId, reason }),
      });
      if (res.room) renderRoom(res.room);
    },
  });
});

async function saveAvatarImmediately(avatarUrl) {
  clearBanner(profileAlert);
  try {
    const res = await apiRequest("/api/profile", {
      method: "POST",
      body: JSON.stringify({ avatarUrl }),
    });
    updateUserChrome(res.user);
    setBanner(
      profileAlert,
      avatarUrl ? "Profile photo saved." : "Profile photo removed.",
      "success"
    );
  } catch (err) {
    setBanner(profileAlert, err.message, "error");
    updateUserChrome(currentUser);
  }
}

timerPresetButtons.forEach((btn) => {
  btn.addEventListener("click", async () => {
    if (!isOrganiserUser()) return;
    const sec = Number(btn.dataset.sec);
    timerPresetButtons.forEach((b) => {
      b.disabled = true;
    });
    timerSettingsStatus.hidden = true;
    try {
      const res = await apiRequest("/api/settings/timer", {
        method: "POST",
        body: JSON.stringify({ selectionTimerSec: sec }),
      });
      globalSelectionTimerSec = Number(res.selectionTimerSec) || sec;
      renderTimerPresetButtons();
      timerSettingsStatus.textContent = `Saved: ${globalSelectionTimerSec} sec (3s warning fixed)`;
      timerSettingsStatus.hidden = false;
    } catch (err) {
      setBanner(profileAlert, err.message, "error");
    } finally {
      timerPresetButtons.forEach((b) => {
        b.disabled = false;
      });
    }
  });
});

avatarFileInput.addEventListener("change", () => {
  const file = avatarFileInput.files && avatarFileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 160;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const scale = Math.max(size / img.width, size / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
      renderAvatarElement(profileAvatarPreview, { name: currentUser.name, avatarUrl: dataUrl });
      avatarRemoveBtn.hidden = false;
      saveAvatarImmediately(dataUrl);
      avatarFileInput.value = "";
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

avatarRemoveBtn.addEventListener("click", () => {
  avatarFileInput.value = "";
  saveAvatarImmediately(null);
});
scBackBtn.addEventListener("click", () => {
  scorecardView.hidden = true;
  dashboardView.hidden = false;
});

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
      body: JSON.stringify({
        name,
        email,
        password,
      }),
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
    refreshGlobalSettings();
  } catch {
    showAuth();
  }
}

if (window.TeamFightUI) {
  window.TeamFightUI.init({
    apiRequest,
    setBanner,
    clearBanner,
    getCurrentUser: () => currentUser,
    getServerNow,
    syncClock: (serverNow) => {
      if (typeof serverNow === "number") serverClockOffset = serverNow - Date.now();
    },
    showTeamRoom,
    returnToHub: (page) => showHub(null, page || "home"),
    showLobbyError: (msg) => setBanner(lobbyAlert, msg, "error"),
    openAdminCancelModal,
    openAdminDecideModal,
  });
}

if (window.TournamentsUI) {
  window.TournamentsUI.init({
    apiRequest,
    getCurrentUser: () => currentUser,
    setChallengeMode: (mode) => {
      if (window.TeamFightUI) window.TeamFightUI.setChallengeMode(mode);
    },
    showTeamRoom,
    openRoomById: async (roomId, isTeam) => {
      if (isTeam && window.TeamFightUI) {
        await window.TeamFightUI.openRoomById(roomId);
      } else {
        await openSpectatorRoom(roomId);
      }
    },
    openScorecard,
    openConfirmModal,
    showLobbyError: (msg) => setBanner(lobbyAlert, msg, "error"),
    showLobbySuccess: (msg) => setBanner(lobbyAlert, msg, "success"),
  });
}

if (window.GlobalChatUI) {
  window.GlobalChatUI.init({
    apiRequest,
    getCurrentUser: () => currentUser,
    renderAvatarElement,
  });
}

bootstrap();
