/**
 * Ice Circuit — Configuration & Constants
 * Phase 3: Logical game resolution, DPR cap, snowy landscape, and icy track palette.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Config = {
  // Logical (virtual) coordinate space for consistent gameplay across screens
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,
  MAX_DPR: 2,

  // Track geometry settings
  TRACK: {
    ROAD_WIDTH: 92,
    CURB_WIDTH: 10,
    SPLINE_SAMPLES: 240,
    MOVE_STEP: 24
  },

  BACKGROUND: {
    SNOW_COUNT: 46,
    PULSE_SPEED: 2.2
  },

  STATES: {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED"
  },

  COLORS: {
    // Snowy landscape
    snowLight: "#eef8ff",
    snowMid: "#d4ecfa",
    snowDeep: "#b1d4ec",
    snowShadow: "rgba(92, 134, 170, 0.22)",
    pondLight: "#8ed8f5",
    pondDeep: "#56a8d6",

    // Icy racing road
    roadEdge: "#3b76a3",
    roadBase: "#7fc4e8",
    roadMid: "#a6ddf7",
    roadGlint: "rgba(255, 255, 255, 0.42)",
    roadCrack: "rgba(255, 255, 255, 0.34)",
    centerLine: "rgba(255, 255, 255, 0.65)",

    // Road boundaries (curbs & rails)
    curbA: "#e84a5f",
    curbB: "#f6fbff",
    barrierOuter: "#1d4466",
    barrierTop: "#8be5ff",

    // Scenery & decorative objects
    treeShadow: "rgba(42, 82, 118, 0.24)",
    treeDark: "#1c544e",
    treeMid: "#287268",
    treeSnow: "#f2fbff",
    rockDark: "#5e89ab",
    rockMid: "#89b7d6",
    rockLight: "#dcf2ff",
    crystalCore: "#9cf3ff",
    crystalEdge: "#2ea8d6",
    lampGlow: "rgba(255, 232, 148, 0.55)",
    lampCore: "#fff5c2",

    // Player test marker
    puckCore: "#5ce1ff",
    puckEdge: "#1172a3",
    puckGlow: "rgba(17, 114, 163, 0.45)",

    // Subtle overlay UI text on canvas
    hudPlate: "rgba(8, 28, 46, 0.72)",
    textLight: "#e8f7ff",
    textMuted: "#b6d8eb"
  }
};
