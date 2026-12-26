/**
 * Canvas 2D renderer for Ice Circuit's frozen racing environment.
 */
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = CONFIG.WIDTH;
    this.height = CONFIG.HEIGHT;
    this.snowflakes = this._createSnowflakes(55);
    this.trees = this._createTrees();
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

  _createSnowflakes(count) {
    const flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: (i * 197.3) % this.width,
        y: (i * 113.7) % this.height,
        r: 1.2 + (i % 4) * 0.65,
        speed: 18 + (i % 5) * 9,
        drift: 8 + (i % 3) * 6,
        phase: i * 0.9,
      });
    }
    return flakes;
  }

  _createTrees() {
    return [
      // Outer snowy corners & edges
      { x: 52, y: 58, s: 1.05 },
      { x: 105, y: 42, s: 0.78 },
      { x: 38, y: 126, s: 0.85 },
      { x: 896, y: 62, s: 1.1 },
      { x: 842, y: 40, s: 0.8 },
      { x: 922, y: 140, s: 0.82 },
      { x: 46, y: 472, s: 1.08 },
      { x: 108, y: 498, s: 0.82 },
      { x: 34, y: 406, s: 0.78 },
      { x: 904, y: 474, s: 1.12 },
      { x: 842, y: 500, s: 0.82 },
      { x: 926, y: 398, s: 0.76 },
      // Inner snow island cluster
      { x: 418, y: 266, s: 0.86 },
      { x: 480, y: 248, s: 1.02 },
      { x: 540, y: 274, s: 0.84 },
      { x: 452, y: 294, s: 0.72 },
      { x: 514, y: 292, s: 0.7 },
    ];
  }

  /**
   * Builds a stadium (capsule) path centered at CONFIG.TRACK.CENTER_X/Y.
   */
  _traceStadium(ctx, radius) {
    const { CENTER_X: cx, CENTER_Y: cy, HALF_STRAIGHT: hs } = CONFIG.TRACK;
    ctx.beginPath();
    ctx.moveTo(cx - hs, cy - radius);
    ctx.lineTo(cx + hs, cy - radius);
    ctx.arc(cx + hs, cy, radius, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(cx - hs, cy + radius);
    ctx.arc(cx - hs, cy, radius, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  }

  render(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = state.shakeTimer * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.drawSnowySurroundings(ctx);
    this.drawIceCircuit(ctx);
    this.drawSurfaceZones(ctx);
    this.drawCheckpoints(ctx, state.nextCheckpoint || 0);
    this.drawTrackBoundaries(ctx);
    this.drawStartLine(ctx);
    this.drawSkidMarks(ctx, state.skidMarks || []);
    this.drawInnerIsland(ctx);
    this.drawTrees(ctx);
    this.drawObstacles(ctx);
    this.drawMovingObstacles(ctx, state.movingObstacles || []);
    this.drawSprayParticles(ctx, state.sprayParticles || []);
    this.drawHitParticles(ctx, state.hitParticles || []);
    this.drawPlayer(ctx, state.player);
    this.drawSnowfall(ctx, state.elapsedTime || 0);

    ctx.restore();
  }

  drawSnowySurroundings(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, CONFIG.COLORS.SNOW_LIGHT);
    grad.addColorStop(0.55, CONFIG.COLORS.SNOW_MID);
    grad.addColorStop(1, CONFIG.COLORS.SNOW_SHADOW);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Soft snowdrifts across the backdrop
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.beginPath();
    ctx.ellipse(160, 80, 190, 62, -0.1, 0, Math.PI * 2);
    ctx.ellipse(820, 95, 210, 68, 0.12, 0, Math.PI * 2);
    ctx.ellipse(150, 480, 220, 70, 0.08, 0, Math.PI * 2);
    ctx.ellipse(800, 470, 240, 74, -0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  drawIceCircuit(ctx) {
    const { CENTER_X: cx, CENTER_Y: cy, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    const midRadius = (OUTER_RADIUS + INNER_RADIUS) / 2;

    // Outer drop shadow of the frozen circuit basin
    ctx.save();
    ctx.translate(0, 6);
    this._traceStadium(ctx, OUTER_RADIUS + 8);
    ctx.fillStyle = "rgba(25, 72, 104, 0.18)";
    ctx.fill();
    ctx.restore();

    // Base frozen ice surface
    this._traceStadium(ctx, OUTER_RADIUS);
    const iceGrad = ctx.createLinearGradient(cx, cy - OUTER_RADIUS, cx, cy + OUTER_RADIUS);
    iceGrad.addColorStop(0, CONFIG.COLORS.ICE_LIGHT);
    iceGrad.addColorStop(0.5, CONFIG.COLORS.ICE_BASE);
    iceGrad.addColorStop(1, "#5aa2c7");
    ctx.fillStyle = iceGrad;
    ctx.fill();

    // Clipped diagonal ice glare streaks
    ctx.save();
    this._traceStadium(ctx, OUTER_RADIUS);
    ctx.clip();
    ctx.fillStyle = CONFIG.COLORS.ICE_GLARE;
    for (let x = -120; x < this.width + 160; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 48, 0);
      ctx.lineTo(x - 110, this.height);
      ctx.lineTo(x - 158, this.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle dashed racing center line
    ctx.save();
    this._traceStadium(ctx, midRadius);
    ctx.strokeStyle = CONFIG.COLORS.LANE_LINE;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 16]);
    ctx.stroke();
    ctx.restore();

    // Training guide chevrons showing counter-clockwise flow around the wide turns
    this._drawGuideChevron(ctx, cx + hs + midRadius, cy, -Math.PI / 2);
    this._drawGuideChevron(ctx, cx, cy - midRadius, Math.PI);
    this._drawGuideChevron(ctx, cx - hs - midRadius, cy, Math.PI / 2);
  }

  _drawGuideChevron(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawSurfaceZones(ctx) {
    const { CENTER_X: cx, CENTER_Y: cy, HALF_STRAIGHT: hs, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    const midRadius = (OUTER_RADIUS + INNER_RADIUS) / 2;
    const bandWidth = OUTER_RADIUS - INNER_RADIUS - 4;

    ctx.save();
    this._traceStadium(ctx, OUTER_RADIUS);
    ctx.clip();

    // Slippery Ice zones on the left and right curved corners
    ctx.strokeStyle = CONFIG.SURFACES.SLIPPERY.color;
    ctx.lineWidth = bandWidth;
    ctx.beginPath();
    ctx.arc(cx + hs, cy, midRadius, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - hs, cy, midRadius, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();

    // Rough Ice zone along the top straightaway
    ctx.fillStyle = CONFIG.SURFACES.ROUGH.color;
    ctx.fillRect(cx - hs + 20, cy - OUTER_RADIUS, (hs - 20) * 2, bandWidth + 4);

    // Subtle frosted speckles inside the rough ice zone
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    for (let x = cx - hs + 34; x < cx + hs - 28; x += 22) {
      for (let y = cy - OUTER_RADIUS + 14; y < cy - INNER_RADIUS - 8; y += 18) {
        const ox = ((x * 7 + y * 3) % 9) - 4;
        const oy = ((x * 5 + y * 11) % 7) - 3;
        ctx.fillRect(x + ox, y + oy, 3, 2);
      }
    }

    // Subtle glassy sheen arcs on slippery corners
    ctx.strokeStyle = CONFIG.SURFACES.SLIPPERY.stroke;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 18]);
    ctx.beginPath();
    ctx.arc(cx + hs, cy, midRadius + 16, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - hs, cy, midRadius + 16, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.setLineDash([]);

    // Black-ice patches causing sudden traction drops
    for (const patch of CONFIG.BLACK_ICE_PATCHES) {
      ctx.save();
      ctx.translate(patch.x, patch.y);
      ctx.rotate(patch.angle);
      ctx.fillStyle = CONFIG.SURFACES.BLACK_ICE.color;
      ctx.strokeStyle = CONFIG.SURFACES.BLACK_ICE.stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mirror glint inside black ice
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-patch.rx * 0.45, -patch.ry * 0.25);
      ctx.lineTo(patch.rx * 0.15, -patch.ry * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  drawCheckpoints(ctx, nextCheckpoint) {
    CONFIG.CHECKPOINTS.forEach((cp, index) => {
      const isPassed = index < nextCheckpoint;
      const isNext = index === nextCheckpoint;
      ctx.save();
      ctx.fillStyle = isPassed
        ? "rgba(82, 224, 155, 0.25)"
        : isNext
        ? "rgba(92, 225, 255, 0.35)"
        : "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(cp.x - cp.w / 2, cp.y - cp.h / 2, cp.w, cp.h);

      if (isNext) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(cp.x - cp.w / 2, cp.y - cp.h / 2, cp.w, cp.h);
      }
      ctx.restore();
    });
  }

  drawTrackBoundaries(ctx) {
    const { OUTER_RADIUS, INNER_RADIUS, CURB_WIDTH } = CONFIG.TRACK;

    // Outer barrier rim + striped curb
    this._traceStadium(ctx, OUTER_RADIUS + CURB_WIDTH);
    ctx.strokeStyle = CONFIG.COLORS.BARRIER_OUTER;
    ctx.lineWidth = 5;
    ctx.stroke();

    this._drawStripedCurb(ctx, OUTER_RADIUS + CURB_WIDTH / 2, CURB_WIDTH);

    // Inner barrier rim + striped curb
    this._drawStripedCurb(ctx, INNER_RADIUS - CURB_WIDTH / 2, CURB_WIDTH);
    this._traceStadium(ctx, INNER_RADIUS - CURB_WIDTH);
    ctx.strokeStyle = CONFIG.COLORS.BARRIER_OUTER;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  _drawStripedCurb(ctx, radius, width) {
    ctx.save();
    this._traceStadium(ctx, radius);
    ctx.strokeStyle = CONFIG.COLORS.CURB_A;
    ctx.lineWidth = width;
    ctx.stroke();

    this._traceStadium(ctx, radius);
    ctx.strokeStyle = CONFIG.COLORS.CURB_B;
    ctx.lineWidth = width;
    ctx.setLineDash([22, 22]);
    ctx.stroke();
    ctx.restore();
  }

  drawSkidMarks(ctx, skidMarks) {
    if (!skidMarks.length) return;
    for (const mark of skidMarks) {
      ctx.fillStyle = `rgba(230, 248, 255, ${(mark.life * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawInnerIsland(ctx) {
    const { INNER_RADIUS } = CONFIG.TRACK;
    const islandRadius = INNER_RADIUS - CONFIG.TRACK.CURB_WIDTH - 2;

    this._traceStadium(ctx, islandRadius);
    const grad = ctx.createRadialGradient(
      CONFIG.TRACK.CENTER_X,
      CONFIG.TRACK.CENTER_Y - 18,
      12,
      CONFIG.TRACK.CENTER_X,
      CONFIG.TRACK.CENTER_Y,
      islandRadius + 160
    );
    grad.addColorStop(0, "#f5fbff");
    grad.addColorStop(1, CONFIG.COLORS.SNOW_MID);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  drawStartLine(ctx) {
    const { CENTER_X: cx, CENTER_Y: cy, OUTER_RADIUS, INNER_RADIUS } = CONFIG.TRACK;
    const topY = cy + INNER_RADIUS;
    const bottomY = cy + OUTER_RADIUS;
    const rows = 8;
    const cols = 2;
    const cellH = (bottomY - topY) / rows;
    const cellW = 12;
    const startX = cx - cellW;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#0d3552";
        ctx.fillRect(startX + c * cellW, topY + r * cellH, cellW, cellH);
      }
    }

    // Direction chevron right after start line
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.moveTo(cx + 38, (topY + bottomY) / 2);
    ctx.lineTo(cx + 22, (topY + bottomY) / 2 - 12);
    ctx.lineTo(cx + 26, (topY + bottomY) / 2);
    ctx.lineTo(cx + 22, (topY + bottomY) / 2 + 12);
    ctx.closePath();
    ctx.fill();
  }

  drawTrees(ctx) {
    for (const t of this.trees) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.s, t.s);

      // Tree shadow on snow
      ctx.fillStyle = "rgba(18, 56, 82, 0.16)";
      ctx.beginPath();
      ctx.ellipse(5, 6, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pine layers
      ctx.fillStyle = CONFIG.COLORS.TREE_DARK;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = CONFIG.COLORS.TREE_LIGHT;
      ctx.beginPath();
      ctx.arc(-1, -1, 12, 0, Math.PI * 2);
      ctx.fill();

      // Snow cap
      ctx.fillStyle = CONFIG.COLORS.TREE_SNOW;
      ctx.beginPath();
      ctx.arc(-2, -2, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawObstacles(ctx) {
    for (const obs of CONFIG.OBSTACLES) {
      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Shadow
      ctx.fillStyle = "rgba(10, 42, 66, 0.25)";
      ctx.beginPath();
      ctx.ellipse(2, 4, obs.r, obs.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      if (obs.type === "cone") {
        // Racing safety cone
        ctx.fillStyle = "#ff6b35";
        ctx.strokeStyle = "#0d3552";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f2f9fd";
        ctx.beginPath();
        ctx.arc(0, 0, obs.r * 0.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff6b35";
        ctx.beginPath();
        ctx.arc(0, 0, obs.r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Frosted ice boulder
        ctx.fillStyle = "#5c8aa8";
        ctx.strokeStyle = "#0d3552";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(obs.r, -2);
        ctx.lineTo(obs.r * 0.5, obs.r * 0.85);
        ctx.lineTo(-obs.r * 0.6, obs.r * 0.78);
        ctx.lineTo(-obs.r, 0);
        ctx.lineTo(-obs.r * 0.55, -obs.r * 0.82);
        ctx.lineTo(obs.r * 0.55, -obs.r * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Highlight facet
        ctx.fillStyle = "rgba(220, 244, 255, 0.55)";
        ctx.beginPath();
        ctx.moveTo(-obs.r * 0.4, -obs.r * 0.55);
        ctx.lineTo(obs.r * 0.35, -obs.r * 0.52);
        ctx.lineTo(obs.r * 0.1, 0);
        ctx.lineTo(-obs.r * 0.55, -obs.r * 0.1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawMovingObstacles(ctx, obstacles) {
    for (const obs of obstacles) {
      // Subtle dashed rail showing patrol path
      ctx.save();
      ctx.strokeStyle = "rgba(255, 107, 53, 0.35)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      if (obs.axis === "y") {
        ctx.moveTo(obs.x, obs.min);
        ctx.lineTo(obs.x, obs.max);
      } else {
        ctx.moveTo(obs.min, obs.y);
        ctx.lineTo(obs.max, obs.y);
      }
      ctx.stroke();
      ctx.restore();

      // Moving hazard drone / ice sweeper
      ctx.save();
      ctx.translate(obs.x, obs.y);

      ctx.fillStyle = "rgba(10, 42, 66, 0.28)";
      ctx.beginPath();
      ctx.ellipse(2, 4, obs.r, obs.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e63946";
      ctx.strokeStyle = "#0d3552";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warning ring
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(0, 0, obs.r * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawSprayParticles(ctx, particles) {
    if (!particles.length) return;
    for (const sp of particles) {
      ctx.fillStyle = `rgba(240, 250, 255, ${(sp.life * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHitParticles(ctx, particles) {
    if (!particles.length) return;
    for (const hp of particles) {
      ctx.fillStyle = `rgba(255, 209, 102, ${(hp.life * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, hp.r * hp.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlayer(ctx, player) {
    const len = CONFIG.PLAYER.LENGTH;
    const wid = CONFIG.PLAYER.WIDTH;
    const halfL = len / 2;
    const halfW = wid / 2;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Ground drop shadow
    ctx.save();
    ctx.translate(2, 4);
    ctx.rotate(player.angle);
    ctx.fillStyle = CONFIG.COLORS.SHADOW;
    ctx.beginPath();
    ctx.roundRect(-halfL, -halfW, len, wid, 6);
    ctx.fill();
    ctx.restore();

    ctx.rotate(player.angle);

    // Rear wheels
    ctx.fillStyle = "#162430";
    ctx.fillRect(-halfL + 3, -halfW - 2.5, 9, 4.5);
    ctx.fillRect(-halfL + 3, halfW - 2, 9, 4.5);

    // Front wheels (rotate slightly with steering input)
    for (const wy of [-halfW - 0.5, halfW + 0.5]) {
      ctx.save();
      ctx.translate(halfL - 9, wy);
      ctx.rotate(player.steerAngle || 0);
      ctx.fillStyle = "#162430";
      ctx.fillRect(-4.5, -2.2, 9, 4.4);
      ctx.restore();
    }

    // Main car chassis
    ctx.fillStyle = CONFIG.COLORS.PLAYER_ACCENT;
    ctx.strokeStyle = CONFIG.COLORS.BARRIER_OUTER;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-halfL, -halfW + 1, len, wid - 2, [4, 9, 9, 4]);
    ctx.fill();
    ctx.stroke();

    // Center racing stripe
    ctx.fillStyle = CONFIG.COLORS.PLAYER;
    ctx.fillRect(-halfL + 2, -2.5, len - 5, 5);

    // Cockpit windshield / canopy
    ctx.fillStyle = "#153a54";
    ctx.beginPath();
    ctx.roundRect(-6, -halfW + 4.5, 13, wid - 9, 4);
    ctx.fill();

    // Windshield highlight
    ctx.fillStyle = "rgba(195, 240, 255, 0.55)";
    ctx.beginPath();
    ctx.roundRect(1, -halfW + 5.5, 4, wid - 11, 2);
    ctx.fill();

    // Rear spoiler
    ctx.fillStyle = CONFIG.COLORS.BARRIER_OUTER;
    ctx.fillRect(-halfL + 1, -halfW + 0.5, 4, wid - 1);

    // Headlights
    ctx.fillStyle = "#fff8c7";
    ctx.fillRect(halfL - 3, -halfW + 3.5, 2.5, 3.2);
    ctx.fillRect(halfL - 3, halfW - 6.7, 2.5, 3.2);

    ctx.restore();
  }

  drawSnowfall(ctx, time) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    for (const f of this.snowflakes) {
      const y = (f.y + time * f.speed) % this.height;
      const x = (f.x + Math.sin(time * 0.9 + f.phase) * f.drift + this.width) % this.width;
      ctx.beginPath();
      ctx.arc(x, y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
