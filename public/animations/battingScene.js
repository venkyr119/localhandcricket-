(function () {
  const SHOT_PATHS = {
    1: "M 160 132 Q 112 162 66 204", // Calm downward-left roll
    2: "M 150 124 L 292 108", // Fast horizontal square cut right
    3: "M 154 134 Q 214 82 282 22", // Steep upward-right upper cut
    4: "M 152 128 Q 225 118 308 82", // Rocket cover drive with long tail
    5: "M 160 132 C 120 96 206 82 178 46 S 260 22 296 14", // Spiral helicopter shot
    6: "M 156 128 L 288 34", // Massive pull shot out of stadium
  };

  function getShotFx(n, config) {
    if (n === 1) {
      return `<ellipse class="fx-dust" cx="152" cy="134" rx="14" ry="8" fill="${config.accent}" />`;
    }
    if (n === 2) {
      return `
        <line class="fx-streak" x1="115" y1="120" x2="288" y2="108" stroke="${config.accent}" stroke-width="4" stroke-linecap="round" />
        <circle class="fx-ring" cx="152" cy="124" r="8" fill="none" stroke="${config.accent}" stroke-width="3" />
      `;
    }
    if (n === 3) {
      return `
        <line class="fx-streak" x1="140" y1="138" x2="255" y2="38" stroke="${config.accent}" stroke-width="4" stroke-linecap="round" />
        <line class="fx-streak delay" x1="160" y1="146" x2="275" y2="48" stroke="#fff" stroke-width="2" stroke-linecap="round" />
      `;
    }
    if (n === 4) {
      return `
        <circle class="fx-ring big" cx="156" cy="128" r="10" fill="none" stroke="#fde047" stroke-width="4" />
        <line class="fx-streak" x1="90" y1="142" x2="305" y2="82" stroke="#f59e0b" stroke-width="5" stroke-linecap="round" />
      `;
    }
    if (n === 5) {
      return `
        <circle class="fx-aura" cx="156" cy="128" r="36" fill="none" stroke="#fb923c" stroke-width="4" stroke-dasharray="18 10" />
        <circle class="fx-ring big" cx="156" cy="128" r="10" fill="none" stroke="#fde047" stroke-width="3.5" />
      `;
    }
    return `
      <circle class="fx-ring huge" cx="156" cy="128" r="12" fill="none" stroke="#fde047" stroke-width="5" />
      <circle class="fx-crack-spark s1" cx="156" cy="128" r="4.5" fill="#fef08a" />
      <circle class="fx-crack-spark s2" cx="156" cy="128" r="4" fill="#ef4444" />
      <circle class="fx-crack-spark s3" cx="156" cy="128" r="4" fill="#fff" />
      <circle class="fx-crack-spark s4" cx="156" cy="128" r="3.5" fill="#f97316" />
    `;
  }

  function renderBattingScene(number, config) {
    const n = Math.min(6, Math.max(1, Number(number) || 1));
    const pathD = SHOT_PATHS[n];
    const ballFill = n === 6 ? "url(#cometGrad)" : n === 5 ? "#f97316" : n === 4 ? "#f59e0b" : "#ef4444";

    return `
      <svg class="anim-svg batting-svg shot-v${n}" viewBox="0 0 320 240" aria-hidden="true">
        <defs>
          <linearGradient id="batBlade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#fef3c7" />
            <stop offset="60%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#b45309" />
          </linearGradient>
          <radialGradient id="cometGrad" cx="35%" cy="35%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="45%" stop-color="#fde047" />
            <stop offset="100%" stop-color="#dc2626" />
          </radialGradient>
        </defs>

        <!-- Pitch glow -->
        <ellipse cx="156" cy="186" rx="95" ry="18" fill="rgba(255,255,255,0.08)" />

        <!-- Energy trail -->
        <path class="ball-trail shot-trail" d="${pathD}" fill="none" stroke="${config.accent}" stroke-width="${n >= 4 ? 10 : 6}" stroke-linecap="round" pathLength="100" />

        <!-- Stylized Anime Cricket Bat Rig -->
        <g class="bat-rig">
          <rect x="116" y="34" width="12" height="50" rx="5" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5" />
          <path d="M 106 82 L 138 82 L 142 152 Q 122 162 102 152 Z" fill="url(#batBlade)" stroke="#78350f" stroke-width="2" />
          <line x1="122" y1="84" x2="122" y2="152" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" />
        </g>

        <!-- Contact spark & shot-specific FX -->
        ${getShotFx(n, config)}

        <!-- Flying cricket ball -->
        <g class="shot-ball" style="offset-path: path('${pathD}'); -webkit-offset-path: path('${pathD}');">
          <circle cx="0" cy="0" r="${n === 6 ? 14 : 11}" fill="${ballFill}" stroke="#ffffff" stroke-width="2" />
        </g>
      </svg>
    `;
  }

  window.BattingScene = { renderBattingScene };
})();
