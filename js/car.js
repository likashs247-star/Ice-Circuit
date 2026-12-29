/**
 * Ice Circuit — Player Racing Car
 * Phase 7: True car-relative smooth Left/Right steering system with
 * self-centering front wheels, speed-sensitive turn rate, icy lateral drift grip,
 * forward throttle/reverse, Turbo Boost (Shift), and Handbrake/Brake (Space).
 */
window.IceCircuit = window.IceCircuit || {};

window.IceCircuit.Car = class Car {
  constructor(x, y, angle) {
    this.cfg = window.IceCircuit.Config;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.speed = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;

    this.steerAngle = 0;
    this.steerNormalized = 0; // -1 (full left) to +1 (full right)
    this.isAccelerating = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.isOffRoad = false;

    this._exhaust = [];
    this._exhaustTimer = 0;
    this._skidMarks = [];
    this._skidTimer = 0;
    this._idlePhase = 0;
  }

  reset(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.speed = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.steerNormalized = 0;
    this.isAccelerating = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.isOffRoad = false;
    this._exhaust.length = 0;
    this._exhaustTimer = 0;
    this._skidMarks.length = 0;
    this._skidTimer = 0;
  }

  getSpeedKmh() {
    const carCfg = this.cfg.CAR;
    return Math.round((this.speed / carCfg.BOOST_MAX_SPEED) * carCfg.MAX_SPEED_KMH);
  }

  getSpeedRatio() {
    return Math.min(1, this.speed / this.cfg.CAR.BOOST_MAX_SPEED);
  }

  /**
   * Advances smooth car steering, throttle/reverse, braking, icy lateral grip, and animations.
   */
  update(dt, controls, active, onRoad = true) {
    const carCfg = this.cfg.CAR;
    this._idlePhase += dt;
    this.isOffRoad = !onRoad;

    if (active && controls) {
      const steerInput = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
      const wantHandbrake = !!controls.brake;
      const wantBoost = !!controls.boost && !wantHandbrake;
      const wantForward = !!controls.up || wantBoost;
      const wantBackward = !!controls.down && !wantHandbrake;

      // 1. Smooth self-centering steering angle (Left = negative, Right = positive)
      const targetSteer = steerInput * carCfg.MAX_STEER_ANGLE;
      const steerResponse = steerInput !== 0 ? carCfg.STEER_RATE : carCfg.STEER_RETURN_RATE;
      this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, steerResponse * dt);
      this.steerNormalized = this.steerAngle / carCfg.MAX_STEER_ANGLE;

      // Local forward & right unit vectors from current heading
      const fx = Math.cos(this.angle);
      const fy = Math.sin(this.angle);
      const rx = -fy;
      const ry = fx;

      // Decompose current world velocity into forward and sideways components
      let fwd = this.vx * fx + this.vy * fy;
      let lat = this.vx * rx + this.vy * ry;

      const maxSpeed = !onRoad
        ? wantBoost
          ? carCfg.OFFROAD_MAX_SPEED * 1.25
          : carCfg.OFFROAD_MAX_SPEED
        : wantBoost
          ? carCfg.BOOST_MAX_SPEED
          : carCfg.MAX_SPEED;

      // 2. Throttle, reverse, handbrake, and coasting drag
      let brakingActive = false;

      if (wantHandbrake) {
        brakingActive = true;
        if (Math.abs(fwd) > 0) {
          const drop = carCfg.BRAKE_DECEL * dt;
          fwd = Math.abs(fwd) <= drop ? 0 : fwd - Math.sign(fwd) * drop;
        }
      } else if (wantForward) {
        const accel = wantBoost ? carCfg.BOOST_ACCEL : carCfg.ACCELERATION;
        if (fwd < -8) {
          // Braking out of reverse
          fwd += carCfg.BRAKE_DECEL * dt;
          brakingActive = true;
        } else {
          fwd += accel * dt;
        }
      } else if (wantBackward) {
        if (fwd > 12) {
          // Braking down from forward speed
          fwd -= carCfg.BRAKE_DECEL * dt;
          brakingActive = true;
        } else {
          // Smooth reverse gear
          fwd -= carCfg.ACCELERATION * 0.65 * dt;
        }
      } else {
        const drag = onRoad ? carCfg.COAST_DRAG : carCfg.OFFROAD_DRAG;
        fwd *= Math.max(0, 1 - drag * dt);
      }

      // Smoothly clamp forward/reverse speed limits (handles transition out of boost or onto snow)
      if (fwd > maxSpeed) {
        const blend = Math.min(1, 5.2 * dt);
        fwd += (maxSpeed - fwd) * blend;
      } else if (fwd < carCfg.MAX_REVERSE) {
        fwd = carCfg.MAX_REVERSE;
      }

      if (Math.abs(fwd) < 1.5 && !wantForward && !wantBackward) {
        fwd = 0;
      }

      // 3. Speed-sensitive smooth turning around the racing track
      const absFwd = Math.abs(fwd);
      if (absFwd > 4) {
        const direction = fwd >= 0 ? 1 : -1;
        // Agile at low/medium speeds, slightly calmer at turbo speed
        const lowSpeedRamp = Math.min(1, absFwd / 75);
        const highSpeedStability = 1 - 0.24 * Math.min(1, absFwd / carCfg.BOOST_MAX_SPEED);
        const handbrakeTurnBoost = wantHandbrake ? 1.28 : 1;

        this.angle +=
          this.steerNormalized *
          carCfg.TURN_RATE *
          lowSpeedRamp *
          highSpeedStability *
          handbrakeTurnBoost *
          direction *
          dt;
      }

      // 4. Icy lateral grip (smooth drift on turns, looser while handbraking)
      const lateralGrip = !onRoad
        ? carCfg.OFFROAD_LATERAL_GRIP
        : wantHandbrake
          ? carCfg.HANDBRAKE_LATERAL_GRIP
          : carCfg.ICE_LATERAL_GRIP;
      lat *= Math.max(0, 1 - lateralGrip * dt);
      if (Math.abs(lat) < 0.8) lat = 0;

      // Reconstruct world velocity using the updated heading
      const nfx = Math.cos(this.angle);
      const nfy = Math.sin(this.angle);
      const nrx = -nfy;
      const nry = nfx;

      this.vx = nfx * fwd + nrx * lat;
      this.vy = nfy * fwd + nry * lat;
      this.forwardSpeed = fwd;
      this.lateralSpeed = lat;
      this.speed = Math.hypot(this.vx, this.vy);

      // Visual state flags
      this.isBoosting = wantBoost && !wantHandbrake;
      this.isAccelerating = wantForward && !wantHandbrake && !brakingActive;
      this.isBraking = brakingActive;
      this.isDrifting =
        (this.speed > 75 && Math.abs(lat) > 22) || (wantHandbrake && this.speed > 70);

      // Integrate world position
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Softly contain car inside the logical 800x600 game screen bounds
      const margin = 22;
      if (this.x < margin) {
        this.x = margin;
        this.vx = Math.max(0, this.vx * -0.2);
      } else if (this.x > this.cfg.CANVAS_WIDTH - margin) {
        this.x = this.cfg.CANVAS_WIDTH - margin;
        this.vx = Math.min(0, this.vx * -0.2);
      }

      if (this.y < margin) {
        this.y = margin;
        this.vy = Math.max(0, this.vy * -0.2);
      } else if (this.y > this.cfg.CANVAS_HEIGHT - margin) {
        this.y = this.cfg.CANVAS_HEIGHT - margin;
        this.vy = Math.min(0, this.vy * -0.2);
      }
    } else {
      this.isAccelerating = false;
      this.isBoosting = false;
      this.isBraking = false;
      this.isDrifting = false;
      this.steerAngle += (0 - this.steerAngle) * Math.min(1, 10 * dt);
      this.steerNormalized = this.steerAngle / carCfg.MAX_STEER_ANGLE;
    }

    this._updateSkidMarks(dt);
    this._updateExhaust(dt);
  }

  _updateSkidMarks(dt) {
    const carCfg = this.cfg.CAR;
    const leaveTrail = this.isDrifting || (this.isOffRoad && this.speed > 38);

    this._skidTimer += dt;
    if (leaveTrail && this._skidTimer >= 0.022) {
      this._skidTimer = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rearOffset = -carCfg.LENGTH * 0.28;
      const wheelHalf = carCfg.WIDTH * 0.5 + 1;

      for (const side of [-1, 1]) {
        this._skidMarks.push({
          x: this.x + cos * rearOffset - sin * (side * wheelHalf),
          y: this.y + sin * rearOffset + cos * (side * wheelHalf),
          angle: this.angle,
          life: 0,
          maxLife: this.isOffRoad ? 1.5 : 1.15,
          offRoad: this.isOffRoad
        });
      }

      while (this._skidMarks.length > carCfg.SKID_MAX_POINTS) {
        this._skidMarks.shift();
      }
    }

    for (let i = this._skidMarks.length - 1; i >= 0; i--) {
      this._skidMarks[i].life += dt;
      if (this._skidMarks[i].life >= this._skidMarks[i].maxLife) {
        this._skidMarks.splice(i, 1);
      }
    }
  }

  _updateExhaust(dt) {
    const carCfg = this.cfg.CAR;
    const speedRatio = this.getSpeedRatio();
    const interval = this.isBoosting
      ? 0.028
      : this.isAccelerating
        ? 0.042
        : 0.14 - speedRatio * 0.06;

    this._exhaustTimer += dt;
    if (this._exhaustTimer >= interval && this._exhaust.length < carCfg.EXHAUST_MAX_PARTICLES) {
      this._exhaustTimer = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rearOffset = -carCfg.LENGTH * 0.56;
      const jitter = (Math.random() - 0.5) * (this.isOffRoad ? 14 : 5);

      this._exhaust.push({
        x: this.x + cos * rearOffset - sin * jitter,
        y: this.y + sin * rearOffset + cos * jitter,
        vx: -cos * (20 + speedRatio * 48) + (Math.random() - 0.5) * 16,
        vy: -sin * (20 + speedRatio * 48) + (Math.random() - 0.5) * 16,
        life: 0,
        maxLife: this.isBoosting ? 0.5 : 0.42 + Math.random() * 0.22,
        boost: this.isBoosting,
        radius: this.isOffRoad && this.speed > 35
          ? 4.5 + Math.random() * 3
          : this.isBoosting
            ? 4 + Math.random() * 2.5
            : this.isAccelerating
              ? 3.2 + Math.random() * 2
              : 2.5 + Math.random() * 1.4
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
   * Renders fading tire/frost tracks, exhaust puffs, and the animated car.
   */
  draw(ctx, elapsed) {
    this._drawSkidMarks(ctx);
    this._drawExhaust(ctx);

    const { COLORS, CAR } = this.cfg;
    const halfL = CAR.LENGTH / 2;
    const halfW = CAR.WIDTH / 2;

    // Subtle idle engine vibration (faster when accelerating/boosting)
    const vibSpeed = this.isBoosting ? 58 : this.isAccelerating ? 42 : 24;
    const vibAmp = this.isBoosting ? 0.65 : this.isAccelerating ? 0.4 : 0.2;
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

    // 3. Tires (front pair pivots smoothly with Left/Right steering)
    this._drawWheel(ctx, -halfL + 9, -halfW - 1.5, 9, 4.5, 0, COLORS);
    this._drawWheel(ctx, -halfL + 9, halfW + 1.5, 9, 4.5, 0, COLORS);
    this._drawWheel(ctx, halfL - 10, -halfW - 1.2, 8.5, 4.2, this.steerAngle, COLORS);
    this._drawWheel(ctx, halfL - 10, halfW + 1.2, 8.5, 4.2, this.steerAngle, COLORS);

    // 4. Exhaust flame / turbo boost jet while accelerating
    if (this.isAccelerating) {
      const baseLen = this.isBoosting ? 13 : 5;
      const flick = baseLen + Math.sin(elapsed * (this.isBoosting ? 64 : 45)) * (this.isBoosting ? 4.5 : 2.5);
      ctx.save();
      if (this.isBoosting) {
        ctx.shadowColor = "rgba(92, 225, 255, 0.95)";
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = this.isBoosting ? "#b5f6ff" : "rgba(92, 225, 255, 0.82)";
      ctx.beginPath();
      ctx.moveTo(-halfL, this.isBoosting ? -5.2 : -3.5);
      ctx.lineTo(-halfL - flick, 0);
      ctx.lineTo(-halfL, this.isBoosting ? 5.2 : 3.5);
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
    const brakeIntensity = this.isBraking || this.isDrifting ? 1 : 0.45;
    ctx.save();
    if (this.isBraking || this.isDrifting) {
      ctx.shadowColor = COLORS.carBrakeGlow;
      ctx.shadowBlur = this.isBraking ? 14 : 9;
    }
    ctx.fillStyle = `rgba(255, 72, 88, ${brakeIntensity})`;
    ctx.fillRect(-halfL + 0.5, -halfW + 3, 2.5, 4.5);
    ctx.fillRect(-halfL + 0.5, halfW - 7.5, 2.5, 4.5);
    ctx.restore();

    // 11. Front headlight lenses
    ctx.fillStyle = "#fff9cc";
    ctx.fillRect(halfL - 2.5, -halfW + 3.5, 2.2, 3.2);
    ctx.fillRect(halfL - 2.5, halfW - 6.7, 2.2, 3.2);

    ctx.restore();
  }

  _drawSkidMarks(ctx) {
    ctx.save();
    for (const s of this._skidMarks) {
      const alpha = (1 - s.life / s.maxLife) * (s.offRoad ? 0.34 : 0.44);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillStyle = s.offRoad
        ? `rgba(110, 152, 186, ${alpha.toFixed(3)})`
        : `rgba(240, 251, 255, ${alpha.toFixed(3)})`;
      ctx.fillRect(-4, -1.8, 8, 3.6);
      ctx.restore();
    }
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
      const alpha = (1 - progress) * (p.boost ? 0.7 : 0.52);
      ctx.fillStyle = p.boost
        ? `rgba(145, 240, 255, ${alpha.toFixed(3)})`
        : `rgba(232, 249, 255, ${alpha.toFixed(3)})`;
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
