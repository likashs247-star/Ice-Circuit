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
      completeOverlay: document.getElementById("overlay-complete"),
      completeSummary: document.getElementById("complete-summary"),
      gameoverOverlay: document.getElementById("overlay-gameover"),
      gameoverTitle: document.getElementById("gameover-title"),
      gameoverSummary: document.getElementById("gameover-summary"),
      btnStart: document.getElementById("btn-start"),
      btnPause: document.getElementById("btn-pause"),
      btnResume: document.getElementById("btn-resume"),
      btnRestartPause: document.getElementById("btn-restart-pause"),
      btnNext: document.getElementById("btn-next"),
      btnMenuComplete: document.getElementById("btn-menu-complete"),
      btnRestart: document.getElementById("btn-restart"),
      btnMenuGameover: document.getElementById("btn-menu-gameover"),
    };

    this.state = this.createInitialState();
    this.lastTimestamp = 0;
    this.rafId = null;

    this._bindEvents();
    this._syncUI();
  }

  createInitialState() {
    const { CENTER_X, CENTER_Y, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    const startY = CENTER_Y + (OUTER_RADIUS + INNER_RADIUS) / 2;

    return {
      mode: CONFIG.STATES.MENU,
      score: 0,
      lap: 1,
      checkpointPassed: false,
      elapsedTime: 0,
      currentSurface: CONFIG.SURFACES.NORMAL,
      skidMarks: [],
      sprayParticles: [],
      player: {
        x: CENTER_X - 28,
        y: startY,
        vx: 0,
        vy: 0,
        angle: 0,
        steerAngle: 0,
        isDrifting: false,
        radius: CONFIG.PLAYER.RADIUS,
      },
    };
  }

  _bindEvents() {
    this.input.attach();
    this.input.on("pause", () => this.togglePause());
    this.input.on("restart", () => {
      if (this.state.mode !== CONFIG.STATES.MENU) {
        this.restart();
      }
    });

    window.addEventListener("resize", () => this.renderer.resize());

    this.ui.btnStart.addEventListener("click", () => this.start());
    this.ui.btnPause.addEventListener("click", () => this.togglePause());
    this.ui.btnResume.addEventListener("click", () => this.togglePause());
    this.ui.btnRestartPause.addEventListener("click", () => this.restart());
    this.ui.btnNext.addEventListener("click", () => this.restart());
    this.ui.btnMenuComplete.addEventListener("click", () => this.goToMenu());
    this.ui.btnRestart.addEventListener("click", () => this.restart());
    this.ui.btnMenuGameover.addEventListener("click", () => this.goToMenu());
  }

  init() {
    this.lastTimestamp = performance.now();
    this.renderer.render(this.state);
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  goToMenu() {
    this.state = this.createInitialState();
    this._syncUI();
  }

  start() {
    this.state = this.createInitialState();
    this.state.mode = CONFIG.STATES.PLAYING;
    this._syncUI();
  }

  restart() {
    this.start();
  }

  togglePause() {
    if (this.state.mode === CONFIG.STATES.PLAYING) {
      this.state.mode = CONFIG.STATES.PAUSED;
    } else if (this.state.mode === CONFIG.STATES.PAUSED) {
      this.state.mode = CONFIG.STATES.PLAYING;
    }
    this._syncUI();
  }

  completeLevel() {
    this.state.mode = CONFIG.STATES.LEVEL_COMPLETE;
    this.ui.completeSummary.textContent = `Score: ${this.state.score} · Time: ${this._formatTime(this.state.elapsedTime)}`;
    this._syncUI();
  }

  endGame(title = "GAME OVER") {
    this.state.mode = CONFIG.STATES.GAMEOVER;
    this.ui.gameoverTitle.textContent = title;
    this.ui.gameoverSummary.textContent = `Lap: ${this.state.lap} / ${CONFIG.TOTAL_LAPS} · Score: ${this.state.score}`;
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
    const steerInput = move.x; // -1 left, +1 right
    const throttleInput = -move.y; // +1 forward (W/Up), -1 reverse/brake (S/Down)

    // Smooth visual front-wheel steering angle
    const targetSteer = steerInput * 0.42;
    p.steerAngle += (targetSteer - p.steerAngle) * Math.min(1, dt * 12);

    // Heading unit vector and right-hand normal
    const fx = Math.cos(p.angle);
    const fy = Math.sin(p.angle);
    const rx = -fy;
    const ry = fx;

    // Determine the ice surface beneath the car
    const surface = this._getSurfaceAt(p.x, p.y);
    this.state.currentSurface = surface;

    // Decompose current velocity into forward and lateral (drift) components
    let forwardSpeed = p.vx * fx + p.vy * fy;
    let lateralSpeed = p.vx * rx + p.vy * ry;
    const traction = surface.traction;

    // Turning: reduced authority when sliding sideways (icy understeer),
    // boosted tail rotation when initiating a handbrake drift (Space).
    const handbrake = this.input.isDrifting();
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 90);
    const slipRatio = Math.min(1, Math.abs(lateralSpeed) / 180);
    const gripTurnFactor = traction + (1 - traction) * (1 - slipRatio * 0.65);
    const driftTurnBoost = handbrake ? CONFIG.PLAYER.DRIFT_TURN_BOOST : 1;
    const steerDir = forwardSpeed >= -5 ? 1 : -1;
    p.angle +=
      steerInput *
      CONFIG.PLAYER.TURN_RATE *
      (0.25 + 0.75 * speedFactor) *
      gripTurnFactor *
      driftTurnBoost *
      steerDir *
      dt;

    // Acceleration: slight wheelspin loss from low speed on ice
    if (throttleInput > 0) {
      const wheelspinFactor = 0.65 + 0.35 * Math.min(1, Math.abs(forwardSpeed) / 120);
      forwardSpeed += CONFIG.PLAYER.ACCEL * traction * wheelspinFactor * throttleInput * dt;
    } else if (throttleInput < 0) {
      // Braking vs. reversing: ice extends stopping distance
      if (forwardSpeed > 10) {
        forwardSpeed += CONFIG.PLAYER.BRAKE_FORCE * traction * throttleInput * dt;
      } else {
        forwardSpeed += CONFIG.PLAYER.REVERSE_ACCEL * traction * throttleInput * dt;
      }
    }

    // Apply surface-dependent forward drag and momentum-based lateral sliding
    const baseForwardDrag = handbrake ? Math.min(surface.forwardDrag, 0.978) : surface.forwardDrag;
    const forwardDrag = Math.pow(baseForwardDrag, dt * 60);
    const targetLatGrip = handbrake ? Math.max(surface.lateralGrip, CONFIG.PLAYER.DRIFT_LATERAL_GRIP) : surface.lateralGrip;
    const lateralGrip = Math.pow(targetLatGrip, dt * 60);
    forwardSpeed *= forwardDrag;
    lateralSpeed *= lateralGrip;

    // Clamp forward / reverse speeds
    forwardSpeed = Math.max(-CONFIG.PLAYER.MAX_REVERSE, Math.min(CONFIG.PLAYER.MAX_SPEED, forwardSpeed));

    // Recombine velocity using the updated heading
    const nfx = Math.cos(p.angle);
    const nfy = Math.sin(p.angle);
    const nrx = -nfy;
    const nry = nfx;
    p.vx = nfx * forwardSpeed + nrx * lateralSpeed;
    p.vy = nfy * forwardSpeed + nry * lateralSpeed;

    // Integrate position
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Track drifting state and emit skid marks + ice spray
    p.isDrifting = Math.abs(lateralSpeed) > CONFIG.PLAYER.SLIP_MARK_THRESHOLD;
    if (p.isDrifting) {
      const rearOffset = -CONFIG.PLAYER.LENGTH * 0.35;
      const trackHalfW = CONFIG.PLAYER.WIDTH * 0.42;
      for (const side of [-1, 1]) {
        const wx = p.x + nfx * rearOffset + nrx * (side * trackHalfW);
        const wy = p.y + nfy * rearOffset + nry * (side * trackHalfW);
        this.state.skidMarks.push({ x: wx, y: wy, life: 1 });
        this.state.sprayParticles.push({
          x: wx,
          y: wy,
          vx: -p.vx * 0.25 + (Math.random() - 0.5) * 40,
          vy: -p.vy * 0.25 + (Math.random() - 0.5) * 40,
          r: 2 + Math.random() * 2.5,
          life: 1,
        });
      }
      if (this.state.skidMarks.length > 160) {
        this.state.skidMarks.splice(0, this.state.skidMarks.length - 160);
      }
      if (this.state.sprayParticles.length > 90) {
        this.state.sprayParticles.splice(0, this.state.sprayParticles.length - 90);
      }
    }

    // Fade existing skid marks and spray particles
    for (let i = this.state.skidMarks.length - 1; i >= 0; i--) {
      this.state.skidMarks[i].life -= dt * 0.55;
      if (this.state.skidMarks[i].life <= 0) {
        this.state.skidMarks.splice(i, 1);
      }
    }
    for (let i = this.state.sprayParticles.length - 1; i >= 0; i--) {
      const sp = this.state.sprayParticles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt * 2.4;
      if (sp.life <= 0) {
        this.state.sprayParticles.splice(i, 1);
      }
    }

    // Keep player inside the ice circuit corridor (between inner & outer barriers)
    const prevX = p.x - p.vx * dt;
    this._constrainToTrack(p);

    // Track lap progression (top checkpoint -> bottom start/finish line)
    const { CENTER_X: cx, CENTER_Y: cy } = CONFIG.TRACK;
    if (p.y < cy - 20 && Math.abs(p.x - cx) < 60) {
      this.state.checkpointPassed = true;
    } else if (
      this.state.checkpointPassed &&
      p.y > cy + 20 &&
      prevX < cx &&
      p.x >= cx
    ) {
      this.state.checkpointPassed = false;
      this.state.score += 100;
      if (this.state.lap >= CONFIG.TOTAL_LAPS) {
        this.completeLevel();
        return;
      }
      this.state.lap += 1;
    }

    // Trigger Game Over if time limit expires
    if (this.state.elapsedTime >= CONFIG.TIME_LIMIT) {
      this.endGame("TIME'S UP!");
      return;
    }

    this._updateHUD();
  }

  _getSurfaceAt(x, y) {
    const { CENTER_X: cx, CENTER_Y: cy, HALF_STRAIGHT: hs } = CONFIG.TRACK;
    // Left and right curved corners -> slippery ice
    if (x > cx + hs || x < cx - hs) {
      return CONFIG.SURFACES.SLIPPERY;
    }
    // Top straightaway -> rough ice
    if (y < cy && x >= cx - hs + 20 && x <= cx + hs - 20) {
      return CONFIG.SURFACES.ROUGH;
    }
    return CONFIG.SURFACES.NORMAL;
  }

  _constrainToTrack(p) {
    const { CENTER_X: cx, CENTER_Y: cy, HALF_STRAIGHT: hs, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    // Closest point on the stadium center spine
    const spineX = Math.max(cx - hs, Math.min(cx + hs, p.x));
    const dx = p.x - spineX;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const nx = dx / dist;
    const ny = dy / dist;

    const minDist = INNER_RADIUS + p.radius;
    const maxDist = OUTER_RADIUS - p.radius;

    if (dist > maxDist) {
      p.x = spineX + nx * maxDist;
      p.y = cy + ny * maxDist;
      const vn = p.vx * nx + p.vy * ny;
      if (vn > 0) {
        p.vx -= 1.45 * vn * nx;
        p.vy -= 1.45 * vn * ny;
      }
    } else if (dist < minDist) {
      p.x = spineX + nx * minDist;
      p.y = cy + ny * minDist;
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= 1.45 * vn * nx;
        p.vy -= 1.45 * vn * ny;
      }
    }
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
    this.ui.completeOverlay.classList.toggle("hidden", mode !== CONFIG.STATES.LEVEL_COMPLETE);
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
