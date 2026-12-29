/**
 * Ice Circuit — Core Game Controller
 * Phase 11: Level 1 (Basic Ice Racing) — wide beginner circuit with NO timer,
 * checkpoint-based lap tracking, gentle interactive control tips, and completion screen.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Game = class Game {
  constructor(canvas, onStateChange) {
    this.cfg = window.IceCircuit.Config;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onStateChange = onStateChange || (() => {});

    this.state = this.cfg.STATES.MENU;
    this.levelId = 1;
    this.levelDef = this.cfg.LEVELS[this.levelId];
    this.input = null;

    // Logical viewport size & current backing scale
    this.dpr = 1;
    this.renderWidth = this.cfg.CANVAS_WIDTH;
    this.renderHeight = this.cfg.CANVAS_HEIGHT;

    // Initialize the racing track for Level 1 & spawn car on start/finish grid
    this.track = new window.IceCircuit.Track(this.levelDef);
    this.obstacles = new window.IceCircuit.ObstacleManager();
    this.obstacles.loadForTrack(this.track, this.levelDef.obstacles || []);
    const start = this.track.getStartTransform();
    this.car = new window.IceCircuit.Car(start.x, start.y, start.angle);

    // Lap progression & optional countdown timer (Level 1 = no timer, Level 2 = 75s)
    this.lap = 1;
    this.targetLaps = this.levelDef.targetLaps;
    this.timeRemaining = this.levelDef.timeLimit || 0;
    this.raceTime = 0;
    this.score = 0;
    this.tcsEnabled = true; // Phase 18 — Advanced Traction Control Assist
    this.nextCheckpoint = 0;
    this._passedAllCheckpoints = false;
    this._wasAtStartLine = true;
    this._lapBannerTimer = 0;

    // Gentle guided learning progress (tracks which basic controls player tried)
    this.tips = {
      accelerated: false,
      steered: false,
      braked: false
    };

    // Gentle snowfall drifting over the winter circuit
    this._snowflakes = this._createSnowflakes(this.cfg.BACKGROUND.SNOW_COUNT);

    // Celebratory finish-line confetti burst & obstacle/checkpoint FX
    this._confetti = [];
    this._impactSparks = [];
    this._shakeTimer = 0;
    this._hitCooldown = 0;
    this._hitFlashTimer = 0;
    this._slowdownPopTimer = 0;
    this._cpPopTimer = 0;
    this._cpPopText = "";
    this._cpPopPos = { x: 0, y: 0 };
    this._lastHitPos = { x: 0, y: 0 };

    // Run stats shown on the winning message overlay
    this.topSpeedKmh = 0;
    this.driftCount = 0;
    this.obstacleHits = 0;
    this._wasDrifting = false;

    this._lastReportedSpeed = -1;
    this._lastReportedLap = -1;
    this._lastReportedScore = -1;
    this._lastReportedSec = -1;
    this._saveKey = "ice_circuit_saved_progress_v1";
    this._lastSavedCheckpoint = null;
    this._rafId = null;
    this._lastTime = 0;
    this._elapsed = 0;
    this._loop = this._loop.bind(this);

    this.resize();
  }

  setInput(inputHandler) {
    this.input = inputHandler;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.round(rect.width));
    const cssHeight = Math.max(1, Math.round(rect.height));

    this.dpr = Math.min(window.devicePixelRatio || 1, this.cfg.MAX_DPR);
    this.renderWidth = Math.round(cssWidth * this.dpr);
    this.renderHeight = Math.round(cssHeight * this.dpr);

    if (this.canvas.width !== this.renderWidth || this.canvas.height !== this.renderHeight) {
      this.canvas.width = this.renderWidth;
      this.canvas.height = this.renderHeight;
    }
  }

  startLoop() {
    if (this._rafId !== null) return;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
    this._notify();
  }

  stopLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  startGame(levelId, clearSave = true) {
    if (levelId && this.cfg.LEVELS[levelId]) {
      this.levelId = levelId;
      this.levelDef = this.cfg.LEVELS[levelId];
      this.track.loadLevel(this.levelDef);
      this.obstacles.loadForTrack(this.track, this.levelDef.obstacles || []);
    }
    if (clearSave) {
      this.clearSavedProgress();
    }
    this.resetCar(true);
    this.state = this.cfg.STATES.PLAYING;
    this._notify();
  }

  /**
   * Loads the player's saved checkpoint progress from localStorage, if present.
   */
  getSavedProgress() {
    try {
      const raw = window.localStorage.getItem(this._saveKey);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !this.cfg.LEVELS[data.levelId]) return null;
      return data;
    } catch {
      return null;
    }
  }

  saveProgress(checkpointIndex) {
    const cp = this.track.checkpoints[checkpointIndex];
    if (!cp) return;

    this._lastSavedCheckpoint = {
      x: cp.x,
      y: cp.y,
      angle: cp.angle,
      checkpointNumber: checkpointIndex + 1
    };

    const payload = {
      levelId: this.levelId,
      lap: this.lap,
      nextCheckpoint: this.nextCheckpoint,
      passedAllCheckpoints: this._passedAllCheckpoints,
      timeRemaining: this.timeRemaining,
      raceTime: this.raceTime,
      score: this.score,
      carX: cp.x,
      carY: cp.y,
      carAngle: cp.angle,
      checkpointNumber: checkpointIndex + 1,
      topSpeedKmh: this.topSpeedKmh,
      driftCount: this.driftCount,
      obstacleHits: this.obstacleHits,
      savedAt: Date.now()
    };

    try {
      window.localStorage.setItem(this._saveKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  clearSavedProgress() {
    this._lastSavedCheckpoint = null;
    try {
      window.localStorage.removeItem(this._saveKey);
    } catch {
      // Ignore storage errors gracefully
    }
  }

  /**
   * Resumes a run directly from the last saved checkpoint in localStorage.
   */
  resumeSavedProgress() {
    const saved = this.getSavedProgress();
    if (!saved) {
      this.startGame(1, true);
      return false;
    }

    this.levelId = saved.levelId;
    this.levelDef = this.cfg.LEVELS[this.levelId];
    this.track.loadLevel(this.levelDef);
    this.obstacles.loadForTrack(this.track, this.levelDef.obstacles || []);
    this.obstacles.reset();

    this.lap = Math.max(1, Math.min(this.levelDef.targetLaps, saved.lap || 1));
    this.targetLaps = this.levelDef.targetLaps;
    this.nextCheckpoint = saved.nextCheckpoint || 0;
    this._passedAllCheckpoints = !!saved.passedAllCheckpoints;
    this.timeRemaining = this.levelDef.noTimer
      ? 0
      : Math.max(5, saved.timeRemaining || this.levelDef.timeLimit || 0);
    this.raceTime = saved.raceTime || 0;
    this.score = saved.score || 0;
    this._wasAtStartLine = false;
    this.topSpeedKmh = saved.topSpeedKmh || 0;
    this.driftCount = saved.driftCount || 0;
    this.obstacleHits = saved.obstacleHits || 0;
    this._wasDrifting = false;
    this._lapBannerTimer = 1.4;
    this._cpPopTimer = 1.2;
    this._cpPopText = `RESUMED AT CP ${saved.checkpointNumber || this.nextCheckpoint}`;
    this._cpPopPos = { x: saved.carX, y: saved.carY };

    this._lastSavedCheckpoint = {
      x: saved.carX,
      y: saved.carY,
      angle: saved.carAngle,
      checkpointNumber: saved.checkpointNumber || this.nextCheckpoint
    };

    this.car.reset(saved.carX, saved.carY, saved.carAngle);
    this.state = this.cfg.STATES.PLAYING;
    this._notify();
    return true;
  }

  nextLevel() {
    const nextId = this.levelId + 1;
    if (this.cfg.LEVELS[nextId]) {
      this.startGame(nextId);
    } else {
      this.startGame(1);
    }
  }

  /**
   * Phase 18 — Toggle Advanced Traction Control (TCS) on/off.
   */
  toggleTCS() {
    this.tcsEnabled = !this.tcsEnabled;
    this._cpPopTimer = 0.95;
    this._cpPopText = this.tcsEnabled ? "TCS ON • STABLE GRIP" : "TCS OFF • PRO DRIFT +25%";
    this._cpPopPos = { x: this.car.x, y: this.car.y };
    this._notify();
  }

  _addScore(points) {
    const mult = !this.tcsEnabled && points > 0 ? this.cfg.TRACTION_CONTROL.PRO_SCORE_MULT : 1;
    this.score = Math.max(0, this.score + Math.round(points * mult));
  }

  togglePause() {
    if (this.state === this.cfg.STATES.PLAYING) {
      this.state = this.cfg.STATES.PAUSED;
      this.input?.clearControls();
      this._notify();
    } else if (this.state === this.cfg.STATES.PAUSED) {
      this.state = this.cfg.STATES.PLAYING;
      this._notify();
    }
  }

  returnToMenu() {
    this.state = this.cfg.STATES.MENU;
    this.input?.clearControls();
    this.resetCar(true);
    this._notify();
  }

  resetCar(resetRace = false) {
    // When resetting mid-race (R / Reset button), respawn at the last saved checkpoint if available
    if (!resetRace && this._lastSavedCheckpoint) {
      const cp = this._lastSavedCheckpoint;
      this.car.reset(cp.x, cp.y, cp.angle);
      this._cpPopTimer = 1.0;
      this._cpPopText = `RESPAWNED AT CP ${cp.checkpointNumber}`;
      this._cpPopPos = { x: cp.x, y: cp.y };
      this._notify();
      return;
    }

    const start = this.track.getStartTransform();
    this.car.reset(start.x, start.y, start.angle);

    if (resetRace) {
      this._lastSavedCheckpoint = null;
      this.lap = 1;
      this.targetLaps = this.levelDef.targetLaps;
      this.timeRemaining = this.levelDef.timeLimit || 0;
      this.nextCheckpoint = 0;
      this._passedAllCheckpoints = false;
      this._wasAtStartLine = true;
      this._lapBannerTimer = 0;
      this._confetti.length = 0;
      this._impactSparks.length = 0;
      this._shakeTimer = 0;
      this._hitCooldown = 0;
      this._hitFlashTimer = 0;
      this._slowdownPopTimer = 0;
      this._cpPopTimer = 0;
      this._cpPopText = "";
      this.obstacles.reset();
      this.raceTime = 0;
      this.score = 0;
      this.topSpeedKmh = 0;
      this.driftCount = 0;
      this.obstacleHits = 0;
      this._wasDrifting = false;
      this.tips.accelerated = false;
      this.tips.steered = false;
      this.tips.braked = false;
    }
    this._notify();
  }

  _notify() {
    const speedKmh = this.car.getSpeedKmh();
    const displaySec = this.levelDef.noTimer
      ? Math.floor(this.raceTime)
      : Math.ceil(this.timeRemaining);
    this._lastReportedSpeed = speedKmh;
    this._lastReportedLap = this.lap;
    this._lastReportedScore = this.score;
    this._lastReportedSec = displaySec;
    this.onStateChange({
      state: this.state,
      level: this.levelId,
      levelName: this.levelDef.name,
      isChampionship: !!this.levelDef.isChampionship,
      hasNextLevel: !!this.cfg.LEVELS[this.levelId + 1],
      savedProgress: this.getSavedProgress(),
      noTimer: !!this.levelDef.noTimer,
      timeRemaining: this.timeRemaining,
      raceTime: this.raceTime,
      score: this.score,
      tcsEnabled: this.tcsEnabled,
      lap: this.lap,
      targetLaps: this.targetLaps,
      speedKmh,
      topSpeedKmh: this.topSpeedKmh,
      driftCount: this.driftCount,
      obstacleHits: this.obstacleHits
    });
  }

  _createSnowflakes(count) {
    const flakes = [];
    for (let i = 0; i < count; i++) {
      const seed = ((i + 1) * 9301) % 49297;
      const r1 = seed / 49297;
      const r2 = ((seed * 7 + 1234) % 49297) / 49297;
      const r3 = ((seed * 13 + 5678) % 49297) / 49297;

      flakes.push({
        x: r1 * this.cfg.CANVAS_WIDTH,
        y: r2 * this.cfg.CANVAS_HEIGHT,
        radius: 1.2 + r3 * 2.4,
        speedX: -8 + r3 * 20,
        speedY: 16 + r1 * 24,
        alpha: 0.35 + r2 * 0.45,
        swayOffset: r1 * Math.PI * 2
      });
    }
    return flakes;
  }

  _loop(timestamp) {
    const dt = Math.min((timestamp - this._lastTime) / 1000, 0.05);
    this._lastTime = timestamp;

    this._update(dt);
    this._render();

    this._rafId = requestAnimationFrame(this._loop);
  }

  _update(dt) {
    if (this.state === this.cfg.STATES.PAUSED) return;

    this._elapsed += dt;
    this._updateSnow(dt);
    this._updateConfetti(dt);
    this._updateImpactSparks(dt);
    this.obstacles.update(dt, this._elapsed);
    this.track.updateSurfaces(this._elapsed);

    if (this._shakeTimer > 0) this._shakeTimer = Math.max(0, this._shakeTimer - dt);
    if (this._hitCooldown > 0) this._hitCooldown = Math.max(0, this._hitCooldown - dt);
    if (this._hitFlashTimer > 0) this._hitFlashTimer = Math.max(0, this._hitFlashTimer - dt);
    if (this._slowdownPopTimer > 0) this._slowdownPopTimer = Math.max(0, this._slowdownPopTimer - dt);
    if (this._cpPopTimer > 0) this._cpPopTimer = Math.max(0, this._cpPopTimer - dt);

    if (this._lapBannerTimer > 0) {
      this._lapBannerTimer = Math.max(0, this._lapBannerTimer - dt);
    }

    const isPlaying = this.state === this.cfg.STATES.PLAYING;
    const controls = isPlaying && this.input ? this.input.getControls() : null;
    const surface = this.track.getSurfaceAt(this.car.x, this.car.y);
    const speedScale = this.levelDef.speedScale || 1.0;
    this.car.update(dt, controls, isPlaying, surface, this.tcsEnabled, speedScale);

    if (isPlaying) {
      if (this.car.justTriggeredDriftBoost) {
        this._addScore(this.cfg.SCORING.DRIFT_BOOST);
      }

      // Check moving obstacle collisions & reduce player speed on impact
      const hit = this.obstacles.checkCollision(this.car.x, this.car.y, 15);
      if (hit) {
        // Push car cleanly outside obstacle
        this.car.x += hit.nx * (hit.overlap + 5);
        this.car.y += hit.ny * (hit.overlap + 5);

        if (this._hitCooldown <= 0) {
          this._hitCooldown = 0.65;
          this._shakeTimer = 0.24;
          this._hitFlashTimer = 0.22;
          this._slowdownPopTimer = 0.85;
          this._lastHitPos = { x: this.car.x, y: this.car.y };
          this.obstacleHits += 1;
          this._addScore(-this.cfg.SCORING.OBSTACLE_PENALTY);

          // Clear speed reduction (cut speed to ~40% with soft bounce away)
          const reducedSpeed = Math.max(38, Math.min(82, this.car.speed * 0.4));
          this.car.vx = hit.nx * reducedSpeed;
          this.car.vy = hit.ny * reducedSpeed;
          this.car.forwardSpeed *= 0.4;
          this.car.speed = reducedSpeed;
          this.car.driftCharge = 0;
          this.car.driftTurboTimer = 0;
          this._spawnImpactSparks(hit.x, hit.y);
          this._notify();
        }
      }

      // Update elapsed time / countdown timer
      this.raceTime += dt;
      if (!this.levelDef.noTimer && this.levelDef.timeLimit > 0) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this.clearSavedProgress();
          this.state = this.cfg.STATES.TIMEOUT;
          this.input?.clearControls();
          this._notify();
          return;
        }
      }

      const kmh = this.car.getSpeedKmh();
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
      if (this.car.isDriftHolding && !this._wasDrifting) this.driftCount += 1;
      this._wasDrifting = this.car.isDriftHolding;

      if (this.levelDef.noTimer) {
        this._updateLearningTips(controls);
      }
      this._updateLapProgress();
    }

    const speedKmh = this.car.getSpeedKmh();
    const displaySec = this.levelDef.noTimer
      ? Math.floor(this.raceTime)
      : Math.ceil(this.timeRemaining);
    if (
      speedKmh !== this._lastReportedSpeed ||
      this.lap !== this._lastReportedLap ||
      this.score !== this._lastReportedScore ||
      displaySec !== this._lastReportedSec
    ) {
      this._notify();
    }
  }

  _updateLearningTips(controls) {
    if (!controls) return;
    if (!this.tips.accelerated && this.car.speed > 75) {
      this.tips.accelerated = true;
    }
    if (this.tips.accelerated && !this.tips.steered && Math.abs(this.car.steerNormalized) > 0.35) {
      this.tips.steered = true;
    }
    if (this.tips.steered && !this.tips.braked && controls.brake) {
      this.tips.braked = true;
    }
  }

  _updateLapProgress() {
    if (!this._passedAllCheckpoints) {
      if (this.track.isAtCheckpoint(this.nextCheckpoint, this.car.x, this.car.y)) {
        const passedIndex = this.nextCheckpoint;
        const passedNumber = passedIndex + 1;
        const total = this.track.checkpoints.length;
        this.nextCheckpoint += 1;
        this._addScore(this.cfg.SCORING.CHECKPOINT);
        this._cpPopTimer = 1.15;
        this._cpPopPos = { x: this.car.x, y: this.car.y };

        if (this.nextCheckpoint >= total) {
          this._passedAllCheckpoints = true;
          this._cpPopText = `CP ${passedNumber}/${total} SAVED • +${this.cfg.SCORING.CHECKPOINT}`;
        } else {
          this._cpPopText = `CHECKPOINT ${passedNumber}/${total} • +${this.cfg.SCORING.CHECKPOINT}`;
        }
        this.saveProgress(passedIndex);
        this._spawnCheckpointSparks(this.car.x, this.car.y);
      }
    }

    const atStart = this.track.isAtStartLine(this.car.x, this.car.y);
    if (atStart && !this._wasAtStartLine && this._passedAllCheckpoints) {
      this._addScore(this.cfg.SCORING.LAP);
      if (this.lap >= this.targetLaps) {
        // Crossed the finish line on the final lap — YOU WIN!
        this._addScore(this.cfg.SCORING.FINISH);
        if (this.levelDef.isChampionship) {
          this._addScore(this.cfg.SCORING.CHAMPIONSHIP_BONUS);
        }
        if (!this.levelDef.noTimer && this.timeRemaining > 0) {
          this._addScore(Math.round(this.timeRemaining) * this.cfg.SCORING.TIME_BONUS_PER_SEC);
        }
        this.clearSavedProgress();
        this._spawnConfetti(this.car.x, this.car.y);
        this.state = this.cfg.STATES.COMPLETE;
        this.input?.clearControls();
        this._notify();
      } else {
        this.lap += 1;
        this.nextCheckpoint = 0;
        this._passedAllCheckpoints = false;
        this._lastSavedCheckpoint = null;
        this._lapBannerTimer = 1.8;
        this._notify();
      }
    }
    this._wasAtStartLine = atStart;
  }

  _spawnCheckpointSparks(x, y) {
    const colors = ["#9df0ff", "#56e39f", "#ffffff"];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spd = 48 + Math.random() * 55;
      this._impactSparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.14,
        color: colors[i % colors.length]
      });
    }
  }

  _spawnImpactSparks(x, y) {
    const colors = ["#ffffff", "#ffd166", "#ff7a85", "#9df0ff"];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 140;
      this._impactSparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.18,
        color: colors[i % colors.length]
      });
    }
  }

  _updateImpactSparks(dt) {
    for (let i = this._impactSparks.length - 1; i >= 0; i--) {
      const sp = this._impactSparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this._impactSparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
    }
  }

  _spawnConfetti(x, y) {
    const palette = ["#5ce1ff", "#ffd166", "#ff6b78", "#56e39f", "#ffffff"];
    this._confetti.length = 0;
    for (let i = 0; i < 64; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 190;
      this._confetti.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 10,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 1.8 + Math.random() * 1.1
      });
    }
  }

  _updateConfetti(dt) {
    for (let i = this._confetti.length - 1; i >= 0; i--) {
      const c = this._confetti[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this._confetti.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 180 * dt;
      c.vx *= 0.985;
      c.rot += c.rotSpeed * dt;
    }
  }

  _getCurrentTipText() {
    if (this.state !== this.cfg.STATES.PLAYING || !this.levelDef.noTimer) return null;
    if (!this.tips.accelerated) return "TIP 1/3  •  Hold W or ↑ to Accelerate smoothly";
    if (!this.tips.steered) return "TIP 2/3  •  Steer with A / D or ← / → around the bend";
    if (!this.tips.braked) return "TIP 3/3  •  Hold Space to Brake or Drift through turns";
    return null;
  }

  _formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  _updateSnow(dt) {
    const w = this.cfg.CANVAS_WIDTH;
    const h = this.cfg.CANVAS_HEIGHT;

    for (const f of this._snowflakes) {
      f.x += (f.speedX + Math.sin(this._elapsed * 1.2 + f.swayOffset) * 8) * dt;
      f.y += f.speedY * dt;

      if (f.y > h + 8) f.y = -8;
      if (f.x < -8) f.x = w + 8;
      else if (f.x > w + 8) f.x = -8;
    }
  }

  _render() {
    const { ctx, cfg } = this;
    const w = cfg.CANVAS_WIDTH;
    const h = cfg.CANVAS_HEIGHT;

    const scaleX = this.renderWidth / w;
    const scaleY = this.renderHeight / h;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    // Subtle screen shake on obstacle impact
    if (this._shakeTimer > 0) {
      const mag = (this._shakeTimer / 0.22) * 5;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Ice Circuit track, checkpoints & snowy surroundings (golden finish lights on final lap)
    const isFinalLap = this.state === this.cfg.STATES.PLAYING && this.lap === this.targetLaps;
    this.track.draw(ctx, this._elapsed, isFinalLap, this.nextCheckpoint, this._passedAllCheckpoints);

    // 2. Moving track obstacles / blockers
    this.obstacles.draw(ctx, this._elapsed);

    // 3. Animated player racing car positioned on the track (subtle blink on hit cooldown)
    ctx.save();
    if (this._hitCooldown > 0 && Math.floor(this._hitCooldown * 18) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    this.car.draw(ctx, this._elapsed);
    ctx.restore();

    // 4. Impact sparks, hit vignette flash, floating slowdown callout, snow & confetti
    this._drawImpactSparks(ctx);
    this._drawHitFeedback(ctx);
    this._drawSnow(ctx);
    this._drawConfetti(ctx);

    // 4. Compact HUD overlays
    this._drawSurfaceLegend(ctx);
    this._drawLevelBadge(ctx);
    this._drawLearningTip(ctx);
    this._drawLapBanner(ctx);
    this._drawDiagnostics(ctx);
    this._drawSpeedGauge(ctx);
  }

  _drawImpactSparks(ctx) {
    if (!this._impactSparks.length) return;
    ctx.save();
    for (const sp of this._impactSparks) {
      ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHitFeedback(ctx) {
    const { cfg } = this;

    // Brief subtle red vignette flash on collision
    if (this._hitFlashTimer > 0) {
      const alpha = (this._hitFlashTimer / 0.22) * 0.26;
      ctx.save();
      ctx.fillStyle = `rgba(230, 57, 70, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, cfg.CANVAS_WIDTH, cfg.CANVAS_HEIGHT);
      ctx.restore();
    }

    // Floating "-SPEED" impact callout rising above the car
    if (this._slowdownPopTimer > 0) {
      const alpha = Math.min(1, this._slowdownPopTimer / 0.4);
      const rise = (0.85 - this._slowdownPopTimer) * 28;
      const x = this._lastHitPos.x;
      const y = this._lastHitPos.y - 34 - rise;

      ctx.save();
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(110, 18, 28, ${(alpha * 0.85).toFixed(3)})`;
      ctx.fillRect(x - 42, y - 8, 84, 16);
      ctx.fillStyle = `rgba(255, 224, 228, ${alpha.toFixed(3)})`;
      ctx.fillText("HIT! -60% SPD", x, y);
      ctx.restore();
    }

    // Floating "CHECKPOINT!" callout rising above the car
    if (this._cpPopTimer > 0 && this._cpPopText) {
      const alpha = Math.min(1, this._cpPopTimer / 0.45);
      const rise = (1.05 - this._cpPopTimer) * 26;
      const x = this._cpPopPos.x;
      const y = this._cpPopPos.y - 36 - rise;

      ctx.save();
      ctx.font = 'bold 10.5px ui-monospace, Consolas, monospace';
      const w = Math.ceil(ctx.measureText(this._cpPopText).width + 18);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(8, 34, 52, ${(alpha * 0.86).toFixed(3)})`;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x - w / 2, y - 9, w, 18, 5);
      } else {
        ctx.rect(x - w / 2, y - 9, w, 18);
      }
      ctx.fill();
      ctx.strokeStyle = `rgba(86, 227, 159, ${(alpha * 0.8).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = `rgba(157, 240, 255, ${alpha.toFixed(3)})`;
      ctx.fillText(this._cpPopText, x, y);
      ctx.restore();
    }
  }

  _drawConfetti(ctx) {
    if (!this._confetti.length) return;
    ctx.save();
    for (const c of this._confetti) {
      const alpha = Math.max(0, 1 - c.life / c.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size * 0.3, c.size, c.size * 0.6);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSnow(ctx) {
    ctx.save();
    for (const f of this._snowflakes) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLevelBadge(ctx) {
    const { cfg } = this;
    const isTimed = !this.levelDef.noTimer && this.levelDef.timeLimit > 0;
    const modeText = isTimed ? this._formatTime(this.timeRemaining) : "NO TIMER";
    const cpCount = this._passedAllCheckpoints ? this.track.checkpoints.length : this.nextCheckpoint;
    const cpTotal = this.track.checkpoints.length;
    const text = `LVL ${String(this.levelId).padStart(2, "0")}  •  LAP ${this.lap}/${this.targetLaps}  •  CP ${cpCount}/${cpTotal}  •  ${modeText}`;

    const isCritical = isTimed && this.timeRemaining <= 10;
    const isLow = isTimed && this.timeRemaining <= 20;
    const pulseRed = isCritical && Math.sin(this._elapsed * 10) > 0;

    ctx.save();
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    const pillW = Math.ceil(ctx.measureText(text).width + 20);
    const x = cfg.CANVAS_WIDTH - pillW - 12;
    const y = 10;

    ctx.fillStyle = pulseRed ? "rgba(180, 32, 46, 0.88)" : cfg.COLORS.hudPlate;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, pillW, 22, 6);
    } else {
      ctx.rect(x, y, pillW, 22);
    }
    ctx.fill();

    ctx.fillStyle = isCritical
      ? "#ffe2e5"
      : isLow
        ? "#ffd166"
        : cfg.COLORS.textLight;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 10, y + 11);
    ctx.restore();
  }

  _drawLearningTip(ctx) {
    const tip = this._getCurrentTipText();
    if (!tip) return;

    const { cfg } = this;
    ctx.save();
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    const pillW = Math.ceil(ctx.measureText(tip).width + 28);
    const x = (cfg.CANVAS_WIDTH - pillW) / 2;
    const y = 40;

    ctx.fillStyle = "rgba(8, 28, 46, 0.82)";
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, pillW, 24, 12);
    } else {
      ctx.rect(x, y, pillW, 24);
    }
    ctx.fill();

    ctx.strokeStyle = "rgba(92, 225, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#e8f7ff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tip, cfg.CANVAS_WIDTH / 2, y + 12);
    ctx.restore();
  }

  _drawLapBanner(ctx) {
    if (this._lapBannerTimer <= 0) return;

    const { cfg } = this;
    const alpha = Math.min(1, this._lapBannerTimer / 0.5);
    const text = `LAP ${this.lap} OF ${this.targetLaps}`;

    ctx.save();
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    const pillW = 190;
    const x = (cfg.CANVAS_WIDTH - pillW) / 2;
    const y = cfg.CANVAS_HEIGHT * 0.44;

    ctx.fillStyle = `rgba(8, 28, 46, ${(alpha * 0.84).toFixed(3)})`;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, pillW, 38, 10);
    } else {
      ctx.rect(x, y, pillW, 38);
    }
    ctx.fill();

    ctx.fillStyle = `rgba(157, 240, 255, ${alpha.toFixed(3)})`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cfg.CANVAS_WIDTH / 2, y + 19);
    ctx.restore();
  }

  _drawSurfaceLegend(ctx) {
    const { cfg } = this;
    const items = [
      { key: "black_ice", label: "BLACK ICE", swatch: "#58b7e8" },
      { key: "slush", label: "SLUSH", swatch: "#4a8fa8" },
      { key: "powder", label: "DRIFT", swatch: "#f5fbff" },
      { key: "frosted", label: "GRIT", swatch: "#56e39f" }
    ];

    const panelW = 286;
    const panelH = 22;
    const x = 12;
    const y = 10;

    ctx.save();
    ctx.fillStyle = cfg.COLORS.hudPlate;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, panelW, panelH, 6);
    } else {
      ctx.rect(x, y, panelW, panelH);
    }
    ctx.fill();

    ctx.font = 'bold 9.5px ui-monospace, Consolas, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    let cursorX = x + 10;
    const midY = y + panelH / 2;

    for (const item of items) {
      const active = this.car.surface === item.key;
      ctx.fillStyle = item.swatch;
      ctx.fillRect(cursorX, midY - 4, 8, 8);
      if (active) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cursorX - 1, midY - 5, 10, 10);
      }

      ctx.fillStyle = active ? "#ffffff" : cfg.COLORS.textMuted;
      ctx.fillText(item.label, cursorX + 12, midY);
      cursorX += ctx.measureText(item.label).width + 24;
    }

    ctx.restore();
  }

  _drawDiagnostics(ctx) {
    const { cfg } = this;
    const surfCfg = cfg.SURFACES[this.car.surface] || cfg.SURFACES.ice;
    const statusTags = [];
    if (this.car.driftTurboTimer > 0) statusTags.push("DRIFT BOOST");
    else if (this.car.isBoosting) statusTags.push("BOOST");
    if (this.car.tcsActive) statusTags.push("TCS");
    if (this.car.isBraking) statusTags.push("BRAKE");
    else if (this.car.isDriftHolding) statusTags.push("DRIFT");
    else if (this.car.isDrifting) statusTags.push("SLIDE");
    const extra = statusTags.length ? `  •  ${statusTags.join(" / ")}` : "";
    const text = `800×600 @ ${this.dpr.toFixed(1)}x DPR  •  ${surfCfg.label}${extra}`;

    ctx.save();
    ctx.font = '11px ui-monospace, Consolas, monospace';
    const textW = ctx.measureText(text).width;
    const pillW = Math.max(250, Math.ceil(textW + 22));

    ctx.fillStyle = cfg.COLORS.hudPlate;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(12, cfg.CANVAS_HEIGHT - 30, pillW, 20, 6);
    } else {
      ctx.rect(12, cfg.CANVAS_HEIGHT - 30, pillW, 20);
    }
    ctx.fill();

    ctx.fillStyle = cfg.COLORS.textLight;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 22, cfg.CANVAS_HEIGHT - 20);
    ctx.restore();
  }

  _drawSpeedGauge(ctx) {
    const { cfg } = this;
    const panelW = 196;
    const panelH = 76;
    const x = cfg.CANVAS_WIDTH - panelW - 12;
    const y = cfg.CANVAS_HEIGHT - panelH - 10;

    const ratio = this.car.getSpeedRatio();
    const cruiseRatio = cfg.CAR.MAX_SPEED / cfg.CAR.BOOST_MAX_SPEED;
    const barX = x + 10;
    const barY = y + 21;
    const barW = panelW - 20;
    const barH = 7;

    ctx.save();
    ctx.fillStyle = cfg.COLORS.hudPlate;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, panelW, panelH, 8);
    } else {
      ctx.rect(x, y, panelW, panelH);
    }
    ctx.fill();

    // Header label + live speed
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.fillStyle = this.car.isBraking
      ? "#ff7a85"
      : this.car.isBoosting
        ? "#9df0ff"
        : cfg.COLORS.textMuted;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      this.car.isBraking ? "BRAKING" : this.car.isBoosting ? "TURBO BOOST" : "SPEED",
      barX,
      y + 11
    );

    ctx.fillStyle = cfg.COLORS.textLight;
    ctx.textAlign = "right";
    ctx.fillText(`${this.car.getSpeedKmh()} km/h`, x + panelW - 10, y + 11);

    // Track bar background
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(barX, barY, barW, barH, 3.5);
    } else {
      ctx.rect(barX, barY, barW, barH);
    }
    ctx.fill();

    // Cruise/Boost divider tick
    const tickX = barX + barW * cruiseRatio;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.fillRect(tickX, barY - 1, 1.5, barH + 2);

    // Active speed fill
    if (ratio > 0.005) {
      const fillW = Math.max(4, barW * ratio);
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      if (this.car.isBraking) {
        grad.addColorStop(0, "#ff4f5e");
        grad.addColorStop(1, "#ff8b94");
      } else {
        grad.addColorStop(0, "#46c7eb");
        grad.addColorStop(0.72, "#7ae8ff");
        grad.addColorStop(1, "#c2fbff");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(barX, barY, fillW, barH, 3.5);
      } else {
        ctx.rect(barX, barY, fillW, barH);
      }
      ctx.fill();
    }

    // Compact live Steering indicator bar (L <-> R)
    const steerY = y + 37;
    const steerMid = barX + barW * 0.5;
    const steerMaxSpan = barW * 0.34;
    const steerOffset = this.car.steerNormalized * steerMaxSpan;

    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.fillStyle = cfg.COLORS.textMuted;
    ctx.textAlign = "left";
    ctx.fillText("L", barX, steerY);
    ctx.textAlign = "right";
    ctx.fillText("R", barX + barW, steerY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(steerMid - steerMaxSpan, steerY - 2, steerMaxSpan * 2, 4);

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(steerMid - 0.75, steerY - 4, 1.5, 8);

    ctx.fillStyle = Math.abs(this.car.steerNormalized) > 0.08 ? "#7ae8ff" : "#b6d8eb";
    ctx.beginPath();
    ctx.arc(steerMid + steerOffset, steerY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Compact live Traction / Grip meter
    const gripY = y + 51;
    const gripPct = Math.round(this.car.tractionRatio * 100);
    const gripBarX = barX + 34;
    const gripBarW = barW - 64;
    const isSlipping = this.car.slipAmount > 0.22;

    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.fillStyle = isSlipping ? "#9df0ff" : cfg.COLORS.textMuted;
    ctx.textAlign = "left";
    ctx.fillText("GRIP", barX, gripY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(gripBarX, gripY - 2.5, gripBarW, 5);

    ctx.fillStyle =
      this.car.surface === "black_ice"
        ? "#9df0ff"
        : isSlipping
          ? "#ffd166"
          : "#56e39f";
    ctx.fillRect(gripBarX, gripY - 2.5, gripBarW * this.car.tractionRatio, 5);

    ctx.fillStyle = cfg.COLORS.textLight;
    ctx.textAlign = "right";
    ctx.fillText(`${gripPct}%`, barX + barW, gripY);

    // Compact live Drift Charge meter (cyan -> gold when mini-turbo ready)
    const driftY = y + 65;
    const driftPct = Math.round(this.car.driftCharge * 100);
    const driftReady = this.car.driftCharge >= cfg.DRIFT.MIN_CHARGE_FOR_BOOST;

    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.fillStyle =
      this.car.driftTurboTimer > 0 || driftReady ? "#ffd166" : cfg.COLORS.textMuted;
    ctx.textAlign = "left";
    ctx.fillText("DRFT", barX, driftY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(gripBarX, driftY - 2.5, gripBarW, 5);

    const driftFill =
      this.car.driftTurboTimer > 0
        ? Math.min(1, this.car.driftTurboTimer / cfg.DRIFT.MINI_TURBO_DURATION)
        : this.car.driftCharge;

    if (driftFill > 0.01) {
      ctx.fillStyle =
        this.car.driftTurboTimer > 0 || driftReady ? "#ffd166" : "#5ce1ff";
      ctx.fillRect(gripBarX, driftY - 2.5, gripBarW * driftFill, 5);
    }

    ctx.fillStyle = cfg.COLORS.textLight;
    ctx.textAlign = "right";
    ctx.fillText(this.car.driftTurboTimer > 0 ? "MAX" : `${driftPct}%`, barX + barW, driftY);

    ctx.restore();
  }
};
