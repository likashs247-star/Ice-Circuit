/**
 * Global configuration and constants for Ice Circuit.
 */
const CONFIG = Object.freeze({
  WIDTH: 960,
  HEIGHT: 540,
  TOTAL_LAPS: 3,
  TIME_LIMIT: 60, // Seconds before Game Over if laps aren't completed
  MAX_DT: 0.05, // Clamp delta time (seconds) to avoid physics spikes

  STATES: Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAMEOVER: "gameover",
  }),

  COLORS: Object.freeze({
    SNOW_LIGHT: "#edf6fc",
    SNOW_MID: "#d4e8f4",
    SNOW_SHADOW: "#a8c9de",
    ICE_BASE: "#76b8d9",
    ICE_LIGHT: "#b3e0f5",
    ICE_GLARE: "rgba(255, 255, 255, 0.28)",
    LANE_LINE: "rgba(255, 255, 255, 0.35)",
    CURB_A: "#eef9ff",
    CURB_B: "#1f6f9c",
    BARRIER_OUTER: "#0d3552",
    TREE_DARK: "#1e4b5f",
    TREE_LIGHT: "#2f6b82",
    TREE_SNOW: "#f2f9fd",
    PLAYER: "#eef9ff",
    PLAYER_ACCENT: "#ff6b6b",
    SHADOW: "rgba(10, 42, 66, 0.3)",
  }),

  // Track surface types affecting traction, grip, and rolling drag
  SURFACES: Object.freeze({
    NORMAL: Object.freeze({
      id: "normal",
      label: "NORMAL ICE",
      traction: 0.72,
      lateralGrip: 0.935,
      forwardDrag: 0.985,
    }),
    SLIPPERY: Object.freeze({
      id: "slippery",
      label: "SLIPPERY ICE",
      traction: 0.48,
      lateralGrip: 0.975,
      forwardDrag: 0.992,
      color: "rgba(190, 244, 255, 0.58)",
      stroke: "rgba(255, 255, 255, 0.65)",
    }),
    ROUGH: Object.freeze({
      id: "rough",
      label: "ROUGH ICE",
      traction: 0.92,
      lateralGrip: 0.875,
      forwardDrag: 0.968,
      color: "rgba(56, 108, 138, 0.42)",
      stroke: "rgba(28, 72, 98, 0.4)",
    }),
  }),

  // Ordered checkpoints around the counter-clockwise circuit
  CHECKPOINTS: Object.freeze([
    { id: 1, x: 760, y: 270, w: 120, h: 24, label: "CP 1" },
    { id: 2, x: 480, y: 118, w: 24, h: 140, label: "CP 2" },
    { id: 3, x: 200, y: 270, w: 120, h: 24, label: "CP 3" },
  ]),

  // Track obstacles (ice cones & frozen boulders) positioned with clear racing lines
  OBSTACLES: Object.freeze([
    { x: 350, y: 120, r: 14, type: "boulder" },
    { x: 615, y: 146, r: 11, type: "cone" },
    { x: 785, y: 270, r: 15, type: "boulder" },
    { x: 175, y: 270, r: 12, type: "cone" },
    { x: 640, y: 405, r: 11, type: "cone" },
  ]),

  // Single-screen stadium training circuit with wide turns (960x540 canvas)
  TRACK: Object.freeze({
    CENTER_X: 480,
    CENTER_Y: 270,
    HALF_STRAIGHT: 195, // Distance from center to each semicircle center
    OUTER_RADIUS: 222,
    INNER_RADIUS: 82,
    CURB_WIDTH: 10,
  }),

  PLAYER: Object.freeze({
    RADIUS: 14,
    LENGTH: 34,
    WIDTH: 18,
    ACCEL: 460,
    BRAKE_FORCE: 240,
    REVERSE_ACCEL: 220,
    MAX_SPEED: 380,
    MAX_REVERSE: 150,
    TURN_RATE: 3.1, // radians per second
    FORWARD_DRAG: 0.985,
    LATERAL_GRIP: 0.935, // Lower = slipperier lateral drift on ice
    DRIFT_LATERAL_GRIP: 0.97, // Momentum slide when holding Space (handbrake drift)
    DRIFT_TURN_BOOST: 1.28, // Faster tail rotation during handbrake drift
    ICE_TRACTION: 0.72, // Grip multiplier affecting accel, braking & turning
    SLIP_MARK_THRESHOLD: 50, // Lateral speed that leaves skid marks & ice spray
  }),
});
