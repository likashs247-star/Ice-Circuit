/**
 * Ice Circuit — Core Game Controller
 * Phase 2: Responsive high-DPI canvas scaling, layered arctic background,
 * drifting frost particles, animated circuit traces, and framed ice board.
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

    // Logical grid position and smooth visual position
    this.puck = {
      col: this.cfg.START_POS.col,
      row: this.cfg.START_POS.row,
      x: this.cfg.START_POS.col,
      y: this.cfg.START_POS.row
    };

    // Board dimensions & centered origin in logical space
    this.boardW = this.cfg.GRID_COLS * this.cfg.TILE_SIZE;
    this.boardH = this.cfg.GRID_ROWS * this.cfg.TILE_SIZE;
    this.boardX = (this.cfg.CANVAS_WIDTH - this.boardW) / 2;
    this.boardY = (this.cfg.CANVAS_HEIGHT - this.boardH) / 2;

    // Precomputed decorative circuit traces radiating from the board
    this._traces = this._buildCircuitTraces();

    // Ambient frost particles drifting across the background
    this._particles = this._createFrostParticles(this.cfg.BACKGROUND.FROST_PARTICLE_COUNT);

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
    this.moves = 0;
    this.puck.col = this.cfg.START_POS.col;
    this.puck.row = this.cfg.START_POS.row;
    this.puck.x = this.cfg.START_POS.col;
    this.puck.y = this.cfg.START_POS.row;
    this._notify();
  }

  move(dx, dy) {
    if (this.state !== this.cfg.STATES.PLAYING) return;

    const nextCol = this.puck.col + dx;
    const nextRow = this.puck.row + dy;

    if (
      nextCol < 0 ||
      nextCol >= this.cfg.GRID_COLS ||
      nextRow < 0 ||
      nextRow >= this.cfg.GRID_ROWS
    ) {
      return;
    }

    this.puck.col = nextCol;
    this.puck.row = nextRow;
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

  _buildCircuitTraces() {
    const { CANVAS_WIDTH: w, CANVAS_HEIGHT: h } = this.cfg;
    const left = this.boardX;
    const right = this.boardX + this.boardW;
    const top = this.boardY;
    const bottom = this.boardY + this.boardH;

    return [
      { points: [[0, 118], [52, 118], [76, 142], [left - 16, 142]], speed: 0.24, offset: 0.0 },
      { points: [[0, 468], [46, 468], [74, 440], [left - 16, 440]], speed: 0.19, offset: 0.45 },
      { points: [[w, 134], [w - 50, 134], [w - 78, 162], [right + 16, 162]], speed: 0.22, offset: 0.25 },
      { points: [[w, 456], [w - 58, 456], [w - 86, 428], [right + 16, 428]], speed: 0.26, offset: 0.7 },
      { points: [[210, 0], [210, 36], [234, 60], [234, top - 16]], speed: 0.17, offset: 0.15 },
      { points: [[590, h], [590, h - 36], [566, h - 60], [566, bottom + 16]], speed: 0.21, offset: 0.6 }
    ];
  }

  _createFrostParticles(count) {
    const particles = [];
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random distribution for consistent initial framing
      const seed = (i + 1) * 9301 % 49297;
      const r1 = (seed / 49297);
      const r2 = ((seed * 7 + 1234) % 49297) / 49297;
      const r3 = ((seed * 13 + 5678) % 49297) / 49297;

      particles.push({
        x: r1 * this.cfg.CANVAS_WIDTH,
        y: r2 * this.cfg.CANVAS_HEIGHT,
        radius: 1 + r3 * 2.2,
        speedX: -6 + r3 * 12,
        speedY: 8 + r1 * 18,
        alpha: 0.14 + r2 * 0.28,
        twinkleOffset: r1 * Math.PI * 2
      });
    }
    return particles;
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
      this._updateParticles(dt);
    }

    // Smooth visual glide toward logical tile coordinates
    const speed = 14;
    const t = Math.min(1, speed * dt);
    this.puck.x += (this.puck.col - this.puck.x) * t;
    this.puck.y += (this.puck.row - this.puck.y) * t;
  }

  _updateParticles(dt) {
    const w = this.cfg.CANVAS_WIDTH;
    const h = this.cfg.CANVAS_HEIGHT;

    for (const p of this._particles) {
      p.x += p.speedX * dt;
      p.y += p.speedY * dt;

      if (p.y > h + 8) {
        p.y = -8;
      }
      if (p.x < -8) {
        p.x = w + 8;
      } else if (p.x > w + 8) {
        p.x = -8;
      }
    }
  }

  _render() {
    const { ctx, cfg } = this;
    const w = cfg.CANVAS_WIDTH;
    const h = cfg.CANVAS_HEIGHT;

    // Reset transform and scale virtual 800x600 space into the backing canvas
    const scaleX = this.renderWidth / w;
    const scaleY = this.renderHeight / h;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    // 1. Layered arctic background
    this._drawBackground(ctx, w, h);

    // 2. Ambient frost motes behind the arena
    this._drawFrostParticles(ctx);

    // 3. Animated glowing circuit traces
    this._drawCircuitTraces(ctx);

    // 4. Framed ice-circuit board plate & grid
    this._drawBoardFrame(ctx);
    this._drawGrid(ctx);

    // 5. Test ice puck
    this._drawPuck(ctx);

    // 6. Subtle vignette & bottom diagnostic bar
    this._drawVignette(ctx, w, h);
    this._drawDiagnostics(ctx);
  }

  _drawBackground(ctx, w, h) {
    const { COLORS } = this.cfg;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, COLORS.bgTop);
    bg.addColorStop(0.55, COLORS.bgMid);
    bg.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft centered cyan aurora glow behind the game board
    const centerGlow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      40,
      w * 0.5,
      h * 0.48,
      w * 0.58
    );
    centerGlow.addColorStop(0, COLORS.horizonGlow);
    centerGlow.addColorStop(1, "rgba(7, 22, 37, 0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, w, h);

    // Ultra-subtle background blueprint dot grid for depth
    ctx.fillStyle = "rgba(125, 226, 255, 0.06)";
    for (let y = 24; y < h; y += 36) {
      for (let x = 24; x < w; x += 36) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  _drawFrostParticles(ctx) {
    ctx.save();
    for (const p of this._particles) {
      const shimmer = 0.72 + 0.28 * Math.sin(this._elapsed * 1.4 + p.twinkleOffset);
      ctx.fillStyle = `rgba(210, 246, 255, ${(p.alpha * shimmer).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCircuitTraces(ctx) {
    const pulseAlpha = 0.22 + 0.1 * Math.sin(this._elapsed * this.cfg.BACKGROUND.PULSE_SPEED);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const trace of this._traces) {
      const pts = trace.points;
      ctx.strokeStyle = `rgba(92, 225, 255, ${pulseAlpha.toFixed(3)})`;
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();

      // Terminal node dot near the board
      const end = pts[pts.length - 1];
      ctx.fillStyle = `rgba(157, 240, 255, ${(pulseAlpha + 0.25).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(end[0], end[1], 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Traveling energy pulse along the polyline
      const t = (this._elapsed * trace.speed + trace.offset) % 1;
      const pos = this._pointAlongPolyline(pts, t);
      ctx.save();
      ctx.shadowColor = "rgba(92, 225, 255, 0.9)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = this.cfg.COLORS.circuitPulse;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _pointAlongPolyline(pts, t) {
    const segLengths = [];
    let total = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dy);
      segLengths.push(len);
      total += len;
    }

    let dist = t * total;
    for (let i = 0; i < segLengths.length; i++) {
      if (dist <= segLengths[i] || i === segLengths.length - 1) {
        const localT = segLengths[i] === 0 ? 0 : dist / segLengths[i];
        return {
          x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * localT,
          y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * localT
        };
      }
      dist -= segLengths[i];
    }

    return { x: pts[0][0], y: pts[0][1] };
  }

  _drawBoardFrame(ctx) {
    const { COLORS } = this.cfg;
    const pad = 16;
    const fx = this.boardX - pad;
    const fy = this.boardY - pad;
    const fw = this.boardW + pad * 2;
    const fh = this.boardH + pad * 2;
    const radius = 16;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = COLORS.boardPlate;
    this._roundedRectPath(ctx, fx, fy, fw, fh, radius);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = COLORS.boardBorder;
    ctx.lineWidth = 2;
    this._roundedRectPath(ctx, fx, fy, fw, fh, radius);
    ctx.stroke();

    // Inner ice sheen highlight
    ctx.strokeStyle = COLORS.boardInnerGlow;
    ctx.lineWidth = 1;
    this._roundedRectPath(ctx, fx + 6, fy + 6, fw - 12, fh - 12, radius - 4);
    ctx.stroke();
    ctx.restore();
  }

  _roundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _drawGrid(ctx) {
    const { cfg } = this;
    const size = cfg.TILE_SIZE;

    ctx.save();
    for (let r = 0; r < cfg.GRID_ROWS; r++) {
      for (let c = 0; c < cfg.GRID_COLS; c++) {
        const x = this.boardX + c * size;
        const y = this.boardY + r * size;

        ctx.fillStyle = (r + c) % 2 === 0 ? cfg.COLORS.tileFill : cfg.COLORS.tileAlt;
        ctx.fillRect(x, y, size, size);

        // Subtle diagonal sheen in the top corner of each ice tile
        ctx.fillStyle = "rgba(180, 240, 255, 0.03)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + size * 0.6, y);
        ctx.lineTo(x, y + size * 0.6);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = cfg.COLORS.gridLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, size, size);
      }
    }

    // Outer grid border
    ctx.strokeStyle = "rgba(157, 240, 255, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(this.boardX, this.boardY, this.boardW, this.boardH);

    // Start marker on START_POS
    const sx = this.boardX + cfg.START_POS.col * size + size / 2;
    const sy = this.boardY + cfg.START_POS.row * size + size / 2;
    ctx.strokeStyle = "rgba(92, 225, 255, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(sx, sy, size * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawPuck(ctx) {
    const { cfg } = this;
    const size = cfg.TILE_SIZE;
    const cx = this.boardX + this.puck.x * size + size / 2;
    const cy = this.boardY + this.puck.y * size + size / 2;
    const radius = size * 0.3 + Math.sin(this._elapsed * 3) * 1.1;

    ctx.save();
    ctx.shadowColor = cfg.COLORS.puckGlow;
    ctx.shadowBlur = 20;

    const grad = ctx.createRadialGradient(
      cx - radius * 0.3,
      cy - radius * 0.3,
      radius * 0.1,
      cx,
      cy,
      radius
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.45, cfg.COLORS.puckCore);
    grad.addColorStop(1, cfg.COLORS.puckEdge);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#e8f7ff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  _drawVignette(ctx, w, h) {
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.34,
      w * 0.5,
      h * 0.5,
      w * 0.72
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, this.cfg.COLORS.vignette);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  _drawDiagnostics(ctx) {
    const { cfg } = this;
    const y = this.boardY + this.boardH + 40;

    ctx.save();
    ctx.font = '12px ui-monospace, Consolas, monospace';
    ctx.fillStyle = cfg.COLORS.textMuted;

    ctx.textAlign = "left";
    ctx.fillText(
      `SCREEN ${cfg.CANVAS_WIDTH}×${cfg.CANVAS_HEIGHT} @ ${this.dpr.toFixed(1)}x DPR`,
      this.boardX,
      y
    );

    ctx.textAlign = "right";
    ctx.fillText(
      `CELL (${this.puck.col}, ${this.puck.row})`,
      this.boardX + this.boardW,
      y
    );
    ctx.restore();
  }
};
