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

  // Track geometry defaults
  TRACK: {
    ROAD_WIDTH: 112,
    CURB_WIDTH: 10,
    SPLINE_SAMPLES: 240
  },

  // Modular level definitions (Level 1 = relaxed beginner track with no timer)
  LEVELS: {
    1: {
      id: 1,
      name: "Basic Ice Racing",
      roadWidth: 112,
      curbWidth: 10,
      targetLaps: 2,
      noTimer: true,
      showGuideArrows: true,
      controlPoints: [
        { x: 265, y: 468 },
        { x: 420, y: 470 },
        { x: 565, y: 464 },
        { x: 668, y: 400 },
        { x: 678, y: 295 },
        { x: 642, y: 185 },
        { x: 540, y: 132 },
        { x: 400, y: 128 },
        { x: 255, y: 134 },
        { x: 148, y: 192 },
        { x: 120, y: 300 },
        { x: 138, y: 408 }
      ],
      surfaces: [
        // Extra-grip grit ice near start so learning throttle & braking feels confident
        { type: "frosted", frac: 0.03, side: 0, rx: 56, ry: 34 },
        // Gentle slick ice teaser on the back curve
        { type: "black_ice", frac: 0.52, side: 4, rx: 46, ry: 24 },
        // Mild slush patch off the ideal inner line
        { type: "slush", frac: 0.31, side: 20, rx: 38, ry: 20 },
        // Soft snow drift on the far outer edge
        { type: "powder", frac: 0.78, side: 22, rx: 40, ry: 20 }
      ],
      obstacles: [
        // One slow, friendly sliding blocker on the far straight to practice dodging
        { type: "sweeper", frac: 0.44, speed: 1.15, phase: 0.0, radius: 13 }
      ]
    },
    2: {
      id: 2,
      name: "Ice Challenge",
      roadWidth: 88,
      curbWidth: 10,
      targetLaps: 3,
      noTimer: false,
      timeLimit: 75,
      showGuideArrows: false,
      controlPoints: [
        { x: 250, y: 478 },
        { x: 400, y: 482 },
        { x: 560, y: 476 },
        { x: 670, y: 432 },
        { x: 682, y: 332 },
        { x: 616, y: 254 },
        { x: 664, y: 162 },
        { x: 572, y: 112 },
        { x: 432, y: 132 },
        { x: 332, y: 192 },
        { x: 224, y: 122 },
        { x: 122, y: 158 },
        { x: 112, y: 288 },
        { x: 136, y: 422 }
      ],
      surfaces: [
        // Extra slippery black-ice patches on the toughest turns!
        { type: "black_ice", frac: 0.21, side: 3, rx: 50, ry: 27 },
        { type: "black_ice", frac: 0.44, side: -3, rx: 46, ry: 25 },
        { type: "black_ice", frac: 0.72, side: 4, rx: 50, ry: 27 },
        { type: "black_ice", frac: 0.85, side: -2, rx: 44, ry: 24 },
        // Heavy slush zones on outer bends
        { type: "slush", frac: 0.34, side: -8, rx: 42, ry: 22 },
        { type: "slush", frac: 0.62, side: 8, rx: 42, ry: 22 },
        // Drifted snow encroaching on tight corners
        { type: "powder", frac: 0.50, side: -16, rx: 44, ry: 24 },
        { type: "powder", frac: 0.91, side: 15, rx: 40, ry: 21 },
        // High-grip grit zones for clean launches & exits
        { type: "frosted", frac: 0.02, side: 0, rx: 46, ry: 28 },
        { type: "frosted", frac: 0.57, side: 0, rx: 42, ry: 24 }
      ],
      obstacles: [
        // Dynamic blockers for the Level 2 Ice Challenge
        { type: "sweeper", frac: 0.28, speed: 1.75, phase: 0.4, radius: 13 },
        { type: "patrol", frac: 0.55, span: 0.055, side: -16, speed: 1.45, phase: 1.2, radius: 12 },
        { type: "sweeper", frac: 0.80, speed: 2.05, phase: 2.3, radius: 13 }
      ]
    },
    3: {
      id: 3,
      name: "Advanced Ice Racing",
      roadWidth: 84,
      curbWidth: 10,
      targetLaps: 3,
      noTimer: false,
      timeLimit: 85,
      speedScale: 1.1,
      dynamicSurfaces: true,
      showGuideArrows: false,
      controlPoints: [
        { x: 245, y: 486 },
        { x: 405, y: 492 },
        { x: 575, y: 484 },
        { x: 682, y: 428 },
        { x: 680, y: 318 },
        { x: 590, y: 274 },
        { x: 668, y: 196 },
        { x: 615, y: 112 },
        { x: 485, y: 118 },
        { x: 408, y: 204 },
        { x: 312, y: 124 },
        { x: 185, y: 118 },
        { x: 110, y: 182 },
        { x: 148, y: 292 },
        { x: 108, y: 392 },
        { x: 158, y: 468 }
      ],
      surfaces: [
        // Changing ice surface zones shift conditions mid-race!
        { type: "black_ice", cycle: ["black_ice", "slush", "frosted"], cyclePeriod: 9, frac: 0.18, side: 2, rx: 48, ry: 25 },
        { type: "slush", cycle: ["slush", "black_ice", "powder"], cyclePeriod: 11, frac: 0.34, side: -4, rx: 44, ry: 23 },
        { type: "black_ice", cycle: ["black_ice", "powder", "black_ice"], cyclePeriod: 8.5, frac: 0.50, side: 0, rx: 48, ry: 25 },
        { type: "powder", cycle: ["powder", "slush", "black_ice"], cyclePeriod: 10, frac: 0.66, side: 6, rx: 44, ry: 22 },
        { type: "frosted", cycle: ["frosted", "ice", "black_ice"], cyclePeriod: 12, frac: 0.82, side: -3, rx: 46, ry: 24 },
        { type: "frosted", frac: 0.02, side: 0, rx: 44, ry: 26 }
      ],
      obstacles: [
        { type: "sweeper", frac: 0.24, speed: 2.1, phase: 0.2, radius: 13 },
        { type: "patrol", frac: 0.44, span: 0.06, side: 14, speed: 1.7, phase: 0.9, radius: 12 },
        { type: "sweeper", frac: 0.62, speed: 2.35, phase: 1.8, radius: 13 },
        { type: "patrol", frac: 0.84, span: 0.055, side: -14, speed: 1.85, phase: 2.6, radius: 12 }
      ]
    },
    4: {
      id: 4,
      name: "Professional Racing",
      roadWidth: 78,
      curbWidth: 10,
      targetLaps: 3,
      noTimer: false,
      timeLimit: 92,
      speedScale: 1.18,
      dynamicSurfaces: true,
      showGuideArrows: false,
      controlPoints: [
        { x: 250, y: 490 },
        { x: 410, y: 492 },
        { x: 585, y: 484 },
        { x: 690, y: 432 },
        { x: 678, y: 344 },
        { x: 562, y: 304 },
        { x: 668, y: 228 },
        { x: 670, y: 126 },
        { x: 545, y: 106 },
        { x: 448, y: 176 },
        { x: 382, y: 108 },
        { x: 252, y: 112 },
        { x: 146, y: 148 },
        { x: 108, y: 242 },
        { x: 204, y: 308 },
        { x: 108, y: 382 },
        { x: 146, y: 468 }
      ],
      surfaces: [
        { type: "black_ice", cycle: ["black_ice", "slush"], cyclePeriod: 7.5, frac: 0.16, side: 0, rx: 46, ry: 23 },
        { type: "slush", cycle: ["slush", "black_ice", "powder"], cyclePeriod: 8.5, frac: 0.29, side: -4, rx: 42, ry: 21 },
        { type: "black_ice", frac: 0.41, side: 4, rx: 46, ry: 23 },
        { type: "powder", cycle: ["powder", "black_ice"], cyclePeriod: 8, frac: 0.54, side: -8, rx: 42, ry: 21 },
        { type: "black_ice", cycle: ["black_ice", "frosted", "slush"], cyclePeriod: 9.5, frac: 0.67, side: 2, rx: 44, ry: 22 },
        { type: "slush", frac: 0.79, side: -6, rx: 42, ry: 21 },
        { type: "black_ice", frac: 0.89, side: 3, rx: 44, ry: 22 },
        { type: "frosted", frac: 0.02, side: 0, rx: 42, ry: 24 }
      ],
      obstacles: [
        { type: "sweeper", frac: 0.19, speed: 2.4, phase: 0.0, radius: 13 },
        { type: "patrol", frac: 0.33, span: 0.06, side: -14, speed: 2.0, phase: 0.7, radius: 12 },
        { type: "sweeper", frac: 0.48, speed: 2.6, phase: 1.5, radius: 13 },
        { type: "patrol", frac: 0.63, span: 0.065, side: 13, speed: 2.1, phase: 2.1, radius: 12 },
        { type: "sweeper", frac: 0.81, speed: 2.75, phase: 3.1, radius: 13 }
      ]
    },
    5: {
      id: 5,
      name: "Final Championship",
      roadWidth: 74,
      curbWidth: 10,
      targetLaps: 4,
      noTimer: false,
      timeLimit: 118,
      speedScale: 1.25,
      dynamicSurfaces: true,
      isChampionship: true,
      showGuideArrows: false,
      controlPoints: [
        { x: 255, y: 494 },
        { x: 420, y: 494 },
        { x: 602, y: 486 },
        { x: 696, y: 432 },
        { x: 678, y: 344 },
        { x: 548, y: 312 },
        { x: 682, y: 242 },
        { x: 684, y: 124 },
        { x: 562, y: 98 },
        { x: 472, y: 178 },
        { x: 400, y: 98 },
        { x: 298, y: 162 },
        { x: 204, y: 104 },
        { x: 106, y: 146 },
        { x: 106, y: 248 },
        { x: 222, y: 312 },
        { x: 104, y: 378 },
        { x: 134, y: 470 }
      ],
      surfaces: [
        { type: "black_ice", cycle: ["black_ice", "slush"], cyclePeriod: 6.5, frac: 0.14, side: 0, rx: 46, ry: 22 },
        { type: "black_ice", frac: 0.25, side: 4, rx: 44, ry: 21 },
        { type: "slush", cycle: ["slush", "black_ice", "powder"], cyclePeriod: 7, frac: 0.36, side: -4, rx: 42, ry: 21 },
        { type: "black_ice", cycle: ["black_ice", "powder"], cyclePeriod: 6.8, frac: 0.47, side: 2, rx: 44, ry: 21 },
        { type: "frosted", cycle: ["frosted", "black_ice"], cyclePeriod: 8, frac: 0.57, side: 0, rx: 40, ry: 20 },
        { type: "slush", cycle: ["slush", "black_ice"], cyclePeriod: 7.2, frac: 0.68, side: -4, rx: 42, ry: 21 },
        { type: "black_ice", frac: 0.78, side: 4, rx: 44, ry: 21 },
        { type: "powder", cycle: ["powder", "slush", "black_ice"], cyclePeriod: 7.5, frac: 0.88, side: -6, rx: 42, ry: 21 },
        { type: "frosted", frac: 0.02, side: 0, rx: 42, ry: 23 }
      ],
      obstacles: [
        { type: "sweeper", frac: 0.17, speed: 2.65, phase: 0.0, radius: 13 },
        { type: "patrol", frac: 0.29, span: 0.06, side: 12, speed: 2.2, phase: 0.8, radius: 12 },
        { type: "sweeper", frac: 0.42, speed: 2.9, phase: 1.4, radius: 13 },
        { type: "patrol", frac: 0.55, span: 0.06, side: -12, speed: 2.35, phase: 2.0, radius: 12 },
        { type: "sweeper", frac: 0.69, speed: 3.05, phase: 2.7, radius: 13 },
        { type: "patrol", frac: 0.84, span: 0.055, side: 12, speed: 2.45, phase: 3.6, radius: 12 }
      ]
    }
  },

  // Phase 18 — Advanced Traction Control System (toggleable with T key)
  TRACTION_CONTROL: {
    SLIP_THRESHOLD: 0.26,
    LATERAL_ASSIST: 1.85,
    COUNTER_STEER_DAMP: 0.72,
    BLACK_ICE_STABILITY: 1.45,
    PRO_DRIFT_CHARGE_MULT: 1.28,
    PRO_SCORE_MULT: 1.25
  },

  // Phase 19 — Live Score System
  SCORING: {
    CHECKPOINT: 250,
    LAP: 1000,
    DRIFT_BOOST: 150,
    FINISH: 2000,
    CHAMPIONSHIP_BONUS: 5000,
    TIME_BONUS_PER_SEC: 25,
    OBSTACLE_PENALTY: 150
  },

  // Surface traction profiles (controls grip, sliding, acceleration, drag & visuals)
  SURFACES: {
    ice: {
      label: "ICE ROAD",
      shortLabel: "ICE",
      color: "#7fc4e8",
      lateralGrip: 2.35,
      throttleTraction: 0.78,
      drag: 1.05,
      maxSpeedFactor: 1.0
    },
    black_ice: {
      label: "BLACK ICE",
      shortLabel: "BLACK ICE",
      color: "#43a4db",
      lateralGrip: 0.85,
      throttleTraction: 0.4,
      drag: 0.5,
      maxSpeedFactor: 1.08
    },
    slush: {
      label: "WET SLUSH",
      shortLabel: "SLUSH",
      color: "#4a8fa8",
      lateralGrip: 3.1,
      throttleTraction: 0.55,
      drag: 2.95,
      maxSpeedFactor: 0.74
    },
    powder: {
      label: "SNOW DRIFT",
      shortLabel: "POWDER",
      color: "#f2fbff",
      lateralGrip: 4.1,
      throttleTraction: 0.62,
      drag: 3.4,
      maxSpeedFactor: 0.7
    },
    frosted: {
      label: "GRIT ICE",
      shortLabel: "GRIT ICE",
      color: "#a2c5d6",
      lateralGrip: 4.6,
      throttleTraction: 0.96,
      drag: 1.35,
      maxSpeedFactor: 1.02
    },
    curb: {
      label: "CURB",
      shortLabel: "CURB",
      color: "#e84a5f",
      lateralGrip: 4.8,
      throttleTraction: 0.92,
      drag: 2.1,
      maxSpeedFactor: 0.92
    },
    snow: {
      label: "DEEP SNOW",
      shortLabel: "SNOW",
      color: "#d4ecfa",
      lateralGrip: 5.8,
      throttleTraction: 0.65,
      drag: 4.8,
      maxSpeedFactor: 0.56
    }
  },

  // Drift system tuning (controllable sharp-turn slides + exit mini-turbo)
  DRIFT: {
    MIN_SPEED: 68,
    TURN_MULT: 1.38,
    GRIP_MULT: 0.38,
    SPEED_RETAIN_DRAG: 0.52,
    COUNTER_STEER_ASSIST: 1.25,
    CHARGE_RATE: 0.72,
    MIN_CHARGE_FOR_BOOST: 0.35,
    MAX_CHARGE_BOOST_MULT: 1.3,
    MINI_TURBO_DURATION: 0.75,
    MINI_TURBO_SPEED_BONUS: 88,
    MINI_TURBO_ACCEL: 540
  },

  // Player racing car dimensions, steering, acceleration, braking & ice grip
  CAR: {
    LENGTH: 40,
    WIDTH: 22,
    MAX_SPEED: 240,
    BOOST_MAX_SPEED: 325,
    MAX_REVERSE: -95,
    OFFROAD_MAX_SPEED: 132,
    ACCELERATION: 360,
    BOOST_ACCEL: 580,
    BRAKE_DECEL: 520,
    COAST_DRAG: 1.05,
    OFFROAD_DRAG: 4.8,
    TURN_RATE: 3.25,
    STEER_RATE: 6.8,
    STEER_RETURN_RATE: 8.8,
    MAX_STEER_ANGLE: 0.52,
    HANDBRAKE_GRIP_MULT: 0.46,
    MAX_SPEED_KMH: 220,
    EXHAUST_MAX_PARTICLES: 46,
    SKID_MAX_POINTS: 130,
    SPRAY_MAX_PARTICLES: 44
  },

  BACKGROUND: {
    SNOW_COUNT: 46,
    PULSE_SPEED: 2.2
  },

  STATES: {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    COMPLETE: "COMPLETE",
    TIMEOUT: "TIMEOUT"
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
