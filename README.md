# Ice Circuit

A sliding ice puzzle & circuit game built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
Ice Circuit/
├── index.html          # Main HTML shell, canvas, HUD, and overlays
├── README.md           # Project overview and setup instructions
├── css/
│   └── styles.css      # Theme, layout, HUD, overlays, and responsive styles
├── js/
│   ├── config.js       # Canvas dimensions, track, car settings, and palette
│   ├── track.js        # Closed-loop ice racing track, curbs, and snowy scenery
│   ├── car.js          # Animated player racing car and driving baseline
│   ├── input.js        # Continuous keyboard handler (Arrows/WASD, R, P/Esc)
│   ├── game.js         # Core game loop, state management, and canvas renderer
│   └── main.js         # Entry point wiring DOM controls, input, and game
└── assets/
    ├── audio/          # Sound effects & music (upcoming phases)
    └── images/         # Sprites, icons, and backgrounds (upcoming phases)
```

## Phase 1 — Project Setup Checklist

- [x] Created folder structure (`css/`, `js/`, `assets/images/`, `assets/audio/`)
- [x] Created `index.html` with canvas stage, HUD, and Menu/Pause overlays
- [x] Created `css/styles.css` with responsive arctic-circuit theme
- [x] Created modular JavaScript files (`config.js`, `input.js`, `game.js`, `main.js`)
- [x] Wired basic game loop, state transitions, and keyboard test movement

## Phase 2 — Canvas & Game Screen Checklist

- [x] Upgraded logical game resolution to `800×600` (4:3 aspect ratio) with `72px` tiles
- [x] Added responsive container sizing that adapts to desktop, mobile, and landscape viewports
- [x] Implemented high-DPI (`devicePixelRatio`, capped at `2x`) canvas scaling via `ResizeObserver`
- [x] Built layered arctic background with aurora glow, subtle dot blueprint, vignette, and drifting frost particles
- [x] Added beveled ice-circuit board plate and animated glowing circuit traces with traveling energy pulses
- [x] Added bottom screen readout (`SCREEN 800×600 @ DPR` and live `CELL`)

## Phase 3 — Ice Track Design Checklist

- [x] Built smooth closed-loop Catmull-Rom racing circuit in `js/track.js`
- [x] Designed glacier-ice road with polished center sheen, skate/tire grooves, frost cracks, and dashed center line
- [x] Added raised snow banks and alternating red/white striped racing curbs along both road boundaries
- [x] Added checkered start/finish line, painted starting grid slots, and glowing gantry pillars
- [x] Added snowy surroundings with sculpted snow drifts, frozen infield pond, snow-capped pine trees, icy rocks, glowing crystals, corner chevrons, pit canopy, and pulsing trackside lamps
- [x] Pre-baked static track layer to an offscreen 2× canvas for crisp, smooth 60 FPS rendering
- [x] Added `getStartTransform()` and `isPointOnRoad(x, y)` helpers ready for Phase 4 car physics

## Phase 4 — Player Car Creation Checklist

- [x] Created detailed top-down racing car in `js/car.js` with high-contrast crimson/white/cyan livery
- [x] Positioned car directly on the track's start/finish grid aligned with the road direction
- [x] Added simple animations: idle engine vibration, pivoting front wheels, headlight cones, glowing brake lights, exhaust boost flicker, and drifting frost exhaust puffs
- [x] Upgraded `js/input.js` to track continuous held keys for smooth driving (with `blur` reset)
- [x] Updated HUD to display live car `SPEED` (`km/h`) alongside `STATUS` and `LEVEL`

## Phase 5 — Car Movement System Checklist

- [x] Upgraded `js/car.js` to smooth 2D velocity-vector (`vx`, `vy`) all-direction movement with `Arrow Keys` or `WASD`
- [x] Normalized diagonal input so angled movement matches straight-line speed
- [x] Added smooth shortest-angle rotation toward the direction of travel with responsive front-wheel steering
- [x] Added icy drift inertia on the track and slower speed + extra drag off-road in snow
- [x] Added fading frost/tire skid trails during hard turns and snow tracks when off-road
- [x] Expanded bottom diagnostic readout to include live `DRIFT` indicator

## Phase 6 — Acceleration & Braking Checklist

- [x] Added dedicated **Boost / Accelerate** (`Shift`) control to accelerate smoothly up to turbo speed (`220 km/h`)
- [x] Added dedicated progressive **Brake** (`Space`) control for smooth stopping with bright brake lights and skid marks
- [x] Added hold-to-use on-screen **Brake** and **Boost** pedal buttons in the controls bar (mouse & touch friendly)
- [x] Added compact canvas **speedometer gauge** showing live `km/h`, cruise/boost threshold tick, and `TURBO BOOST` / `BRAKING` state
- [x] Enhanced turbo exhaust jet flare and cyan-tinted boost puffs when accelerating with `Shift`

## Phase 7 — Steering System Checklist

- [x] Upgraded `js/car.js` to true car-relative **Left/Right steering** (`A/D` or `←/→`) with forward throttle (`W/↑`), reverse (`S/↓`), Boost (`Shift`), and Handbrake (`Space`)
- [x] Added smooth self-centering steering angle interpolation matching visible front-wheel pivots
- [x] Added speed-sensitive turning (agile on tight corners, stable at turbo speed, natural reverse steering)
- [x] Added forward/lateral velocity decomposition for crisp icy drift grip around track bends (looser drift on handbrake)
- [x] Added live **L / R Steering indicator** inside the bottom-right speedometer panel

## Phase 8 — Ice Traction System Checklist

- [x] Added surface traction profiles (`ice`, `black_ice`, `curb`, `snow`) in `js/config.js`
- [x] Added glossy translucent **black-ice patches** on key corners in `js/track.js` plus `getSurfaceAt(x, y)`
- [x] Updated `js/car.js` so turning preserves momentum and slides laterally on slippery ice (and even further on black ice or while handbraking)
- [x] Added sideways **frost & ice spray particles** and enhanced skid marks when sliding
- [x] Added live **GRIP %** traction meter and surface label (`ICE ROAD`, `BLACK ICE`, `CURB`, `SNOW`) to the HUD gauge

## Phase 9 — Drifting System Checklist

- [x] Upgraded `Space` into a smart **Drift / Brake** control: straight braking when not steering, controlled drifting when steering at speed
- [x] Added **counter-steer assist** during drifts so players can smoothly tighten or widen their slide angle
- [x] Added **Drift Charge meter (`DRFT %`)** in the bottom-right gauge that fills during controlled slides
- [x] Added **Drift-Exit Mini-Turbo** (`DRIFT BOOST!`) with golden flame flare and sparks when releasing a charged drift
- [x] Added cyan/gold **drift spark particles** and charged skid trails while drifting

## Phase 10 — Different Ice Surfaces Checklist

- [x] Added 4 distinct special icy road surfaces in `js/track.js` & `js/config.js`:
  - **Black Ice** (`black_ice`) — ultra-slippery mirror sheen for long slides
  - **Wet Slush** (`slush`) — melted teal-blue zones with heavier drag & water spray
  - **Snow Drift** (`powder`) — wind-blown white snow patches across the road that cushion & slow the car
  - **Grit Ice** (`frosted`) — textured cross-hatched patches with high grip & crisp acceleration
- [x] Added surface-matched spray particles in `js/car.js` (cyan frost, teal slush, white powder snow)
- [x] Added a compact live **Surface Legend** bar in the top-left corner that highlights the active surface under the car

## Phase 11 — Level 1: Basic Ice Racing Checklist

- [x] Added modular `LEVELS` configuration in `js/config.js` (Level 1 beginner oval + Level 2 technical circuit ready for future phases)
- [x] Built wide (`112px`), gentle **Level 1** track with directional guide arrows and no time limit (`NO TIMER`)
- [x] Added checkpoint-based lap counter (`LAP 1/2`) and Lap transition banner
- [x] Added calm, auto-advancing **learning tips** for Acceleration, Steering, and Braking/Drifting
- [x] Added **Level 1 Complete** celebration overlay with **Drive Again** and **Main Menu** actions

## Phase 12 — Level 1 Completion Checklist

- [x] Enhanced the **Finish Line** with checkered flags, `FINISH` road lettering, and pulsing golden final-lap lights
- [x] Added celebratory **finish-line confetti burst** when crossing the line on the final lap
- [x] Upgraded the winning screen with a **`YOU WIN!`** message, gold-accented panel, and live run stats (`LAPS`, `TOP SPEED`, `DRIFTS`)
- [x] Added **Next Level** button (loading Level 2 — Arctic Circuit), **Play Again**, and **Main Menu** actions

## Phase 13 — Level 2: Ice Challenge Checklist

- [x] Upgraded **Level 2 (`Ice Challenge`)** with a narrower (`88px`), technical S-curve track and `3` laps
- [x] Added extra **Black Ice** patches across sharp turns plus outer **Wet Slush** and **Snow Drift** hazards
- [x] Added a **75-second countdown timer** in the top-right badge (turns amber under `20s`, flashes red under `10s`)
- [x] Added **Time's Up / Challenge Failed** overlay (`TIMEOUT` state) with **Try Again** and **Main Menu** buttons
- [x] Added **Level 1 · Basic** and **Level 2 · Challenge** selector buttons on the Main Menu
- [x] Displays remaining clock time on the **`YOU WIN!`** overlay for timed levels

## Phase 14 — Moving Obstacles Checklist

- [x] Created `js/obstacles.js` (`ObstacleManager`) with two moving blocker types aligned to the track spline:
  - **Sweeper Gate**: red/white striped hazard barricade gliding across the road width with amber beacon
  - **Patrol Bot**: winter utility plow bot patrolling smoothly along a track lane with flashing strobe
- [x] Added 1 gentle blocker on **Level 1** and 3 dynamic blockers on **Level 2**
- [x] Implemented forgiving bounce/knockback collisions with screen shake, impact sparks, and brief cooldown blink

## Phase 15 — Collision Detection Checklist

- [x] Refined car-to-obstacle collision response to clearly reduce car speed (`-60%` impact slowdown) and cancel active drift boost
- [x] Added brief red impact flash and floating **`HIT! -60% SPD`** callout on collision
- [x] Added live **`HITS`** stat card to the **`YOU WIN!`** summary panel alongside `LAPS`, `TOP SPEED`, and `DRIFTS`

## Phase 16 — Checkpoint System Checklist

- [x] Added visible **checkpoint gates** (`CP 1`, `CP 2`, `CP 3`) directly along both tracks in `js/track.js`
- [x] Active next checkpoint pulses **cyan** with a glowing strip and label; cleared gates turn **emerald green**; upcoming gates stay subtle frost
- [x] Added floating **`CHECKPOINT X/3`** callout and radial cyan/green spark burst on pass
- [x] Added live **`CP X/3`** progress counter inside the top-right HUD badge
- [x] Automatically **saves player progress to `localStorage`** at each checkpoint (level, lap, checkpoint, car position, timer, and run stats)
- [x] Pressing **`R` / Reset** respawns directly at the **last reached checkpoint** instead of restarting from the beginning
- [x] Added **`Continue L# · CP #`** button on the Main Menu to resume saved checkpoint progress (auto-cleared on level completion or timeout)

## Phases 17–21 — Full Championship Checklist

- [x] **Phase 17 — Level 3 (Advanced Ice Racing)**: narrower `84px` track, `speedScale: 1.1`, `85s` timer, 4 moving obstacles, and **changing ice surfaces** cycling mid-race
- [x] **Phase 18 — Advanced Traction Control (`TCS`)**: toggleable with **`T`** key or **TCS** button — assists grip & ABS braking when ON, or boosts drift charge & score (`+25%`) when OFF (Pro mode)
- [x] **Phase 19 — HUD & Score System**: live **`LAP`**, **`SCORE`**, **`TIMER`**, and **`SPEED`** HUD (`+250` checkpoint, `+1000` lap, `+150` drift boost, `+2000` finish, `+25/s` time bonus, `-150` hit penalty)
- [x] **Phase 20 — Level 4 (Professional Racing)**: technical `78px` chicane circuit, `speedScale: 1.18`, `92s` timer, shifting ice zones, and 5 advanced moving obstacles
- [x] **Phase 21 — Level 5 (Final Championship)**: demanding `74px` grand prix circuit, `4` laps, `speedScale: 1.25`, `118s` timer, 6 moving blockers, dense shifting surfaces, and **`CHAMPION!`** finish celebration (`+5000` bonus)

## Running Locally

Open `index.html` directly in a browser, or serve the folder with any static server:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.
