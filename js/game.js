/**
 * Core game loop, state management, and physics update.
 */
class Game {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new Renderer(this.canvas);
    this.input = new InputHandler();
    this.audio = new AudioManager();

    this.ui = {
      hud: document.getElementById("hud"),
      score: document.getElementById("hud-score"),
      lap: document.getElementById("hud-lap"),
      time: document.getElementById("hud-time"),
      timeLabel: document.getElementById("hud-time").previousElementSibling,
      surface: document.getElementById("hud-surface"),
      gripFill: document.getElementById("hud-grip-fill"),
      menuOverlay: document.getElementById("overlay-menu"),
      pauseOverlay: document.getElementById("overlay-pause"),
      completeOverlay: document.getElementById("overlay-complete"),
      completeSummary: document.getElementById("complete-summary"),
      gameoverOverlay: document.getElementById("overlay-gameover"),
      gameoverTitle: document.getElementById("gameover-title"),
      gameoverSummary: document.getElementById("gameover-summary"),
      btnStart: document.getElementById("btn-start"),
      btnChallenge: document.getElementById("btn-challenge"),
      btnPractice: document.getElementById("btn-practice"),
      btnPause: document.getElementById("btn-pause"),
      btnRestartHud: document.getElementById("btn-restart-hud"),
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
      isPractice: false,
      score: 0,
      lap: 1,
      completedLaps: 0,
      nextCheckpoint: 0,
      progress: 0,
      elapsedTime: 0,
      cleanDriveTimer: 0,
      currentSurface: CONFIG.SURFACES.NORMAL,
      skidMarks: [],
      sprayParticles: [],
      hitParticles: [],
      shakeTimer: 0,
      movingObstacles: (CONFIG.MOVING_OBSTACLES || []).map((o) => ({ ...o })),
      player: {
        x: CENTER_X - 28,
        y: startY,
        vx: 0,
        vy: 0,
        angle: 0,
        steerAngle: 0,
        isDrifting: false,
        currentGrip: CONFIG.SURFACES.NORMAL.traction,
        hitFlash: 0,
        slowTimer: 0,
        penaltyCooldown: 0,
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

    this.ui.btnStart.addEventListener("click", () => this.start(false, "training"));
    this.ui.btnChallenge.addEventListener("click", () => this.start(false, "challenge"));
    this.ui.btnPractice.addEventListener("click", () => this.start(true, "training"));
    this.ui.btnPause.addEventListener("click", () => this.togglePause());
    this.ui.btnRestartHud.addEventListener("click", () => this.restart());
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

  start(isPractice = false, presetKey = "training") {
    this.audio.unlock();
    this._applyTrackPreset(presetKey);
    this.state = this.createInitialState();
    this.state.mode = CONFIG.STATES.PLAYING;
    this.state.isPractice = isPractice;
    this.state.trackPreset = presetKey;
    this._syncUI();
  }

  _applyTrackPreset(presetKey) {
    const preset = CONFIG.TRACK_PRESETS[presetKey] || CONFIG.TRACK_PRESETS.training;
    CONFIG.TRACK.HALF_STRAIGHT = preset.HALF_STRAIGHT;
    CONFIG.TRACK.OUTER_RADIUS = preset.OUTER_RADIUS;
    CONFIG.TRACK.INNER_RADIUS = preset.INNER_RADIUS;
    CONFIG.CHECKPOINTS = preset.CHECKPOINTS;
    CONFIG.OBSTACLES = preset.OBSTACLES;
    CONFIG.MOVING_OBSTACLES = preset.MOVING_OBSTACLES || [];
  }

  restart() {
    this.start(this.state.isPractice, this.state.trackPreset || "training");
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

    const p = this.state.player;
    this.audio.update(
      Math.hypot(p.vx, p.vy),
      p.isDrifting,
      this.state.mode === CONFIG.STATES.PLAYING
    );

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
    p.currentGrip = Math.max(0.08, Math.min(1, traction * (1 - slipRatio * 0.45) * (handbrake ? 0.6 : 1)));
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

    // Clamp forward / reverse speeds (reduced temporarily after a collision)
    const maxSpeed = p.slowTimer > 0 ? CONFIG.PLAYER.MAX_SPEED * 0.55 : CONFIG.PLAYER.MAX_SPEED;
    forwardSpeed = Math.max(-CONFIG.PLAYER.MAX_REVERSE, Math.min(maxSpeed, forwardSpeed));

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

    // Update moving obstacles before collision resolution
    this._updateMovingObstacles(dt);

    // Keep player sprite inside the ice circuit corridor and bounce off obstacles
    const prevX = p.x - p.vx * dt;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
    if (p.penaltyCooldown > 0) p.penaltyCooldown = Math.max(0, p.penaltyCooldown - dt);
    if (this.state.shakeTimer > 0) {
      this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
    }
    for (let i = this.state.hitParticles.length - 1; i >= 0; i--) {
      const hp = this.state.hitParticles[i];
      hp.x += hp.vx * dt;
      hp.y += hp.vy * dt;
      hp.life -= dt * 2.8;
      if (hp.life <= 0) {
        this.state.hitParticles.splice(i, 1);
      }
    }
    this._constrainToTrack(p);
    this._resolveObstacleCollisions(p);

    // Award bonus points for maintaining controlled driving (steady speed, no collisions)
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 90 && p.hitFlash === 0) {
      this.state.cleanDriveTimer += dt;
      if (this.state.cleanDriveTimer >= 1.0) {
        this.state.cleanDriveTimer -= 1.0;
        this.state.score += 10;
      }
    } else {
      this.state.cleanDriveTimer = 0;
    }

    // Track ordered checkpoints, completed laps, and overall progress
    this._updateCheckpointsAndLaps(p, prevX);

    // Trigger Game Over if time limit expires in Level 2 (Challenge Circuit)
    if (
      !this.state.isPractice &&
      this.state.trackPreset === "challenge" &&
      this.state.elapsedTime >= CONFIG.TIME_LIMIT
    ) {
      this.endGame("TIME'S UP!");
      return;
    }

    this._updateHUD();
  }

  _updateCheckpointsAndLaps(p, prevX) {
    const cps = CONFIG.CHECKPOINTS;
    const totalGates = cps.length + 1; // checkpoints + start/finish line

    if (this.state.nextCheckpoint < cps.length) {
      const cp = cps[this.state.nextCheckpoint];
      if (
        Math.abs(p.x - cp.x) <= cp.w / 2 + p.radius &&
        Math.abs(p.y - cp.y) <= cp.h / 2 + p.radius
      ) {
        this.state.nextCheckpoint += 1;
        this.state.score += 25;
      }
    } else {
      // All checkpoints passed -> check start/finish line crossing
      const { CENTER_X: cx, CENTER_Y: cy } = CONFIG.TRACK;
      if (p.y > cy + 20 && prevX < cx && p.x >= cx) {
        this.state.nextCheckpoint = 0;
        this.state.completedLaps += 1;
        this.state.score += 100;

        if (!this.state.isPractice && this.state.completedLaps >= CONFIG.TOTAL_LAPS) {
          this.state.progress = 100;
          this.completeLevel();
          return;
        }
        this.state.lap += 1;
      }
    }

    // Overall progress percentage (0 - 100)
    const lapFraction = this.state.nextCheckpoint / totalGates;
    const totalProgress = ((this.state.completedLaps + lapFraction) / CONFIG.TOTAL_LAPS) * 100;
    this.state.progress = Math.min(100, Math.round(totalProgress));
  }

  _getSurfaceAt(x, y) {
    // Check black-ice patches first for sudden traction drops
    for (const patch of CONFIG.BLACK_ICE_PATCHES) {
      const dx = x - patch.x;
      const dy = y - patch.y;
      const cos = Math.cos(-patch.angle);
      const sin = Math.sin(-patch.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if ((lx * lx) / (patch.rx * patch.rx) + (ly * ly) / (patch.ry * patch.ry) <= 1) {
        return CONFIG.SURFACES.BLACK_ICE;
      }
    }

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

  /**
   * Returns the four rotated corner points of the car sprite's bounding box.
   */
  _getCarCorners(p) {
    const halfL = CONFIG.PLAYER.LENGTH / 2;
    const halfW = CONFIG.PLAYER.WIDTH / 2;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    return [
      { x: p.x + cos * halfL - sin * halfW, y: p.y + sin * halfL + cos * halfW },
      { x: p.x + cos * halfL + sin * halfW, y: p.y + sin * halfL - cos * halfW },
      { x: p.x - cos * halfL - sin * halfW, y: p.y - sin * halfL + cos * halfW },
      { x: p.x - cos * halfL + sin * halfW, y: p.y - sin * halfL - cos * halfW },
    ];
  }

  _updateMovingObstacles(dt) {
    const t = this.state.elapsedTime;
    for (const obs of this.state.movingObstacles) {
      if (obs.pattern === "orbit") {
        const angle = obs.phase + t * obs.speed;
        obs.x = obs.cx + Math.cos(angle) * obs.orbitR;
        obs.y = obs.cy + Math.sin(angle) * obs.orbitR;
      } else if (obs.pattern === "wave") {
        obs.x = obs.baseX + Math.sin(t * obs.speed + obs.phase) * obs.ampX;
        obs.y = obs.baseY + Math.cos(t * obs.speed * 1.4 + obs.phase) * obs.ampY;
      } else if (obs.axis === "y") {
        obs.y += obs.speed * obs.dir * dt;
        if (obs.y >= obs.max) {
          obs.y = obs.max;
          obs.dir = -1;
        } else if (obs.y <= obs.min) {
          obs.y = obs.min;
          obs.dir = 1;
        }
      } else {
        obs.x += obs.speed * obs.dir * dt;
        if (obs.x >= obs.max) {
          obs.x = obs.max;
          obs.dir = -1;
        } else if (obs.x <= obs.min) {
          obs.x = obs.min;
          obs.dir = 1;
        }
      }
    }
  }

  _applyCollisionPenalty(p, points, slowDuration) {
    p.hitFlash = 1;
    p.slowTimer = Math.max(p.slowTimer, slowDuration);
    this.state.shakeTimer = Math.max(this.state.shakeTimer, 0.16);
    if (p.penaltyCooldown <= 0) {
      this.state.score = Math.max(0, this.state.score - points);
      p.penaltyCooldown = 0.65;
      this.audio.playCollision(points >= 15 ? 1.2 : 0.85);
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 90;
        this.state.hitParticles.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2 + Math.random() * 2.5,
          life: 1,
        });
      }
    }
  }

  _resolveObstacleCollisions(p) {
    const halfL = CONFIG.PLAYER.LENGTH / 2;
    const halfW = CONFIG.PLAYER.WIDTH / 2;
    const cos = Math.cos(-p.angle);
    const sin = Math.sin(-p.angle);
    const allObstacles = CONFIG.OBSTACLES.concat(this.state.movingObstacles || []);

    for (const obs of allObstacles) {
      // Transform obstacle center into the car sprite's local coordinate space
      const dx = obs.x - p.x;
      const dy = obs.y - p.y;
      const localX = dx * cos - dy * sin;
      const localY = dx * sin + dy * cos;

      // Closest point on the car's axis-aligned sprite box
      const clampedX = Math.max(-halfL, Math.min(halfL, localX));
      const clampedY = Math.max(-halfW, Math.min(halfW, localY));
      const distX = localX - clampedX;
      const distY = localY - clampedY;
      const distSq = distX * distX + distY * distY;

      if (distSq < obs.r * obs.r) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const overlap = obs.r - dist;
        // Normal from obstacle to car in local space, then rotated back to world space
        const lnx = -distX / dist;
        const lny = -distY / dist;
        const wcos = Math.cos(p.angle);
        const wsin = Math.sin(p.angle);
        const nx = lnx * wcos - lny * wsin;
        const ny = lnx * wsin + lny * wcos;

        p.x += nx * overlap;
        p.y += ny * overlap;

        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= 1.55 * vn * nx;
          p.vy -= 1.55 * vn * ny;
          this._applyCollisionPenalty(p, 15, 0.9);
        }
      }
    }
  }

  _constrainToTrack(p) {
    const { CENTER_X: cx, CENTER_Y: cy, HALF_STRAIGHT: hs, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    const corners = this._getCarCorners(p);

    for (const c of corners) {
      const spineX = Math.max(cx - hs, Math.min(cx + hs, c.x));
      const dx = c.x - spineX;
      const dy = c.y - cy;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const nx = dx / dist;
      const ny = dy / dist;

      if (dist > OUTER_RADIUS) {
        const push = dist - OUTER_RADIUS;
        p.x -= nx * push;
        p.y -= ny * push;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= 1.4 * vn * nx;
          p.vy -= 1.4 * vn * ny;
          this._applyCollisionPenalty(p, 10, 0.6);
        }
      } else if (dist < INNER_RADIUS) {
        const push = INNER_RADIUS - dist;
        p.x += nx * push;
        p.y += ny * push;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= 1.4 * vn * nx;
          p.vy -= 1.4 * vn * ny;
          this._applyCollisionPenalty(p, 10, 0.6);
        }
      }
    }
  }

  _updateHUD() {
    this.ui.score.textContent = String(this.state.score);
    this.ui.lap.textContent = this.state.isPractice
      ? `FREE (${this.state.lap})`
      : `${this.state.lap} / ${CONFIG.TOTAL_LAPS}`;

    if (this.state.trackPreset === "challenge" && !this.state.isPractice) {
      // Level 2 (Challenge): display remaining countdown time
      const remaining = Math.max(0, CONFIG.TIME_LIMIT - this.state.elapsedTime);
      this.ui.timeLabel.textContent = "TIME LEFT";
      this.ui.time.textContent = this._formatTime(remaining);
      this.ui.time.classList.toggle("time-warning", remaining <= 10);
    } else {
      // Level 1 (Training / Practice): display elapsed time
      this.ui.timeLabel.textContent = "TIME";
      this.ui.time.textContent = this._formatTime(this.state.elapsedTime);
      this.ui.time.classList.remove("time-warning");
    }

    const surface = this.state.currentSurface || CONFIG.SURFACES.NORMAL;
    this.ui.surface.textContent = surface.label;
    this.ui.surface.className = `hud-value surface-${surface.id}`;

    // Update live traction / grip indicator bar
    const gripPct = Math.round((this.state.player.currentGrip ?? surface.traction) * 100);
    this.ui.gripFill.style.width = `${gripPct}%`;
    this.ui.gripFill.style.backgroundColor =
      gripPct >= 70 ? "#52e09b" : gripPct >= 40 ? "#ffd166" : "#ff6b6b";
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
