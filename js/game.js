/**
 * Core game loop, state management, and physics update.
 */
class Game {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new Renderer(this.canvas);
    this.input = new InputHandler();

    this.ui = {
      hud: document.getElementById("hud"),
      score: document.getElementById("hud-score"),
      lap: document.getElementById("hud-lap"),
      time: document.getElementById("hud-time"),
      menuOverlay: document.getElementById("overlay-menu"),
      pauseOverlay: document.getElementById("overlay-pause"),
      gameoverOverlay: document.getElementById("overlay-gameover"),
      gameoverTitle: document.getElementById("gameover-title"),
      gameoverSummary: document.getElementById("gameover-summary"),
      btnStart: document.getElementById("btn-start"),
      btnPause: document.getElementById("btn-pause"),
      btnResume: document.getElementById("btn-resume"),
      btnRestartPause: document.getElementById("btn-restart-pause"),
      btnRestart: document.getElementById("btn-restart"),
    };

    this.state = this.createInitialState();
    this.lastTimestamp = 0;
    this.rafId = null;

    this._bindEvents();
    this._syncUI();
  }

  createInitialState() {
    return {
      mode: CONFIG.STATES.MENU,
      score: 0,
      lap: 1,
      elapsedTime: 0,
      player: {
        x: CONFIG.WIDTH / 2,
        y: CONFIG.HEIGHT / 2,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        radius: CONFIG.PLAYER.RADIUS,
      },
    };
  }

  _bindEvents() {
    this.input.attach();
    this.input.on("pause", () => this.togglePause());
    this.input.on("restart", () => {
      if (this.state.mode !== CONFIG.STATES.MENU) {
        this.start();
      }
    });

    window.addEventListener("resize", () => this.renderer.resize());

    this.ui.btnStart.addEventListener("click", () => this.start());
    this.ui.btnPause.addEventListener("click", () => this.togglePause());
    this.ui.btnResume.addEventListener("click", () => this.togglePause());
    this.ui.btnRestartPause.addEventListener("click", () => this.start());
    this.ui.btnRestart.addEventListener("click", () => this.start());
  }

  init() {
    this.lastTimestamp = performance.now();
    this.renderer.render(this.state);
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  start() {
    this.state = this.createInitialState();
    this.state.mode = CONFIG.STATES.PLAYING;
    this._syncUI();
  }

  togglePause() {
    if (this.state.mode === CONFIG.STATES.PLAYING) {
      this.state.mode = CONFIG.STATES.PAUSED;
    } else if (this.state.mode === CONFIG.STATES.PAUSED) {
      this.state.mode = CONFIG.STATES.PLAYING;
    }
    this._syncUI();
  }

  endGame(title = "FINISH!") {
    this.state.mode = CONFIG.STATES.GAMEOVER;
    this.ui.gameoverTitle.textContent = title;
    this.ui.gameoverSummary.textContent = `Score: ${this.state.score} · Time: ${this._formatTime(this.state.elapsedTime)}`;
    this._syncUI();
  }

  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTimestamp) / 1000, CONFIG.MAX_DT);
    this.lastTimestamp = timestamp;

    if (this.state.mode === CONFIG.STATES.PLAYING) {
      this.update(dt);
    }

    this.renderer.render(this.state);
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  update(dt) {
    this.state.elapsedTime += dt;

    const p = this.state.player;
    const move = this.input.getMovementVector();

    // Apply acceleration
    p.vx += move.x * CONFIG.PLAYER.ACCEL * dt;
    p.vy += move.y * CONFIG.PLAYER.ACCEL * dt;

    // Apply icy low-friction drag
    const dragFactor = Math.pow(CONFIG.PLAYER.ICE_DRAG, dt * 60);
    p.vx *= dragFactor;
    p.vy *= dragFactor;

    // Clamp max speed
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > CONFIG.PLAYER.MAX_SPEED) {
      const scale = CONFIG.PLAYER.MAX_SPEED / speed;
      p.vx *= scale;
      p.vy *= scale;
    }

    // Integrate position
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Rotate craft smoothly toward movement direction
    if (speed > 8) {
      p.angle = Math.atan2(p.vy, p.vx);
    }

    // Keep player inside arena bounds with soft bounce
    const pad = 42 + p.radius;
    if (p.x < pad) {
      p.x = pad;
      p.vx *= -0.45;
    } else if (p.x > CONFIG.WIDTH - pad) {
      p.x = CONFIG.WIDTH - pad;
      p.vx *= -0.45;
    }

    if (p.y < pad) {
      p.y = pad;
      p.vy *= -0.45;
    } else if (p.y > CONFIG.HEIGHT - pad) {
      p.y = CONFIG.HEIGHT - pad;
      p.vy *= -0.45;
    }

    this._updateHUD();
  }

  _updateHUD() {
    this.ui.score.textContent = String(this.state.score);
    this.ui.lap.textContent = `${this.state.lap} / ${CONFIG.TOTAL_LAPS}`;
    this.ui.time.textContent = this._formatTime(this.state.elapsedTime);
  }

  _syncUI() {
    const mode = this.state.mode;
    this.ui.hud.classList.toggle("hidden", mode === CONFIG.STATES.MENU);
    this.ui.menuOverlay.classList.toggle("hidden", mode !== CONFIG.STATES.MENU);
    this.ui.pauseOverlay.classList.toggle("hidden", mode !== CONFIG.STATES.PAUSED);
    this.ui.gameoverOverlay.classList.toggle("hidden", mode !== CONFIG.STATES.GAMEOVER);
    this._updateHUD();
  }

  _formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const tenths = Math.floor((seconds * 10) % 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }
}
