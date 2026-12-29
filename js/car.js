/**
 * Ice Circuit — Player Racing Car
 * Phase 9: Controllable Drifting System with Drift/Handbrake (Space),
 * counter-steer control during sharp turns, Drift Charge meter,
 * Drift-Exit Mini-Turbo boost, frost/ice spray, and surface traction.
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

    this.surface = "ice";
    this.slipAmount = 0; // 0 (full grip) .. 1 (heavy slide)
    this.tractionRatio = 1; // 1 (gripped) .. 0 (slipping)
    this.tcsActive = false; // true when Advanced Traction Control is intervening
    this.justTriggeredDriftBoost = false;

    // Drifting & mini-turbo state
    this.driftCharge = 0; // 0 .. 1
    this.driftTurboTimer = 0;
    this.driftPopTimer = 0;
    this.driftDirection = 0; // -1 left, +1 right, 0 none
    this.isDriftHolding = false;

    this.steerAngle = 0;
    this.steerNormalized = 0; // -1 (full left) to +1 (full right)
    this.isAccelerating = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.isOffRoad = false;

    this._exhaust = [];
    this._exhaustTimer = 0;
    this._spray = [];
    this._sprayTimer = 0;
    this._sparks = [];
    this._sparkTimer = 0;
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
    this.surface = "ice";
    this.slipAmount = 0;
    this.tractionRatio = 1;
    this.driftCharge = 0;
    this.driftTurboTimer = 0;
    this.driftPopTimer = 0;
    this.driftDirection = 0;
    this.isDriftHolding = false;
    this.steerAngle = 0;
    this.steerNormalized = 0;
    this.isAccelerating = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.isOffRoad = false;
    this._exhaust.length = 0;
    this._exhaustTimer = 0;
    this._spray.length = 0;
    this._sprayTimer = 0;
    this._sparks.length = 0;
    this._sparkTimer = 0;
    this._skidMarks.length = 0;
    this._skidTimer = 0;
  }

  getSpeedKmh() {
    const carCfg = this.cfg.CAR;
    return Math.round((this.speed / carCfg.BOOST_MAX_SPEED) * carCfg.MAX_SPEED_KMH);
  }

  getSpeedRatio() {
    return Math.min(1, this.speed / (this.cfg.CAR.BOOST_MAX_SPEED + 25));
  }

  /**
   * Advances smooth car steering, throttle/reverse, braking, controlled drifting,
   * Phase 18 Advanced Traction Control (TCS), and FX.
   */
  update(dt, controls, active, surface = "ice", tcsEnabled = true, speedScale = 1.0) {
    const carCfg = this.cfg.CAR;
    const driftCfg = this.cfg.DRIFT;
    const tcsCfg = this.cfg.TRACTION_CONTROL;
    const surf = this.cfg.SURFACES[surface] || this.cfg.SURFACES.ice;

    this._idlePhase += dt;
    this.surface = surface;
    this.isOffRoad = surface === "snow" || surface === "powder";
    this.tcsActive = false;
    this.justTriggeredDriftBoost = false;

    if (this.driftTurboTimer > 0) {
      this.driftTurboTimer = Math.max(0, this.driftTurboTimer - dt);
    }
    if (this.driftPopTimer > 0) {
      this.driftPopTimer = Math.max(0, this.driftPopTimer - dt);
    }

    if (active && controls) {
      const steerInput = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
      const wantSpace = !!controls.brake;
      const wantBoost = !!controls.boost;
      const wantForward = !!controls.up || wantBoost;
      const wantBackward = !!controls.down && !wantSpace;

      // Determine whether Space acts as a controlled Drift slide or straight Braking
      const currentSpeed = Math.hypot(this.vx, this.vy);
      const activeDrift =
        wantSpace &&
        currentSpeed >= driftCfg.MIN_SPEED &&
        (steerInput !== 0 || this.isDriftHolding);

      // Detect drift release -> trigger mini-turbo if sufficiently charged!
      if (this.isDriftHolding && !activeDrift) {
        if (this.driftCharge >= driftCfg.MIN_CHARGE_FOR_BOOST) {
          this.driftTurboTimer = driftCfg.MINI_TURBO_DURATION * (0.65 + 0.55 * this.driftCharge);
          this.driftPopTimer = 0.85;
          this.justTriggeredDriftBoost = true;
        }
        this.driftCharge = 0;
        this.driftDirection = 0;
      }
      this.isDriftHolding = activeDrift;

      // Lock initial drift direction so counter-steering modulates the angle cleanly
      if (activeDrift && this.driftDirection === 0 && steerInput !== 0) {
        this.driftDirection = steerInput;
      }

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

      let fwd = this.vx * fx + this.vy * fy;
      let lat = this.vx * rx + this.vy * ry;

      const turboActive = this.driftTurboTimer > 0;
      const baseMax = (wantBoost ? carCfg.BOOST_MAX_SPEED : carCfg.MAX_SPEED) * speedScale;
      const maxSpeed =
        baseMax * surf.maxSpeedFactor + (turboActive ? driftCfg.MINI_TURBO_SPEED_BONUS : 0);

      // 2. Throttle, reverse, controlled drift glide, or straight braking
      let brakingActive = false;
      // TCS slightly improves launch grip on slippery surfaces
      const traction = tcsEnabled
        ? Math.min(1, surf.throttleTraction + (surface === "black_ice" ? 0.16 : 0.08))
        : surf.throttleTraction;

      if (wantSpace && !activeDrift) {
        // Straight-line progressive braking (ABS stability when TCS is enabled)
        brakingActive = true;
        const absBonus = tcsEnabled && surface === "black_ice" ? 1.28 : 1.0;
        const brakePower = carCfg.BRAKE_DECEL * (surface === "black_ice" ? 0.58 : 1.0) * absBonus;
        if (Math.abs(fwd) > 0) {
          const drop = brakePower * dt;
          fwd = Math.abs(fwd) <= drop ? 0 : fwd - Math.sign(fwd) * drop;
        }
      } else if (activeDrift) {
        // Controlled drift: maintain smooth forward momentum around the bend
        if (wantForward || wantBoost) {
          const driftAccel = (wantBoost ? carCfg.BOOST_ACCEL : carCfg.ACCELERATION) * speedScale * 0.65 * traction;
          fwd += driftAccel * dt;
        } else {
          fwd *= Math.max(0, 1 - driftCfg.SPEED_RETAIN_DRAG * dt);
        }
      } else if (wantForward || turboActive) {
        const accel = turboActive
          ? driftCfg.MINI_TURBO_ACCEL * speedScale
          : (wantBoost ? carCfg.BOOST_ACCEL : carCfg.ACCELERATION) * speedScale * traction;
        if (fwd < -8) {
          fwd += carCfg.BRAKE_DECEL * Math.max(0.55, traction) * dt;
          brakingActive = true;
        } else {
          fwd += accel * dt;
        }
      } else if (wantBackward) {
        if (fwd > 12) {
          fwd -= carCfg.BRAKE_DECEL * Math.max(0.55, traction) * dt;
          brakingActive = true;
        } else {
          fwd -= carCfg.ACCELERATION * 0.62 * traction * dt;
        }
      } else {
        fwd *= Math.max(0, 1 - surf.drag * dt);
      }

      // Smoothly clamp forward/reverse speed limits
      if (fwd > maxSpeed) {
        const blend = Math.min(1, 5.2 * dt);
        fwd += (maxSpeed - fwd) * blend;
      } else if (fwd < carCfg.MAX_REVERSE) {
        fwd = carCfg.MAX_REVERSE;
      }

      if (Math.abs(fwd) < 1.5 && !wantForward && !wantBackward && !turboActive) {
        fwd = 0;
      }

      // 3. Speed-sensitive turning with drift modulation & counter-steer assist
      const absFwd = Math.abs(fwd);
      if (absFwd > 4) {
        const direction = fwd >= 0 ? 1 : -1;
        const lowSpeedRamp = Math.min(1, absFwd / 70);
        const highSpeedStability = 1 - 0.18 * Math.min(1, absFwd / carCfg.BOOST_MAX_SPEED);
        const slickTurnBoost = surface === "black_ice" ? 1.18 : 1;

        let turnMult = 1;
        if (activeDrift) {
          // Turning into the drift deepens the arc; counter-steering smoothly widens/stabilizes it
          const isCounterSteering =
            this.driftDirection !== 0 && steerInput === -this.driftDirection;
          turnMult = isCounterSteering
            ? 0.52 * driftCfg.COUNTER_STEER_ASSIST
            : driftCfg.TURN_MULT;
        }

        this.angle +=
          this.steerNormalized *
          carCfg.TURN_RATE *
          lowSpeedRamp *
          highSpeedStability *
          turnMult *
          slickTurnBoost *
          direction *
          dt;
      }

      // 4. Ice traction lateral grip + Phase 18 Advanced Traction Control (TCS)
      let effectiveLateralGrip = activeDrift
        ? surf.lateralGrip * driftCfg.GRIP_MULT
        : surf.lateralGrip;

      const preSlip = this.speed > 40 ? Math.min(1, Math.abs(lat) / 100) : 0;
      if (tcsEnabled && !activeDrift && (preSlip > tcsCfg.SLIP_THRESHOLD || surface === "black_ice")) {
        const stability = surface === "black_ice" ? tcsCfg.BLACK_ICE_STABILITY : tcsCfg.LATERAL_ASSIST;
        effectiveLateralGrip *= stability;
        this.tcsActive = preSlip > tcsCfg.SLIP_THRESHOLD * 0.85;
      }

      const nfx = Math.cos(this.angle);
      const nfy = Math.sin(this.angle);
      const nrx = -nfy;
      const nry = nfx;

      const worldVx = fx * fwd + rx * lat;
      const worldVy = fy * fwd + ry * lat;
      const newFwd = worldVx * nfx + worldVy * nfy;
      let newLat = worldVx * nrx + worldVy * nry;

      newLat *= Math.max(0, 1 - effectiveLateralGrip * dt);
      if (Math.abs(newLat) < 0.6) newLat = 0;

      this.vx = nfx * newFwd + nrx * newLat;
      this.vy = nfy * newFwd + nry * newLat;
      this.forwardSpeed = newFwd;
      this.lateralSpeed = newLat;
      this.speed = Math.hypot(this.vx, this.vy);

      // Compute slip & traction values
      const rawSlip = this.speed > 35 ? Math.min(1, Math.abs(newLat) / 110) : 0;
      const blackIceOffset = surface === "black_ice" && this.speed > 40 ? (tcsEnabled ? 0.18 : 0.28) : 0;
      this.slipAmount = Math.min(1, Math.max(rawSlip, blackIceOffset));
      this.tractionRatio += ((1 - this.slipAmount) - this.tractionRatio) * Math.min(1, 10 * dt);

      // Charge the drift boost meter during controlled slides (faster in Pro / TCS OFF mode!)
      if (activeDrift && this.speed > driftCfg.MIN_SPEED) {
        const proMult = tcsEnabled ? 1.0 : tcsCfg.PRO_DRIFT_CHARGE_MULT;
        const slideBonus = (0.6 + this.slipAmount * 0.7) * proMult;
        this.driftCharge = Math.min(1, this.driftCharge + driftCfg.CHARGE_RATE * slideBonus * dt);
      }

      // Visual state flags
      this.isBoosting = (wantBoost || turboActive) && !brakingActive;
      this.isAccelerating = (wantForward || turboActive) && !brakingActive;
      this.isBraking = brakingActive;
      this.isDrifting =
        activeDrift ||
        (this.speed > 65 && Math.abs(newLat) > 18) ||
        (surface === "black_ice" && this.speed > 70 && Math.abs(this.steerNormalized) > 0.2);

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
      this.isDriftHolding = false;
      this.slipAmount = 0;
      this.tractionRatio += (1 - this.tractionRatio) * Math.min(1, 8 * dt);
      this.steerAngle += (0 - this.steerAngle) * Math.min(1, 10 * dt);
      this.steerNormalized = this.steerAngle / carCfg.MAX_STEER_ANGLE;
    }

    this._updateSkidMarks(dt);
    this._updateSpray(dt);
    this._updateSparks(dt);
    this._updateExhaust(dt);
  }

  _updateSkidMarks(dt) {
    const carCfg = this.cfg.CAR;
    const leaveTrail = this.isDrifting || (this.isOffRoad && this.speed > 34);

    this._skidTimer += dt;
    if (leaveTrail && this._skidTimer >= 0.018) {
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
          maxLife: this.isOffRoad ? 1.6 : 1.45,
          offRoad: this.isOffRoad,
          blackIce: this.surface === "black_ice",
          charged: this.driftCharge >= this.cfg.DRIFT.MIN_CHARGE_FOR_BOOST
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

  _updateSpray(dt) {
    const carCfg = this.cfg.CAR;
    const isSpecialSpray =
      this.surface === "black_ice" ||
      this.surface === "slush" ||
      this.surface === "powder" ||
      this.surface === "snow";
    const emitSpray = this.speed > 48 && (this.isDrifting || isSpecialSpray);

    this._sprayTimer += dt;
    if (emitSpray && this._sprayTimer >= 0.025 && this._spray.length < carCfg.SPRAY_MAX_PARTICLES) {
      this._sprayTimer = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rx = -sin;
      const ry = cos;
      const rearOffset = -carCfg.LENGTH * 0.34;
      const wheelHalf = carCfg.WIDTH * 0.5 + 1;
      const slideDir = Math.sign(this.lateralSpeed) || (Math.random() < 0.5 ? -1 : 1);

      for (const side of [-1, 1]) {
        this._spray.push({
          x: this.x + cos * rearOffset + rx * (side * wheelHalf),
          y: this.y + sin * rearOffset + ry * (side * wheelHalf),
          vx: -this.vx * 0.16 + rx * (-slideDir * (24 + Math.random() * 28)) + (Math.random() - 0.5) * 16,
          vy: -this.vy * 0.16 + ry * (-slideDir * (24 + Math.random() * 28)) + (Math.random() - 0.5) * 16,
          life: 0,
          maxLife: 0.3 + Math.random() * 0.24,
          radius: this.surface === "powder" || this.surface === "snow"
            ? 3.2 + Math.random() * 3
            : 2 + Math.random() * 2.5,
          surface: this.surface
        });
      }
    }

    for (let i = this._spray.length - 1; i >= 0; i--) {
      const p = this._spray[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this._spray.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.radius += dt * 4.5;
    }
  }

  _updateSparks(dt) {
    // Emit ice/drift sparks when drift charge is ready for mini-turbo
    const ready = this.isDriftHolding && this.driftCharge >= this.cfg.DRIFT.MIN_CHARGE_FOR_BOOST;
    this._sparkTimer += dt;
    if (ready && this._sparkTimer >= 0.032 && this._sparks.length < 24) {
      this._sparkTimer = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const rx = -sin;
      const ry = cos;
      const rearOffset = -this.cfg.CAR.LENGTH * 0.4;
      const wheelHalf = this.cfg.CAR.WIDTH * 0.5 + 1.5;

      for (const side of [-1, 1]) {
        this._sparks.push({
          x: this.x + cos * rearOffset + rx * (side * wheelHalf),
          y: this.y + sin * rearOffset + ry * (side * wheelHalf),
          vx: -this.vx * 0.35 + (Math.random() - 0.5) * 55,
          vy: -this.vy * 0.35 + (Math.random() - 0.5) * 55,
          life: 0,
          maxLife: 0.22 + Math.random() * 0.12,
          color: this.driftCharge > 0.75 ? "#ffd166" : "#7ae8ff"
        });
      }
    }

    for (let i = this._sparks.length - 1; i >= 0; i--) {
      const sp = this._sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this._sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }
  }

  _updateExhaust(dt) {
    const carCfg = this.cfg.CAR;
    const speedRatio = this.getSpeedRatio();
    const interval = this.isBoosting
      ? 0.026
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
   * Renders fading tire/frost tracks, spray, sparks, exhaust, car, and drift callout.
   */
  draw(ctx, elapsed) {
    this._drawSkidMarks(ctx);
    this._drawSpray(ctx);
    this._drawSparks(ctx);
    this._drawExhaust(ctx);

    const { COLORS, CAR } = this.cfg;
    const halfL = CAR.LENGTH / 2;
    const halfW = CAR.WIDTH / 2;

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
      const isTurbo = this.driftTurboTimer > 0;
      const baseLen = isTurbo ? 18 : this.isBoosting ? 13 : 5;
      const flick = baseLen + Math.sin(elapsed * (this.isBoosting ? 64 : 45)) * (this.isBoosting ? 5 : 2.5);
      ctx.save();
      if (this.isBoosting) {
        ctx.shadowColor = isTurbo ? "rgba(255, 209, 102, 0.95)" : "rgba(92, 225, 255, 0.95)";
        ctx.shadowBlur = isTurbo ? 18 : 14;
      }
      ctx.fillStyle = isTurbo ? "#ffe18c" : this.isBoosting ? "#b5f6ff" : "rgba(92, 225, 255, 0.82)";
      ctx.beginPath();
      ctx.moveTo(-halfL, this.isBoosting ? -5.6 : -3.5);
      ctx.lineTo(-halfL - flick, 0);
      ctx.lineTo(-halfL, this.isBoosting ? 5.6 : 3.5);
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

    ctx.fillStyle = "rgba(157, 240, 255, 0.32)";
    this._roundRect(ctx, 2, -4.5, 6, 4.5, 2);
    ctx.fill();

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

    // Floating DRIFT BOOST! callout when releasing a charged drift
    if (this.driftPopTimer > 0) {
      const alpha = Math.min(1, this.driftPopTimer / 0.45);
      const rise = (0.85 - this.driftPopTimer) * 26;
      ctx.save();
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(8, 28, 46, ${(alpha * 0.78).toFixed(3)})`;
      ctx.fillRect(this.x - 46, this.y - 34 - rise, 92, 16);
      ctx.fillStyle = `rgba(255, 224, 122, ${alpha.toFixed(3)})`;
      ctx.fillText("DRIFT BOOST!", this.x, this.y - 26 - rise);
      ctx.restore();
    }
  }

  _drawSkidMarks(ctx) {
    ctx.save();
    for (const s of this._skidMarks) {
      const alpha = (1 - s.life / s.maxLife) * (s.offRoad ? 0.34 : s.blackIce ? 0.58 : 0.48);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillStyle = s.offRoad
        ? `rgba(110, 152, 186, ${alpha.toFixed(3)})`
        : s.charged
          ? `rgba(140, 238, 255, ${alpha.toFixed(3)})`
          : s.blackIce
            ? `rgba(200, 248, 255, ${alpha.toFixed(3)})`
            : `rgba(244, 252, 255, ${alpha.toFixed(3)})`;
      ctx.fillRect(-4, -1.8, 8, 3.6);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSpray(ctx) {
    ctx.save();
    for (const p of this._spray) {
      const alpha = (1 - p.life / p.maxLife) * (p.surface === "black_ice" ? 0.72 : 0.62);
      if (p.surface === "black_ice") {
        ctx.fillStyle = `rgba(182, 244, 255, ${alpha.toFixed(3)})`;
      } else if (p.surface === "slush") {
        ctx.fillStyle = `rgba(102, 178, 206, ${alpha.toFixed(3)})`;
      } else if (p.surface === "powder" || p.surface === "snow") {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(244, 252, 255, ${alpha.toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSparks(ctx) {
    ctx.save();
    for (const sp of this._sparks) {
      const alpha = 1 - sp.life / sp.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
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
