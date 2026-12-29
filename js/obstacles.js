/**
 * Ice Circuit — Moving Obstacles & Blockers
 * Phase 14: Sliding cross-road hazard gates ("sweeper") and lane-patrolling
 * winter utility bots ("patrol") aligned cleanly along the track spline.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.ObstacleManager = class ObstacleManager {
  constructor() {
    this.items = [];
    this.track = null;
  }

  /**
   * Builds obstacle instances from the active level's obstacle definitions.
   */
  loadForTrack(track, defs = []) {
    this.track = track;
    const pts = track.points;
    const n = pts.length;

    this.items = defs.map((def) => {
      const baseIdx = Math.floor(((def.frac % 1) + 1) % 1 * n);
      const basePt = pts[baseIdx];
      return {
        type: def.type || "sweeper",
        frac: def.frac,
        baseIdx,
        span: def.span || 0.05,
        side: def.side || 0,
        speed: def.speed || 1.5,
        phase: def.phase || 0,
        radius: def.radius || 13,
        x: basePt.x,
        y: basePt.y,
        angle: Math.atan2(basePt.ty, basePt.tx),
        hitFlash: 0
      };
    });
  }

  reset() {
    for (const item of this.items) {
      item.hitFlash = 0;
    }
  }

  update(dt, elapsed) {
    if (!this.track || !this.items.length) return;
    const pts = this.track.points;
    const n = pts.length;
    const maxLateral = Math.max(12, this.track.roadHalfWidth - 18);

    for (const item of this.items) {
      if (item.hitFlash > 0) {
        item.hitFlash = Math.max(0, item.hitFlash - dt);
      }

      if (item.type === "sweeper") {
        // Glides smoothly side-to-side across the road width
        const p = pts[item.baseIdx];
        const offset = Math.sin(elapsed * item.speed + item.phase) * maxLateral;
        item.x = p.x + p.nx * offset;
        item.y = p.y + p.ny * offset;
        item.angle = Math.atan2(p.ny, p.nx);
      } else {
        // Patrols gently along a short lane segment of the track
        const wave = Math.sin(elapsed * item.speed + item.phase);
        const f = ((item.frac + wave * item.span) % 1 + 1) % 1;
        const idx = Math.floor(f * n);
        const p = pts[idx];
        item.x = p.x + p.nx * item.side;
        item.y = p.y + p.ny * item.side;
        const dir = Math.cos(elapsed * item.speed + item.phase) >= 0 ? 0 : Math.PI;
        item.angle = Math.atan2(p.ty, p.tx) + dir;
      }
    }
  }

  /**
   * Checks collision between the car and any moving obstacle.
   * Returns collision details { x, y, nx, ny } or null.
   */
  checkCollision(carX, carY, carRadius = 15) {
    for (const item of this.items) {
      const dx = carX - item.x;
      const dy = carY - item.y;
      const dist = Math.hypot(dx, dy);
      const minDist = item.radius + carRadius;

      if (dist < minDist) {
        const len = dist || 1;
        item.hitFlash = 0.3;
        return {
          x: item.x + (dx / len) * item.radius,
          y: item.y + (dy / len) * item.radius,
          nx: dx / len,
          ny: dy / len,
          overlap: minDist - dist
        };
      }
    }
    return null;
  }

  draw(ctx, elapsed) {
    if (!this.items.length) return;

    ctx.save();
    for (const item of this.items) {
      if (item.type === "sweeper") {
        this._drawSweeper(ctx, item, elapsed);
      } else {
        this._drawPatrolBot(ctx, item, elapsed);
      }
    }
    ctx.restore();
  }

  _drawSweeper(ctx, item, elapsed) {
    const r = item.radius;
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 7 + item.phase);

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle);

    // Ground shadow
    ctx.fillStyle = "rgba(10, 32, 52, 0.32)";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-r * 1.15 + 2, -r * 0.72 + 3, r * 2.3, r * 1.44, 5) : ctx.rect(-r * 1.15 + 2, -r * 0.72 + 3, r * 2.3, r * 1.44);
    ctx.fill();

    // Main hazard blocker body (bright amber/red-white striped barricade)
    ctx.fillStyle = item.hitFlash > 0 ? "#ffffff" : "#1a354d";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-r * 1.15, -r * 0.72, r * 2.3, r * 1.44, 5) : ctx.rect(-r * 1.15, -r * 0.72, r * 2.3, r * 1.44);
    ctx.fill();

    // Diagonal warning stripes clipped inside
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-r * 1.05, -r * 0.6, r * 2.1, r * 1.2, 4) : ctx.rect(-r * 1.05, -r * 0.6, r * 2.1, r * 1.2);
    ctx.clip();
    ctx.fillStyle = item.hitFlash > 0 ? "#ffe2e5" : "#ff6b35";
    ctx.fillRect(-r * 1.2, -r, r * 2.4, r * 2);

    ctx.fillStyle = "#ffffff";
    for (let sx = -r * 1.4; sx < r * 1.4; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, -r);
      ctx.lineTo(sx + 5, -r);
      ctx.lineTo(sx + 1, r);
      ctx.lineTo(sx - 4, r);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing amber warning beacon in the center
    ctx.fillStyle = `rgba(255, 209, 102, ${(0.45 + pulse * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff8d6";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawPatrolBot(ctx, item, elapsed) {
    const r = item.radius;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 9 + item.phase);

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle);

    // Shadow
    ctx.fillStyle = "rgba(10, 32, 52, 0.34)";
    ctx.beginPath();
    ctx.ellipse(2, 3, r * 1.15, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front snow-plow blade
    ctx.fillStyle = "#8bc8e8";
    ctx.fillRect(r * 0.65, -r * 0.95, 4.5, r * 1.9);

    // Treads
    ctx.fillStyle = "#16202a";
    ctx.fillRect(-r * 0.85, -r * 0.92, r * 1.45, 4);
    ctx.fillRect(-r * 0.85, r * 0.92 - 4, r * 1.45, 4);

    // Bot body
    ctx.fillStyle = item.hitFlash > 0 ? "#ffffff" : "#f4a261";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-r * 0.85, -r * 0.72, r * 1.6, r * 1.44, 4) : ctx.rect(-r * 0.85, -r * 0.72, r * 1.6, r * 1.44);
    ctx.fill();

    ctx.strokeStyle = "#1a354d";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Flashing rooftop strobe
    ctx.fillStyle = `rgba(255, 224, 102, ${(0.5 + pulse * 0.5).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(-1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff595e";
    ctx.beginPath();
    ctx.arc(-1, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
};
