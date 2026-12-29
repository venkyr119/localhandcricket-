const crypto = require("crypto");

const TEAM_SLOT_COUNT = 8;
const MAX_BALL_HISTORY = 30;
const MAX_CONSECUTIVE_DEFAULTS = 3;
const BALLS_PER_OVER = 6;

function normalizeTeamName(raw, fallback) {
  const cleaned = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (cleaned.length < 2) return fallback;
  return cleaned.slice(0, 24);
}

function getTeamPlayers(team) {
  if (!team || !Array.isArray(team.slots)) return [];
  return team.slots.filter(Boolean);
}

function getTeamCaptain(team) {
  if (!team || !Array.isArray(team.slots)) return null;
  // Slot 1 (index 0) is always the Captain; falls back to first occupied slot if Slot 1 is empty
  return team.slots[0] || team.slots.find(Boolean) || null;
}

function findUserSlot(room, userId) {
  if (!room || !Array.isArray(room.teams)) return null;
  for (let teamIndex = 0; teamIndex < room.teams.length; teamIndex += 1) {
    const team = room.teams[teamIndex];
    const slots = Array.isArray(team.slots) ? team.slots : [];
    for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
      const player = slots[slotIndex];
      if (player && player.id === userId) {
        return { teamId: team.id, teamIndex, slotIndex, player };
      }
    }
  }
  return null;
}

function getAllRoomPlayers(room) {
  if (!room || !Array.isArray(room.teams)) return [];
  return room.teams.flatMap((team) => getTeamPlayers(team));
}

function getTeamById(room, teamId) {
  return room.teams.find((t) => t.id === teamId) || null;
}

function createTeamRoom({ creator, teamAName, teamBName }) {
  const nameA = normalizeTeamName(teamAName, "");
  const nameB = normalizeTeamName(teamBName, "");
  if (!nameA || !nameB) {
    const err = new Error("Please enter names for both teams (at least 2 characters each).");
    err.statusCode = 400;
    throw err;
  }

  const slotsA = Array(TEAM_SLOT_COUNT).fill(null);
  const slotsB = Array(TEAM_SLOT_COUNT).fill(null);
  slotsA[0] = { id: creator.id, name: creator.name };

  return {
    id: crypto.randomUUID(),
    kind: "team",
    creatorId: creator.id,
    creatorName: creator.name,
    status: "open", // open | playing | finished | closed
    teams: [
      { id: "teamA", name: nameA, slots: slotsA, score: 0, wickets: 0, captainId: creator.id, captainName: creator.name },
      { id: "teamB", name: nameB, slots: slotsB, score: 0, wickets: 0, captainId: null, captainName: null },
    ],
    invitedUserIds: [],
    game: null,
    createdAt: new Date().toISOString(),
    closedAt: null,
    closedBy: null,
    closeReason: null,
  };
}

function syncTeamCaptains(room) {
  for (const team of room.teams) {
    const cap = getTeamCaptain(team);
    team.captainId = cap ? cap.id : null;
    team.captainName = cap ? cap.name : null;
  }
}

function joinSlot(room, user, teamId, slotIndex) {
  if (room.status !== "open") {
    const err = new Error("Match has already started or room is closed.");
    err.statusCode = 409;
    throw err;
  }
  const team = getTeamById(room, teamId);
  if (!team) {
    const err = new Error("Selected team not found.");
    err.statusCode = 400;
    throw err;
  }
  const idx = Number(slotIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= TEAM_SLOT_COUNT) {
    const err = new Error(`Slot must be between 1 and ${TEAM_SLOT_COUNT}.`);
    err.statusCode = 400;
    throw err;
  }

  const existing = team.slots[idx];
  if (existing && existing.id !== user.id) {
    const err = new Error("That slot is already taken.");
    err.statusCode = 409;
    throw err;
  }

  const prev = findUserSlot(room, user.id);
  if (prev) {
    room.teams[prev.teamIndex].slots[prev.slotIndex] = null;
  }

  team.slots[idx] = { id: user.id, name: user.name };
  room.invitedUserIds = (room.invitedUserIds || []).filter((id) => id !== user.id);
  syncTeamCaptains(room);
  return room;
}

function leaveTeamRoom(room, user) {
  const membership = findUserSlot(room, user.id);
  if (!membership) return false;

  if (room.status === "open") {
    room.teams[membership.teamIndex].slots[membership.slotIndex] = null;
    syncTeamCaptains(room);
    const remaining = getAllRoomPlayers(room);
    if (remaining.length === 0) {
      room.status = "closed";
      room.closedAt = new Date().toISOString();
      room.closedBy = user.name;
      room.closeReason = "All players left the Team Fight room.";
    } else if (room.creatorId === user.id) {
      room.creatorId = remaining[0].id;
      room.creatorName = remaining[0].name;
    }
    return true;
  }

  if (room.status === "playing") {
    room.status = "closed";
    room.closedAt = new Date().toISOString();
    room.closedBy = user.name;
    room.closeReason = `${user.name} left the Team Fight match.`;
    return true;
  }

  room.teams[membership.teamIndex].slots[membership.slotIndex] = null;
  return true;
}

function buildLineup(team) {
  return getTeamPlayers(team).map((p) => ({ id: p.id, name: p.name }));
}

function getAvailableBatters(game) {
  const lineup = game.lineups[game.battingTeamId] || [];
  return lineup.filter((p) => {
    const stat = game.playerStats[p.id];
    return !stat || !stat.out;
  });
}

function startNewTeamRound(game, now, timing) {
  const battingLineup = game.lineups[game.battingTeamId] || [];
  const bowlingLineup = game.lineups[game.bowlingTeamId] || [];

  let batter = battingLineup.find((p) => p.id === game.activeBatterId && !(game.playerStats[p.id] && game.playerStats[p.id].out));
  if (!batter) {
    batter = getAvailableBatters(game)[0] || battingLineup[0];
  }
  let bowler = bowlingLineup.find((p) => p.id === game.activeBowlerId);
  if (!bowler) {
    bowler = bowlingLineup[0];
  }

  const syncBufferMs = Math.max(0, Number(timing.syncBufferMs) || 0);
  const syncAt = now + syncBufferMs;

  game.round += 1;
  game.roundPhase = "picking";
  game.activeBatterId = batter.id;
  game.activeBatterName = batter.name;
  game.activeBowlerId = bowler.id;
  game.activeBowlerName = bowler.name;
  game.ballReadyIds = [];
  game.selectionSyncAt = syncAt;
  game.roundStartedAt = syncAt;
  game.roundPickDeadlineAt = syncAt + timing.pickWindowMs;
  game.selectionDeadlineAt = game.roundPickDeadlineAt;
  game.roundEndsAt = syncAt + timing.roundDurationMs;
  game.revealEndsAt = null;
  game.currentPicks = {};
}

function startTeamMatch(room, actor) {
  if (room.status !== "open") {
    const err = new Error("Match has already started or room is closed.");
    err.statusCode = 409;
    throw err;
  }
  if (room.creatorId !== actor.id) {
    const err = new Error("Only the room creator can start the match.");
    err.statusCode = 403;
    throw err;
  }

  syncTeamCaptains(room);
  const teamAPlayers = getTeamPlayers(room.teams[0]);
  const teamBPlayers = getTeamPlayers(room.teams[1]);
  if (teamAPlayers.length < 1 || teamBPlayers.length < 1) {
    const err = new Error("Both teams need at least 1 player to start.");
    err.statusCode = 409;
    throw err;
  }

  const capA = getTeamCaptain(room.teams[0]);
  const capB = getTeamCaptain(room.teams[1]);

  room.status = "playing";
  room.teams[0].score = 0;
  room.teams[0].wickets = 0;
  room.teams[1].score = 0;
  room.teams[1].wickets = 0;

  room.game = {
    phase: "toss_wait_flip", // toss_wait_flip | toss_wait_call | toss_result | playing | select_batter | select_bowler | bowler_confirm | finished
    tossFlipperTeamId: "teamA",
    tossCallerTeamId: "teamB",
    tossFlipperId: capA.id,
    tossFlipperName: capA.name,
    tossCallerId: capB.id,
    tossCallerName: capB.name,
    tossCall: null,
    tossResult: null,
    tossWinnerTeamId: null,
    tossWinnerId: null,
    tossChoice: null,
    captainIds: {
      teamA: capA.id,
      teamB: capB.id,
    },
    innings: 1,
    inningsBalls: 0,
    battingTeamId: null,
    bowlingTeamId: null,
    lineups: {
      teamA: buildLineup(room.teams[0]),
      teamB: buildLineup(room.teams[1]),
    },
    playerStats: {}, // playerId -> { id, name, teamId, isCaptain, runs, ballsFaced, out, ballsBowled, runsConceded, wickets }
    activeBatterId: null,
    activeBatterName: null,
    activeBowlerId: null,
    activeBowlerName: null,
    pendingNextBatter: false,
    pendingNextOver: false,
    pendingBowlerId: null,
    pendingBowlerName: null,
    declinedBowlerIds: [],
    target: null,
    round: 0,
    roundPhase: "picking",
    roundStartedAt: null,
    roundPickDeadlineAt: null,
    roundEndsAt: null,
    revealEndsAt: null,
    currentPicks: {},
    consecutiveDefaults: {},
    lastRoundResult: null,
    ballHistory: [],
    ballLog: [], // Full ball-by-ball history for Cricbuzz-style scorecard
    winnerTeamId: null,
    winnerTeamName: null,
    winReason: null,
    recorded: false,
  };

  for (const p of teamAPlayers) {
    room.game.playerStats[p.id] = {
      id: p.id,
      name: p.name,
      teamId: "teamA",
      isCaptain: p.id === capA.id,
      runs: 0,
      ballsFaced: 0,
      out: false,
      ballsBowled: 0,
      runsConceded: 0,
      wickets: 0,
    };
  }
  for (const p of teamBPlayers) {
    room.game.playerStats[p.id] = {
      id: p.id,
      name: p.name,
      teamId: "teamB",
      isCaptain: p.id === capB.id,
      runs: 0,
      ballsFaced: 0,
      out: false,
      ballsBowled: 0,
      runsConceded: 0,
      wickets: 0,
    };
  }

  return room;
}

function transitionAfterReveal(room, now, timing) {
  const game = room.game;
  if (!game || room.status !== "playing") return;

  // Step 1: If a wicket fell and > 1 batters remain, batting captain picks next batter
  if (game.pendingNextBatter) {
    const remaining = getAvailableBatters(game);
    if (remaining.length === 1) {
      game.activeBatterId = remaining[0].id;
      game.activeBatterName = remaining[0].name;
      game.pendingNextBatter = false;
    } else if (remaining.length > 1) {
      game.activeBatterId = null;
      game.activeBatterName = null;
      game.phase = "select_batter";
      return;
    } else {
      game.pendingNextBatter = false;
    }
  }

  // Step 2: After every 6-ball over (if bowling team has > 1 players), bowling captain chooses next bowler
  if (game.pendingNextOver) {
    const bowlingLineup = game.lineups[game.bowlingTeamId] || [];
    game.pendingNextOver = false;
    if (bowlingLineup.length > 1) {
      game.declinedBowlerIds = [];
      game.pendingBowlerId = null;
      game.pendingBowlerName = null;
      game.phase = "select_bowler";
      return;
    }
  }

  game.phase = "playing";
  startNewTeamRound(game, now, timing);
}

function resolveTeamRound(room, now, resolvedByTimeout, timing) {
  const game = room.game;
  const battingTeam = getTeamById(room, game.battingTeamId);
  const bowlingTeam = getTeamById(room, game.bowlingTeamId);
  const batterId = game.activeBatterId;
  const bowlerId = game.activeBowlerId;
  const batterName = game.activeBatterName;
  const bowlerName = game.activeBowlerName;

  const picks = {};
  for (const id of [batterId, bowlerId]) {
    const existing = game.currentPicks[id];
    if (existing && typeof existing.number === "number") {
      picks[id] = { number: existing.number, isDefault: false, pickedAt: existing.pickedAt };
      game.consecutiveDefaults[id] = 0;
    } else {
      picks[id] = { number: 1 + crypto.randomInt(6), isDefault: true, pickedAt: now };
      game.consecutiveDefaults[id] = (game.consecutiveDefaults[id] || 0) + 1;
    }
  }
  game.currentPicks = picks;

  const batterStreak = game.consecutiveDefaults[batterId] || 0;
  const bowlerStreak = game.consecutiveDefaults[bowlerId] || 0;
  const inningsBefore = game.innings;
  const ballNumberInInnings = game.inningsBalls + 1;
  const overIndex = Math.floor((ballNumberInInnings - 1) / BALLS_PER_OVER);
  const ballInOver = ((ballNumberInInnings - 1) % BALLS_PER_OVER) + 1;

  if (batterStreak >= MAX_CONSECUTIVE_DEFAULTS || bowlerStreak >= MAX_CONSECUTIVE_DEFAULTS) {
    let winnerTeam = null;
    let winReason = "";
    if (batterStreak >= MAX_CONSECUTIVE_DEFAULTS && bowlerStreak >= MAX_CONSECUTIVE_DEFAULTS) {
      winReason = "Both active players missed 3 picks in a row — Match drawn!";
    } else if (batterStreak >= MAX_CONSECUTIVE_DEFAULTS) {
      winnerTeam = bowlingTeam;
      winReason = `${batterName} had 3 default picks in a row — ${bowlingTeam.name} wins!`;
    } else {
      winnerTeam = battingTeam;
      winReason = `${bowlerName} had 3 default picks in a row — ${battingTeam.name} wins!`;
    }

    const result = {
      round: game.round,
      innings: inningsBefore,
      ballNumber: ballNumberInInnings,
      over: overIndex,
      ballInOver,
      batterId,
      batterName,
      bowlerId,
      bowlerName,
      picks,
      outcome: "FORFEIT",
      runsScored: 0,
      note: winReason,
      resolvedAt: now,
    };
    game.lastRoundResult = result;
    game.ballHistory.push(result);
    if (game.ballHistory.length > MAX_BALL_HISTORY) game.ballHistory = game.ballHistory.slice(-MAX_BALL_HISTORY);
    game.ballLog.push({
      innings: inningsBefore,
      ballNumber: ballNumberInInnings,
      over: overIndex,
      ballInOver,
      batterId,
      batterName,
      bowlerId,
      bowlerName,
      batterPick: picks[batterId].number,
      bowlerPick: picks[bowlerId].number,
      batterDefault: picks[batterId].isDefault,
      bowlerDefault: picks[bowlerId].isDefault,
      outcome: "FORFEIT",
      runs: 0,
    });
    game.phase = "finished";
    room.status = "finished";
    game.winnerTeamId = winnerTeam ? winnerTeam.id : null;
    game.winnerTeamName = winnerTeam ? winnerTeam.name : null;
    game.winReason = winReason;
    return;
  }

  game.inningsBalls += 1;
  const batterStat = game.playerStats[batterId];
  const bowlerStat = game.playerStats[bowlerId];
  if (batterStat) batterStat.ballsFaced += 1;
  if (bowlerStat) bowlerStat.ballsBowled += 1;

  const batterNum = picks[batterId].number;
  const bowlerNum = picks[bowlerId].number;
  const battingLineup = game.lineups[battingTeam.id] || [];
  let outcome = "RUNS";
  let runsScored = 0;
  let note = "";
  let matchEnded = false;
  let inningsSwitched = false;

  if (batterNum === bowlerNum) {
    outcome = "OUT";
    battingTeam.wickets += 1;
    if (batterStat) batterStat.out = true;
    if (bowlerStat) bowlerStat.wickets += 1;

    const remainingBatters = getAvailableBatters(game);
    if (remainingBatters.length > 0) {
      game.pendingNextBatter = true;
      note =
        remainingBatters.length === 1
          ? `OUT! ${batterName} dismissed by ${bowlerName}. Next batter: ${remainingBatters[0].name}.`
          : `OUT! ${batterName} dismissed by ${bowlerName}. Captain to choose next batter!`;
    } else if (game.innings === 1) {
      inningsSwitched = true;
      game.target = battingTeam.score + 1;
      note = `ALL OUT! ${battingTeam.name} scored ${battingTeam.score}/${battingTeam.wickets}. ${bowlingTeam.name} needs ${game.target} to win!`;
      game.innings = 2;
      game.inningsBalls = 0;
      game.battingTeamId = bowlingTeam.id;
      game.bowlingTeamId = battingTeam.id;
      game.activeBatterId = null;
      game.activeBatterName = null;
      game.activeBowlerId = null;
      game.activeBowlerName = null;
      game.pendingNextBatter = false;
      game.pendingNextOver = false;
      game.declinedBowlerIds = [];
    } else {
      matchEnded = true;
      if (battingTeam.score < bowlingTeam.score) {
        const margin = bowlingTeam.score - battingTeam.score;
        game.winnerTeamId = bowlingTeam.id;
        game.winnerTeamName = bowlingTeam.name;
        game.winReason = `ALL OUT! ${bowlingTeam.name} wins by ${margin} run${margin === 1 ? "" : "s"}!`;
      } else if (battingTeam.score === bowlingTeam.score) {
        game.winnerTeamId = null;
        game.winnerTeamName = null;
        game.winReason = `ALL OUT! Scores tied at ${battingTeam.score} — Match tied!`;
      } else {
        game.winnerTeamId = battingTeam.id;
        game.winnerTeamName = battingTeam.name;
        game.winReason = `${battingTeam.name} wins!`;
      }
      note = game.winReason;
    }
  } else {
    outcome = "RUNS";
    runsScored = batterNum;
    battingTeam.score += runsScored;
    if (batterStat) batterStat.runs += runsScored;
    if (bowlerStat) bowlerStat.runsConceded += runsScored;
    note = `${batterName} scored ${runsScored} run${runsScored === 1 ? "" : "s"}!`;

    if (game.innings === 2 && battingTeam.score >= game.target) {
      matchEnded = true;
      const wicketsLeft = battingLineup.length - battingTeam.wickets;
      game.winnerTeamId = battingTeam.id;
      game.winnerTeamName = battingTeam.name;
      game.winReason = `${battingTeam.name} chased ${game.target} and won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}!`;
      note = game.winReason;
    }
  }

  // Trigger captain bowler switch after every 6-ball over
  if (!matchEnded && !inningsSwitched && game.inningsBalls > 0 && game.inningsBalls % BALLS_PER_OVER === 0) {
    game.pendingNextOver = true;
    note += ` End of Over ${overIndex + 1}!`;
  }

  const result = {
    round: game.round,
    innings: inningsBefore,
    ballNumber: ballNumberInInnings,
    over: overIndex,
    ballInOver,
    batterId,
    batterName,
    bowlerId,
    bowlerName,
    picks,
    outcome,
    runsScored,
    note,
    resolvedAt: now,
  };
  game.lastRoundResult = result;
  game.ballHistory.push(result);
  if (game.ballHistory.length > MAX_BALL_HISTORY) game.ballHistory = game.ballHistory.slice(-MAX_BALL_HISTORY);
  game.ballLog.push({
    innings: inningsBefore,
    ballNumber: ballNumberInInnings,
    over: overIndex,
    ballInOver,
    batterId,
    batterName,
    bowlerId,
    bowlerName,
    batterPick: batterNum,
    bowlerPick: bowlerNum,
    batterDefault: picks[batterId].isDefault,
    bowlerDefault: picks[bowlerId].isDefault,
    outcome,
    runs: runsScored,
  });

  if (matchEnded) {
    game.phase = "finished";
    room.status = "finished";
  } else {
    game.roundPhase = "reveal";
    game.revealEndsAt = resolvedByTimeout
      ? Math.max(now + 1200, game.roundEndsAt)
      : Math.min(game.roundEndsAt, now + timing.revealEarlyMs);
  }
}

function advanceTeamGameState(room, now, timing) {
  const game = room && room.game;
  if (!game || room.status !== "playing" || game.phase !== "playing") return false;

  let changed = false;
  if (game.roundPhase === "picking" && game.roundPickDeadlineAt && now >= game.roundPickDeadlineAt) {
    resolveTeamRound(room, now, true, timing);
    changed = true;
  }
  if (
    room.status === "playing" &&
    game.phase === "playing" &&
    game.roundPhase === "reveal" &&
    game.revealEndsAt &&
    now >= game.revealEndsAt
  ) {
    transitionAfterReveal(room, now, timing);
    changed = true;
  }
  return changed;
}

function handleTeamGameAction(room, user, action, body, now, timing) {
  if (room.status !== "playing" || !room.game) {
    const err = new Error("This Team Fight match is not active.");
    err.statusCode = 409;
    throw err;
  }
  const game = room.game;
  advanceTeamGameState(room, now, timing);

  if (action === "flip") {
    if (game.phase !== "toss_wait_flip") {
      const err = new Error("Coin has already been flipped.");
      err.statusCode = 409;
      throw err;
    }
    if (user.id !== game.tossFlipperId) {
      const err = new Error(`Only ${game.tossFlipperName} (Captain) can flip the coin.`);
      err.statusCode = 403;
      throw err;
    }
    game.phase = "toss_wait_call";
    return room;
  }

  if (action === "call") {
    const call = typeof body.call === "string" ? body.call.trim().toLowerCase() : "";
    if (call !== "heads" && call !== "tails") {
      const err = new Error("Please choose heads or tails.");
      err.statusCode = 400;
      throw err;
    }
    if (game.phase !== "toss_wait_call") {
      const err = new Error("Waiting for the coin flip first.");
      err.statusCode = 409;
      throw err;
    }
    if (user.id !== game.tossCallerId) {
      const err = new Error(`Only ${game.tossCallerName} (Captain) can call heads or tails.`);
      err.statusCode = 403;
      throw err;
    }
    const result = crypto.randomInt(2) === 0 ? "heads" : "tails";
    game.tossCall = call;
    game.tossResult = result;
    const callerWon = result === call;
    game.tossWinnerTeamId = callerWon ? game.tossCallerTeamId : game.tossFlipperTeamId;
    game.tossWinnerId = callerWon ? game.tossCallerId : game.tossFlipperId;
    game.phase = "toss_result";
    return room;
  }

  if (action === "choose") {
    const choice = typeof body.choice === "string" ? body.choice.trim().toLowerCase() : "";
    if (choice !== "bat" && choice !== "bowl") {
      const err = new Error("Please choose bat or bowl.");
      err.statusCode = 400;
      throw err;
    }
    if (game.phase !== "toss_result") {
      const err = new Error("Toss choice is not available right now.");
      err.statusCode = 409;
      throw err;
    }
    if (user.id !== game.tossWinnerId) {
      const err = new Error("Only the winning captain can choose bat or bowl.");
      err.statusCode = 403;
      throw err;
    }
    const otherTeamId = game.tossWinnerTeamId === "teamA" ? "teamB" : "teamA";
    game.tossChoice = choice;
    game.battingTeamId = choice === "bat" ? game.tossWinnerTeamId : otherTeamId;
    game.bowlingTeamId = choice === "bat" ? otherTeamId : game.tossWinnerTeamId;
    game.phase = "playing";
    game.innings = 1;
    game.inningsBalls = 0;
    game.round = 0;
    game.activeBatterId = null;
    game.activeBowlerId = null;
    game.pendingNextBatter = false;
    game.pendingNextOver = false;
    game.declinedBowlerIds = [];
    startNewTeamRound(game, now, timing);
    return room;
  }

  if (action === "select-batter") {
    if (game.phase !== "select_batter") {
      const err = new Error("Not waiting for next batter selection.");
      err.statusCode = 409;
      throw err;
    }
    const battingCaptainId = game.captainIds && game.captainIds[game.battingTeamId];
    if (user.id !== battingCaptainId) {
      const err = new Error("Only the batting team's captain can choose the next batter.");
      err.statusCode = 403;
      throw err;
    }
    const targetId = typeof body.playerId === "string" ? body.playerId.trim() : "";
    const available = getAvailableBatters(game);
    const chosen = available.find((p) => p.id === targetId);
    if (!chosen) {
      const err = new Error("Selected player is not available to bat.");
      err.statusCode = 400;
      throw err;
    }

    game.activeBatterId = chosen.id;
    game.activeBatterName = chosen.name;
    game.pendingNextBatter = false;
    transitionAfterReveal(room, now, timing);
    return room;
  }

  if (action === "select-bowler") {
    if (game.phase !== "select_bowler") {
      const err = new Error("Not waiting for bowler selection.");
      err.statusCode = 409;
      throw err;
    }
    const bowlingCaptainId = game.captainIds && game.captainIds[game.bowlingTeamId];
    if (user.id !== bowlingCaptainId) {
      const err = new Error("Only the bowling team's captain can select the bowler.");
      err.statusCode = 403;
      throw err;
    }
    const targetId = typeof body.playerId === "string" ? body.playerId.trim() : "";
    const bowlingLineup = game.lineups[game.bowlingTeamId] || [];
    const chosen = bowlingLineup.find((p) => p.id === targetId);
    if (!chosen) {
      const err = new Error("Selected player is not on the bowling team.");
      err.statusCode = 400;
      throw err;
    }
    const declined = Array.isArray(game.declinedBowlerIds) ? game.declinedBowlerIds : [];
    if (declined.includes(targetId)) {
      const err = new Error(`${chosen.name} declined to bowl this over. Pick someone else.`);
      err.statusCode = 409;
      throw err;
    }

    // If captain chooses themselves, start the over immediately
    if (chosen.id === bowlingCaptainId) {
      game.activeBowlerId = chosen.id;
      game.activeBowlerName = chosen.name;
      game.pendingBowlerId = null;
      game.pendingBowlerName = null;
      game.declinedBowlerIds = [];
      game.phase = "playing";
      startNewTeamRound(game, now, timing);
      return room;
    }

    game.pendingBowlerId = chosen.id;
    game.pendingBowlerName = chosen.name;
    game.phase = "bowler_confirm";
    return room;
  }

  if (action === "respond-bowler") {
    if (game.phase !== "bowler_confirm") {
      const err = new Error("No pending bowling request.");
      err.statusCode = 409;
      throw err;
    }
    if (user.id !== game.pendingBowlerId) {
      const err = new Error("Only the requested bowler can respond.");
      err.statusCode = 403;
      throw err;
    }
    const accept = Boolean(body.accept);
    if (accept) {
      game.activeBowlerId = game.pendingBowlerId;
      game.activeBowlerName = game.pendingBowlerName;
      game.pendingBowlerId = null;
      game.pendingBowlerName = null;
      game.declinedBowlerIds = [];
      game.phase = "playing";
      startNewTeamRound(game, now, timing);
      return room;
    }

    if (!Array.isArray(game.declinedBowlerIds)) game.declinedBowlerIds = [];
    if (!game.declinedBowlerIds.includes(user.id)) {
      game.declinedBowlerIds.push(user.id);
    }
    game.pendingBowlerId = null;
    game.pendingBowlerName = null;
    game.phase = "select_bowler";
    return room;
  }

  if (action === "ball-ready") {
    if (game.phase !== "playing" || game.roundPhase !== "picking") {
      return room;
    }
    if (user.id !== game.activeBatterId && user.id !== game.activeBowlerId) {
      return room;
    }
    if (!Array.isArray(game.ballReadyIds)) game.ballReadyIds = [];
    if (!game.ballReadyIds.includes(user.id)) {
      game.ballReadyIds.push(user.id);
    }
    const bothReady =
      game.ballReadyIds.includes(game.activeBatterId) &&
      game.ballReadyIds.includes(game.activeBowlerId);
    if (bothReady && game.selectionSyncAt && now < game.selectionSyncAt) {
      game.selectionSyncAt = now;
      game.roundStartedAt = now;
      game.roundPickDeadlineAt = now + timing.pickWindowMs;
      game.selectionDeadlineAt = game.roundPickDeadlineAt;
      game.roundEndsAt = now + timing.roundDurationMs;
    }
    return room;
  }

  if (action === "pick") {
    const number = Number(body.number);
    if (!Number.isInteger(number) || number < 1 || number > 6) {
      const err = new Error("Please pick a number between 1 and 6.");
      err.statusCode = 400;
      throw err;
    }
    if (game.phase !== "playing" || game.roundPhase !== "picking") {
      const err = new Error("Selection window is closed for this ball.");
      err.statusCode = 409;
      throw err;
    }
    if (user.id !== game.activeBatterId && user.id !== game.activeBowlerId) {
      const err = new Error("It is not your turn to pick on this ball.");
      err.statusCode = 403;
      throw err;
    }
    if (now >= game.roundPickDeadlineAt) {
      advanceTeamGameState(room, now, timing);
      const err = new Error("Selection window closed! Random default pick applied.");
      err.statusCode = 409;
      throw err;
    }

    game.currentPicks[user.id] = { number, isDefault: false, pickedAt: now };
    if (game.currentPicks[game.activeBatterId] && game.currentPicks[game.activeBowlerId]) {
      resolveTeamRound(room, now, false, timing);
    }
    return room;
  }

  const err = new Error("Unknown Team Fight action.");
  err.statusCode = 400;
  throw err;
}

function sanitizeTeamRoom(room, userId, now, timing, avatarMap = null) {
  const membership = findUserSlot(room, userId);
  const isMember = Boolean(membership);
  const isCreator = room.creatorId === userId;
  const isSpectator = !isMember;
  const game = room.game;

  let safeGame = null;
  if (game) {
    const isActivePlayer = userId === game.activeBatterId || userId === game.activeBowlerId;
    const myPick =
      isActivePlayer && game.currentPicks && game.currentPicks[userId]
        ? game.currentPicks[userId]
        : null;
    const activePickStatuses = {
      batterPicked: Boolean(game.currentPicks && game.currentPicks[game.activeBatterId]),
      bowlerPicked: Boolean(game.currentPicks && game.currentPicks[game.activeBowlerId]),
    };

    const battingCaptainId = game.captainIds ? game.captainIds[game.battingTeamId] : null;
    const bowlingCaptainId = game.captainIds ? game.captainIds[game.bowlingTeamId] : null;
    const activeBatterAvatarUrl =
      avatarMap && game.activeBatterId ? avatarMap.get(game.activeBatterId) || null : null;
    const activeBowlerAvatarUrl =
      avatarMap && game.activeBowlerId ? avatarMap.get(game.activeBowlerId) || null : null;
    const pendingBowlerAvatarUrl =
      avatarMap && game.pendingBowlerId ? avatarMap.get(game.pendingBowlerId) || null : null;

    safeGame = {
      ...game,
      ballLog: undefined,
      ballHistory: Array.isArray(game.ballHistory) ? game.ballHistory.slice(-12) : [],
      myPick,
      activePickStatuses,
      activeBatterAvatarUrl,
      activeBowlerAvatarUrl,
      pendingBowlerAvatarUrl,
      isActiveBatter: userId === game.activeBatterId,
      isActiveBowler: userId === game.activeBowlerId,
      isBattingCaptain: userId === battingCaptainId,
      isBowlingCaptain: userId === bowlingCaptainId,
      isPendingBowler: userId === game.pendingBowlerId,
      availableBatters:
        game.phase === "select_batter"
          ? getAvailableBatters(game).map((p) => ({
              ...p,
              avatarUrl: avatarMap ? avatarMap.get(p.id) || null : null,
            }))
          : [],
      availableBowlers:
        game.phase === "select_bowler"
          ? (game.lineups[game.bowlingTeamId] || []).map((p) => ({
              ...p,
              avatarUrl: avatarMap ? avatarMap.get(p.id) || null : null,
              declined: (game.declinedBowlerIds || []).includes(p.id),
            }))
          : [],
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
            : timing.roundDurationMs - timing.pickWindowMs,
        selectionTimerSec: Math.round(timing.roundDurationMs / 1000),
        maxConsecutiveDefaults: MAX_CONSECUTIVE_DEFAULTS,
        ballsPerOver: BALLS_PER_OVER,
      },
    };
  }

  const teamCounts = room.teams.map((t) => getTeamPlayers(t).length);
  const teamsWithAvatars = avatarMap
    ? room.teams.map((t) => ({
        ...t,
        slots: (t.slots || []).map((slot) =>
          slot ? { ...slot, avatarUrl: avatarMap.get(slot.id) || null } : null
        ),
      }))
    : room.teams;

  return {
    id: room.id,
    seq: Number(room.seq) || 0,
    kind: "team",
    creatorId: room.creatorId,
    creatorName: room.creatorName,
    status: room.status,
    teams: teamsWithAvatars,
    teamCounts,
    canStart: room.status === "open" && isCreator && teamCounts[0] >= 1 && teamCounts[1] >= 1,
    invitedUserIds: isCreator ? room.invitedUserIds || [] : undefined,
    isMember,
    isCreator,
    isSpectator,
    myTeamId: membership ? membership.teamId : null,
    mySlotIndex: membership ? membership.slotIndex : null,
    closeReason: room.closeReason || null,
    game: safeGame,
    serverNow: now,
  };
}

function summarizeTeamRoomForLobby(room) {
  const [teamA, teamB] = room.teams;
  const g = room.game;
  return {
    id: room.id,
    seq: Number(room.seq) || 0,
    kind: "team",
    creatorId: room.creatorId,
    creatorName: room.creatorName,
    status: room.status,
    teams: [
      {
        id: teamA.id,
        name: teamA.name,
        count: getTeamPlayers(teamA).length,
        max: TEAM_SLOT_COUNT,
        score: teamA.score || 0,
        wickets: teamA.wickets || 0,
        isBatting: Boolean(g && g.phase === "playing" && g.battingTeamId === teamA.id),
      },
      {
        id: teamB.id,
        name: teamB.name,
        count: getTeamPlayers(teamB).length,
        max: TEAM_SLOT_COUNT,
        score: teamB.score || 0,
        wickets: teamB.wickets || 0,
        isBatting: Boolean(g && g.phase === "playing" && g.battingTeamId === teamB.id),
      },
    ],
    phase: g ? g.phase : "open",
    innings: g ? g.innings : 1,
    round: g ? g.round : 0,
    target: g ? g.target : null,
  };
}

module.exports = {
  TEAM_SLOT_COUNT,
  BALLS_PER_OVER,
  createTeamRoom,
  getTeamCaptain,
  findUserSlot,
  getAllRoomPlayers,
  joinSlot,
  leaveTeamRoom,
  startTeamMatch,
  advanceTeamGameState,
  handleTeamGameAction,
  sanitizeTeamRoom,
  summarizeTeamRoomForLobby,
};
