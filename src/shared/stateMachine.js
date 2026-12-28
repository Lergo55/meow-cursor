// Reactive desktop pet state machine with oscillation-free chase physics and distance-driven walk cycles.

(function (globalScope) {
  class PetStateMachine {
    constructor(options) {
      const opts = options || {};
      this.cursorX = opts.initialX || 400;
      this.cursorY = opts.initialY || 300;
      this.petX = this.cursorX + 44;
      this.petY = this.cursorY + 14;
      this.vx = 0;
      this.vy = 0;

      // Default art faces LEFT (-X): facing = +1 means looking LEFT, -1 means looking RIGHT
      this.facing = 1;
      this.visualFacing = 1;
      this.lastFlipMs = 0;

      this.mode = 'idle'; // idle | move | click | drag | scroll | shake | rest | volume
      this.time = 0;
      this.walkPhase = 0;
      this.rollAngle = 0;
      this.rollVelocity = 0;
      this.moveHoldTimer = 0;

      this.lastMoveMs = performance.now();
      this.isMouseDown = false;
      this.mouseDownX = 0;
      this.mouseDownY = 0;
      this.isDragging = false;
      this.dragVx = 0;
      this.dragVy = 0;

      // Action timers
      this.clickTimer = 0;
      this.clickDuration = 0.42;
      this.clickPulse = 0;

      this.scrollTimer = 0;
      this.shakeTimer = 0;
      this.volumeTimer = 0;
      this.volumeDuration = 0.78;
      this.volumeKind = 'up';

      // Shake detector (counts rapid horizontal or vertical reversals)
      this.lastDxSign = 0;
      this.lastDySign = 0;
      this.reversalTimes = [];
      this.lastRawX = this.cursorX;
      this.lastRawY = this.cursorY;
      this.lastWakeX = this.cursorX;
      this.lastWakeY = this.cursorY;

      this.actions = {
        move: true,
        click: true,
        drag: true,
        scroll: true,
        shake: true,
        rest: true,
        volume: true
      };

      this.restDelayMs = opts.restDelayMs || 5500;
      this.stopRadius = opts.stopRadius || 42;
      this.onSoundEvent = opts.onSoundEvent || null;
    }

    setActions(actions) {
      if (actions) {
        this.actions = Object.assign({}, this.actions, actions);
      }
    }

    setScale(scale) {
      const sc = Math.max(0.5, Math.min(2.0, scale || 1.0));
      this.stopRadius = Math.round(34 * sc + 10);
    }

    setCursor(x, y, nowMs) {
      const t = nowMs || performance.now();
      const dx = x - this.lastRawX;
      const dy = y - this.lastRawY;
      this.lastRawX = x;
      this.lastRawY = y;
      this.cursorX = x;
      this.cursorY = y;

      // Ignore 1-2px optical mouse sensor micro-jitter while resting
      const wakeDist = Math.hypot(x - this.lastWakeX, y - this.lastWakeY);
      const wakeThreshold = this.mode === 'rest' ? 8 : 2;
      if (wakeDist >= wakeThreshold) {
        this.lastMoveMs = t;
        this.lastWakeX = x;
        this.lastWakeY = y;
      }

      // Track drag velocity while dragging
      if (this.isMouseDown && this.actions.drag) {
        const dragDist = Math.hypot(x - this.mouseDownX, y - this.mouseDownY);
        if (dragDist > 8) {
          this.isDragging = true;
        }
        this.dragVx = this.dragVx * 0.65 + dx * 0.35;
        this.dragVy = this.dragVy * 0.65 + dy * 0.35;
      }

      // Shake detector: rapid direction reversals on either X or Y axis
      if (this.actions.shake) {
        let reversed = false;
        if (Math.abs(dx) > 14) {
          const sx = dx > 0 ? 1 : -1;
          if (this.lastDxSign !== 0 && sx !== this.lastDxSign) reversed = true;
          this.lastDxSign = sx;
        }
        if (!reversed && Math.abs(dy) > 14) {
          const sy = dy > 0 ? 1 : -1;
          if (this.lastDySign !== 0 && sy !== this.lastDySign) reversed = true;
          this.lastDySign = sy;
        }
        if (reversed) {
          this.reversalTimes.push(t);
          while (this.reversalTimes.length > 0 && t - this.reversalTimes[0] > 560) {
            this.reversalTimes.shift();
          }
          if (this.reversalTimes.length >= 4 && this.shakeTimer <= 0.15) {
            this.triggerShake();
            this.reversalTimes = [];
          }
        }
      }
    }

    onMouseDown(button, x, y) {
      if (x != null && y != null) {
        this.cursorX = x;
        this.cursorY = y;
        this.lastRawX = x;
        this.lastRawY = y;
      }
      this.lastMoveMs = performance.now();
      this.lastWakeX = this.cursorX;
      this.lastWakeY = this.cursorY;
      this.clickPulse = 1.0;

      if (button === 0) {
        this.isMouseDown = true;
        this.mouseDownX = this.cursorX;
        this.mouseDownY = this.cursorY;
        this.isDragging = false;
        this.dragVx = 0;
        this.dragVy = 0;
      }

      if (this.actions.click && this.shakeTimer <= 0) {
        this.clickTimer = this.clickDuration;
        // Face toward the click spot cleanly when swatting
        const toClickX = this.cursorX - this.petX;
        if (Math.abs(toClickX) > 6) {
          this.facing = toClickX < 0 ? 1 : -1;
        }
        if (this.onSoundEvent) this.onSoundEvent('click');
      }
    }

    onMouseUp(button) {
      if (button === 0) {
        this.isMouseDown = false;
        this.isDragging = false;
        this.dragVx = 0;
        this.dragVy = 0;
      }
    }

    onWheel(delta) {
      this.lastMoveMs = performance.now();
      this.lastWakeX = this.cursorX;
      this.lastWakeY = this.cursorY;
      if (!this.actions.scroll) return;
      const wasScrolling = this.scrollTimer > 0.05;
      this.scrollTimer = 0.52;
      const dir = delta >= 0 ? -1 : 1;
      this.rollVelocity = dir * Math.min(18, Math.max(8.5, Math.abs(delta) * 0.095));
      if (!wasScrolling && this.onSoundEvent) {
        this.onSoundEvent('scroll');
      }
    }

    triggerShake() {
      if (!this.actions.shake) return;
      this.shakeTimer = 2.25;
      this.clickTimer = 0;
      this.scrollTimer = 0;
      if (this.onSoundEvent) this.onSoundEvent('shake');
    }

    triggerVolume(kind) {
      this.lastMoveMs = performance.now();
      this.lastWakeX = this.cursorX;
      this.lastWakeY = this.cursorY;
      if (!this.actions.volume) return;
      this.volumeKind = kind || 'up';
      this.volumeTimer = this.volumeDuration;
      if (this.onSoundEvent) this.onSoundEvent('volume');
    }

    step(dt, nowMs) {
      const clampedDt = Math.min(0.05, Math.max(0.001, dt));
      const t = nowMs || performance.now();
      this.time += clampedDt;

      // Decay timers
      if (this.clickTimer > 0) this.clickTimer = Math.max(0, this.clickTimer - clampedDt);
      if (this.clickPulse > 0) this.clickPulse = Math.max(0, this.clickPulse - clampedDt * 4.0);
      if (this.scrollTimer > 0) this.scrollTimer = Math.max(0, this.scrollTimer - clampedDt);
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
      if (this.volumeTimer > 0) this.volumeTimer = Math.max(0, this.volumeTimer - clampedDt);
      if (this.moveHoldTimer > 0) this.moveHoldTimer = Math.max(0, this.moveHoldTimer - clampedDt);

      // Decay drag inertia smoothly
      this.dragVx *= Math.pow(0.05, clampedDt);
      this.dragVy *= Math.pow(0.05, clampedDt);

      // ---- OSCILLATION-FREE RADIAL CHASE KINEMATICS ----
      // Vector from pet to cursor hotspot
      const toX = this.cursorX - this.petX;
      const toY = this.cursorY - this.petY;
      const dist = Math.hypot(toX, toY);

      const activeDrag = this.isDragging && this.actions.drag;
      const activeSwat = this.clickTimer > 0 && this.actions.click;

      // Desired leash radius: closer when gripping/swatting, cozy beside hotspot otherwise
      const desiredRadius = activeDrag
        ? Math.max(24, this.stopRadius * 0.64)
        : activeSwat
        ? Math.max(26, this.stopRadius * 0.72)
        : this.stopRadius;

      let stepX = 0;
      let stepY = 0;

      if (this.shakeTimer > 0) {
        // Stay tumbled on the ground while dizzy (gentle friction)
        this.vx *= Math.pow(0.002, clampedDt);
        this.vy *= Math.pow(0.002, clampedDt);
        stepX = this.vx * clampedDt;
        stepY = this.vy * clampedDt;
      } else if (activeDrag) {
        // Cling tightly right beside the dragged item, trailing smoothly opposite drag motion
        const trailX = Math.abs(this.dragVx) > 0.5 ? -Math.sign(this.dragVx) : this.facing >= 0 ? 1 : -1;
        const anchorX = this.cursorX + trailX * desiredRadius;
        const anchorY = this.cursorY + 8;
        const factor = 1 - Math.exp(-20 * clampedDt);
        stepX = (anchorX - this.petX) * factor;
        stepY = (anchorY - this.petY) * factor;
        this.vx = stepX / clampedDt;
        this.vy = stepY / clampedDt;
      } else if (dist > desiredRadius + 1.5) {
        // Walk directly along the radial line toward the ring point nearest the pet!
        // Because the target point lies ON the ray between pet and cursor, it NEVER jumps across the pet.
        const excess = dist - desiredRadius;
        const nx = toX / dist;
        const ny = toY / dist;

        // Smooth responsive chase speed: gentle stroll up close, brisk scamper when far
        const desiredSpeed = this.actions.move
          ? Math.min(1350, Math.max(115, excess * 8.2))
          : excess * 18;
        const targetVx = nx * desiredSpeed;
        const targetVy = ny * desiredSpeed;

        const accel = 1 - Math.exp(-15 * clampedDt);
        this.vx += (targetVx - this.vx) * accel;
        this.vy += (targetVy - this.vy) * accel;

        // Never overshoot past the resting ring
        const proposedDist = Math.hypot(this.vx * clampedDt, this.vy * clampedDt);
        if (proposedDist > excess) {
          const clampRatio = excess / Math.max(0.001, proposedDist);
          stepX = this.vx * clampedDt * clampRatio;
          stepY = this.vy * clampedDt * clampRatio;
          this.vx = stepX / clampedDt;
          this.vy = stepY / clampedDt;
        } else {
          stepX = this.vx * clampedDt;
          stepY = this.vy * clampedDt;
        }
      } else {
        // Inside comfortable resting radius: decelerate smoothly to rest
        const decel = Math.pow(0.0008, clampedDt);
        this.vx *= decel;
        this.vy *= decel;
        if (Math.hypot(this.vx, this.vy) < 8) {
          this.vx = 0;
          this.vy = 0;
        }
        stepX = this.vx * clampedDt;
        stepY = this.vy * clampedDt;
      }

      this.petX += stepX;
      this.petY += stepY;

      const movedDist = Math.hypot(stepX, stepY);
      const speed = Math.hypot(this.vx, this.vy);

      // ---- STABLE HYSTERESIS FACING DIRECTION (ZERO JITTER) ----
      if (this.shakeTimer <= 0 && this.scrollTimer <= 0) {
        const flipCooldownOk = t - this.lastFlipMs > 130;
        if (flipCooldownOk) {
          let desiredFacing = this.facing;
          if (speed > 45 && Math.abs(this.vx) > Math.abs(this.vy) * 0.25 && Math.abs(this.vx) > 28) {
            // While walking horizontally/diagonally, face walking direction
            desiredFacing = this.vx < 0 ? 1 : -1;
          } else if (speed <= 45 && Math.abs(this.cursorX - this.petX) > 16) {
            // When sitting/idle/clinging, look toward the cursor
            desiredFacing = this.cursorX < this.petX ? 1 : -1;
          }
          if (desiredFacing !== this.facing) {
            this.facing = desiredFacing;
            this.lastFlipMs = t;
          }
        }
      }

      // Smooth facing transition (avoids jarring 1-frame snap without paper-thin squash)
      this.visualFacing = this.facing;

      // ---- DISTANCE-DRIVEN WALK PHASE (ZERO MOONWALKING) ----
      if (this.actions.move && movedDist > 0.25) {
        // Every ~55px traveled completes one crisp stride cycle (2*PI)
        this.walkPhase += Math.min(0.65, movedDist * 0.115);
      }

      // Scroll roll rotation
      if (this.scrollTimer > 0) {
        this.rollAngle += this.rollVelocity * clampedDt;
        this.rollVelocity *= Math.pow(0.18, clampedDt);
      }

      // ---- MODE SELECTION WITH CLEAN HYSTERESIS ----
      const idleDuration = t - this.lastMoveMs;
      const shouldStartWalk = this.actions.move && (dist > desiredRadius + 10 || speed > 55);
      const shouldKeepWalk = this.actions.move && (dist > desiredRadius + 2.5 || speed > 24 || this.moveHoldTimer > 0);

      if (shouldStartWalk) {
        this.moveHoldTimer = 0.14;
      }

      if (this.shakeTimer > 0 && this.actions.shake) {
        this.mode = 'shake';
      } else if (this.volumeTimer > 0 && this.actions.volume) {
        this.mode = 'volume';
      } else if (this.scrollTimer > 0 && this.actions.scroll) {
        this.mode = 'scroll';
      } else if (activeDrag) {
        this.mode = 'drag';
      } else if (activeSwat) {
        this.mode = 'click';
      } else if (this.mode === 'move' ? shouldKeepWalk : shouldStartWalk) {
        this.mode = 'move';
      } else if (this.actions.rest && idleDuration > this.restDelayMs) {
        this.mode = 'rest';
      } else {
        this.mode = 'idle';
      }

      // Subtle eye gaze vector pointing toward the cursor hotspot
      const gx = this.cursorX - this.petX;
      const gy = this.cursorY - this.petY;
      const gDist = Math.max(1, Math.hypot(gx, gy));
      const lookX = (gx / gDist) * this.facing;
      const lookY = gy / gDist;

      // Normalized vertical travel pitch for subtle climbing/descending lean while walking
      const movePitch =
        this.mode === 'move' && speed > 20
          ? Math.max(-0.22, Math.min(0.22, (this.vy / Math.max(120, speed)) * 0.18))
          : 0;

      // Normalized drag pull angle
      const dragTilt = activeDrag
        ? Math.max(-0.28, Math.min(0.28, -this.dragVy * 0.015))
        : 0;

      let actionProgress = 0;
      if (this.mode === 'click') {
        actionProgress = 1 - this.clickTimer / this.clickDuration;
      } else if (this.mode === 'volume') {
        actionProgress = 1 - this.volumeTimer / this.volumeDuration;
      }

      return {
        mode: this.mode,
        time: this.time,
        walkPhase: this.walkPhase,
        walkSpeed: Math.min(1, speed / 360),
        movePitch,
        dragTilt,
        rollAngle: this.rollAngle,
        facing: this.visualFacing,
        lookX,
        lookY,
        actionProgress,
        clickPulse: this.clickPulse,
        volumeKind: this.volumeKind,
        petX: this.petX,
        petY: this.petY,
        cursorX: this.cursorX,
        cursorY: this.cursorY
      };
    }
  }

  globalScope.PetStateMachine = PetStateMachine;
})(typeof window !== 'undefined' ? window : globalThis);
