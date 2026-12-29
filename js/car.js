/**
 * Ice Circuit — Player Racing Car
 * Phase 4: Top-down animated racing car with pivoting front wheels,
 * idle engine vibration, headlight cones, brake lights, and frost exhaust puffs.
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Car = class Car {
  constructor(x, y, angle) {
    this.cfg = window.IceCircuit.Config;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;

    this.steerAngle = 0;
    this.isAccelerating = false;
    this.isBraking = false;

    this._exhaust = [];
    this._exhaustTimer = 0;
    this._idlePhase = 0;
  }

  reset(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
    this.steerAngle = 0;
    this.isAccelerating = false;
    this.isBraking = false;
    this._exhaust.length = 0;
    this._exhaustTimer = 0;
  }

  getSpeedKmh() {
    const carCfg = this.cfg.CAR;
    return Math.round((Math.abs(this.speed) / carCfg.MAX_SPEED) * carCfg.MAX_SPEED_KMH);
  }

  /**
   * Advances car motion and simple visual animations.
   * When active is false (e.g., MENU screen), only idle puffs & vibration run.
   */
  update(dt, controls, active) {
    const carCfg = this.cfg.CAR;
    this._idlePhase += dt;

    if (active && controls) {
      this.isAccelerating = !!controls.up;
      this.isBraking = !!controls.down;

      const steerInput = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
      const targetSteer = steerInput * carCfg.MAX_STEER_ANGLE;
      this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, 14 * dt);

      // Acceleration / braking / reverse
      if (this.isAccelerating) {
        this.speed += carCfg.ACCELERATION * dt;
      } else if (this.isBraking) {
        if (this.speed > 10) {
          this.speed -= carCfg.BRAKE_DECEL * dt;
        } else {
          this.speed -= carCfg.ACCELERATION * 0.65 * dt;
        }
      } else {
        // Gentle coasting drag
        this.speed *= Math.max(0, 1 - carCfg.DRAG * dt);
        if (Math.abs(this.speed) < 1.5) this.speed = 0;
      }

      this.speed = Math.max(carCfg.MAX_REVERSE, Math.min(carCfg.MAX_SPEED, this.speed));

      // Turn proportional to movement speed (reverses naturally when backing up)
      if (Math.abs(this.speed) > 4) {
        const direction = this.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(this.speed) / 90);
        this.angle += steerInput * carCfg.TURN_RATE * speedFactor * direction * dt;
      }

      // Move forward along car heading
      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;

      // Keep car safely within the logical game screen bounds
      const margin = 22;
      this.x = Math.max(margin, Math.min(this.cfg.CANVAS_WIDTH - margin, this.x));
      this.y = Math.max(margin, Math.min(this.cfg.CANVAS_HEIGHT - margin, this.y));
    } else {
      this.isAccelerating = false;
      this.isBraking = false;
      this.steerAngle += (0 - this.steerAngle) * Math.min(1, 10 * dt);
    }

    this._updateExhaust(dt);
  }

  _updateExhaust(dt) {
    const carCfg = this.cfg.CAR;
    const speedRatio = Math.min(1, Math.abs(this.speed) / carCfg.MAX_SPEED);
    const interval = this.isAccelerating ? 0.045 : 0.14 - speedRatio * 0.06;

    this._exhaustTimer += dt;
    if (this._exhaustTimer >= interval && this._exhaust.length < carCfg.EXHAUST_MAX_PARTICLES) {
      this._exhaustTimer = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rearOffset = -carCfg.LENGTH * 0.56;
      const jitter = (Math.random() - 0.5) * 4;

      this._exhaust.push({
        x: this.x + cos * rearOffset - sin * jitter,
        y: this.y + sin * rearOffset + cos * jitter,
        vx: -cos * (18 + speedRatio * 34) + (Math.random() - 0.5) * 14,
        vy: -sin * (18 + speedRatio * 34) + (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        radius: this.isAccelerating ? 3.5 + Math.random() * 2.5 : 2.5 + Math.random() * 1.5
      });
    }

    for (let i = this._exhaust.length - 1; i >= 0; i--) {
      const p = this._exhaust[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this._exhaust.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.radius += dt * 7;
    }
  }

  /**
   * Renders exhaust puffs underneath and the detailed animated car on top.
   */
  draw(ctx, elapsed) {
    this._drawExhaust(ctx);

    const { COLORS, CAR } = this.cfg;
    const halfL = CAR.LENGTH / 2;
    const halfW = CAR.WIDTH / 2;

    // Subtle idle engine hum vibration (slightly faster when accelerating)
    const vibSpeed = this.isAccelerating ? 42 : 24;
    const vibAmp = this.isAccelerating ? 0.45 : 0.22;
    const vibY = Math.sin(this._idlePhase * vibSpeed) * vibAmp;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // 1. Soft headlight cones projecting onto the ice road ahead
    this._drawHeadlightCones(ctx, halfL, COLORS);

    // 2. Ground shadow beneath the chassis
    ctx.fillStyle = "rgba(10, 34, 56, 0.34)";
    this._roundRect(ctx, -halfL + 2, -halfW + 3, CAR.LENGTH, CAR.WIDTH, 7);
    ctx.fill();

    ctx.translate(0, vibY);

    // 3. Tires (front pair pivots with steering)
    this._drawWheel(ctx, -halfL + 9, -halfW - 1.5, 9, 4.5, 0, COLORS);
    this._drawWheel(ctx, -halfL + 9, halfW + 1.5, 9, 4.5, 0, COLORS);
    this._drawWheel(ctx, halfL - 10, -halfW - 1.2, 8.5, 4.2, this.steerAngle, COLORS);
    this._drawWheel(ctx, halfL - 10, halfW + 1.2, 8.5, 4.2, this.steerAngle, COLORS);

    // 4. Exhaust flame / cyan ice-boost tip while accelerating
    if (this.isAccelerating) {
      const flick = 5 + Math.sin(elapsed * 45) * 2.5;
      ctx.save();
      ctx.fillStyle = "rgba(92, 225, 255, 0.8)";
      ctx.beginPath();
      ctx.moveTo(-halfL, -3.5);
      ctx.lineTo(-halfL - flick, 0);
      ctx.lineTo(-halfL, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 5. Rear wing / spoiler
    ctx.fillStyle = COLORS.carWing;
    this._roundRect(ctx, -halfL - 2, -halfW - 1, 6, CAR.WIDTH + 2, 2);
    ctx.fill();
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(-halfL - 1, -halfW + 1, 2, CAR.WIDTH - 2);

    // 6. Main sculpted chassis
    const bodyGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
    bodyGrad.addColorStop(0, COLORS.carBodyHighlight);
    bodyGrad.addColorStop(0.45, COLORS.carBodyMain);
    bodyGrad.addColorStop(1, COLORS.carBodyDark);

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(halfL + 2, 0);
    ctx.quadraticCurveTo(halfL + 1, -halfW * 0.72, halfL - 7, -halfW + 1);
    ctx.lineTo(-halfL + 4, -halfW + 1);
    ctx.quadraticCurveTo(-halfL, -halfW + 1, -halfL, -halfW + 5);
    ctx.lineTo(-halfL, halfW - 5);
    ctx.quadraticCurveTo(-halfL, halfW - 1, -halfL + 4, halfW - 1);
    ctx.lineTo(halfL - 7, halfW - 1);
    ctx.quadraticCurveTo(halfL + 1, halfW * 0.72, halfL + 2, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 7. Front aerodynamic splitter / wing
    ctx.fillStyle = COLORS.carWing;
    this._roundRect(ctx, halfL - 2, -halfW + 0.5, 4.5, CAR.WIDTH - 1, 2);
    ctx.fill();

    // 8. Center racing stripe
    ctx.fillStyle = COLORS.carStripe;
    ctx.fillRect(-halfL + 4, -2.5, CAR.LENGTH - 6, 5);
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(-halfL + 4, -0.7, CAR.LENGTH - 6, 1.4);

    // 9. Tinted cockpit canopy + driver helmet
    ctx.fillStyle = COLORS.carCockpit;
    this._roundRect(ctx, -7, -6, 17, 12, 5);
    ctx.fill();

    // Canopy glass reflection
    ctx.fillStyle = "rgba(157, 240, 255, 0.32)";
    this._roundRect(ctx, 2, -4.5, 6, 4.5, 2);
    ctx.fill();

    // Driver helmet
    ctx.fillStyle = COLORS.carHelmet;
    ctx.beginPath();
    ctx.arc(-1, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(0.6, -2.2, 1.8, 4.4);

    // 10. Rear brake / tail lights
    const brakeIntensity = this.isBraking ? 1 : 0.45;
    ctx.save();
    if (this.isBraking) {
      ctx.shadowColor = COLORS.carBrakeGlow;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = `rgba(255, 72, 88, ${brakeIntensity})`;
    ctx.fillRect(-halfL + 0.5, -halfW + 3, 2.2, 4.2);
    ctx.fillRect(-halfL + 0.5, halfW - 7.2, 2.2, 4.2);
    ctx.restore();

    // 11. Front headlight lenses
    ctx.fillStyle = "#fff9cc";
    ctx.fillRect(halfL - 2.5, -halfW + 3.5, 2.2, 3.2);
    ctx.fillRect(halfL - 2.5, halfW - 6.7, 2.2, 3.2);

    ctx.restore();
  }

  _drawHeadlightCones(ctx, halfL, COLORS) {
    ctx.save();
    for (const side of [-1, 1]) {
      const y = side * 6;
      const grad = ctx.createLinearGradient(halfL, y, halfL + 46, y);
      grad.addColorStop(0, COLORS.carHeadlight);
      grad.addColorStop(1, "rgba(255, 248, 200, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(halfL, y - 2);
      ctx.lineTo(halfL + 46, y - 10);
      ctx.lineTo(halfL + 46, y + 10);
      ctx.lineTo(halfL, y + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWheel(ctx, cx, cy, w, h, angle, COLORS) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.fillStyle = COLORS.carTire;
    this._roundRect(ctx, -w / 2, -h / 2, w, h, 1.8);
    ctx.fill();

    // Subtle rim highlight
    ctx.fillStyle = COLORS.carRim;
    ctx.fillRect(-w * 0.25, -0.8, w * 0.5, 1.6);

    ctx.restore();
  }

  _drawExhaust(ctx) {
    ctx.save();
    for (const p of this._exhaust) {
      const progress = p.life / p.maxLife;
      const alpha = (1 - progress) * 0.52;
      ctx.fillStyle = `rgba(225, 248, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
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
};
