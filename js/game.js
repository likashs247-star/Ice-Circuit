/**
 * Ice Circuit — Core Game Controller
 * Phase 4: Integrates the snowy Ice Circuit track with the animated player
 * racing car, continuous input controls, live speed HUD, and snowfall.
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
    this.input = null;

    // Logical viewport size & current backing scale
    this.dpr = 1;
    this.renderWidth = this.cfg.CANVAS_WIDTH;
    this.renderHeight = this.cfg.CANVAS_HEIGHT;

    // Initialize the racing track & spawn the player car on the start/finish line
    this.track = new window.IceCircuit.Track();
    const start = this.track.getStartTransform();
    this.car = new window.IceCircuit.Car(start.x, start.y, start.angle);

    // Gentle snowfall drifting over the winter circuit
    this._snowflakes = this._createSnowflakes(this.cfg.BACKGROUND.SNOW_COUNT);

    this._lastReportedSpeed = -1;
    this._rafId = null;
    this._lastTime = 0;
    this._elapsed = 0;
    this._loop = this._loop.bind(this);

    this.resize();
  }

  setInput(inputHandler) {
    this.input = inputHandler;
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
    this.resetCar();
    this.state = this.cfg.STATES.PLAYING;
    this._notify();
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
    this.resetCar();
    this._notify();
  }

  resetCar() {
    const start = this.track.getStartTransform();
    this.car.reset(start.x, start.y, start.angle);
    this._notify();
  }

  _notify() {
    const speedKmh = this.car.getSpeedKmh();
    this._lastReportedSpeed = speedKmh;
    this.onStateChange({
      state: this.state,
      level: this.level,
      speedKmh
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

    const isPlaying = this.state === this.cfg.STATES.PLAYING;
    const controls = isPlaying && this.input ? this.input.getControls() : null;
    const surface = this.track.getSurfaceAt(this.car.x, this.car.y);
    this.car.update(dt, controls, isPlaying, surface);

    const speedKmh = this.car.getSpeedKmh();
    if (speedKmh !== this._lastReportedSpeed) {
      this._notify();
    }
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

    // 2. Animated player racing car positioned on the track
    this.car.draw(ctx, this._elapsed);

    // 3. Soft drifting snowfall overlay
    this._drawSnow(ctx);

    // 4. Compact HUD overlays: surface legend, diagnostics & speed/drift gauge
    this._drawSurfaceLegend(ctx);
    this._drawDiagnostics(ctx);
    this._drawSpeedGauge(ctx);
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

    // Center tick
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(steerMid - 0.75, steerY - 4, 1.5, 8);

    // Active steering indicator dot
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
