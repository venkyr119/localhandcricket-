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
  const homeTournamentPosterSlot = document.getElementById("home-tournament-poster-slot");

  let host = null;
  let latestTournaments = [];
  let latestUsers = [];
  let lastPosterSignature = "";
  let latestFetchSeq = 0;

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

  function createArrowSvg() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("htp-arrow-svg");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M5 12h14m-6-6 6 6-6 6");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.4");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function selectFeaturedTournament(tournaments) {
    const active = (Array.isArray(tournaments) ? tournaments : []).filter(
      (t) => t && t.status !== "completed"
    );
    if (active.length === 0) return { featured: null, activeCount: 0 };

    const withLive = active.find((t) =>
      (Array.isArray(t.matches) ? t.matches : []).some((m) => m && m.status === "live")
    );
    if (withLive) return { featured: withLive, activeCount: active.length };

    const withScheduled = active.find((t) =>
      (Array.isArray(t.matches) ? t.matches : []).some((m) => m && m.status === "scheduled")
    );
    if (withScheduled) return { featured: withScheduled, activeCount: active.length };

    return { featured: active[0], activeCount: active.length };
  }

  function renderHomePoster() {
    if (!homeTournamentPosterSlot) return;
    const { featured, activeCount } = selectFeaturedTournament(latestTournaments);
    if (!featured) {
      lastPosterSignature = "";
      homeTournamentPosterSlot.hidden = true;
      homeTournamentPosterSlot.textContent = "";
      return;
    }

    const matches = Array.isArray(featured.matches) ? featured.matches : [];
    const liveMatches = matches.filter((m) => m && m.status === "live");
    const scheduledMatches = matches.filter((m) => m && m.status === "scheduled");
    const completedMatches = matches.filter((m) => m && m.status === "completed");
    const upcomingMatches = [...liveMatches, ...scheduledMatches];
    const shownMatches = upcomingMatches.slice(0, 2);
    const hiddenMatchCount = Math.max(0, upcomingMatches.length - shownMatches.length);

    const signature = JSON.stringify({
      activeCount,
      id: featured.id,
      name: featured.name,
      format: featured.format,
      organiserName: featured.organiserName,
      live: liveMatches.length,
      scheduled: scheduledMatches.length,
      completed: completedMatches.length,
      shown: shownMatches.map((m) => ({
        id: m.id,
        status: m.status,
        label: m.label || "",
        time: m.scheduledFor || "",
        a: m.sideA && m.sideA.name ? m.sideA.name : "TBD",
        b: m.sideB && m.sideB.name ? m.sideB.name : "TBD",
      })),
    });
    if (signature === lastPosterSignature && homeTournamentPosterSlot.childElementCount > 0) {
      homeTournamentPosterSlot.hidden = false;
      return;
    }
    lastPosterSignature = signature;

    const hasLive = liveMatches.length > 0;
    const posterBtn = document.createElement("button");
    posterBtn.type = "button";
    posterBtn.id = "home-tournament-poster-btn";
    posterBtn.className = `home-tournament-poster${hasLive ? " has-live" : ""}`;
    posterBtn.setAttribute(
      "aria-label",
      `Open ${featured.name} scheduled matches in Challenges Tournaments`
    );

    const bg = makeEl("span", "htp-bg");
    bg.setAttribute("aria-hidden", "true");
    const scrim = makeEl("span", "htp-scrim");
    scrim.setAttribute("aria-hidden", "true");
    const sheen = makeEl("span", "htp-sheen");
    sheen.setAttribute("aria-hidden", "true");

    const content = makeEl("span", "htp-content");

    // Top badges row
    const top = makeEl("span", "htp-top");
    const statusBadge = makeEl("span", `htp-status${hasLive ? " is-live" : ""}`);
    if (hasLive) {
      const liveDot = makeEl("span", "htp-live-dot");
      liveDot.setAttribute("aria-hidden", "true");
      statusBadge.append(liveDot, document.createTextNode("LIVE TOURNAMENT"));
    } else {
      const iconWrap = makeEl("span", "htp-trophy-inline");
      iconWrap.appendChild(createTrophySvg());
      statusBadge.append(iconWrap, document.createTextNode("ACTIVE TOURNAMENT"));
    }

    const topRight = makeEl("span", "htp-top-right");
    topRight.appendChild(
      makeEl("span", "htp-format", featured.format === "team" ? "TEAM FIGHT" : "1 VS 1")
    );
    if (activeCount > 1) {
      topRight.appendChild(makeEl("span", "htp-more", `+${activeCount - 1} more`));
    }
    top.append(statusBadge, topRight);

    // Hero title + stats (kept in left 62% so trophy stays unobstructed)
    const hero = makeEl("span", "htp-hero");
    if (featured.organiserName) {
      hero.appendChild(makeEl("span", "htp-eyebrow", `Organised by ${featured.organiserName}`));
    }
    hero.appendChild(makeEl("span", "htp-title", featured.name));

    const stats = makeEl("span", "htp-stats");
    if (hasLive) {
      stats.appendChild(makeEl("span", "htp-stat is-live", `${liveMatches.length} Live`));
    }
    if (scheduledMatches.length > 0) {
      stats.appendChild(
        makeEl("span", "htp-stat is-sched", `${scheduledMatches.length} Scheduled`)
      );
    } else if (!hasLive && completedMatches.length === 0) {
      stats.appendChild(makeEl("span", "htp-stat is-sched", "Fixtures coming soon"));
    }
    if (completedMatches.length > 0) {
      stats.appendChild(makeEl("span", "htp-stat", `${completedMatches.length} Done`));
    }
    hero.appendChild(stats);

    // Full-width clear matchup preview list (who vs who)
    let fixturesWrap = null;
    if (shownMatches.length > 0) {
      fixturesWrap = makeEl("span", "htp-fixtures");
      for (const m of shownMatches) {
        const isLiveMatch = m.status === "live";
        const row = makeEl("span", `htp-fixture${isLiveMatch ? " is-live" : ""}`);

        const meta = makeEl("span", "htp-fixture-meta");
        const metaLeft = makeEl("span", "htp-fixture-meta-left");
        metaLeft.appendChild(
          makeEl("span", "htp-fixture-tag", isLiveMatch ? "LIVE" : "NEXT")
        );
        metaLeft.appendChild(makeEl("span", "htp-fixture-label", m.label || "Match"));
        meta.appendChild(metaLeft);

        if (isLiveMatch) {
          meta.appendChild(makeEl("span", "htp-fixture-time is-live", "In progress"));
        } else if (m.scheduledFor) {
          meta.appendChild(makeEl("span", "htp-fixture-time", m.scheduledFor));
        }

        const matchup = makeEl("span", "htp-fixture-matchup");
        const nameA = m.sideA && m.sideA.name ? m.sideA.name : "TBD";
        const nameB = m.sideB && m.sideB.name ? m.sideB.name : "TBD";
        matchup.append(
          makeEl("span", "htp-team htp-team-a", nameA),
          makeEl("span", "htp-vs", "VS"),
          makeEl("span", "htp-team htp-team-b", nameB)
        );

        row.append(meta, matchup);
        fixturesWrap.appendChild(row);
      }

      if (hiddenMatchCount > 0) {
        fixturesWrap.appendChild(
          makeEl(
            "span",
            "htp-fixtures-more",
            `+${hiddenMatchCount} more match${hiddenMatchCount === 1 ? "" : "es"} scheduled`
          )
        );
      }
    }

    // Bottom CTA row
    const cta = makeEl("span", "htp-cta");
    cta.appendChild(makeEl("span", "htp-cta-label", "View Scheduled Matches"));
    const arrowWrap = makeEl("span", "htp-cta-arrow");
    arrowWrap.appendChild(createArrowSvg());
    cta.appendChild(arrowWrap);

    if (fixturesWrap) {
      content.append(top, hero, fixturesWrap, cta);
    } else {
      content.append(top, hero, cta);
    }
    posterBtn.append(bg, scrim, sheen, content);

    posterBtn.addEventListener("click", () => {
      if (host && typeof host.openTournamentFixtures === "function") {
        host.openTournamentFixtures(featured.id);
      } else if (host && typeof host.setChallengeMode === "function") {
        host.setChallengeMode("tournament");
        refresh();
      }
    });

    homeTournamentPosterSlot.textContent = "";
    homeTournamentPosterSlot.appendChild(posterBtn);
    homeTournamentPosterSlot.hidden = false;
  }

  function highlightTournament(tournamentId) {
    if (!tournamentId || !tournamentsList) return;
    const cards = tournamentsList.querySelectorAll(".tournament-card");
    for (const card of cards) {
      if (card.dataset.tournamentId === tournamentId) {
        card.classList.remove("is-highlighted");
        // Restart highlight pulse if clicked again
        void card.offsetWidth;
        card.classList.add("is-highlighted");
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        window.setTimeout(() => card.classList.remove("is-highlighted"), 2000);
        break;
      }
    }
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
      card.dataset.tournamentId = t.id;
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

  async function refresh(options = {}) {
    const silent = Boolean(options && options.silent);
    const reqId = ++latestFetchSeq;
    try {
      const res = await host.apiRequest("/api/tournaments");
      if (reqId !== latestFetchSeq) return;
      latestTournaments = Array.isArray(res.tournaments) ? res.tournaments : [];
      latestUsers = Array.isArray(res.users) ? res.users : [];
      renderHomePoster();
      render();
    } catch (err) {
      if (reqId !== latestFetchSeq) return;
      if (!silent) host.showLobbyError(err.message);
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

  window.TournamentsUI = {
    init,
    refresh,
    render,
    renderHomePoster,
    highlightTournament,
    panel: challengePanelTournament,
  };
})();
