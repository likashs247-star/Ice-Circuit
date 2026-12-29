/**
 * Ice Circuit — Core Game Controller
 * Phase 3: Integrates the pre-baked snowy Ice Circuit racing track with
 * high-DPI responsive canvas scaling, falling snow particles, and test marker.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Game = class Game {
  constructor(canvas, onStateChange) {
    this.cfg = window.IceCircuit.Config;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onStateChange = onStateChange || (() => {});

    this.state = this.cfg.STATES.MENU;
    this.level = 1;
    this.moves = 0;

    // Logical viewport size & current backing scale
    this.dpr = 1;
    this.renderWidth = this.cfg.CANVAS_WIDTH;
    this.renderHeight = this.cfg.CANVAS_HEIGHT;

    // Initialize the racing track
    this.track = new window.IceCircuit.Track();
    const start = this.track.getStartTransform();

    // Test marker / placeholder puck placed at the start/finish line
    this.marker = {
      targetX: start.x,
      targetY: start.y,
      x: start.x,
      y: start.y,
      angle: start.angle
    };

    // Gentle snowfall drifting over the winter circuit
    this._snowflakes = this._createSnowflakes(this.cfg.BACKGROUND.SNOW_COUNT);

    this._rafId = null;
    this._lastTime = 0;
    this._elapsed = 0;
    this._loop = this._loop.bind(this);

    this.resize();
  }

  /**
   * Adjusts canvas backing resolution to match container size and devicePixelRatio
   * while preserving the virtual CANVAS_WIDTH x CANVAS_HEIGHT coordinate space.
   */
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

  startGame() {
    this.resetBoard();
    this.state = this.cfg.STATES.PLAYING;
    this._notify();
  }

  togglePause() {
    if (this.state === this.cfg.STATES.PLAYING) {
      this.state = this.cfg.STATES.PAUSED;
      this._notify();
    } else if (this.state === this.cfg.STATES.PAUSED) {
      this.state = this.cfg.STATES.PLAYING;
      this._notify();
    }
  }

  returnToMenu() {
    this.state = this.cfg.STATES.MENU;
    this.resetBoard();
    this._notify();
  }

  resetBoard() {
    const start = this.track.getStartTransform();
    this.moves = 0;
    this.marker.targetX = start.x;
    this.marker.targetY = start.y;
    this.marker.x = start.x;
    this.marker.y = start.y;
    this.marker.angle = start.angle;
    this._notify();
  }

  move(dx, dy) {
    if (this.state !== this.cfg.STATES.PLAYING) return;

    const step = this.cfg.TRACK.MOVE_STEP;
    const pad = 18;
    const nextX = Math.max(
      pad,
      Math.min(this.cfg.CANVAS_WIDTH - pad, this.marker.targetX + dx * step)
    );
    const nextY = Math.max(
      pad,
      Math.min(this.cfg.CANVAS_HEIGHT - pad, this.marker.targetY + dy * step)
    );

    if (nextX === this.marker.targetX && nextY === this.marker.targetY) {
      return;
    }

    this.marker.targetX = nextX;
    this.marker.targetY = nextY;
    this.marker.angle = Math.atan2(dy, dx);
    this.moves += 1;
    this._notify();
  }

  _notify() {
    this.onStateChange({
      state: this.state,
      level: this.level,
      moves: this.moves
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
    if (this.state !== this.cfg.STATES.PAUSED) {
      this._elapsed += dt;
      this._updateSnow(dt);
    }

    // Smooth glide toward the marker's target position
    const speed = 12;
    const t = Math.min(1, speed * dt);
    this.marker.x += (this.marker.targetX - this.marker.x) * t;
    this.marker.y += (this.marker.targetY - this.marker.y) * t;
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

    // Scale virtual 800x600 coordinate space to the backing buffer
    const scaleX = this.renderWidth / w;
    const scaleY = this.renderHeight / h;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    // 1. Ice Circuit track & snowy surroundings (pre-baked + animated lamps)
    this.track.draw(ctx, this._elapsed);

    // 2. Test marker positioned on the start/finish line
    this._drawMarker(ctx);

    // 3. Soft drifting snowfall overlay
    this._drawSnow(ctx);

    // 4. Compact bottom-left/right diagnostic pill
    this._drawDiagnostics(ctx);
  }

  _drawMarker(ctx) {
    const { COLORS } = this.cfg;
    const { x, y, angle } = this.marker;
    const pulse = 1 + Math.sin(this._elapsed * 3.5) * 0.06;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(pulse, pulse);

    // Contact shadow on ice
    ctx.fillStyle = "rgba(12, 42, 68, 0.34)";
    ctx.beginPath();
    ctx.ellipse(2, 4, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Directional ice puck/marker (ready to be replaced by the car in Phase 4)
    ctx.shadowColor = COLORS.puckGlow;
    ctx.shadowBlur = 12;

    const grad = ctx.createRadialGradient(-4, -3, 2, 0, 0, 14);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.45, COLORS.puckCore);
    grad.addColorStop(1, COLORS.puckEdge);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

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

  _drawDiagnostics(ctx) {
    const { cfg } = this;
    const onRoad = this.track.isPointOnRoad(this.marker.x, this.marker.y);
    const surfaceLabel = onRoad ? "ON ICE ROAD" : "OFF ROAD";

    ctx.save();
    // Subtle dark translucent badge so text is crisp over bright snow
    ctx.fillStyle = cfg.COLORS.hudPlate;
    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(12, cfg.CANVAS_HEIGHT - 30, 300, 20, 6)
      : ctx.rect(12, cfg.CANVAS_HEIGHT - 30, 300, 20);
    ctx.fill();

    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.fillStyle = cfg.COLORS.textLight;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `800×600 @ ${this.dpr.toFixed(1)}x DPR  •  ${surfaceLabel}`,
      22,
      cfg.CANVAS_HEIGHT - 20
    );
    ctx.restore();
  }
};
