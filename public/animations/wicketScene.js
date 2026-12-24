(function () {
  const BALL_PATHS = {
    1: "M 160 36 L 160 198", // Yorker straight into middle base
    2: "M 80 34 Q 95 140 120 156 Q 158 148 188 122", // Leg spin: left -> snaps right
    3: "M 240 34 Q 225 140 200 156 Q 162 148 132 122", // Off spin: right -> snaps left
    4: "M 250 30 Q 245 110 132 138", // Inswing: late curve right -> left
    5: "M 70 30 Q 75 110 188 138", // Outswing: late curve left -> right
    6: "M 160 22 L 160 134", // Fireball straight at middle stump
  };

  const DELIVERY_FX = {
    1: `<ellipse class="fx-dust" cx="160" cy="206" rx="16" ry="5" fill="#e7e5e4" />`,
    2: `
      <circle class="fx-ring" cx="120" cy="156" r="8" fill="none" stroke="#22d3ee" stroke-width="3" />
      <circle class="fx-ring delay" cx="120" cy="156" r="8" fill="none" stroke="#a855f7" stroke-width="2.5" />
    `,
    3: `
      <circle class="fx-ring" cx="200" cy="156" r="8" fill="none" stroke="#14b8a6" stroke-width="3" />
      <circle class="fx-ring delay" cx="200" cy="156" r="8" fill="none" stroke="#f59e0b" stroke-width="2.5" />
    `,
    4: `<line class="fx-streak" x1="265" y1="70" x2="175" y2="128" stroke="#fb7185" stroke-width="4" stroke-linecap="round" />`,
    5: `<line class="fx-streak" x1="55" y1="70" x2="145" y2="128" stroke="#fbbf24" stroke-width="4" stroke-linecap="round" />`,
    6: `
      <circle class="fx-crack-spark s1" cx="160" cy="134" r="4" fill="#fef08a" />
      <circle class="fx-crack-spark s2" cx="160" cy="134" r="3.5" fill="#fb7185" />
      <circle class="fx-crack-spark s3" cx="160" cy="134" r="4" fill="#f97316" />
      <circle class="fx-crack-spark s4" cx="160" cy="134" r="3" fill="#fff" />
      <polygon class="fx-shard sh1" points="154,132 164,126 160,140" fill="#fde68a" />
      <polygon class="fx-shard sh2" points="164,132 174,138 158,142" fill="#f59e0b" />
    `,
  };

  function renderWicketScene(number, config) {
    const n = Math.min(6, Math.max(1, Number(number) || 1));
    const pathD = BALL_PATHS[n];
    const ballFill = n === 6 ? "url(#fireballGrad)" : "#dc2626";
    const trailColor = config.accent || "#facc15";

    return `
      <svg class="anim-svg wicket-svg wicket-v${n}" viewBox="0 0 320 240" aria-hidden="true">
        <defs>
          <linearGradient id="stumpWood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#fde68a" />
            <stop offset="50%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#b45309" />
          </linearGradient>
          <radialGradient id="fireballGrad" cx="35%" cy="35%">
            <stop offset="0%" stop-color="#fef08a" />
            <stop offset="55%" stop-color="#f97316" />
            <stop offset="100%" stop-color="#dc2626" />
          </radialGradient>
        </defs>

        <!-- Pitch lane & crease -->
        <polygon points="75,24 245,24 295,216 25,216" fill="rgba(255,255,255,0.08)" />
        <line x1="70" y1="206" x2="250" y2="206" stroke="rgba(255,255,255,0.72)" stroke-width="3" stroke-linecap="round" />

        <!-- Glowing ball trail -->
        <path class="ball-trail" d="${pathD}" fill="none" stroke="${trailColor}" stroke-width="${n === 6 ? 12 : 6}" stroke-linecap="round" pathLength="100" />

        <!-- 3-stump SVG rig -->
        <g class="stump-rig">
          <rect id="leftStump" class="stump stump-left" x="122" y="88" width="12" height="118" rx="4" fill="url(#stumpWood)" />
          <g class="stump-middle-wrap">
            <rect id="middleStumpTop" class="stump stump-mid-top" x="154" y="88" width="12" height="58" rx="3" fill="url(#stumpWood)" />
            <rect id="middleStumpBottom" class="stump stump-mid-bottom" x="154" y="144" width="12" height="62" rx="3" fill="url(#stumpWood)" />
          </g>
          <rect id="rightStump" class="stump stump-right" x="186" y="88" width="12" height="118" rx="4" fill="url(#stumpWood)" />
          <rect id="leftBail" class="bail bail-left" x="124" y="80" width="32" height="7" rx="3.5" fill="#fef3c7" stroke="#92400e" stroke-width="1" />
          <rect id="rightBail" class="bail bail-right" x="164" y="80" width="32" height="7" rx="3.5" fill="#fef3c7" stroke="#92400e" stroke-width="1" />
        </g>

        <!-- Moving cricket ball -->
        <g class="delivery-ball" style="offset-path: path('${pathD}'); -webkit-offset-path: path('${pathD}');">
          <circle cx="0" cy="0" r="${n === 6 ? 15 : 11}" fill="${ballFill}" stroke="#fef2f2" stroke-width="2" />
          <path d="M -8 -2 Q 0 3 8 -2" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="1.6" />
        </g>

        <!-- Delivery-specific impact FX -->
        ${DELIVERY_FX[n] || ""}
      </svg>
    `;
  }

  window.WicketScene = { renderWicketScene };
})();
