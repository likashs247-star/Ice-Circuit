/**
 * Global configuration and constants for Ice Circuit.
 */
const CONFIG = Object.freeze({
  WIDTH: 960,
  HEIGHT: 540,
  TOTAL_LAPS: 3,
  MAX_DT: 0.05, // Clamp delta time (seconds) to avoid physics spikes

  STATES: Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    GAMEOVER: "gameover",
  }),

  COLORS: Object.freeze({
    BG: "#0a2036",
    ICE_SURFACE: "#123452",
    GRID_LINE: "rgba(168, 240, 255, 0.08)",
    TRACK_BORDER: "#5ce1ff",
    PLAYER: "#eef9ff",
    PLAYER_ACCENT: "#5ce1ff",
    SHADOW: "rgba(0, 0, 0, 0.35)",
  }),

  PLAYER: Object.freeze({
    RADIUS: 14,
    ACCEL: 520,
    MAX_SPEED: 360,
    ICE_DRAG: 0.985, // Low friction for icy drift feel
  }),
});
