(function () {
  const DURATION_MS = 1800;

  const OUT_CONFIG = {
    1: {
      delivery: "Yorker",
      callout: "OUT!",
      sub: "YORKER",
      color: "#ef4444",
      accent: "#facc15",
      flashColor: "rgba(255, 250, 220, 0.9)",
      shake: "sm",
      speedLines: "vertical",
      sound: "wicket_yorker",
    },
    2: {
      delivery: "Leg Spin",
      callout: "OUT!",
      sub: "LEG SPIN",
      color: "#a855f7",
      accent: "#22d3ee",
      flashColor: "rgba(216, 180, 254, 0.85)",
      shake: "sm",
      speedLines: "none",
      sound: "wicket_spin",
    },
    3: {
      delivery: "Off Spin",
      callout: "OUT!",
      sub: "OFF SPIN",
      color: "#f59e0b",
      accent: "#14b8a6",
      flashColor: "rgba(254, 240, 138, 0.85)",
      shake: "sm",
      speedLines: "none",
      sound: "wicket_spin",
    },
    4: {
      delivery: "Inswing",
      callout: "OUT!",
      sub: "INSWING",
      color: "#dc2626",
      accent: "#fb7185",
      flashColor: "rgba(254, 202, 202, 0.9)",
      shake: "md",
      speedLines: "diagonal-left",
      sound: "wicket_swing",
    },
    5: {
      delivery: "Outswing",
      callout: "OUT!",
      sub: "OUTSWING",
      color: "#ea580c",
      accent: "#fbbf24",
      flashColor: "rgba(254, 215, 170, 0.9)",
      shake: "md",
      speedLines: "diagonal-right",
      sound: "wicket_swing",
    },
    6: {
      delivery: "Middle Stump Cracked",
      callout: "OUT!",
      sub: "BOWLED!",
      color: "#dc2626",
      accent: "#fef08a",
      flashColor: "rgba(255, 255, 255, 0.96)",
      flashSecondary: "rgba(220, 38, 38, 0.55)",
      shake: "lg",
      speedLines: "radial",
      sound: "wicket_crack",
    },
  };

  const RUN_CONFIG = {
    1: {
      shot: "Mid-On Tap",
      callout: "+1",
      sub: "Mid-On Tap",
      color: "#10b981",
      accent: "#6ee7b7",
      flashColor: "rgba(167, 243, 208, 0.5)",
      shake: "none",
      speedLines: "none",
      sound: "bat_soft",
    },
    2: {
      shot: "Square Cut",
      callout: "+2",
      sub: "Square Cut",
      color: "#0ea5e9",
      accent: "#7dd3fc",
      flashColor: "rgba(186, 230, 253, 0.6)",
      shake: "none",
      speedLines: "horizontal",
      sound: "bat_crisp",
    },
    3: {
      shot: "Upper Cut",
      callout: "+3",
      sub: "Upper Cut",
      color: "#6366f1",
      accent: "#a5b4fc",
      flashColor: "rgba(199, 210, 254, 0.65)",
      shake: "sm",
      speedLines: "diagonal-up",
      sound: "bat_crisp",
    },
    4: {
      shot: "Cover Drive",
      callout: "FOUR!",
      sub: "Cover Drive",
      color: "#f59e0b",
      accent: "#fde047",
      flashColor: "rgba(254, 240, 138, 0.85)",
      shake: "md",
      speedLines: "diagonal-right",
      sound: "bat_four",
    },
    5: {
      shot: "Helicopter Shot",
      callout: "+5",
      sub: "Helicopter Shot",
      color: "#ea580c",
      accent: "#fdba74",
      flashColor: "rgba(254, 215, 170, 0.82)",
      shake: "md",
      speedLines: "radial",
      sound: "bat_five",
    },
    6: {
      shot: "Pull Shot",
      callout: "SIX!",
      sub: "Pull Shot",
      color: "#dc2626",
      accent: "#fde047",
      flashColor: "rgba(255, 255, 255, 0.96)",
      shake: "lg",
      speedLines: "radial",
      sound: "bat_six",
    },
  };

  function getAnimationConfig(outcome, number) {
    const n = Math.min(6, Math.max(1, Number(number) || 1));
    if (outcome === "OUT") {
      return { type: "OUT", number: n, ...OUT_CONFIG[n] };
    }
    return { type: "RUNS", number: n, ...RUN_CONFIG[n] };
  }

  window.BallAnimationConfig = {
    DURATION_MS,
    OUT_CONFIG,
    RUN_CONFIG,
    getAnimationConfig,
  };
})();
