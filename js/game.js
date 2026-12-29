/**
 * Ice Circuit — Core Game Controller
 * Phase 1: Canvas rendering, grid setup, basic puck movement, and state loop.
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

    // Logical grid position and smooth visual position
    this.puck = {
      col: this.cfg.START_POS.col,
      row: this.cfg.START_POS.row,
      x: this.cfg.START_POS.col,
      y: this.cfg.START_POS.row
    };

    // Board origin (centered inside the canvas)
    this.boardX = (this.cfg.CANVAS_WIDTH - this.cfg.GRID_COLS * this.cfg.TILE_SIZE) / 2;
    this.boardY = (this.cfg.CANVAS_HEIGHT - this.cfg.GRID_ROWS * this.cfg.TILE_SIZE) / 2;

    this._rafId = null;
    this._lastTime = 0;
    this._elapsed = 0;
    this._loop = this._loop.bind(this);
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
    }

    // Smooth visual glide toward logical tile coordinates
    const speed = 14;
    const t = Math.min(1, speed * dt);
    this.puck.x += (this.puck.col - this.puck.x) * t;
    this.puck.y += (this.puck.row - this.puck.y) * t;
  }

  _render() {
    const { ctx, cfg } = this;
    const w = cfg.CANVAS_WIDTH;
    const h = cfg.CANVAS_HEIGHT;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, cfg.COLORS.bgTop);
    bg.addColorStop(1, cfg.COLORS.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative circuit traces behind the grid
    this._drawCircuitTraces(ctx, w, h);

    // Draw ice grid board
    this._drawGrid(ctx);

    // Draw test ice puck
    this._drawPuck(ctx);

    // Phase 1 canvas diagnostic badge
    ctx.save();
    ctx.font = '12px ui-monospace, Consolas, monospace';
    ctx.fillStyle = cfg.COLORS.textMuted;
    ctx.textAlign = "right";
    ctx.fillText(
      `CELL (${this.puck.col}, ${this.puck.row})`,
      this.boardX + cfg.GRID_COLS * cfg.TILE_SIZE,
      this.boardY + cfg.GRID_ROWS * cfg.TILE_SIZE + 22
    );
    ctx.restore();
  }

  _drawCircuitTraces(ctx, w, h) {
    const pulse = 0.16 + 0.08 * Math.sin(this._elapsed * 1.8);
    ctx.save();
    ctx.strokeStyle = `rgba(92, 225, 255, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, 88);
    ctx.lineTo(44, 88);
    ctx.lineTo(64, 108);
    ctx.lineTo(64, 180);

    ctx.moveTo(w, h - 96);
    ctx.lineTo(w - 42, h - 96);
    ctx.lineTo(w - 64, h - 118);
    ctx.lineTo(w - 64, h - 190);
    ctx.stroke();

    ctx.fillStyle = `rgba(157, 240, 255, ${(pulse + 0.15).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(64, 180, 3, 0, Math.PI * 2);
    ctx.arc(w - 64, h - 190, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawGrid(ctx) {
    const { cfg } = this;
    const size = cfg.TILE_SIZE;
    const boardW = cfg.GRID_COLS * size;
    const boardH = cfg.GRID_ROWS * size;

    // Board outer frame
    ctx.save();
    ctx.strokeStyle = "rgba(125, 226, 255, 0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(this.boardX - 1, this.boardY - 1, boardW + 2, boardH + 2);

    // Individual ice tiles
    for (let r = 0; r < cfg.GRID_ROWS; r++) {
      for (let c = 0; c < cfg.GRID_COLS; c++) {
        const x = this.boardX + c * size;
        const y = this.boardY + r * size;

        ctx.fillStyle = (r + c) % 2 === 0 ? cfg.COLORS.tileFill : cfg.COLORS.tileAlt;
        ctx.fillRect(x, y, size, size);

        ctx.strokeStyle = cfg.COLORS.gridLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, size, size);
      }
    }

    // Start marker on START_POS
    const sx = this.boardX + cfg.START_POS.col * size + size / 2;
    const sy = this.boardY + cfg.START_POS.row * size + size / 2;
    ctx.strokeStyle = "rgba(92, 225, 255, 0.45)";
    ctx.setLineDash([4, 4]);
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
    ctx.shadowBlur = 18;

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
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
};
