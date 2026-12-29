(function () {
  const formatTabs = Array.from(document.querySelectorAll(".rec-format-tab"));
  const categoryButtons = Array.from(document.querySelectorAll(".cb-cat-btn"));
  const catHeading = document.getElementById("cb-cat-heading");
  const catThreshold = document.getElementById("cb-cat-threshold");
  const tableWrap = document.getElementById("cb-leaderboard-wrap");
  const tableHead = document.getElementById("cb-leaderboard-head");
  const tableBody = document.getElementById("cb-leaderboard-body");
  const emptyEl = document.getElementById("cb-leaderboard-empty");

  const captainSection = document.getElementById("cb-captain-section");
  const captainWrap = document.getElementById("cb-captain-wrap");
  const captainBody = document.getElementById("cb-captain-body");
  const historyCount = document.getElementById("cb-history-count");
  const historyFilterButtons = Array.from(document.querySelectorAll(".cb-history-filter"));
  const historyList = document.getElementById("cb-history-list");
  const historyEmpty = document.getElementById("cb-history-empty");

  const CATEGORIES = {
    most_runs: {
      label: "Most Runs",
      group: "batting",
      columns: ["Player Name", "Matches", "Runs"],
      filter: (p) => p.runs > 0 || p.innings > 0,
      sort: (a, b) => b.runs - a.runs || b.battingAvg - a.battingAvg,
      row: (p) => [p.matches, { v: p.runs, bold: true }],
    },
    highest_score: {
      label: "Highest Score",
      group: "batting",
      columns: ["Player Name", "Matches", "HS"],
      filter: (p) => p.innings > 0,
      sort: (a, b) => b.highestScore - a.highestScore || b.runs - a.runs,
      row: (p) => [p.matches, { v: `${p.highestScore}${p.highestNotOut ? "*" : ""}`, bold: true }],
    },
    best_avg: {
      label: "Best Batting Avg",
      group: "batting",
      thresholdKey: "minInningsForAvg",
      thresholdText: (t) => `Min ${t} innings`,
      columns: ["Player Name", "Matches", "Balls", "Runs", "Avg"],
      filter: (p, t) => p.innings >= t.minInningsForAvg,
      fallbackFilter: (p) => p.innings > 0,
      sort: (a, b) => b.battingAvg - a.battingAvg || b.runs - a.runs,
      row: (p) => [p.matches, p.ballsFaced, p.runs, { v: p.battingAvg.toFixed(2), bold: true }],
    },
    best_sr: {
      label: "Best Strike Rate",
      group: "batting",
      thresholdKey: "minBallsForSR",
      thresholdText: (t) => `Min ${t} balls faced`,
      columns: ["Player Name", "Matches", "Balls", "Runs", "SR"],
      filter: (p, t) => p.ballsFaced >= t.minBallsForSR,
      fallbackFilter: (p) => p.ballsFaced > 0,
      sort: (a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs,
      row: (p) => [p.matches, p.ballsFaced, p.runs, { v: p.strikeRate.toFixed(2), bold: true }],
    },
    most_hundreds: {
      label: "Most 100s & 50s",
      group: "batting",
      columns: ["Player Name", "Matches", "100s", "50s"],
      filter: (p) => p.hundreds > 0 || p.fifties > 0 || p.runs > 0,
      sort: (a, b) => b.hundreds - a.hundreds || b.fifties - a.fifties || b.runs - a.runs,
      row: (p) => [p.matches, { v: p.hundreds, bold: true }, p.fifties],
    },
    most_fifties: {
      label: "Most 100s & 50s",
      group: "batting",
      columns: ["Player Name", "Matches", "100s", "50s"],
      filter: (p) => p.fifties > 0 || p.hundreds > 0 || p.runs > 0,
      sort: (a, b) => b.fifties - a.fifties || b.hundreds - a.hundreds || b.runs - a.runs,
      row: (p) => [p.matches, p.hundreds, { v: p.fifties, bold: true }],
    },
    most_sixes: {
      label: "Most Sixes",
      group: "batting",
      columns: ["Player Name", "Matches", "6s"],
      filter: (p) => p.sixes > 0 || p.runs > 0,
      sort: (a, b) => b.sixes - a.sixes || b.runs - a.runs,
      row: (p) => [p.matches, { v: p.sixes, bold: true }],
    },
    most_wickets: {
      label: "Most Wickets",
      group: "bowling",
      columns: ["Player Name", "Matches", "Wickets"],
      filter: (p) => p.ballsBowled > 0 || p.wickets > 0,
      sort: (a, b) => b.wickets - a.wickets || (a.economy ?? 999) - (b.economy ?? 999),
      row: (p) => [p.matches, { v: p.wickets, bold: true }],
    },
    best_bowl_avg: {
      label: "Best Bowling Avg",
      group: "bowling",
      thresholdKey: "minWicketsForBowlAvg",
      thresholdText: (t) => `Min ${t} wickets`,
      columns: ["Player Name", "Matches", "Balls", "Runs", "Wickets", "Avg"],
      filter: (p, t) => p.wickets >= t.minWicketsForBowlAvg && p.bowlingAvg !== null,
      fallbackFilter: (p) => p.wickets > 0 && p.bowlingAvg !== null,
      sort: (a, b) => a.bowlingAvg - b.bowlingAvg || b.wickets - a.wickets,
      row: (p) => [p.matches, p.ballsBowled, p.runsConceded, p.wickets, { v: p.bowlingAvg !== null ? p.bowlingAvg.toFixed(2) : "-", bold: true }],
    },
    best_economy: {
      label: "Best Economy",
      group: "bowling",
      thresholdKey: "minBallsForEconomy",
      thresholdText: (t) => `Min ${(t / 6).toFixed(1)} ov`,
      columns: ["Player Name", "Matches", "Runs", "Balls", "Economy", "Wickets"],
      filter: (p, t) => p.ballsBowled >= t.minBallsForEconomy && p.economy !== null,
      fallbackFilter: (p) => p.ballsBowled > 0 && p.economy !== null,
      sort: (a, b) => a.economy - b.economy || b.wickets - a.wickets,
      row: (p) => [p.matches, p.runsConceded, p.ballsBowled, { v: p.economy !== null ? p.economy.toFixed(2) : "-", bold: true }, p.wickets],
    },
  };

  let host = null;
  let currentFormat = "overall";
  let currentCategory = "most_runs";
  let currentHistoryFilter = "all";
  let latestHistoryMatches = [];
  let latestData = {
    players: [],
    matches: [],
    captainStats: [],
    thresholds: {
      minInningsForAvg: 2,
      minBallsForSR: 6,
      minWicketsForBowlAvg: 2,
      minBallsForEconomy: 6,
    },
  };

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderLeaderboard() {
    const cat = CATEGORIES[currentCategory] || CATEGORIES.most_runs;
    const t = latestData.thresholds;

    catHeading.textContent = cat.label;
    categoryButtons.forEach((btn) => {
      const active = btn.dataset.cat === currentCategory;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    let rows = (latestData.players || []).filter((p) => cat.filter(p, t));
    let usedFallback = false;
    if (rows.length === 0 && cat.fallbackFilter) {
      rows = (latestData.players || []).filter(cat.fallbackFilter);
      usedFallback = rows.length > 0;
    }
    rows.sort(cat.sort);

    if (cat.thresholdKey) {
      const baseText = cat.thresholdText(t[cat.thresholdKey]);
      catThreshold.textContent = usedFallback ? `${baseText} (showing all)` : baseText;
      catThreshold.hidden = false;
    } else {
      catThreshold.hidden = true;
    }

    tableHead.textContent = "";
    const headRow = document.createElement("tr");
    for (const col of cat.columns) {
      headRow.appendChild(makeEl("th", col === "Player Name" ? "cb-col-player" : "", col));
    }
    tableHead.appendChild(headRow);

    tableBody.textContent = "";
    tableWrap.hidden = rows.length === 0;
    emptyEl.hidden = rows.length > 0;

    rows.forEach((p, idx) => {
      const tr = document.createElement("tr");
      if (idx < 3) tr.className = `cb-rank-${idx + 1}`;

      const tdPlayer = makeEl("td", "cb-col-player");
      const pWrap = makeEl("div", "cb-player-cell");
      const rankNum = makeEl("span", "cb-rank-cell", `${idx + 1}.`);
      const avatar = makeEl("span", "brand-mark cb-row-avatar");
      if (host && typeof host.renderAvatarElement === "function") {
        host.renderAvatarElement(avatar, { name: p.playerName, avatarUrl: p.avatarUrl });
      } else {
        avatar.textContent = (p.playerName || "P").charAt(0).toUpperCase();
      }
      const pName = makeEl("span", "cb-player-name", p.playerName);
      pWrap.append(rankNum, avatar, pName);
      tdPlayer.appendChild(pWrap);

      tr.appendChild(tdPlayer);

      for (const cell of cat.row(p)) {
        const td = document.createElement("td");
        if (cell && typeof cell === "object") {
          td.textContent = String(cell.v);
          if (cell.bold) td.className = "cb-primary-val";
        } else {
          td.textContent = String(cell);
        }
        tr.appendChild(td);
      }

      tableBody.appendChild(tr);
    });
  }

  function renderCaptainStats() {
    const caps = Array.isArray(latestData.captainStats) ? latestData.captainStats : [];
    const show = (currentFormat === "team" || currentFormat === "overall") && caps.length > 0;
    captainSection.hidden = !show;
    captainWrap.hidden = !show;
    if (!show) return;

    captainBody.textContent = "";
    for (const c of caps) {
      const tr = document.createElement("tr");
      const tdName = makeEl("td", "cb-col-player");
      const wrap = makeEl("div", "cb-player-cell");
      const av = makeEl("span", "brand-mark cb-row-avatar");
      if (host && typeof host.renderAvatarElement === "function") {
        host.renderAvatarElement(av, { name: c.playerName, avatarUrl: c.avatarUrl });
      }
      wrap.append(av, makeEl("span", "cb-player-name", c.playerName));
      tdName.appendChild(wrap);

      tr.append(
        tdName,
        makeEl("td", "cb-primary-val", String(c.totalRuns)),
        makeEl("td", "", Number(c.avgRuns).toFixed(2)),
        makeEl("td", "", c.ballsBowled > 0 ? Number(c.economy).toFixed(2) : "-")
      );
      captainBody.appendChild(tr);
    }
  }

  function renderHistory() {
    const matches = Array.isArray(latestHistoryMatches) ? latestHistoryMatches : [];
    historyCount.textContent = `${matches.length} match${matches.length === 1 ? "" : "es"}`;
    historyList.textContent = "";
    historyEmpty.hidden = matches.length > 0;

    for (const m of matches) {
      const type = m.matchType || "1v1";
      const card = makeEl("div", "history-card");
      card.addEventListener("click", () => {
        if (host && typeof host.openScorecard === "function") host.openScorecard(m.matchNumber);
      });

      const top = makeEl("div", "history-card-top");
      const tagWrap = document.createElement("span");
      const tag = makeEl(
        "span",
        `match-tag${type === "team" ? " is-team" : type === "tournament" ? " is-tournament" : ""}`,
        type === "team" ? "TEAM FIGHT" : type === "tournament" ? "TOURNAMENT" : "1v1"
      );
      tagWrap.append(tag, document.createTextNode(`Match #${m.matchNumber}`));
      const d = m.completedAt ? new Date(m.completedAt) : null;
      top.append(tagWrap, makeEl("span", "", d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString() : ""));

      const title = makeEl("div", "history-card-title");
      let scoreText = "";
      const teams = (m.details && Array.isArray(m.details.teams)) ? m.details.teams : m.teams;
      if (Array.isArray(teams) && teams.length >= 2) {
        const [tA, tB] = teams;
        title.textContent = `${tA.name} vs ${tB.name}`;
        scoreText = `${tA.score}/${tA.wickets} - ${tB.score}/${tB.wickets}`;
      } else {
        const [p1, p2] = m.players || [{ name: "A", runs: 0 }, { name: "B", runs: 0 }];
        title.textContent = `${p1.name} vs ${p2.name}`;
        scoreText = `${p1.runs} - ${p2.runs}`;
      }

      const bottom = makeEl("div", "history-card-bottom");
      const winPill = makeEl(
        "span",
        `result-pill ${m.winnerName ? "is-won" : "is-tie"}`,
        m.winnerName ? `Winner: ${m.winnerName}` : "Tie"
      );
      bottom.append(makeEl("span", "", `Score: ${scoreText}`), winPill);

      card.append(top, title, bottom);
      historyList.appendChild(card);
    }
  }

  async function refreshHistory() {
    if (!host) return;
    const cacheKey = `history:${currentHistoryFilter}`;
    if (window.AppResilience) {
      const cached = window.AppResilience.cacheGet(cacheKey);
      if (Array.isArray(cached) && latestHistoryMatches.length === 0) {
        latestHistoryMatches = cached;
        renderHistory();
      }
    }
    try {
      const data = await host.apiRequest(`/api/history?type=${encodeURIComponent(currentHistoryFilter)}`);
      latestHistoryMatches = Array.isArray(data.matches) ? data.matches : [];
      if (window.AppResilience) {
        window.AppResilience.cacheSet(cacheKey, latestHistoryMatches);
      }
      renderHistory();
    } catch (err) {
      if (host.showLobbyError && latestHistoryMatches.length === 0) host.showLobbyError(err.message);
    }
  }

  async function refresh() {
    if (!host) return;
    const lbKey = `leaderboards:${currentFormat}`;
    if (window.AppResilience) {
      const cachedLb = window.AppResilience.cacheGet(lbKey);
      if (cachedLb && typeof cachedLb === "object") {
        latestData = {
          players: Array.isArray(cachedLb.players) ? cachedLb.players : [],
          matches: Array.isArray(cachedLb.matches) ? cachedLb.matches : [],
          captainStats: Array.isArray(cachedLb.captainStats) ? cachedLb.captainStats : [],
          thresholds: cachedLb.thresholds || latestData.thresholds,
        };
        renderLeaderboard();
        renderCaptainStats();
      }
    }
    try {
      const [data] = await Promise.all([
        host.apiRequest(`/api/leaderboards?format=${encodeURIComponent(currentFormat)}`),
        refreshHistory(),
      ]);
      latestData = {
        players: Array.isArray(data.players) ? data.players : [],
        matches: Array.isArray(data.matches) ? data.matches : [],
        captainStats: Array.isArray(data.captainStats) ? data.captainStats : [],
        thresholds: data.thresholds || latestData.thresholds,
      };
      if (window.AppResilience) {
        window.AppResilience.cacheSet(lbKey, latestData);
      }
      renderLeaderboard();
      renderCaptainStats();
    } catch (err) {
      if (host.showLobbyError && latestData.players.length === 0) host.showLobbyError(err.message);
    }
  }

  function setFormat(format) {
    currentFormat = format;
    formatTabs.forEach((btn) => {
      const active = btn.dataset.format === format;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    refresh();
  }

  function init(hostApi) {
    host = hostApi;
    formatTabs.forEach((btn) => {
      btn.addEventListener("click", () => setFormat(btn.dataset.format || "overall"));
    });
    categoryButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentCategory = btn.dataset.cat || "most_runs";
        renderLeaderboard();
      });
    });
    historyFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentHistoryFilter = btn.dataset.hfilter || "all";
        historyFilterButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        refreshHistory();
      });
    });
  }

  window.RecordsUI = { init, refresh, setFormat };
})();
