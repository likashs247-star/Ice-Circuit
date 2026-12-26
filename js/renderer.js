/**
 * Canvas 2D renderer for Ice Circuit.
 */
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = CONFIG.WIDTH;
    this.height = CONFIG.HEIGHT;
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Maps viewport coordinates (e.g. pointer/touch events) to the fixed
   * logical game resolution (CONFIG.WIDTH x CONFIG.HEIGHT).
   */
  screenToGame(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.width,
      y: ((clientY - rect.top) / rect.height) * this.height,
    };
  }

  render(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this.drawBackground(ctx);
    this.drawTrackBounds(ctx);
    this.drawPlayer(ctx, state.player);
  }

  drawBackground(ctx) {
    ctx.fillStyle = CONFIG.COLORS.BG;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle ice surface panel
    const pad = 42;
    ctx.fillStyle = CONFIG.COLORS.ICE_SURFACE;
    ctx.fillRect(pad, pad, this.width - pad * 2, this.height - pad * 2);

    // Subtle ice grid
    ctx.strokeStyle = CONFIG.COLORS.GRID_LINE;
    ctx.lineWidth = 1;
    const step = 48;

    ctx.beginPath();
    for (let x = pad; x <= this.width - pad; x += step) {
      ctx.moveTo(x, pad);
      ctx.lineTo(x, this.height - pad);
    }
    for (let y = pad; y <= this.height - pad; y += step) {
      ctx.moveTo(pad, y);
      ctx.lineTo(this.width - pad, y);
    }
    ctx.stroke();
  }

  drawTrackBounds(ctx) {
    const pad = 42;
    ctx.strokeStyle = CONFIG.COLORS.TRACK_BORDER;
    ctx.lineWidth = 3;
    ctx.strokeRect(pad, pad, this.width - pad * 2, this.height - pad * 2);
  }

  drawPlayer(ctx, player) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Ground shadow
    ctx.fillStyle = CONFIG.COLORS.SHADOW;
    ctx.beginPath();
    ctx.ellipse(0, 6, player.radius, player.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(player.angle);

    // Craft body
    ctx.fillStyle = CONFIG.COLORS.PLAYER;
    ctx.beginPath();
    ctx.moveTo(player.radius + 4, 0);
    ctx.lineTo(-player.radius, -player.radius * 0.78);
    ctx.lineTo(-player.radius * 0.55, 0);
    ctx.lineTo(-player.radius, player.radius * 0.78);
    ctx.closePath();
    ctx.fill();

    // Accent stripe
    ctx.fillStyle = CONFIG.COLORS.PLAYER_ACCENT;
    ctx.beginPath();
    ctx.moveTo(player.radius - 2, 0);
    ctx.lineTo(-player.radius * 0.3, -player.radius * 0.32);
    ctx.lineTo(-player.radius * 0.3, player.radius * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
