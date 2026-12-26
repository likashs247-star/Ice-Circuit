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
      traction: 0.45,
      lateralGrip: 0.978,
      forwardDrag: 0.993,
      color: "rgba(190, 244, 255, 0.58)",
      stroke: "rgba(255, 255, 255, 0.65)",
    }),
    BLACK_ICE: Object.freeze({
      id: "black_ice",
      label: "BLACK ICE!",
      traction: 0.3,
      lateralGrip: 0.988,
      forwardDrag: 0.996,
      color: "rgba(24, 62, 92, 0.52)",
      stroke: "rgba(140, 232, 255, 0.78)",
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
  CHECKPOINTS: [
    { id: 1, x: 760, y: 270, w: 120, h: 24, label: "CP 1" },
    { id: 2, x: 480, y: 118, w: 24, h: 140, label: "CP 2" },
    { id: 3, x: 200, y: 270, w: 120, h: 24, label: "CP 3" },
  ],

  // Frequent slippery black-ice patches causing sudden traction drops
  BLACK_ICE_PATCHES: Object.freeze([
    { x: 600, y: 418, rx: 46, ry: 24, angle: -0.08 },
    { x: 755, y: 175, rx: 40, ry: 26, angle: 0.65 },
    { x: 420, y: 118, rx: 48, ry: 22, angle: 0.05 },
    { x: 205, y: 360, rx: 42, ry: 26, angle: 0.6 },
    { x: 350, y: 410, rx: 44, ry: 22, angle: -0.05 },
  ]),

  // Track obstacles (ice cones & frozen boulders) positioned with clear racing lines
  OBSTACLES: [
    { x: 350, y: 120, r: 14, type: "boulder" },
    { x: 615, y: 146, r: 11, type: "cone" },
    { x: 785, y: 270, r: 15, type: "boulder" },
    { x: 175, y: 270, r: 12, type: "cone" },
    { x: 640, y: 405, r: 11, type: "cone" },
  ],

  // Moving obstacles that patrol across designated track sections
  MOVING_OBSTACLES: [
    { x: 480, y: 120, r: 13, axis: "y", min: 70, max: 170, speed: 68, dir: 1 },
  ],

  // Single-screen stadium circuit (updated via applyTrackPreset)
  TRACK: {
    CENTER_X: 480,
    CENTER_Y: 270,
    HALF_STRAIGHT: 195,
    OUTER_RADIUS: 222,
    INNER_RADIUS: 82,
    CURB_WIDTH: 10,
  },

  TRACK_PRESETS: Object.freeze({
    training: Object.freeze({
      name: "Training Circuit",
      HALF_STRAIGHT: 195,
      OUTER_RADIUS: 222,
      INNER_RADIUS: 82,
      CHECKPOINTS: [
        { id: 1, x: 760, y: 270, w: 120, h: 24, label: "CP 1" },
        { id: 2, x: 480, y: 118, w: 24, h: 140, label: "CP 2" },
        { id: 3, x: 200, y: 270, w: 120, h: 24, label: "CP 3" },
      ],
      OBSTACLES: [
        { x: 350, y: 120, r: 14, type: "boulder" },
        { x: 615, y: 146, r: 11, type: "cone" },
        { x: 785, y: 270, r: 15, type: "boulder" },
        { x: 175, y: 270, r: 12, type: "cone" },
        { x: 640, y: 405, r: 11, type: "cone" },
      ],
      MOVING_OBSTACLES: [
        { x: 480, y: 120, r: 13, axis: "y", min: 70, max: 170, speed: 68, dir: 1 },
      ],
    }),
    challenge: Object.freeze({
      name: "Challenge Circuit",
      HALF_STRAIGHT: 245,
      OUTER_RADIUS: 180,
      INNER_RADIUS: 102,
      CHECKPOINTS: [
        { id: 1, x: 825, y: 270, w: 78, h: 24, label: "CP 1" },
        { id: 2, x: 480, y: 129, w: 24, h: 78, label: "CP 2" },
        { id: 3, x: 135, y: 270, w: 78, h: 24, label: "CP 3" },
      ],
      OBSTACLES: [
        { x: 330, y: 118, r: 13, type: "boulder" },
        { x: 625, y: 140, r: 11, type: "cone" },
        { x: 860, y: 270, r: 13, type: "boulder" },
        { x: 102, y: 270, r: 13, type: "boulder" },
        { x: 365, y: 416, r: 11, type: "cone" },
        { x: 660, y: 400, r: 12, type: "cone" },
      ],
      MOVING_OBSTACLES: [
        { x: 480, y: 125, r: 12, axis: "y", min: 102, max: 158, speed: 108, dir: 1 },
        { x: 560, y: 408, r: 12, pattern: "wave", baseX: 560, baseY: 408, ampX: 38, ampY: 26, speed: 2.6, phase: 0 },
        { x: 760, y: 270, r: 11, pattern: "orbit", cx: 725, cy: 270, orbitR: 138, speed: 1.5, phase: -Math.PI / 2 },
      ],
    }),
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
