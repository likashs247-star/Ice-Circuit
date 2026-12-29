/**
 * Ice Circuit — Configuration & Constants
 * Phase 2: Logical game resolution, DPR cap, and background atmosphere config.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Config = {
  // Logical (virtual) coordinate space for consistent gameplay across screens
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,
  MAX_DPR: 2,

  GRID_COLS: 8,
  GRID_ROWS: 6,
  TILE_SIZE: 72,

  START_POS: { col: 1, row: 2 },

  BACKGROUND: {
    FROST_PARTICLE_COUNT: 34,
    PULSE_SPEED: 1.8
  },

  STATES: {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED"
  },

  COLORS: {
    bgTop: "#0a1f33",
    bgMid: "#071625",
    bgBottom: "#040d17",
    horizonGlow: "rgba(62, 198, 240, 0.16)",
    vignette: "rgba(2, 7, 14, 0.58)",
    boardPlate: "rgba(10, 29, 46, 0.82)",
    boardBorder: "rgba(125, 226, 255, 0.44)",
    boardInnerGlow: "rgba(92, 225, 255, 0.14)",
    tileFill: "rgba(24, 62, 94, 0.38)",
    tileAlt: "rgba(33, 79, 115, 0.32)",
    gridLine: "rgba(135, 228, 255, 0.16)",
    circuitTrace: "rgba(92, 225, 255, 0.28)",
    circuitPulse: "rgba(176, 245, 255, 0.85)",
    puckCore: "#9df0ff",
    puckEdge: "#21a9d1",
    puckGlow: "rgba(92, 225, 255, 0.55)",
    textMuted: "#8eb4c9"
  }
};
