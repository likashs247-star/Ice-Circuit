/**
 * Ice Circuit — Configuration & Constants
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Config = {
  CANVAS_WIDTH: 640,
  CANVAS_HEIGHT: 480,

  GRID_COLS: 8,
  GRID_ROWS: 6,
  TILE_SIZE: 64,

  START_POS: { col: 1, row: 2 },

  STATES: {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED"
  },

  COLORS: {
    bgTop: "#0a1c2e",
    bgBottom: "#07131f",
    tileFill: "rgba(25, 62, 92, 0.32)",
    tileAlt: "rgba(32, 76, 110, 0.28)",
    gridLine: "rgba(125, 226, 255, 0.16)",
    circuitTrace: "rgba(92, 225, 255, 0.28)",
    puckCore: "#9df0ff",
    puckEdge: "#21a9d1",
    puckGlow: "rgba(92, 225, 255, 0.55)",
    textMuted: "#8eb4c9"
  }
};
