(function () {
  const challengeModeTournament = document.getElementById("challenge-mode-tournament");
  const challengePanelTournament = document.getElementById("challenge-panel-tournament");
  const createTournamentForm = document.getElementById("create-tournament-form");
  const tournamentNameInput = document.getElementById("tournament-name-input");
  const tournamentFormatInput = document.getElementById("tournament-format-input");
  const createTournamentBtn = document.getElementById("create-tournament-btn");
  const organiserOnlyHint = document.getElementById("organiser-only-hint");
  const tournamentsCount = document.getElementById("tournaments-count");
  const tournamentsList = document.getElementById("tournaments-list");
  const emptyTournaments = document.getElementById("empty-tournaments");

  let host = null;
  let latestTournaments = [];
  let latestUsers = [];

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderScheduleForm(tournament, currentUser) {
    const form = document.createElement("form");
    form.className = "tournament-schedule-form";

    const title = makeEl("div", "tmatch-title", "Schedule a Match");
    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.maxLength = 40;
    labelInput.placeholder = `Match ${(tournament.matches || []).length + 1} (e.g. Semi Final)`;
    labelInput.className = "role-select";

    const timeInput = document.createElement("input");
    timeInput.type = "text";
    timeInput.maxLength = 40;
    timeInput.placeholder = "Time note (optional, e.g. Today 8 PM)";
    timeInput.className = "role-select";

    let sideAEl;
    let sideBEl;

    if (tournament.format === "1v1") {
      sideAEl = document.createElement("select");
      sideAEl.className = "role-select";
      sideBEl = document.createElement("select");
      sideBEl.className = "role-select";
      for (const u of latestUsers) {
        const optA = document.createElement("option");
        optA.value = u.id;
        optA.textContent = u.name;
        sideAEl.appendChild(optA);

        const optB = document.createElement("option");
        optB.value = u.id;
        optB.textContent = u.name;
        sideBEl.appendChild(optB);
      }
      if (latestUsers.length > 1) sideBEl.selectedIndex = 1;
    } else {
      sideAEl = document.createElement("input");
      sideAEl.type = "text";
      sideAEl.maxLength = 24;
      sideAEl.placeholder = "Team A name";
      sideAEl.className = "role-select";
      sideBEl = document.createElement("input");
      sideBEl.type = "text";
      sideBEl.maxLength = 24;
      sideBEl.placeholder = "Team B name";
      sideBEl.className = "role-select";
    }

    const row = makeEl("div", "team-name-inputs");
    row.append(sideAEl, sideBEl);

    const submitBtn = makeEl("button", "btn-primary btn-sm", "+ Schedule Match");
    submitBtn.type = "submit";

    form.append(title, labelInput, row, timeInput, submitBtn);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || currentUser.role !== "organiser") return;
      submitBtn.disabled = true;
      try {
        const payload = {
          label: labelInput.value.trim(),
          format: tournament.format,
          scheduledFor: timeInput.value.trim(),
        };
        if (tournament.format === "1v1") {
          payload.sideAId = sideAEl.value;
          payload.sideBId = sideBEl.value;
        } else {
          payload.sideAName = sideAEl.value.trim();
          payload.sideBName = sideBEl.value.trim();
        }
        await host.apiRequest(`/api/tournaments/${encodeURIComponent(tournament.id)}/matches`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        host.showLobbySuccess("Match scheduled!");
        await refresh();
      } catch (err) {
        host.showLobbyError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });

    return form;
  }

  function findLastCompletedMatch(tournament) {
    const matches = Array.isArray(tournament && tournament.matches) ? tournament.matches : [];
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const m = matches[i];
      if (m && m.status === "completed" && m.winnerName && m.winnerName !== "Cancelled") {
        return m;
      }
    }
    return null;
  }

  function findWinnerAvatar(match) {
    if (!match || !match.winnerName) return null;
    if (match.format === "1v1") {
      const side =
        match.sideA && match.sideA.name === match.winnerName
          ? match.sideA
          : match.sideB && match.sideB.name === match.winnerName
          ? match.sideB
          : null;
      if (side && side.id) {
        const user = latestUsers.find((u) => u.id === side.id);
        if (user && user.avatarUrl) return user.avatarUrl;
      }
    }
    const byName = latestUsers.find(
      (u) => u.name && u.name.toLowerCase() === match.winnerName.toLowerCase()
    );
    return byName ? byName.avatarUrl || null : null;
  }

  function createTrophySvg() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("champ-trophy-svg");
    const path = document.createElementNS(ns, "path");
    path.setAttribute(
      "d",
      "M7 4h10v3a5 5 0 0 1-10 0V4ZM5 5h2v2a3 3 0 0 1-2-2Zm14 0h-2v2a3 3 0 0 0 2-2ZM11 13h2v4h3v2H8v-2h3v-4Z"
    );
    svg.appendChild(path);
    return svg;
  }

  function renderChampionBanner(match) {
    const banner = makeEl("div", "tournament-champ-banner");
    const isTie = match.winnerName === "Tie";

    const trophyWrap = makeEl("div", "champ-trophy-wrap");
    trophyWrap.appendChild(createTrophySvg());

    const avatarUrl = isTie ? null : findWinnerAvatar(match);
    if (avatarUrl) {
      const av = makeEl("div", "brand-mark champ-avatar");
      const img = document.createElement("img");
      img.src = avatarUrl;
      img.alt = match.winnerName;
      av.appendChild(img);
      banner.append(av, trophyWrap);
    } else {
      banner.appendChild(trophyWrap);
    }

    const copy = makeEl("div", "champ-copy");
    copy.appendChild(
      makeEl("span", "champ-label", isTie ? "FINAL RESULT" : "TOURNAMENT CHAMPION")
    );
    copy.appendChild(
      makeEl("strong", "champ-name", isTie ? "Match Tied" : match.winnerName)
    );
    const detailParts = [match.label];
    if (match.scoreSummary) detailParts.push(match.scoreSummary);
    copy.appendChild(makeEl("span", "champ-sub", detailParts.join(" · ")));

    banner.appendChild(copy);
    return banner;
  }

  function render() {
    const currentUser = host.getCurrentUser();
    const isOrganiser = Boolean(currentUser && currentUser.role === "organiser");
    createTournamentForm.hidden = !isOrganiser;
    organiserOnlyHint.hidden = isOrganiser;

    tournamentsCount.textContent = String(latestTournaments.length);
    tournamentsList.textContent = "";
    emptyTournaments.hidden = latestTournaments.length > 0;

    for (const t of latestTournaments) {
      const card = makeEl("div", `tournament-card${t.status === "completed" ? " is-completed" : ""}`);
      const head = makeEl("div", "tournament-card-head");
      const titleWrap = makeEl("div");
      const h3 = makeEl("h3", "", t.name);
      const meta = makeEl(
        "div",
        "tmatch-sub",
        `${t.format === "team" ? "Team Fight" : "1 vs 1"} · Organiser: ${t.organiserName}`
      );
      titleWrap.append(h3, meta);

      const badge = makeEl(
        "span",
        `pill ${t.status === "completed" ? "pill-muted" : "pill-accent"}`,
        t.status === "completed" ? "Completed" : "In Progress"
      );
      head.append(titleWrap, badge);
      card.appendChild(head);

      const championMatch = t.status === "completed" ? findLastCompletedMatch(t) : null;
      if (championMatch) {
        card.appendChild(renderChampionBanner(championMatch));
      }

      const matchesList = makeEl("ul", "tournament-matches-list");
      for (const m of t.matches || []) {
        const isFinalWinner = Boolean(championMatch && championMatch.id === m.id);
        const li = makeEl("li", `tmatch-row${isFinalWinner ? " is-champ-match" : ""}`);
        const info = makeEl("div", "tmatch-info");
        const title = makeEl("div", "tmatch-title", `${m.label}: ${m.sideA.name} vs ${m.sideB.name}`);
        let subText = m.scheduledFor || (m.format === "team" ? "Team Fight" : "1 vs 1");
        if (m.status === "live") subText = "LIVE NOW";
        else if (m.status === "cancelled") subText = "Cancelled by Organiser";
        else if (m.status === "completed") {
          subText = `${m.scoreSummary || ""} · Winner: ${m.winnerName || "Tie"}`;
        }
        info.append(title, makeEl("div", "tmatch-sub", subText));
        li.appendChild(info);

        if (m.status === "scheduled" && isOrganiser) {
          const btns = makeEl("div", "row-actions");
          if (currentUser.id === t.organiserId) {
            const startBtn = makeEl("button", "btn-primary btn-sm", "Start");
            startBtn.type = "button";
            startBtn.addEventListener("click", async () => {
              startBtn.disabled = true;
              try {
                const res = await host.apiRequest(
                  `/api/tournaments/${encodeURIComponent(t.id)}/matches/${encodeURIComponent(m.id)}/start`,
                  { method: "POST" }
                );
                if (res.kind === "team") {
                  host.showTeamRoom(res.room);
                } else {
                  host.openRoomById(res.room.id, false);
                }
              } catch (err) {
                host.showLobbyError(err.message);
                startBtn.disabled = false;
              }
            });
            btns.appendChild(startBtn);
          }
          const cancelBtn = makeEl("button", "btn-secondary btn-sm btn-danger-outline", "Cancel");
          cancelBtn.type = "button";
          cancelBtn.addEventListener("click", async () => {
            cancelBtn.disabled = true;
            try {
              await host.apiRequest(
                `/api/tournaments/${encodeURIComponent(t.id)}/matches/${encodeURIComponent(m.id)}/cancel`,
                { method: "POST", body: JSON.stringify({}) }
              );
              host.showLobbySuccess("Scheduled match cancelled.");
              await refresh();
            } catch (err) {
              host.showLobbyError(err.message);
              cancelBtn.disabled = false;
            }
          });
          btns.appendChild(cancelBtn);
          li.appendChild(btns);
        } else if (m.status === "live" && m.roomId) {
          const btns = makeEl("div", "row-actions");
          const watchBtn = makeEl("button", "btn-secondary btn-sm", "Watch");
          watchBtn.type = "button";
          watchBtn.addEventListener("click", () => {
            host.openRoomById(m.roomId, m.format === "team");
          });
          btns.appendChild(watchBtn);
          if (isOrganiser) {
            const cancelBtn = makeEl("button", "btn-secondary btn-sm btn-danger-outline", "Cancel");
            cancelBtn.type = "button";
            cancelBtn.addEventListener("click", async () => {
              cancelBtn.disabled = true;
              try {
                await host.apiRequest(
                  `/api/tournaments/${encodeURIComponent(t.id)}/matches/${encodeURIComponent(m.id)}/cancel`,
                  { method: "POST", body: JSON.stringify({}) }
                );
                host.showLobbySuccess("Live tournament match cancelled.");
                await refresh();
              } catch (err) {
                host.showLobbyError(err.message);
                cancelBtn.disabled = false;
              }
            });
            btns.appendChild(cancelBtn);
          }
          li.appendChild(btns);
        } else if (m.status === "cancelled") {
          li.appendChild(makeEl("span", "pill pill-muted", "Cancelled"));
        } else if (m.status === "completed" && m.matchNumber) {
          const scBtn = makeEl("button", "btn-secondary btn-sm", "Scorecard");
          scBtn.type = "button";
          scBtn.addEventListener("click", () => host.openScorecard(m.matchNumber));
          li.appendChild(scBtn);
        }

        matchesList.appendChild(li);
      }
      card.appendChild(matchesList);

      if (isOrganiser && t.status !== "completed") {
        if (currentUser.id === t.organiserId) {
          card.appendChild(renderScheduleForm(t, currentUser));
        }
        const completeBtn = makeEl(
          "button",
          "btn-secondary btn-sm btn-danger-outline tournament-complete-btn",
          "Mark Tournament as Completed"
        );
        completeBtn.type = "button";
        completeBtn.addEventListener("click", () => {
          const runComplete = async () => {
            completeBtn.disabled = true;
            try {
              const res = await host.apiRequest(
                `/api/tournaments/${encodeURIComponent(t.id)}/complete`,
                { method: "POST" }
              );
              host.showLobbySuccess(res.message || "Tournament marked as completed.");
              await refresh();
            } catch (err) {
              host.showLobbyError(err.message);
              completeBtn.disabled = false;
            }
          };

          if (typeof host.openConfirmModal === "function") {
            host.openConfirmModal({
              title: "Complete Tournament",
              description: `Mark "${t.name}" as Completed? You won't be able to schedule new matches in it after closing.`,
              confirmLabel: "Mark Completed",
              onConfirm: runComplete,
            });
          } else {
            runComplete();
          }
        });
        card.appendChild(completeBtn);
      }

      tournamentsList.appendChild(card);
    }
  }

  async function refresh() {
    try {
      const res = await host.apiRequest("/api/tournaments");
      latestTournaments = Array.isArray(res.tournaments) ? res.tournaments : [];
      latestUsers = Array.isArray(res.users) ? res.users : [];
      render();
    } catch (err) {
      host.showLobbyError(err.message);
    }
  }

  function init(hostApi) {
    host = hostApi;

    challengeModeTournament.addEventListener("click", () => {
      host.setChallengeMode("tournament");
      refresh();
    });

    createTournamentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = tournamentNameInput.value.trim();
      if (name.length < 3) {
        host.showLobbyError("Tournament name must be at least 3 characters.");
        return;
      }
      createTournamentBtn.disabled = true;
      try {
        await host.apiRequest("/api/tournaments", {
          method: "POST",
          body: JSON.stringify({ name, format: tournamentFormatInput.value }),
        });
        createTournamentForm.reset();
        host.showLobbySuccess("Tournament created! Schedule matches below.");
        await refresh();
      } catch (err) {
        host.showLobbyError(err.message);
      } finally {
        createTournamentBtn.disabled = false;
      }
    });
  }

  window.TournamentsUI = { init, refresh, render, panel: challengePanelTournament };
})();
