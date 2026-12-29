/**
 * Ice Circuit — Track Designer & Renderer
 * Phase 3: Closed Catmull-Rom icy racing circuit, snowy landscape,
 * striped curbs, guard posts, start/finish gantry, and winter scenery.
 *
 * Pre-renders the static track & scenery to an offscreen canvas for smooth 60 FPS.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Track = class Track {
  constructor(levelDef) {
    this.cfg = window.IceCircuit.Config;

    // Offscreen static track layer (2x resolution for crispness on high-DPI screens)
    this._cacheScale = 2;
    this._cacheCanvas = document.createElement("canvas");
    this._cacheCanvas.width = this.cfg.CANVAS_WIDTH * this._cacheScale;
    this._cacheCanvas.height = this.cfg.CANVAS_HEIGHT * this._cacheScale;

    this.loadLevel(levelDef || this.cfg.LEVELS[1]);
  }

  /**
   * Loads a level definition, rebuilds geometry/scenery, and re-bakes the track canvas.
   */
  loadLevel(levelDef) {
    this.levelDef = levelDef || this.cfg.LEVELS[1];
    this.roadWidth = this.levelDef.roadWidth || this.cfg.TRACK.ROAD_WIDTH;
    this.roadHalfWidth = this.roadWidth / 2;
    this.curbWidth = this.levelDef.curbWidth || this.cfg.TRACK.CURB_WIDTH;
    this.boundaryHalfWidth = this.roadHalfWidth + this.curbWidth;
    this.showGuideArrows = !!this.levelDef.showGuideArrows;

    this.controlPoints = this.levelDef.controlPoints;

    this.points = this._sampleClosedSpline(
      this.controlPoints,
      this.cfg.TRACK.SPLINE_SAMPLES
    );
    this._computeGeometry();

    // Start/finish line positioned along the lower straight
    this.startIndex = Math.floor(this.points.length * 0.08);

    // 4 evenly spaced checkpoint gates for accurate lap counting
    this.checkpoints = this._createCheckpoints();

    // Distinct icy road surface zones (black ice, wet slush, snow drift, grit ice)
    this.surfaceZones = this._createSurfaceZones(this.levelDef.surfaces || []);

    // Precompute decorative object positions safely clear of the road
    this.trees = this._placeTrees();
    this.rocks = this._placeRocks();
    this.crystals = this._placeCrystals();
    this.lamps = this._placeLamps();
    this.chevrons = this._placeCornerChevrons();

    this._bakeStaticTrack();
  }

  _createCheckpoints() {
    const n = this.points.length;
    const fractions = [0.25, 0.5, 0.75];
    return fractions.map((frac, order) => {
      const idx = (this.startIndex + Math.floor(n * frac)) % n;
      const p = this.points[idx];
      return {
        index: order,
        x: p.x,
        y: p.y,
        tx: p.tx,
        ty: p.ty,
        nx: p.nx,
        ny: p.ny,
        angle: Math.atan2(p.ty, p.tx),
        radius: this.roadHalfWidth + 28
      };
    });
  }

  /**
   * Returns true if (x, y) is crossing the start/finish line zone.
   */
  isAtStartLine(x, y) {
    const p = this.points[this.startIndex];
    const dx = x - p.x;
    const dy = y - p.y;
    const along = Math.abs(dx * p.tx + dy * p.ty);
    const across = Math.abs(dx * p.nx + dy * p.ny);
    return along <= 24 && across <= this.boundaryHalfWidth + 14;
  }

  /**
   * Returns true if (x, y) is within the specified checkpoint gate.
   */
  isAtCheckpoint(index, x, y) {
    const cp = this.checkpoints[index];
    if (!cp) return false;
    return Math.hypot(x - cp.x, y - cp.y) <= cp.radius;
  }

  /**
   * Returns the start/finish position and forward heading angle (radians).
   * Ready for Phase 4 player vehicle spawning.
   */
  getStartTransform() {
    const pt = this.points[this.startIndex];
    return {
      x: pt.x,
      y: pt.y,
      angle: Math.atan2(pt.ty, pt.tx)
    };
  }

  /**
   * Returns the closest distance from (x, y) to the track centerline.
   */
  distanceToCenterline(x, y) {
    let minSq = Infinity;
    for (let i = 0; i < this.points.length; i++) {
      const dx = x - this.points[i].x;
      const dy = y - this.points[i].y;
      const dSq = dx * dx + dy * dy;
      if (dSq < minSq) minSq = dSq;
    }
    return Math.sqrt(minSq);
  }

  /**
   * Helper for future collision / off-road checks.
   */
  isPointOnRoad(x, y) {
    return this.distanceToCenterline(x, y) <= this.roadHalfWidth;
  }

  /**
   * Returns the surface type under (x, y) for the ice traction system:
   * "black_ice" | "slush" | "powder" | "frosted" | "ice" | "curb" | "snow"
   */
  getSurfaceAt(x, y) {
    // Check special road surface zones first
    for (const zone of this.surfaceZones) {
      const dx = x - zone.x;
      const dy = y - zone.y;
      const cos = Math.cos(-zone.angle);
      const sin = Math.sin(-zone.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const norm = (lx * lx) / (zone.rx * zone.rx) + (ly * ly) / (zone.ry * zone.ry);
      if (norm <= 1) {
        return zone.type;
      }
    }

    const dist = this.distanceToCenterline(x, y);
    if (dist <= this.roadHalfWidth) {
      return "ice";
    }
    if (dist <= this.boundaryHalfWidth) {
      return "curb";
    }
    return "snow";
  }

  _createSurfaceZones(placements) {
    const n = this.points.length;
    return placements.map((item) => {
      const p = this.points[Math.floor(item.frac * n)];
      return {
        type: item.type,
        baseType: item.type,
        cycle: Array.isArray(item.cycle) && item.cycle.length > 1 ? item.cycle : null,
        cyclePeriod: item.cyclePeriod || 9,
        x: p.x + p.nx * item.side,
        y: p.y + p.ny * item.side,
        angle: Math.atan2(p.ty, p.tx),
        rx: item.rx,
        ry: item.ry,
        phase: item.frac * Math.PI * 2
      };
    });
  }

  /**
   * Advances changing ice surface zones on advanced levels (Levels 3–5).
   */
  updateSurfaces(elapsed) {
    for (const z of this.surfaceZones) {
      if (!z.cycle) continue;
      const idx = Math.floor((elapsed + z.phase) / z.cyclePeriod) % z.cycle.length;
      z.type = z.cycle[idx];
    }
  }

  /**
   * Draws the pre-baked track & snowy scenery plus dynamic surfaces & accents.
   */
  draw(ctx, elapsed, isFinalLap = false, nextCheckpoint = 0, passedAllCheckpoints = false) {
    const { CANVAS_WIDTH: w, CANVAS_HEIGHT: h } = this.cfg;
    ctx.drawImage(this._cacheCanvas, 0, 0, w, h);
    this._drawSurfaceZones(ctx, true);
    this._drawCheckpoints(ctx, elapsed, nextCheckpoint, passedAllCheckpoints);
    this._drawAnimatedLamps(ctx, elapsed);
    this._drawStartGantryLights(ctx, elapsed, isFinalLap);
  }

  _drawCheckpoints(ctx, elapsed, nextCheckpoint, passedAllCheckpoints) {
    if (!this.checkpoints || !this.checkpoints.length) return;
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 5.2);

    ctx.save();
    for (let i = 0; i < this.checkpoints.length; i++) {
      const cp = this.checkpoints[i];
      const isCompleted = passedAllCheckpoints || i < nextCheckpoint;
      const isNext = !passedAllCheckpoints && i === nextCheckpoint;

      ctx.save();
      ctx.translate(cp.x, cp.y);
      ctx.rotate(cp.angle);

      const halfRoad = this.roadHalfWidth - 2;

      if (isNext) {
        // Active pulsing cyan checkpoint strip across the road
        ctx.fillStyle = `rgba(92, 225, 255, ${(0.18 + pulse * 0.16).toFixed(3)})`;
        ctx.fillRect(-7, -halfRoad, 14, halfRoad * 2);

        ctx.strokeStyle = `rgba(157, 240, 255, ${(0.72 + pulse * 0.25).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(0, -halfRoad);
        ctx.lineTo(0, halfRoad);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (isCompleted) {
        // Subtle green cleared strip
        ctx.strokeStyle = "rgba(86, 227, 159, 0.55)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, -halfRoad);
        ctx.lineTo(0, halfRoad);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Quiet frost marker strip for upcoming checkpoints
        ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(0, -halfRoad);
        ctx.lineTo(0, halfRoad);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Gate pylons on both edges of the road
      for (const side of [-1, 1]) {
        const py = side * (this.boundaryHalfWidth + 1);
        ctx.fillStyle = "#163b5a";
        ctx.beginPath();
        ctx.arc(0, py, isNext ? 6.5 : 5, 0, Math.PI * 2);
        ctx.fill();

        if (isNext) {
          ctx.fillStyle = `rgba(92, 225, 255, ${(0.35 + pulse * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, py, 9.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isCompleted ? "#56e39f" : isNext ? "#9df0ff" : "#8eb4c9";
        ctx.beginPath();
        ctx.arc(0, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Tiny upright CP label next to the active gate so it's easy to spot
      if (isNext) {
        const lx = cp.x + cp.nx * (this.boundaryHalfWidth + 16);
        const ly = cp.y + cp.ny * (this.boundaryHalfWidth + 16);
        ctx.save();
        ctx.fillStyle = "rgba(8, 28, 46, 0.85)";
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(lx - 18, ly - 8, 36, 16, 5);
        } else {
          ctx.rect(lx - 18, ly - 8, 36, 16);
        }
        ctx.fill();
        ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
        ctx.fillStyle = "#9df0ff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`CP ${i + 1}`, lx, ly);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _sampleClosedSpline(ctrl, totalSamples) {
    const n = ctrl.length;
    const result = [];

    for (let i = 0; i < totalSamples; i++) {
      const u = (i / totalSamples) * n;
      const idx = Math.floor(u);
      const t = u - idx;

      const p0 = ctrl[(idx - 1 + n) % n];
      const p1 = ctrl[idx % n];
      const p2 = ctrl[(idx + 1) % n];
      const p3 = ctrl[(idx + 2) % n];

      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);

      result.push({ x, y, tx: 1, ty: 0, nx: 0, ny: -1, dist: 0 });
    }

    return result;
  }

  _computeGeometry() {
    const n = this.points.length;
    let total = 0;

    for (let i = 0; i < n; i++) {
      const prev = this.points[(i - 1 + n) % n];
      const next = this.points[(i + 1) % n];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;

      this.points[i].tx = dx / len;
      this.points[i].ty = dy / len;
      this.points[i].nx = -this.points[i].ty;
      this.points[i].ny = this.points[i].tx;

      if (i > 0) {
        total += Math.hypot(
          this.points[i].x - prev.x,
          this.points[i].y - prev.y
        );
      }
      this.points[i].dist = total;
    }

    this.totalLength = total;
  }

  _traceCenterline(ctx) {
    const pts = this.points;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
  }

  _bakeStaticTrack() {
    const ctx = this._cacheCanvas.getContext("2d");
    const { CANVAS_WIDTH: w, CANVAS_HEIGHT: h } = this.cfg;

    ctx.save();
    ctx.scale(this._cacheScale, this._cacheScale);

    // 1. Snowy surroundings & frozen infield pond
    this._drawSnowBackground(ctx, w, h);
    this._drawFrozenPond(ctx);

    // 2. Track outer shadow & snowbank rim
    this._drawTrackSnowBanks(ctx);

    // 3. Striped road boundaries (curbs) & subtle guard posts
    this._drawCurbs(ctx);

    // 4. Icy road surface, gloss streaks, frost cracks & static special surface zones
    this._drawIcyRoad(ctx);
    this._drawSurfaceZones(ctx, false);
    if (this.showGuideArrows) {
      this._drawGuideArrows(ctx);
    }

    // 5. Start/finish checkered line, grid slots, and spectator canopy
    this._drawStartingGrid(ctx);
    this._drawStartFinishLine(ctx);
    this._drawPitCanopy(ctx);

    // 6. Decorative objects (corner chevrons, rocks, crystals, trees, lamp posts)
    this._drawCornerChevrons(ctx);
    this._drawRocks(ctx);
    this._drawCrystals(ctx);
    this._drawTrees(ctx);
    this._drawLampPosts(ctx);

    // 7. Subtle arctic frost border vignette
    this._drawEdgeFrame(ctx, w, h);

    ctx.restore();
  }

  _drawSnowBackground(ctx, w, h) {
    const { COLORS } = this.cfg;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, COLORS.snowLight);
    grad.addColorStop(0.5, COLORS.snowMid);
    grad.addColorStop(1, COLORS.snowDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft sculpted snow drifts for depth
    const drifts = [
      { x: 120, y: 80, rx: 190, ry: 72, a: -0.2 },
      { x: 690, y: 95, rx: 170, ry: 68, a: 0.25 },
      { x: 400, y: 315, rx: 220, ry: 95, a: -0.06 },
      { x: 95, y: 540, rx: 185, ry: 70, a: 0.14 },
      { x: 710, y: 530, rx: 180, ry: 74, a: -0.18 }
    ];

    for (const d of drifts) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.a);
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.ellipse(0, -6, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.snowShadow;
      ctx.beginPath();
      ctx.ellipse(4, 8, d.rx * 0.92, d.ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine snow sparkle speckles across the ground
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    for (let i = 0; i < 95; i++) {
      const sx = ((i * 173 + 41) % 790) + 5;
      const sy = ((i * 257 + 29) % 590) + 5;
      const r = (i % 3 === 0) ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFrozenPond(ctx) {
    const { COLORS } = this.cfg;
    ctx.save();
    ctx.translate(390, 326);
    ctx.rotate(-0.14);

    // Snow rim around pond
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ice pond gradient
    const pGrad = ctx.createRadialGradient(-24, -14, 12, 0, 0, 106);
    pGrad.addColorStop(0, "#bdeeff");
    pGrad.addColorStop(0.55, COLORS.pondLight);
    pGrad.addColorStop(1, COLORS.pondDeep);
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal shine bands across pond ice
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 48, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.moveTo(-80, -50);
    ctx.lineTo(-42, -50);
    ctx.lineTo(-10, 50);
    ctx.lineTo(-48, 50);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -50);
    ctx.lineTo(28, -50);
    ctx.lineTo(60, 50);
    ctx.lineTo(42, 50);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 48, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawTrackSnowBanks(ctx) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Grounded outer shadow
    this._traceCenterline(ctx);
    ctx.strokeStyle = "rgba(38, 76, 112, 0.26)";
    ctx.lineWidth = this.roadWidth + this.curbWidth * 2 + 16;
    ctx.stroke();

    // Raised bright snow berm flanking the road
    this._traceCenterline(ctx);
    ctx.strokeStyle = "#f4fbff";
    ctx.lineWidth = this.roadWidth + this.curbWidth * 2 + 8;
    ctx.stroke();

    // Dark outer barrier lip
    this._traceCenterline(ctx);
    ctx.strokeStyle = this.cfg.COLORS.barrierOuter;
    ctx.lineWidth = this.roadWidth + this.curbWidth * 2 + 2;
    ctx.stroke();

    ctx.restore();
  }

  _drawCurbs(ctx) {
    const { COLORS } = this.cfg;
    const pts = this.points;
    const n = pts.length;
    const stripeLen = 18;

    ctx.save();
    // Base white boundary strip
    this._traceCenterline(ctx);
    ctx.lineJoin = "round";
    ctx.strokeStyle = COLORS.curbB;
    ctx.lineWidth = this.roadWidth + this.curbWidth * 2 - 2;
    ctx.stroke();

    // Alternating red/white striped curbs along outer and inner edges
    for (let i = 0; i < n; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const stripeIndex = Math.floor(p1.dist / stripeLen);
      if (stripeIndex % 2 !== 0) continue;

      const inner = this.roadHalfWidth - 1;
      const outer = this.roadHalfWidth + this.curbWidth - 1;

      ctx.fillStyle = COLORS.curbA;

      // Left / outer side curb block
      ctx.beginPath();
      ctx.moveTo(p1.x + p1.nx * inner, p1.y + p1.ny * inner);
      ctx.lineTo(p1.x + p1.nx * outer, p1.y + p1.ny * outer);
      ctx.lineTo(p2.x + p2.nx * outer, p2.y + p2.ny * outer);
      ctx.lineTo(p2.x + p2.nx * inner, p2.y + p2.ny * inner);
      ctx.closePath();
      ctx.fill();

      // Right / inner side curb block
      ctx.beginPath();
      ctx.moveTo(p1.x - p1.nx * inner, p1.y - p1.ny * inner);
      ctx.lineTo(p1.x - p1.nx * outer, p1.y - p1.ny * outer);
      ctx.lineTo(p2.x - p2.nx * outer, p2.y - p2.ny * outer);
      ctx.lineTo(p2.x - p2.nx * inner, p2.y - p2.ny * inner);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp dark edge line between curb and icy road
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = this.roadWidth + 2;
    this._traceCenterline(ctx);
    ctx.stroke();

    ctx.restore();
  }

  _drawIcyRoad(ctx) {
    const { COLORS } = this.cfg;

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Outer deeper ice shoulder
    this._traceCenterline(ctx);
    ctx.strokeStyle = COLORS.roadEdge;
    ctx.lineWidth = this.roadWidth;
    ctx.stroke();

    // Primary glacier ice driving surface
    this._traceCenterline(ctx);
    ctx.strokeStyle = COLORS.roadBase;
    ctx.lineWidth = this.roadWidth - 6;
    ctx.stroke();

    // Brighter polished ice center lane
    this._traceCenterline(ctx);
    ctx.strokeStyle = COLORS.roadMid;
    ctx.lineWidth = this.roadWidth - 26;
    ctx.stroke();

    // Soft glossy ice sheen ribbon
    this._traceCenterline(ctx);
    ctx.strokeStyle = COLORS.roadGlint;
    ctx.lineWidth = 14;
    ctx.stroke();

    // Subtle hairline ice cracks & frost scratches clipped to the road
    ctx.save();
    this._traceCenterline(ctx);
    ctx.lineWidth = this.roadWidth - 8;
    ctx.strokeStyle = "rgba(255,255,255,0.01)";
    ctx.stroke();

    ctx.strokeStyle = COLORS.roadCrack;
    ctx.lineWidth = 1.2;
    for (let i = 4; i < this.points.length; i += 14) {
      const p = this.points[i];
      const offset = ((i % 28 === 4) ? 1 : -1) * 20;
      const sx = p.x + p.nx * offset;
      const sy = p.y + p.ny * offset;
      ctx.beginPath();
      ctx.moveTo(sx - p.tx * 14, sy - p.ty * 14);
      ctx.lineTo(sx + p.nx * 8, sy + p.ny * 8);
      ctx.lineTo(sx + p.tx * 12 + p.nx * 4, sy + p.ty * 12 + p.ny * 4);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle skate / tire groove lines
    ctx.strokeStyle = "rgba(42, 102, 148, 0.2)";
    ctx.lineWidth = 2;
    for (const lane of [-18, 18]) {
      ctx.beginPath();
      for (let i = 0; i < this.points.length; i++) {
        const p = this.points[i];
        const gx = p.x + p.nx * lane;
        const gy = p.y + p.ny * lane;
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Crisp dashed center racing line
    ctx.strokeStyle = COLORS.centerLine;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 16]);
    this._traceCenterline(ctx);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  _drawSurfaceZones(ctx, dynamicOnly = false) {
    ctx.save();
    for (const z of this.surfaceZones) {
      const isDynamic = !!z.cycle;
      if (dynamicOnly ? !isDynamic : isDynamic) continue;
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.angle);

      if (z.type === "black_ice") {
        // Mirror black-ice sheen (ultra-slippery)
        const grad = ctx.createRadialGradient(-z.rx * 0.2, -z.ry * 0.2, 4, 0, 0, z.rx);
        grad.addColorStop(0, "rgba(218, 250, 255, 0.76)");
        grad.addColorStop(0.5, "rgba(62, 152, 212, 0.66)");
        grad.addColorStop(1, "rgba(32, 92, 146, 0.28)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
        ctx.beginPath();
        ctx.moveTo(-z.rx * 0.65, -z.ry);
        ctx.lineTo(-z.rx * 0.35, -z.ry);
        ctx.lineTo(z.rx * 0.05, z.ry);
        ctx.lineTo(-z.rx * 0.25, z.ry);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "rgba(225, 250, 255, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (z.type === "slush") {
        // Wet teal-blue slush / melted ice zone (heavy drag)
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, z.rx);
        grad.addColorStop(0, "rgba(58, 126, 154, 0.72)");
        grad.addColorStop(0.65, "rgba(74, 143, 168, 0.54)");
        grad.addColorStop(1, "rgba(74, 143, 168, 0.14)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle water ripple rings
        ctx.strokeStyle = "rgba(205, 240, 250, 0.36)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(-8, -2, z.rx * 0.48, z.ry * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(12, 4, z.rx * 0.28, z.ry * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (z.type === "powder") {
        // Wind-blown soft white snow drift encroaching on the road
        const grad = ctx.createRadialGradient(-4, -3, 6, 0, 0, z.rx);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        grad.addColorStop(0.7, "rgba(235, 248, 255, 0.78)");
        grad.addColorStop(1, "rgba(218, 240, 252, 0.2)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(130, 178, 210, 0.22)";
        ctx.beginPath();
        ctx.ellipse(4, 6, z.rx * 0.72, z.ry * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.type === "frosted") {
        // Textured rough/gritted ice patch (high grip & crisp acceleration!)
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(164, 198, 214, 0.62)";
        ctx.fill();
        ctx.clip();

        // Cross-hatch grit texture
        ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
        ctx.lineWidth = 1.2;
        for (let gx = -z.rx - 20; gx <= z.rx + 20; gx += 10) {
          ctx.beginPath();
          ctx.moveTo(gx, -z.ry);
          ctx.lineTo(gx + 14, z.ry);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(38, 72, 94, 0.24)";
        for (let i = 0; i < 28; i++) {
          const sx = ((i * 29) % (z.rx * 2)) - z.rx;
          const sy = ((i * 19) % (z.ry * 2)) - z.ry;
          ctx.fillRect(sx, sy, 2.2, 2.2);
        }
        ctx.restore();

        ctx.strokeStyle = "rgba(86, 227, 159, 0.58)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  _drawGuideArrows(ctx) {
    const n = this.points.length;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 0; i < 6; i++) {
      const frac = (i / 6 + 0.14) % 1;
      const p = this.points[Math.floor(frac * n)];
      const angle = Math.atan2(p.ty, p.tx);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(5, 0);
      ctx.lineTo(-7, 9);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawStartingGrid(ctx) {
    const n = this.points.length;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 2.2;

    const offsets = [
      { back: 6, side: -16 },
      { back: 12, side: 16 },
      { back: 18, side: -16 },
      { back: 24, side: 16 }
    ];

    for (const slot of offsets) {
      const idx = (this.startIndex - slot.back + n) % n;
      const p = this.points[idx];
      const angle = Math.atan2(p.ty, p.tx);
      const sx = p.x + p.nx * slot.side;
      const sy = p.y + p.ny * slot.side;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(10, -10);
      ctx.lineTo(10, 10);
      ctx.lineTo(-6, 10);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawStartFinishLine(ctx) {
    const p = this.points[this.startIndex];
    const angle = Math.atan2(p.ty, p.tx);
    const cols = 2;
    const rows = 10;
    const sqW = 8;
    const sqH = (this.roadWidth - 4) / rows;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    // Checkered finish strip
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = (c + r) % 2 === 0 ? "#ffffff" : "#112b42";
        ctx.fillRect(
          (c - cols / 2) * sqW,
          -this.roadHalfWidth + 2 + r * sqH,
          sqW,
          sqH
        );
      }
    }

    // Subtle overhead start/finish gantry arch shadows + side towers
    ctx.fillStyle = "rgba(10, 32, 52, 0.18)";
    ctx.fillRect(6, -this.boundaryHalfWidth - 2, 10, this.boundaryHalfWidth * 2 + 4);

    // Gantry pillar caps on each edge of the track with tiny checkered flags
    for (const side of [-1, 1]) {
      const py = side * (this.boundaryHalfWidth + 2);
      ctx.fillStyle = "#163b5a";
      ctx.fillRect(-8, py - 7, 16, 14);
      ctx.fillStyle = "#5ce1ff";
      ctx.fillRect(-6, py - 2, 12, 4);

      // Tiny checkered finish pennant extending outward
      const flagY = side > 0 ? py + 7 : py - 15;
      for (let fc = 0; fc < 2; fc++) {
        for (let fr = 0; fr < 2; fr++) {
          ctx.fillStyle = (fc + fr) % 2 === 0 ? "#ffffff" : "#112b42";
          ctx.fillRect(-5 + fc * 5, flagY + fr * 4, 5, 4);
        }
      }
    }

    // Subtle "FINISH" label painted right ahead of the checkered strip
    ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(-18, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("FINISH", 0, 0);
    ctx.restore();

    ctx.restore();
  }

  _drawPitCanopy(ctx) {
    const p = this.points[this.startIndex];
    const x = p.x + 12;
    const y = p.y + 72;

    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = "rgba(32, 68, 99, 0.24)";
    ctx.fillRect(-54, -8, 112, 26);

    // Snow-topped arctic pit/spectator canopy
    ctx.fillStyle = "#1b4568";
    ctx.fillRect(-56, -12, 112, 24);

    // Striped cyan/white awning edge
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#e8f7ff" : "#e84a5f";
      ctx.fillRect(-56 + i * 14, -12, 14, 6);
    }

    // Snow blanket on roof
    ctx.fillStyle = "#f4fbff";
    ctx.fillRect(-54, -4, 108, 13);

    ctx.strokeStyle = "#8bc8e8";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-56, -12, 112, 24);

    ctx.restore();
  }

  _placeTrees() {
    const candidates = [
      // Outer top-left grove
      { x: 42, y: 58, s: 1.05 },
      { x: 96, y: 44, s: 0.92 },
      { x: 158, y: 38, s: 1.0 },
      { x: 38, y: 124, s: 0.88 },
      { x: 36, y: 206, s: 0.96 },
      // Outer top-center & top-right
      { x: 332, y: 54, s: 1.02 },
      { x: 388, y: 42, s: 0.88 },
      { x: 472, y: 38, s: 0.95 },
      { x: 668, y: 48, s: 1.1 },
      { x: 734, y: 78, s: 0.95 },
      { x: 758, y: 152, s: 1.02 },
      // Outer right & bottom-right
      { x: 760, y: 248, s: 0.9 },
      { x: 764, y: 388, s: 1.06 },
      { x: 742, y: 488, s: 1.12 },
      { x: 682, y: 548, s: 0.96 },
      // Outer bottom-left
      { x: 44, y: 386, s: 0.95 },
      { x: 48, y: 474, s: 1.05 },
      { x: 86, y: 548, s: 0.92 },
      { x: 162, y: 560, s: 0.88 },
      // Infield trees framing the frozen pond
      { x: 246, y: 278, s: 0.86 },
      { x: 268, y: 356, s: 0.8 },
      { x: 528, y: 264, s: 0.88 },
      { x: 544, y: 364, s: 0.82 }
    ];

    const minClearance = this.boundaryHalfWidth + 22;
    return candidates.filter((t) => this.distanceToCenterline(t.x, t.y) >= minClearance);
  }

  _placeRocks() {
    const candidates = [
      { x: 294, y: 264, r: 13 },
      { x: 492, y: 382, r: 14 },
      { x: 60, y: 292, r: 12 },
      { x: 736, y: 292, r: 11 },
      { x: 438, y: 564, r: 12 },
      { x: 232, y: 46, r: 13 },
      { x: 626, y: 552, r: 11 }
    ];
    const minClearance = this.boundaryHalfWidth + 16;
    return candidates.filter((r) => this.distanceToCenterline(r.x, r.y) >= minClearance);
  }

  _placeCrystals() {
    const candidates = [
      { x: 292, y: 392, s: 0.9 },
      { x: 498, y: 296, s: 1.0 },
      { x: 742, y: 210, s: 0.85 },
      { x: 58, y: 536, s: 0.92 },
      { x: 542, y: 42, s: 0.88 }
    ];
    const minClearance = this.boundaryHalfWidth + 16;
    return candidates.filter((c) => this.distanceToCenterline(c.x, c.y) >= minClearance);
  }

  _placeLamps() {
    const indices = [0.02, 0.16, 0.28, 0.42, 0.56, 0.72, 0.86];
    const n = this.points.length;
    const distFromCenter = this.boundaryHalfWidth + 12;

    return indices.map((frac) => {
      const idx = Math.floor(frac * n);
      const p = this.points[idx];
      return {
        x: p.x + p.nx * distFromCenter,
        y: p.y + p.ny * distFromCenter,
        phase: frac * Math.PI * 2
      };
    });
  }

  _placeCornerChevrons() {
    // High-visibility directional chevron boards on key outer turns
    const placements = [
      { frac: 0.20, side: 1 },
      { frac: 0.23, side: 1 },
      { frac: 0.36, side: 1 },
      { frac: 0.48, side: 1 },
      { frac: 0.70, side: 1 },
      { frac: 0.82, side: 1 }
    ];

    const n = this.points.length;
    const offset = this.boundaryHalfWidth + 11;

    return placements.map((item) => {
      const p = this.points[Math.floor(item.frac * n)];
      return {
        x: p.x + p.nx * item.side * offset,
        y: p.y + p.ny * item.side * offset,
        angle: Math.atan2(p.ty, p.tx)
      };
    });
  }

  _drawCornerChevrons(ctx) {
    for (const c of this.chevrons) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);

      ctx.fillStyle = "#163b5a";
      ctx.fillRect(-9, -4, 18, 8);

      ctx.strokeStyle = "#5ce1ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -2.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(-4, 2.5);
      ctx.moveTo(2, -2.5);
      ctx.lineTo(6, 0);
      ctx.lineTo(2, 2.5);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawRocks(ctx) {
    const { COLORS } = this.cfg;
    for (const rock of this.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);

      // Ground shadow
      ctx.fillStyle = COLORS.treeShadow;
      ctx.beginPath();
      ctx.ellipse(3, 5, rock.r * 1.15, rock.r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main icy rock polygon
      ctx.fillStyle = COLORS.rockDark;
      ctx.beginPath();
      ctx.moveTo(-rock.r, 2);
      ctx.lineTo(-rock.r * 0.55, -rock.r * 0.85);
      ctx.lineTo(rock.r * 0.45, -rock.r * 0.78);
      ctx.lineTo(rock.r * 1.0, 0);
      ctx.lineTo(rock.r * 0.6, rock.r * 0.72);
      ctx.lineTo(-rock.r * 0.65, rock.r * 0.68);
      ctx.closePath();
      ctx.fill();

      // Lit upper facet
      ctx.fillStyle = COLORS.rockMid;
      ctx.beginPath();
      ctx.moveTo(-rock.r * 0.7, 0);
      ctx.lineTo(-rock.r * 0.45, -rock.r * 0.75);
      ctx.lineTo(rock.r * 0.42, -rock.r * 0.68);
      ctx.lineTo(rock.r * 0.25, 0.5);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = COLORS.rockLight;
      ctx.beginPath();
      ctx.moveTo(-rock.r * 0.5, -rock.r * 0.68);
      ctx.lineTo(rock.r * 0.42, -rock.r * 0.68);
      ctx.lineTo(rock.r * 0.68, -rock.r * 0.22);
      ctx.lineTo(-rock.r * 0.15, -rock.r * 0.18);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  _drawCrystals(ctx) {
    const { COLORS } = this.cfg;
    for (const c of this.crystals) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.s, c.s);

      // Soft ice glow base
      ctx.fillStyle = "rgba(92, 225, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      const shards = [
        { a: -0.45, h: 15, w: 5 },
        { a: 0.08, h: 19, w: 6 },
        { a: 0.58, h: 13, w: 4.5 }
      ];

      for (const sh of shards) {
        ctx.save();
        ctx.rotate(sh.a);
        ctx.fillStyle = COLORS.crystalEdge;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(sh.w, 0);
        ctx.lineTo(0, 4);
        ctx.lineTo(-sh.w, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = COLORS.crystalCore;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(0, 4);
        ctx.lineTo(-sh.w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  _drawTrees(ctx) {
    const { COLORS } = this.cfg;
    for (const tree of this.trees) {
      ctx.save();
      ctx.translate(tree.x, tree.y);
      ctx.scale(tree.s, tree.s);

      // Soft ground shadow
      ctx.fillStyle = COLORS.treeShadow;
      ctx.beginPath();
      ctx.ellipse(5, 7, 17, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bottom evergreen tier
      this._drawPineStar(ctx, 18, 9, 0.56, COLORS.treeDark);
      // Middle evergreen tier
      this._drawPineStar(ctx, 13, 8, 0.58, COLORS.treeMid);
      // Crisp snow-dusted crown
      this._drawPineStar(ctx, 8, 7, 0.54, COLORS.treeSnow);

      // Tiny bright center highlight
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-1.5, -1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawPineStar(ctx, outerR, points, innerRatio, color) {
    const innerR = outerR * innerRatio;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  _drawLampPosts(ctx) {
    for (const lamp of this.lamps) {
      ctx.save();
      ctx.fillStyle = "#163b5a";
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8be5ff";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawAnimatedLamps(ctx, elapsed) {
    const { COLORS } = this.cfg;
    ctx.save();
    for (const lamp of this.lamps) {
      const pulse = 0.78 + 0.22 * Math.sin(elapsed * 2.4 + lamp.phase);
      const glowR = 13 * pulse;

      const grad = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, glowR);
      grad.addColorStop(0, COLORS.lampGlow);
      grad.addColorStop(1, "rgba(255, 232, 148, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.lampCore;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawStartGantryLights(ctx, elapsed, isFinalLap = false) {
    const p = this.points[this.startIndex];
    const angle = Math.atan2(p.ty, p.tx);
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * (isFinalLap ? 6.4 : 3.2));

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    // Golden pulsing highlight strip across the finish line on the final lap
    if (isFinalLap) {
      ctx.fillStyle = `rgba(255, 218, 102, ${(0.14 + pulse * 0.16).toFixed(3)})`;
      ctx.fillRect(-10, -this.roadHalfWidth + 2, 20, this.roadWidth - 4);
    }

    for (const side of [-1, 1]) {
      const py = side * (this.boundaryHalfWidth + 2);
      ctx.fillStyle = isFinalLap
        ? `rgba(255, 214, 102, ${(0.45 + pulse * 0.45).toFixed(3)})`
        : `rgba(92, 225, 255, ${(0.35 + pulse * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, py, isFinalLap ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawEdgeFrame(ctx, w, h) {
    ctx.save();
    const edge = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.38,
      w * 0.5,
      h * 0.5,
      w * 0.72
    );
    edge.addColorStop(0, "rgba(20, 62, 96, 0)");
    edge.addColorStop(1, "rgba(20, 62, 96, 0.22)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
};
