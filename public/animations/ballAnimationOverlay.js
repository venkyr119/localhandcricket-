(function () {
  const DURATION_MS = (window.BallAnimationConfig && window.BallAnimationConfig.DURATION_MS) || 1800;
  let overlayEl = null;
  let exitTimer = null;
  let lastPlayedKey = "";

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "ball-anim-overlay";
    overlayEl.className = "ball-anim-overlay";
    overlayEl.setAttribute("aria-live", "polite");
    overlayEl.hidden = true;
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function hide() {
    if (exitTimer) {
      clearTimeout(exitTimer);
      exitTimer = null;
    }
    if (!overlayEl) return;
    overlayEl.hidden = true;
    overlayEl.innerHTML = "";
    overlayEl.className = "ball-anim-overlay";
  }

  function renderSpeedLines(mode, accent) {
    if (!mode || mode === "none") return "";
    if (mode === "radial") {
      const rays = Array.from({ length: 16 }, (_, i) => {
        const angle = i * 22.5;
        return `<span class="anime-ray" style="transform: rotate(${angle}deg); background: ${accent};"></span>`;
      }).join("");
      return `<div class="anime-radial-burst">${rays}</div>`;
    }
    const lines = Array.from({ length: 10 }, (_, i) => {
      const pos = 8 + i * 9;
      return `<span class="anime-speed-line" style="top:${pos}%; background:${accent}; animation-delay:${(i % 4) * 0.04}s;"></span>`;
    }).join("");
    return `<div class="anime-speed-lines mode-${mode}">${lines}</div>`;
  }

  function play({ key, outcome, batterPick, bowlerPick, batterName, bowlerName }) {
    if (prefersReducedMotion()) return;
    if (outcome !== "OUT" && outcome !== "RUNS") return;
    if (key && key === lastPlayedKey) return;
    lastPlayedKey = key || `${Date.now()}`;

    const config = window.BallAnimationConfig.getAnimationConfig(outcome, batterPick);
    const el = ensureOverlay();

    if (exitTimer) {
      clearTimeout(exitTimer);
      exitTimer = null;
    }

    const muted = window.BallSoundEffects ? window.BallSoundEffects.isMuted() : true;
    const sceneHtml =
      outcome === "OUT"
        ? window.WicketScene.renderWicketScene(batterPick, config)
        : window.BattingScene.renderBattingScene(batterPick, config);

    const duelText =
      batterName && bowlerName
        ? `${batterName} (${batterPick}) vs ${bowlerName} (${bowlerPick})`
        : `${batterPick} vs ${bowlerPick}`;

    el.className = `ball-anim-overlay is-playing shake-${config.shake}`;
    el.style.setProperty("--anim-color", config.color);
    el.style.setProperty("--anim-accent", config.accent);
    el.style.setProperty("--anim-flash", config.flashColor);
    el.innerHTML = `
      <div class="anim-backdrop"></div>
      ${renderSpeedLines(config.speedLines, config.accent)}
      <div class="anim-impact-flash"></div>
      <div class="anim-controls">
        <button id="anim-mute-btn" class="anim-pill-btn" type="button" aria-label="${muted ? "Unmute sound" : "Mute sound"}">
          ${muted ? "Muted" : "Sound On"}
        </button>
        <button id="anim-skip-btn" class="anim-pill-btn" type="button">Skip</button>
      </div>
      <div class="anim-stage">
        ${sceneHtml}
        <div class="anim-callout-banner">
          <div class="anim-callout-main">${config.callout}</div>
          <div class="anim-callout-sub">${config.sub}</div>
          <div id="anim-callout-duel" class="anim-callout-duel"></div>
        </div>
      </div>
    `;
    const duelEl = el.querySelector("#anim-callout-duel");
    if (duelEl) duelEl.textContent = duelText;
    el.hidden = false;

    const skipBtn = el.querySelector("#anim-skip-btn");
    const muteBtn = el.querySelector("#anim-mute-btn");
    if (skipBtn) skipBtn.addEventListener("click", hide);
    if (muteBtn && window.BallSoundEffects) {
      muteBtn.addEventListener("click", () => {
        const nextMuted = !window.BallSoundEffects.isMuted();
        window.BallSoundEffects.setMuted(nextMuted);
        muteBtn.textContent = nextMuted ? "Muted" : "Sound On";
        muteBtn.setAttribute("aria-label", nextMuted ? "Unmute sound" : "Mute sound");
      });
    }

    if (window.BallSoundEffects) {
      window.BallSoundEffects.playEffect(config.sound);
    }

    exitTimer = setTimeout(hide, DURATION_MS);
  }

  window.BallAnimationOverlay = {
    play,
    hide,
  };
})();
