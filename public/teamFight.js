(function () {
  const challengeMode1v1 = document.getElementById("challenge-mode-1v1");
  const challengeModeTeam = document.getElementById("challenge-mode-team");
  const challengeModeTournament = document.getElementById("challenge-mode-tournament");
  const challengePanel1v1 = document.getElementById("challenge-panel-1v1");
  const challengePanelTeam = document.getElementById("challenge-panel-team");
  const challengePanelTournament = document.getElementById("challenge-panel-tournament");

  const createTeamForm = document.getElementById("create-team-form");
  const teamANameInput = document.getElementById("team-a-name-input");
  const teamBNameInput = document.getElementById("team-b-name-input");
  const createTeamBtn = document.getElementById("create-team-btn");

  const openTeamCount = document.getElementById("open-team-count");
  const openTeamRoomsList = document.getElementById("open-team-rooms-list");
  const emptyTeamRooms = document.getElementById("empty-team-rooms");

  const teamRoomView = document.getElementById("team-room-view");
  const teamStatusPill = document.getElementById("team-status-pill");
  const teamStatusText = document.getElementById("team-status-text");
  const teamSpectatorPill = document.getElementById("team-spectator-pill");
  const teamRoomLabel = document.getElementById("team-room-label");
  const teamLeaveBtn = document.getElementById("team-leave-btn");
  const teamAlert = document.getElementById("team-alert");
  const teamAdminBar = document.getElementById("team-admin-bar");
  const teamAdminDecideBtn = document.getElementById("team-admin-decide-btn");
  const teamAdminCancelBtn = document.getElementById("team-admin-cancel-btn");

  const teamLobbyStage = document.getElementById("team-lobby-stage");
  const rosterNameA = document.getElementById("roster-name-a");
  const rosterCountA = document.getElementById("roster-count-a");
  const rosterSlotsA = document.getElementById("roster-slots-a");
  const rosterNameB = document.getElementById("roster-name-b");
  const rosterCountB = document.getElementById("roster-count-b");
  const rosterSlotsB = document.getElementById("roster-slots-b");

  const teamInviteSection = document.getElementById("team-invite-section");
  const teamInviteUsersList = document.getElementById("team-invite-users-list");
  const emptyTeamInviteUsers = document.getElementById("empty-team-invite-users");

  const teamStartBar = document.getElementById("team-start-bar");
  const teamStartHint = document.getElementById("team-start-hint");
  const teamStartBtn = document.getElementById("team-start-btn");

  const teamTossStage = document.getElementById("team-toss-stage");
  const teamCoinDisc = document.getElementById("team-coin-disc");
  const teamCoinFace = document.getElementById("team-coin-face");
  const teamTossHeading = document.getElementById("team-toss-heading");
  const teamTossMessage = document.getElementById("team-toss-message");
  const teamTossActions = document.getElementById("team-toss-actions");

  const teamPlayStage = document.getElementById("team-play-stage");
  const teamInningsBadge = document.getElementById("team-innings-badge");
  const teamBallBadge = document.getElementById("team-ball-badge");
  const teamTargetBadge = document.getElementById("team-target-badge");
  const teamScoreCardA = document.getElementById("team-score-card-a");
  const teamScoreNameA = document.getElementById("team-score-name-a");
  const teamScoreRoleA = document.getElementById("team-score-role-a");
  const teamScoreValA = document.getElementById("team-score-val-a");
  const teamScoreCardB = document.getElementById("team-score-card-b");
  const teamScoreNameB = document.getElementById("team-score-name-b");
  const teamScoreRoleB = document.getElementById("team-score-role-b");
  const teamScoreValB = document.getElementById("team-score-val-b");
  const teamDuelBatterAvatar = document.getElementById("team-duel-batter-avatar");
  const teamDuelBatter = document.getElementById("team-duel-batter");
  const teamDuelBatterState = document.getElementById("team-duel-batter-state");
  const teamDuelBowlerAvatar = document.getElementById("team-duel-bowler-avatar");
  const teamDuelBowler = document.getElementById("team-duel-bowler");
  const teamDuelBowlerState = document.getElementById("team-duel-bowler-state");

  function renderDuelAvatar(el, name, avatarUrl) {
    if (!el) return;
    el.textContent = "";
    if (avatarUrl) {
      const img = document.createElement("img");
      img.src = avatarUrl;
      img.alt = name || "Player";
      el.appendChild(img);
    } else {
      el.textContent = (name || "U").trim().charAt(0).toUpperCase() || "U";
    }
  }

  const teamTimerLabel = document.getElementById("team-timer-label");
  const teamTimerValue = document.getElementById("team-timer-value");
  const teamTimerBar = document.getElementById("team-timer-bar");
  const teamTimerLockMarker = document.getElementById("team-timer-lock-marker");

  const teamRevealPanel = document.getElementById("team-reveal-panel");
  const teamRevealWhoBat = document.getElementById("team-reveal-who-bat");
  const teamRevealNumBat = document.getElementById("team-reveal-num-bat");
  const teamRevealTagBat = document.getElementById("team-reveal-tag-bat");
  const teamRevealWhoBowl = document.getElementById("team-reveal-who-bowl");
  const teamRevealNumBowl = document.getElementById("team-reveal-num-bowl");
  const teamRevealTagBowl = document.getElementById("team-reveal-tag-bowl");
  const teamRevealOutcome = document.getElementById("team-reveal-outcome");
  const teamRevealNote = document.getElementById("team-reveal-note");

  const teamPickerPanel = document.getElementById("team-picker-panel");
  const teamBatterStatus = document.getElementById("team-batter-status");
  const teamBowlerStatus = document.getElementById("team-bowler-status");
  const teamDigitGrid = document.getElementById("team-digit-grid");
  const teamDigitButtons = Array.from(document.querySelectorAll(".team-digit-btn"));
  const teamHistoryStrip = document.getElementById("team-history-strip");

  const teamFinishStage = document.getElementById("team-finish-stage");
  const teamFinishBadge = document.getElementById("team-finish-badge");
  const teamFinishTitle = document.getElementById("team-finish-title");
  const teamFinishReason = document.getElementById("team-finish-reason");
  const teamFinalNameA = document.getElementById("team-final-name-a");
  const teamFinalScoreA = document.getElementById("team-final-score-a");
  const teamFinalNameB = document.getElementById("team-final-name-b");
  const teamFinalScoreB = document.getElementById("team-final-score-b");
  const teamFinalStatsWrap = document.getElementById("team-final-stats-wrap");
  const teamFinalStatsBody = document.getElementById("team-final-stats-body");
  const teamDoneBtn = document.getElementById("team-done-btn");

  const teamCaptainStage = document.getElementById("team-captain-stage");
  const teamCaptainTitle = document.getElementById("team-captain-title");
  const teamCaptainMessage = document.getElementById("team-captain-message");
  const teamCaptainOptions = document.getElementById("team-captain-options");
  const teamCaptainActions = document.getElementById("team-captain-actions");

  let host = null;
  let currentTeamRoom = null;
  let currentTeamRoomSeq = -1;
  let lastTeamSyncAt = 0;
  let latestActiveUsers = [];
  let actionInFlight = false;
  let lastTeamSignature = "";

  function setChallengeMode(mode) {
    const is1v1 = mode === "1v1";
    const isTeam = mode === "team";
    const isTournament = mode === "tournament";
    challengeMode1v1.classList.toggle("is-active", is1v1);
    challengeMode1v1.setAttribute("aria-selected", String(is1v1));
    challengeModeTeam.classList.toggle("is-active", isTeam);
    challengeModeTeam.setAttribute("aria-selected", String(isTeam));
    if (challengeModeTournament) {
      challengeModeTournament.classList.toggle("is-active", isTournament);
      challengeModeTournament.setAttribute("aria-selected", String(isTournament));
    }
    challengePanel1v1.hidden = !is1v1;
    challengePanelTeam.hidden = !isTeam;
    if (challengePanelTournament) challengePanelTournament.hidden = !isTournament;
  }

  function makeBtn(label, className, onClick, disabled = false) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.textContent = label;
    btn.disabled = disabled;
    if (onClick) btn.addEventListener("click", onClick);
    return btn;
  }

  function renderTeamRoster(listEl, team, room, currentUser) {
    listEl.textContent = "";
    const slots = Array.isArray(team.slots) ? team.slots : [];
    for (let idx = 0; idx < 8; idx += 1) {
      const player = slots[idx] || null;
      const li = document.createElement("li");

      if (player) {
        const isMe = currentUser && player.id === currentUser.id;
        li.className = `slot-item${isMe ? " is-me" : ""}`;
        const slotLeft = document.createElement("span");
        slotLeft.className = "slot-left";
        const slotAvatar = document.createElement("span");
        slotAvatar.className = "brand-mark slot-avatar";
        renderDuelAvatar(slotAvatar, player.name, player.avatarUrl);
        const nameSpan = document.createElement("span");
        nameSpan.className = "slot-name";
        nameSpan.textContent = `${idx + 1}. ${isMe ? `${player.name} (You)` : player.name}`;
        slotLeft.append(slotAvatar, nameSpan);
        li.appendChild(slotLeft);

        if (idx === 0) {
          const capTag = document.createElement("span");
          capTag.className = "slot-tag is-cap";
          capTag.textContent = "C";
          capTag.title = "Team Captain (Slot 1)";
          li.appendChild(capTag);
        } else if (player.id === room.creatorId) {
          const tag = document.createElement("span");
          tag.className = "slot-tag";
          tag.textContent = "HOST";
          li.appendChild(tag);
        }
      } else {
        li.className = "slot-item is-empty";
        const joinBtn = makeBtn(`+ Join Slot ${idx + 1}`, "slot-join-btn", async () => {
          await joinTeamSlot(room.id, team.id, idx);
        });
        li.appendChild(joinBtn);
      }

      listEl.appendChild(li);
    }
  }

  function renderInviteUsers(room) {
    if (!room.isCreator || room.status !== "open") {
      teamInviteSection.hidden = true;
      return;
    }
    teamInviteSection.hidden = false;

    const currentUser = host.getCurrentUser();
    const inThisRoom = new Set(
      room.teams.flatMap((t) => (t.slots || []).filter(Boolean).map((p) => p.id))
    );
    const invitedSet = new Set(room.invitedUserIds || []);
    const candidates = latestActiveUsers.filter(
      (u) => (!currentUser || u.id !== currentUser.id) && !inThisRoom.has(u.id) && !u.inRoom
    );

    teamInviteUsersList.textContent = "";
    emptyTeamInviteUsers.hidden = candidates.length > 0;

    for (const user of candidates) {
      const li = document.createElement("li");
      li.className = "user-row";

      const meta = document.createElement("div");
      meta.className = "user-meta";
      const avatar = document.createElement("div");
      avatar.className = "brand-mark sm";
      renderDuelAvatar(avatar, user.name, user.avatarUrl);
      const text = document.createElement("div");
      text.className = "user-text";
      const title = document.createElement("div");
      title.className = "user-title";
      title.textContent = user.name;
      const sub = document.createElement("div");
      sub.className = "user-sub";
      sub.textContent = invitedSet.has(user.id) ? "Invite sent" : "Available";
      text.append(title, sub);
      meta.append(avatar, text);

      const btn = makeBtn(
        invitedSet.has(user.id) ? "Invited" : "Invite",
        invitedSet.has(user.id) ? "btn-secondary btn-sm" : "btn-primary btn-sm",
        async () => {
          btn.disabled = true;
          try {
            const res = await host.apiRequest(`/api/team-rooms/${encodeURIComponent(room.id)}/invite`, {
              method: "POST",
              body: JSON.stringify({ toUserId: user.id }),
            });
            host.setBanner(teamAlert, res.message || `Invited ${user.name}.`, "success");
            if (res && res.queued) {
        host.setBanner(teamAlert, "Action queued while server wakes up — syncing automatically.", "info");
      } else if (res.room) {
        renderTeamRoom(res.room);
      }
          } catch (err) {
            host.setBanner(teamAlert, err.message, "error");
            btn.disabled = false;
          }
        },
        invitedSet.has(user.id)
      );

      li.append(meta, btn);
      teamInviteUsersList.appendChild(li);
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

  async function joinTeamSlot(roomId, teamId, slotIndex) {
    host.clearBanner(teamAlert);
    try {
      const res = await host.apiRequest(`/api/team-rooms/${encodeURIComponent(roomId)}/join`, {
        method: "POST",
        body: JSON.stringify({ teamId, slotIndex }),
      });
      renderTeamRoom(res.room);
    } catch (err) {
      host.setBanner(teamAlert, err.message, "error");
    }
  }

  async function sendTeamGameAction(action, payload = null) {
    if (!currentTeamRoom || actionInFlight) return;
    actionInFlight = true;
    host.clearBanner(teamAlert);
    try {
      const res = await host.apiRequest(
        `/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}/game/${action}`,
        {
          method: "POST",
          body: payload ? JSON.stringify(payload) : undefined,
        }
      );
      if (res && res.queued) {
        host.setBanner(teamAlert, "Action queued while server wakes up — syncing automatically.", "info");
      } else if (res.room) {
        renderTeamRoom(res.room);
      }
    } catch (err) {
      host.setBanner(teamAlert, err.message, "error");
      refreshTeamRoom();
    } finally {
      actionInFlight = false;
    }
  }

  function updateTeamTimer() {
    if (!currentTeamRoom || currentTeamRoom.status !== "playing") return;
    const game = currentTeamRoom.game;
    if (!game || game.phase !== "playing") return;
    const now = host.getServerNow();
    const durationMs = (game.config && game.config.roundDurationMs) || 10000;
    const lockRemainingMs = (game.config && game.config.lockRemainingMs) || 3000;
    if (teamTimerLockMarker) {
      teamTimerLockMarker.style.left = `${Math.min(80, Math.max(5, (lockRemainingMs / durationMs) * 100))}%`;
    }

    if (game.roundPhase === "reveal") {
      const rem = Math.max(0, (game.revealEndsAt || 0) - now);
      teamTimerLabel.textContent = "Next ball in...";
      teamTimerLabel.classList.remove("is-locked");
      teamTimerValue.textContent = `${(rem / 1000).toFixed(1)}s`;
      teamTimerBar.style.width = `${Math.min(100, (rem / Math.max(1000, lockRemainingMs)) * 100)}%`;
      teamTimerBar.className = "timer-bar is-warn";
      teamDigitButtons.forEach((b) => {
        b.disabled = true;
      });
      const wallNow = Date.now();
      if (game.revealEndsAt && now > game.revealEndsAt + 650 && wallNow - lastTeamSyncAt > 1500) {
        lastTeamSyncAt = wallNow;
        refreshTeamRoom();
      }
      return;
    }

    if (game.selectionSyncAt && now < game.selectionSyncAt) {
      teamTimerLabel.textContent = "Syncing players… get ready!";
      teamTimerLabel.classList.remove("is-locked");
      teamTimerValue.textContent = `${(durationMs / 1000).toFixed(1)}s`;
      teamTimerBar.style.width = "100%";
      teamTimerBar.className = "timer-bar";
      const canPick = (game.isActiveBatter || game.isActiveBowler) && !game.myPick;
      teamDigitButtons.forEach((b) => {
        b.disabled = !canPick;
      });
      return;
    }

    const rem = Math.max(0, (game.roundEndsAt || 0) - now);
    const deadline = game.selectionDeadlineAt || game.roundPickDeadlineAt || 0;
    const locked = now >= deadline || rem <= lockRemainingMs;
    teamTimerValue.textContent = `${(rem / 1000).toFixed(1)}s`;
    teamTimerBar.style.width = `${Math.min(100, (rem / durationMs) * 100)}%`;

    if (locked) {
      teamTimerLabel.textContent = "Selection locked (3s limit reached)";
      teamTimerLabel.classList.add("is-locked");
      teamTimerBar.className = "timer-bar is-danger";
    } else if (rem <= lockRemainingMs + 2000) {
      teamTimerLabel.textContent = `Hurry! Locks at ${(lockRemainingMs / 1000).toFixed(1)}s remaining`;
      teamTimerLabel.classList.remove("is-locked");
      teamTimerBar.className = "timer-bar is-warn";
    } else {
      teamTimerLabel.textContent =
        game.isActiveBatter || game.isActiveBowler
          ? `Pick before ${(lockRemainingMs / 1000).toFixed(1)}s left (else random)`
          : `Players picking before ${(lockRemainingMs / 1000).toFixed(1)}s left...`;
      teamTimerLabel.classList.remove("is-locked");
      teamTimerBar.className = "timer-bar";
    }

    const canPick = (game.isActiveBatter || game.isActiveBowler) && !game.myPick && !locked;
    teamDigitButtons.forEach((b) => {
      b.disabled = !canPick;
    });

    const wallNow = Date.now();
    if (game.roundPickDeadlineAt && now > game.roundPickDeadlineAt + 650 && wallNow - lastTeamSyncAt > 1500) {
      lastTeamSyncAt = wallNow;
      refreshTeamRoom();
    }
  }

  function renderTeamRoom(room) {
    if (!room) return;
    const incomingSeq = Number(room.seq);
    if (
      currentTeamRoom &&
      currentTeamRoom.id === room.id &&
      room.status === currentTeamRoom.status &&
      Number.isFinite(incomingSeq) &&
      currentTeamRoomSeq >= 0 &&
      incomingSeq < currentTeamRoomSeq
    ) {
      return;
    }
    if (Number.isFinite(incomingSeq)) {
      currentTeamRoomSeq = incomingSeq;
    }
    currentTeamRoom = room;
    host.syncClock(room.serverNow);
    const currentUser = host.getCurrentUser();
    const [teamA, teamB] = room.teams;
    const isSpectator = Boolean(room.isSpectator);

    teamRoomLabel.textContent = `${teamA.name} vs ${teamB.name}`;
    teamSpectatorPill.hidden = !isSpectator || room.status === "open";
    teamStatusPill.classList.toggle("is-closed", room.status === "closed" || room.status === "finished");
    teamStatusText.textContent =
      room.status === "open"
        ? "Open"
        : room.status === "playing"
        ? "Live"
        : room.status === "finished"
        ? "Finished"
        : "Closed";
    teamLeaveBtn.textContent =
      room.status === "open" ? (room.isMember ? "Leave" : "Back") : isSpectator ? "Back" : "Leave";

    if (room.status === "closed" && room.closeReason) {
      host.setBanner(teamAlert, room.closeReason, "info");
    }

    const isOrg = Boolean(currentUser && currentUser.role === "organiser");
    teamAdminBar.hidden = !isOrg || (room.status !== "open" && room.status !== "playing");

    const sig = JSON.stringify({
      status: room.status,
      teams: room.teams,
      invitedUserIds: room.invitedUserIds,
      activeCount: latestActiveUsers.length,
      activeUsersAvatars: latestActiveUsers.map((u) => u.avatarUrl || "").join("|"),
      game: room.game
        ? {
            phase: room.game.phase,
            tossCall: room.game.tossCall,
            tossResult: room.game.tossResult,
            innings: room.game.innings,
            inningsBalls: room.game.inningsBalls,
            round: room.game.round,
            roundPhase: room.game.roundPhase,
            selectionSyncAt: room.game.selectionSyncAt || 0,
            selectionDeadlineAt: room.game.selectionDeadlineAt || room.game.roundPickDeadlineAt || 0,
            roundEndsAt: room.game.roundEndsAt || 0,
            activeBatterId: room.game.activeBatterId,
            activeBowlerId: room.game.activeBowlerId,
            activeBatterAvatarUrl: room.game.activeBatterAvatarUrl || "",
            activeBowlerAvatarUrl: room.game.activeBowlerAvatarUrl || "",
            pendingBowlerId: room.game.pendingBowlerId,
            declinedBowlerIds: room.game.declinedBowlerIds,
            myPick: room.game.myPick,
            activePickStatuses: room.game.activePickStatuses,
            winnerTeamId: room.game.winnerTeamId,
          }
        : null,
    });

    if (sig === lastTeamSignature) {
      updateTeamTimer();
      return;
    }
    lastTeamSignature = sig;

    const g = room.game;
    const isCaptainPhase = g && ["select_batter", "select_bowler", "bowler_confirm"].includes(g.phase);
    teamLobbyStage.hidden = room.status !== "open";
    teamTossStage.hidden =
      room.status !== "playing" || !g || !["toss_wait_flip", "toss_wait_call", "toss_result"].includes(g.phase);
    teamCaptainStage.hidden = room.status !== "playing" || !isCaptainPhase;
    teamPlayStage.hidden = room.status !== "playing" || !g || g.phase !== "playing";
    teamFinishStage.hidden = room.status !== "finished" && (!g || g.phase !== "finished");

    if (room.status === "open") {
      rosterNameA.textContent = teamA.name;
      rosterCountA.textContent = `${room.teamCounts[0]}/8`;
      renderTeamRoster(rosterSlotsA, teamA, room, currentUser);

      rosterNameB.textContent = teamB.name;
      rosterCountB.textContent = `${room.teamCounts[1]}/8`;
      renderTeamRoster(rosterSlotsB, teamB, room, currentUser);

      renderInviteUsers(room);

      teamStartBar.hidden = !room.isCreator;
      const readyToStart = room.teamCounts[0] >= 1 && room.teamCounts[1] >= 1;
      teamStartBtn.disabled = !readyToStart;
      teamStartHint.textContent = readyToStart
        ? `Ready! ${room.teamCounts[0]} vs ${room.teamCounts[1]} players joined.`
        : "Need at least 1 player on each team to start.";
      return;
    }

    if (!g) return;

    if (["toss_wait_flip", "toss_wait_call", "toss_result"].includes(g.phase)) {
      teamTossActions.textContent = "";
      if (g.phase === "toss_wait_flip") {
        teamCoinDisc.classList.remove("is-flipping");
        teamCoinFace.textContent = "?";
        teamTossHeading.textContent = "Team Coin Toss";
        if (currentUser && currentUser.id === g.tossFlipperId) {
          teamTossMessage.textContent = `You represent ${teamA.name}. Flip the coin for ${g.tossCallerName} (${teamB.name})!`;
          teamTossActions.appendChild(
            makeBtn("Flip Coin", "btn-primary btn-lg", () => sendTeamGameAction("flip"))
          );
        } else {
          teamTossMessage.textContent = `Waiting for ${g.tossFlipperName} (${teamA.name}) to flip the coin...`;
        }
      } else if (g.phase === "toss_wait_call") {
        teamCoinDisc.classList.add("is-flipping");
        teamCoinFace.textContent = "H/T";
        teamTossHeading.textContent = "Coin is flipping!";
        if (currentUser && currentUser.id === g.tossCallerId) {
          teamTossMessage.textContent = `${g.tossFlipperName} flipped! Call Heads or Tails for ${teamB.name}.`;
          teamTossActions.append(
            makeBtn("Heads", "btn-primary btn-lg", () => sendTeamGameAction("call", { call: "heads" })),
            makeBtn("Tails", "btn-secondary btn-lg", () => sendTeamGameAction("call", { call: "tails" }))
          );
        } else {
          teamTossMessage.textContent = `Waiting for ${g.tossCallerName} (${teamB.name}) to call Heads or Tails...`;
        }
      } else {
        const winTeam = g.tossWinnerTeamId === "teamA" ? teamA : teamB;
        teamCoinDisc.classList.remove("is-flipping");
        teamCoinFace.textContent = g.tossResult === "heads" ? "H" : "T";
        teamTossHeading.textContent = `${winTeam.name} won the toss!`;
        teamTossMessage.textContent = `${g.tossCallerName} called ${g.tossCall} · Result: ${g.tossResult}.`;
        if (currentUser && currentUser.id === g.tossWinnerId) {
          teamTossActions.append(
            makeBtn("Bat First", "btn-primary btn-lg", () => sendTeamGameAction("choose", { choice: "bat" })),
            makeBtn("Bowl First", "btn-secondary btn-lg", () => sendTeamGameAction("choose", { choice: "bowl" }))
          );
        } else {
          teamTossMessage.textContent += " Waiting for winning captain to choose Bat or Bowl...";
        }
      }
      return;
    }

    if (["select_batter", "select_bowler", "bowler_confirm"].includes(g.phase)) {
      teamCaptainOptions.textContent = "";
      teamCaptainActions.textContent = "";
      const battingTeam = g.battingTeamId === "teamA" ? teamA : teamB;
      const bowlingTeam = g.bowlingTeamId === "teamA" ? teamA : teamB;

      if (g.phase === "select_batter") {
        teamCaptainTitle.textContent = "Choose Next Batter";
        teamCaptainMessage.textContent = g.isBattingCaptain
          ? `Wicket fell! Pick the next batter for ${battingTeam.name}.`
          : `${battingTeam.name}'s Captain is choosing the next batter (live view):`;
        for (const batter of g.availableBatters || []) {
          const li = document.createElement("li");
          li.className = "user-row";
          const meta = document.createElement("div");
          meta.className = "user-meta";
          const bAvatar = document.createElement("div");
          bAvatar.className = "brand-mark sm";
          renderDuelAvatar(bAvatar, batter.name, batter.avatarUrl);
          const copy = document.createElement("div");
          copy.className = "user-text";
          const title = document.createElement("div");
          title.className = "user-title";
          title.textContent =
            currentUser && batter.id === currentUser.id ? `${batter.name} (You)` : batter.name;
          const sub = document.createElement("div");
          sub.className = "user-sub";
          sub.textContent = "Ready to bat";
          copy.append(title, sub);
          meta.append(bAvatar, copy);
          if (g.isBattingCaptain) {
            li.append(
              meta,
              makeBtn("Send In", "btn-primary btn-sm", () =>
                sendTeamGameAction("select-batter", { playerId: batter.id })
              )
            );
          } else {
            const chip = document.createElement("span");
            chip.className = "pill pill-accent";
            chip.textContent = "Candidate";
            li.append(meta, chip);
          }
          teamCaptainOptions.appendChild(li);
        }
      } else if (g.phase === "select_bowler") {
        const nextOverNum = Math.floor((g.inningsBalls || 0) / 6) + 1;
        teamCaptainTitle.textContent = `Over ${nextOverNum} — Choose Bowler`;
        const declinedCount = (g.declinedBowlerIds || []).length;
        teamCaptainMessage.textContent = g.isBowlingCaptain
          ? declinedCount > 0
            ? `A teammate declined to bowl. Choose a different bowler for ${bowlingTeam.name}.`
            : `Over complete! Choose who bowls Over ${nextOverNum} for ${bowlingTeam.name}.`
          : `${bowlingTeam.name}'s Captain is picking a bowler for Over ${nextOverNum} (live view):`;
        for (const bowler of g.availableBowlers || []) {
          const li = document.createElement("li");
          li.className = "user-row";
          const meta = document.createElement("div");
          meta.className = "user-meta";
          const wAvatar = document.createElement("div");
          wAvatar.className = "brand-mark sm";
          renderDuelAvatar(wAvatar, bowler.name, bowler.avatarUrl);
          const copy = document.createElement("div");
          copy.className = "user-text";
          const title = document.createElement("div");
          title.className = "user-title";
          title.textContent =
            currentUser && bowler.id === currentUser.id ? `${bowler.name} (You)` : bowler.name;
          const sub = document.createElement("div");
          sub.className = "user-sub";
          sub.textContent = bowler.declined ? "Declined this over" : "Available";
          copy.append(title, sub);
          meta.append(wAvatar, copy);
          if (g.isBowlingCaptain) {
            li.append(
              meta,
              makeBtn(
                bowler.declined ? "Declined" : "Ask to Bowl",
                bowler.declined ? "btn-secondary btn-sm" : "btn-primary btn-sm",
                () => sendTeamGameAction("select-bowler", { playerId: bowler.id }),
                bowler.declined
              )
            );
          } else {
            const chip = document.createElement("span");
            chip.className = `pill ${bowler.declined ? "pill-muted" : "pill-accent"}`;
            chip.textContent = bowler.declined ? "Declined" : "Available";
            li.append(meta, chip);
          }
          teamCaptainOptions.appendChild(li);
        }
      } else {
        const nextOverNum = Math.floor((g.inningsBalls || 0) / 6) + 1;
        teamCaptainTitle.textContent = "Bowling Request";
        teamCaptainMessage.textContent = g.isPendingBowler
          ? `${bowlingTeam.name}'s Captain wants you to bowl Over ${nextOverNum}!`
          : `${bowlingTeam.name}'s Captain requested ${g.pendingBowlerName} to bowl Over ${nextOverNum} — waiting for response...`;
        const reqRow = document.createElement("li");
        reqRow.className = "user-row is-invite";
        const rMeta = document.createElement("div");
        rMeta.className = "user-meta";
        const rAvatar = document.createElement("div");
        rAvatar.className = "brand-mark sm";
        renderDuelAvatar(rAvatar, g.pendingBowlerName, g.pendingBowlerAvatarUrl);
        const rTitle = document.createElement("div");
        rTitle.className = "user-title";
        rTitle.textContent = `Requested: ${g.pendingBowlerName}`;
        rMeta.append(rAvatar, rTitle);
        const rPill = document.createElement("span");
        rPill.className = "pill pill-warn";
        rPill.textContent = "Pending";
        reqRow.append(rMeta, rPill);
        teamCaptainOptions.appendChild(reqRow);

        if (g.isPendingBowler) {
          teamCaptainActions.append(
            makeBtn("OK (Accept)", "btn-primary btn-lg", () =>
              sendTeamGameAction("respond-bowler", { accept: true })
            ),
            makeBtn("Deny (Decline)", "btn-secondary btn-lg", () =>
              sendTeamGameAction("respond-bowler", { accept: false })
            )
          );
        }
      }
      return;
    }

    if (g.phase === "playing") {
      teamInningsBadge.textContent = `Innings ${g.innings}`;
      teamBallBadge.textContent = `Ball ${g.round}`;
      if (g.innings === 2 && g.target != null) {
        teamTargetBadge.hidden = false;
        teamTargetBadge.textContent = `Target: ${g.target}`;
      } else {
        teamTargetBadge.hidden = true;
      }

      const aBatting = g.battingTeamId === "teamA";
      teamScoreNameA.textContent = teamA.name;
      teamScoreNameB.textContent = teamB.name;
      teamScoreValA.textContent = `${teamA.score}/${teamA.wickets}`;
      teamScoreValB.textContent = `${teamB.score}/${teamB.wickets}`;
      teamScoreCardA.classList.toggle("is-batting", aBatting);
      teamScoreCardB.classList.toggle("is-batting", !aBatting);
      teamScoreRoleA.textContent = aBatting ? "BAT" : "BOWL";
      teamScoreRoleA.className = `role-badge${aBatting ? "" : " is-bowl"}`;
      teamScoreRoleB.textContent = !aBatting ? "BAT" : "BOWL";
      teamScoreRoleB.className = `role-badge${!aBatting ? "" : " is-bowl"}`;

      const psHero = g.activePickStatuses || {};
      renderDuelAvatar(teamDuelBatterAvatar, g.activeBatterName, g.activeBatterAvatarUrl);
      teamDuelBatter.textContent = g.activeBatterName || "-";
      teamDuelBatterState.textContent = psHero.batterPicked ? "Locked in" : "Picking…";
      teamDuelBatter.parentElement.classList.toggle("is-locked", Boolean(psHero.batterPicked));
      renderDuelAvatar(teamDuelBowlerAvatar, g.activeBowlerName, g.activeBowlerAvatarUrl);
      teamDuelBowler.textContent = g.activeBowlerName || "-";
      teamDuelBowlerState.textContent = psHero.bowlerPicked ? "Locked in" : "Picking…";
      teamDuelBowler.parentElement.classList.toggle("is-locked", Boolean(psHero.bowlerPicked));

      const showReveal = g.roundPhase === "reveal" && g.lastRoundResult;
      teamRevealPanel.hidden = !showReveal;
      teamPickerPanel.hidden = showReveal;

      if (showReveal) {
        const res = g.lastRoundResult;
        const batPick = res.picks[res.batterId] || { number: "-", isDefault: false };
        const bowlPick = res.picks[res.bowlerId] || { number: "-", isDefault: false };
        teamRevealWhoBat.textContent = res.batterName;
        teamRevealNumBat.textContent = String(batPick.number);
        teamRevealTagBat.hidden = !batPick.isDefault;
        teamRevealWhoBowl.textContent = res.bowlerName;
        teamRevealNumBowl.textContent = String(bowlPick.number);
        teamRevealTagBowl.hidden = !bowlPick.isDefault;
        teamRevealPanel.classList.remove("is-out", "is-runs");
        if (res.outcome === "OUT" || res.outcome === "FORFEIT") {
          teamRevealPanel.classList.add("is-out");
          teamRevealOutcome.textContent = res.outcome === "OUT" ? "OUT!" : "FORFEIT";
        } else {
          teamRevealPanel.classList.add("is-runs");
          teamRevealOutcome.textContent = `+${res.runsScored}`;
        }
        teamRevealNote.textContent = res.note;

        if (window.BallAnimationOverlay && res.picks) {
          const bPick = res.picks[res.batterId] ? res.picks[res.batterId].number : null;
          const wPick = res.picks[res.bowlerId] ? res.picks[res.bowlerId].number : null;
          const ageMs = res.resolvedAt ? host.getServerNow() - res.resolvedAt : 0;
          if (bPick && wPick && ageMs < 6000) {
            window.BallAnimationOverlay.play({
              key: `tf:${room.id}:${res.round}:${res.resolvedAt || ""}`,
              outcome: res.outcome,
              batterPick: bPick,
              bowlerPick: wPick,
              batterName: res.batterName,
              bowlerName: res.bowlerName,
            });
          }
        }
      } else {
        const ps = g.activePickStatuses || {};
        teamBatterStatus.textContent = `${g.activeBatterName}: ${ps.batterPicked ? "Locked in!" : "thinking..."}`;
        teamBowlerStatus.textContent = `${g.activeBowlerName}: ${ps.bowlerPicked ? "Locked in!" : "thinking..."}`;

        const isMyTurn = g.isActiveBatter || g.isActiveBowler;
        teamDigitGrid.hidden = !isMyTurn;
        const myNum = g.myPick ? g.myPick.number : null;
        teamDigitButtons.forEach((btn) => {
          btn.classList.toggle("is-selected", myNum === Number(btn.dataset.num));
        });
      }

      renderBallHistory(teamHistoryStrip, g.ballHistory);
      updateTeamTimer();
      return;
    }

    if (g.phase === "finished") {
      if (window.BallAnimationOverlay && g.lastRoundResult && g.lastRoundResult.picks) {
        const res = g.lastRoundResult;
        const bPick = res.picks[res.batterId] ? res.picks[res.batterId].number : null;
        const wPick = res.picks[res.bowlerId] ? res.picks[res.bowlerId].number : null;
        const ageMs = res.resolvedAt ? host.getServerNow() - res.resolvedAt : 99999;
        if (bPick && wPick && ageMs < 5000) {
          window.BallAnimationOverlay.play({
            key: `tf:${room.id}:${res.round}:${res.resolvedAt || ""}`,
            outcome: res.outcome,
            batterPick: bPick,
            bowlerPick: wPick,
            batterName: res.batterName,
            bowlerName: res.bowlerName,
          });
        }
      }
      teamFinishBadge.classList.remove("is-win", "is-lose");
      if (!g.winnerTeamId) {
        teamFinishBadge.textContent = "=";
        teamFinishTitle.textContent = "Match Tied!";
      } else {
        teamFinishBadge.classList.add("is-win");
        teamFinishBadge.textContent = "W";
        teamFinishTitle.textContent = `${g.winnerTeamName} Won!`;
      }
      teamFinishReason.textContent = g.winReason || "Match completed.";
      teamFinalNameA.textContent = teamA.name;
      teamFinalScoreA.textContent = `${teamA.score}/${teamA.wickets}`;
      teamFinalNameB.textContent = teamB.name;
      teamFinalScoreB.textContent = `${teamB.score}/${teamB.wickets}`;

      const statsList = Object.values(g.playerStats || {});
      teamFinalStatsWrap.hidden = statsList.length === 0;
      teamFinalStatsBody.textContent = "";
      for (const s of statsList) {
        const tr = document.createElement("tr");
        const tdP = document.createElement("td");
        tdP.textContent = s.out ? `${s.name} (out)` : s.name;
        const tdT = document.createElement("td");
        tdT.textContent = s.teamId === "teamA" ? teamA.name : teamB.name;
        const tdR = document.createElement("td");
        tdR.textContent = String(s.runs || 0);
        tr.append(tdP, tdT, tdR);
        teamFinalStatsBody.appendChild(tr);
      }
    }
  }

  async function refreshTeamRoom() {
    if (!currentTeamRoom) return;
    try {
      const res = await host.apiRequest(`/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}`);
      renderTeamRoom(res.room);
    } catch (err) {
      if (err.status === 404) {
        closeToHub();
        return;
      }
      host.setBanner(teamAlert, err.message, "error");
    }
  }

  function closeToHub() {
    currentTeamRoom = null;
    lastTeamSignature = "";
    teamRoomView.hidden = true;
    host.returnToHub("challenge");
  }

  function renderLobbyData({ openTeamRooms = [], activeUsers = [] }) {
    latestActiveUsers = activeUsers;
    openTeamCount.textContent = `${openTeamRooms.length} open`;
    openTeamRoomsList.textContent = "";
    emptyTeamRooms.hidden = openTeamRooms.length > 0;

    for (const room of openTeamRooms) {
      const [tA, tB] = room.teams;
      const li = document.createElement("li");
      li.className = "match-row";

      const info = document.createElement("div");
      info.className = "match-info";
      const title = document.createElement("div");
      title.className = "match-title";
      title.textContent = `${tA.name} vs ${tB.name}`;
      const sub = document.createElement("div");
      sub.className = "match-sub";
      sub.textContent = `${tA.count}/${tA.max} vs ${tB.count}/${tB.max} · Host: ${room.creatorName}`;
      info.append(title, sub);

      const joinBtn = makeBtn("Join Room", "btn-primary btn-sm", () => openRoomById(room.id));
      li.append(info, joinBtn);
      openTeamRoomsList.appendChild(li);
    }

    if (currentTeamRoom && currentTeamRoom.status === "open") {
      renderInviteUsers(currentTeamRoom);
    }
  }

  async function openRoomById(roomId) {
    try {
      const res = await host.apiRequest(`/api/team-rooms/${encodeURIComponent(roomId)}`);
      host.showTeamRoom(res.room);
    } catch (err) {
      host.showLobbyError(err.message);
    }
  }

  function show(room) {
    currentTeamRoom = room;
    currentTeamRoomSeq = -1;
    lastTeamSyncAt = 0;
    lastTeamSignature = "";
    host.clearBanner(teamAlert);
    teamRoomView.hidden = false;
    renderTeamRoom(room);
  }

  function hide() {
    currentTeamRoom = null;
    lastTeamSignature = "";
    teamRoomView.hidden = true;
    if (window.BallAnimationOverlay) window.BallAnimationOverlay.hide();
  }

  function init(hostApi) {
    host = hostApi;

    challengeMode1v1.addEventListener("click", () => setChallengeMode("1v1"));
    challengeModeTeam.addEventListener("click", () => setChallengeMode("team"));

    createTeamForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const teamAName = teamANameInput.value.trim();
      const teamBName = teamBNameInput.value.trim();
      if (teamAName.length < 2 || teamBName.length < 2) {
        host.showLobbyError("Please enter names for both teams (at least 2 characters each).");
        return;
      }
      createTeamBtn.disabled = true;
      try {
        const res = await host.apiRequest("/api/team-rooms", {
          method: "POST",
          body: JSON.stringify({ teamAName, teamBName }),
        });
        createTeamForm.reset();
        host.showTeamRoom(res.room);
      } catch (err) {
        host.showLobbyError(err.message);
      } finally {
        createTeamBtn.disabled = false;
      }
    });

    teamStartBtn.addEventListener("click", async () => {
      if (!currentTeamRoom) return;
      teamStartBtn.disabled = true;
      try {
        const res = await host.apiRequest(
          `/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}/start`,
          { method: "POST" }
        );
        renderTeamRoom(res.room);
      } catch (err) {
        host.setBanner(teamAlert, err.message, "error");
        teamStartBtn.disabled = false;
      }
    });

    teamLeaveBtn.addEventListener("click", async () => {
      if (!currentTeamRoom) {
        closeToHub();
        return;
      }
      if (!currentTeamRoom.isMember || currentTeamRoom.status === "finished") {
        closeToHub();
        return;
      }
      teamLeaveBtn.disabled = true;
      try {
        await host.apiRequest(`/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}/leave`, {
          method: "POST",
        });
      } catch {
        // Return cleanly even if already closed
      } finally {
        teamLeaveBtn.disabled = false;
        closeToHub();
      }
    });

    teamDoneBtn.addEventListener("click", () => closeToHub());

    teamAdminCancelBtn.addEventListener("click", () => {
      if (!currentTeamRoom) return;
      const [tA, tB] = currentTeamRoom.teams;
      host.openAdminCancelModal({
        title: "Cancel Team Fight",
        description: `Cancel ${tA.name} vs ${tB.name}?`,
        onConfirm: async (reason) => {
          const res = await host.apiRequest(
            `/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}/admin/cancel`,
            { method: "POST", body: JSON.stringify({ reason }) }
          );
          if (res && res.queued) {
        host.setBanner(teamAlert, "Action queued while server wakes up — syncing automatically.", "info");
      } else if (res.room) {
        renderTeamRoom(res.room);
      }
        },
      });
    });

    teamAdminDecideBtn.addEventListener("click", () => {
      if (!currentTeamRoom) return;
      const [tA, tB] = currentTeamRoom.teams;
      host.openAdminDecideModal({
        title: "Declare Team Result",
        description: `${tA.name} vs ${tB.name}`,
        options: [
          { label: `${tA.name} Wins`, value: tA.id },
          { label: `${tB.name} Wins`, value: tB.id },
          { label: "Declare Tie", value: null },
        ],
        onConfirm: async (winnerTeamId, reason) => {
          const res = await host.apiRequest(
            `/api/team-rooms/${encodeURIComponent(currentTeamRoom.id)}/admin/decide`,
            { method: "POST", body: JSON.stringify({ winnerTeamId, reason }) }
          );
          if (res && res.queued) {
        host.setBanner(teamAlert, "Action queued while server wakes up — syncing automatically.", "info");
      } else if (res.room) {
        renderTeamRoom(res.room);
      }
        },
      });
    });

    teamDigitButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const num = Number(btn.dataset.num);
        if (num >= 1 && num <= 6) {
          sendTeamGameAction("pick", { number: num });
        }
      });
    });
  }

  window.TeamFightUI = {
    init,
    show,
    hide,
    setChallengeMode,
    renderTeamRoom,
    renderLobbyData,
    openRoomById,
    refreshTeamRoom,
    updateTeamTimer,
  };
})();
