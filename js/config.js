/**
 * Ice Circuit — Configuration & Constants
 * Phase 4: Logical game resolution, snowy landscape, track, and player car config.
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
    SPLINE_SAMPLES: 240
  },

  // Player racing car dimensions, acceleration, braking & smooth ice movement
  CAR: {
    LENGTH: 40,
    WIDTH: 22,
    MAX_SPEED: 225,
    BOOST_MAX_SPEED: 315,
    OFFROAD_MAX_SPEED: 130,
    ACCELERATION: 440,
    BOOST_ACCEL: 690,
    BRAKE_DECEL: 560,
    COAST_DRAG: 2.0,
    OFFROAD_DRAG: 4.8,
    TURN_RESPONSE: 11.5,
    ICE_GRIP: 4.4,
    MAX_STEER_ANGLE: 0.5,
    MAX_SPEED_KMH: 220,
    EXHAUST_MAX_PARTICLES: 40,
    SKID_MAX_POINTS: 100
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

    // Player car livery (high-contrast racing crimson/coral against ice blue)
    carBodyMain: "#e63946",
    carBodyDark: "#a81d2a",
    carBodyHighlight: "#ff6b78",
    carStripe: "#f8fdff",
    carAccent: "#5ce1ff",
    carWing: "#1a2f42",
    carTire: "#16202a",
    carRim: "#8ea8bd",
    carCockpit: "#0e2235",
    carHelmet: "#ffffff",
    carHeadlight: "rgba(255, 248, 200, 0.36)",
    carBrakeGlow: "rgba(255, 68, 85, 0.9)",

    // Subtle overlay UI text on canvas
    hudPlate: "rgba(8, 28, 46, 0.72)",
    textLight: "#e8f7ff",
    textMuted: "#b6d8eb"
  }
};
