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
│   ├── config.js       # Canvas dimensions, grid settings, states, and palette
│   ├── input.js        # Keyboard input handler (Arrows/WASD, R, P/Esc)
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

## Running Locally

Open `index.html` directly in a browser, or serve the folder with any static server:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.
