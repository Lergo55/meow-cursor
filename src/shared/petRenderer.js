// Studio-grade procedural Canvas 2D vinyl-sticker renderer for 16 animals + custom pets + click markers.
// Features unified organic Bezier silhouettes, refined inner linework, warm tinted shading,
// crisp dual-ring die-cut white vinyl outlines, and dedicated anatomy across all 8 animation states.

(function (globalScope) {
  function hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return { r: 24, g: 24, b: 28 };
    let h = hex.replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const num = parseInt(h, 16);
    if (Number.isNaN(num)) return { r: 24, g: 24, b: 28 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function rgbToHex(r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function shiftColor(hex, amount) {
    const { r, g, b } = hexToRgb(hex);
    if (amount >= 0) {
      return rgbToHex(
        r + (255 - r) * amount,
        g + (255 - g) * amount,
        b + (255 - b) * amount
      );
    }
    const factor = 1 + amount;
    return rgbToHex(r * factor, g * factor, b * factor);
  }

  function rgbaStr(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function colorLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  // Harmonious contour ink color derived from coat color
  function contourInk(hex, isDark) {
    if (isDark) return 'rgba(255,255,255,0.12)';
    const lum = colorLuminance(hex);
    if (lum > 0.82) return 'rgba(65,58,54,0.34)';
    return rgbaStr(shiftColor(hex, -0.52), 0.42);
  }

  // Cache for user-imported custom image pets
  const customImageCache = new Map();
  function getCustomImage(dataUrl) {
    if (!dataUrl) return null;
    let entry = customImageCache.get(dataUrl);
    if (!entry) {
      const img = new Image();
      entry = { img, loaded: false };
      img.onload = () => {
        entry.loaded = true;
      };
      img.src = dataUrl;
      customImageCache.set(dataUrl, entry);
    }
    return entry.loaded ? entry.img : null;
  }

  class StickerBuffer {
    constructor(size) {
      this.size = size || 256;
      this.art = document.createElement('canvas');
      this.art.width = this.size;
      this.art.height = this.size;
      this.artCtx = this.art.getContext('2d');

      this.mask = document.createElement('canvas');
      this.mask.width = this.size;
      this.mask.height = this.size;
      this.maskCtx = this.mask.getContext('2d');

      this.border = document.createElement('canvas');
      this.border.width = this.size;
      this.border.height = this.size;
      this.borderCtx = this.border.getContext('2d');
    }

    ensureSize(size) {
      const target = Math.max(160, Math.min(560, Math.ceil(size)));
      if (Math.abs(target - this.size) > 32) {
        this.size = target;
        this.art.width = target;
        this.art.height = target;
        this.mask.width = target;
        this.mask.height = target;
        this.border.width = target;
        this.border.height = target;
      }
    }
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // Warm tinted volumetric shading (crisp highlight + warm hue-shifted core shadow, never muddy grey)
  function drawSoftShadingOverlay(ctx, cx, cy, rx, ry, primary, isDark) {
    // Top-left luminous sheen
    const hl = ctx.createRadialGradient(
      cx - rx * 0.36,
      cy - ry * 0.48,
      rx * 0.06,
      cx - rx * 0.16,
      cy - ry * 0.24,
      Math.max(rx, ry) * 1.12
    );
    hl.addColorStop(0, isDark ? 'rgba(215,222,255,0.17)' : 'rgba(255,252,240,0.36)');
    hl.addColorStop(0.5, isDark ? 'rgba(215,222,255,0.03)' : 'rgba(255,252,240,0.06)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(cx - rx * 1.6, cy - ry * 1.6, rx * 3.2, ry * 3.2);

    // Bottom-right warm shaded contour
    const shadeBase = isDark ? '#050508' : shiftColor(primary, -0.58);
    const sh = ctx.createRadialGradient(
      cx + rx * 0.42,
      cy + ry * 0.52,
      rx * 0.08,
      cx + rx * 0.12,
      cy + ry * 0.2,
      Math.max(rx, ry) * 1.28
    );
    sh.addColorStop(0, rgbaStr(shadeBase, isDark ? 0.36 : 0.26));
    sh.addColorStop(0.58, rgbaStr(shadeBase, isDark ? 0.12 : 0.08));
    sh.addColorStop(1, rgbaStr(shadeBase, 0));
    ctx.fillStyle = sh;
    ctx.fillRect(cx - rx * 1.6, cy - ry * 1.6, rx * 3.2, ry * 3.2);
  }

  function drawSpiralEye(ctx, x, y, r, angle, strokeColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.5, r * 0.28);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const turns = 2.0;
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const a = frac * Math.PI * 2 * turns;
      const rad = frac * r;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawExpressiveEyes(ctx, opts) {
    const {
      leftX,
      rightX,
      y,
      radius,
      mode,
      time,
      lookX,
      lookY,
      eyeRingColor,
      isDarkFace,
      zenEyes,
      isSpider
    } = opts;

    const blinkCycle = time % 3.8;
    const isBlinking = mode === 'idle' && blinkCycle > 3.64 && blinkCycle < 3.77;

    const drawOne = (ex, ey, r, side) => {
      if (mode === 'rest') {
        ctx.strokeStyle = isDarkFace ? eyeRingColor : '#241c18';
        ctx.lineWidth = Math.max(1.9, r * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + r * 0.12, r * 0.82, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        return;
      }

      if (mode === 'shake') {
        drawSpiralEye(ctx, ex, ey, r * 1.04, time * 7.5 * side, isDarkFace ? eyeRingColor : '#221c18');
        return;
      }

      if (mode === 'drag') {
        ctx.strokeStyle = isDarkFace ? eyeRingColor : '#221c18';
        ctx.lineWidth = Math.max(1.9, r * 0.34);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (side < 0) {
          ctx.moveTo(ex - r * 0.62, ey - r * 0.42);
          ctx.lineTo(ex + r * 0.42, ey);
          ctx.lineTo(ex - r * 0.62, ey + r * 0.42);
        } else {
          ctx.moveTo(ex + r * 0.62, ey - r * 0.42);
          ctx.lineTo(ex - r * 0.42, ey);
          ctx.lineTo(ex + r * 0.62, ey + r * 0.42);
        }
        ctx.stroke();
        return;
      }

      if (isBlinking) {
        ctx.strokeStyle = isDarkFace ? eyeRingColor : '#221c18';
        ctx.lineWidth = Math.max(1.8, r * 0.3);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - r * 0.8, ey + 0.5);
        ctx.quadraticCurveTo(ex, ey + r * 0.34, ex + r * 0.8, ey + 0.5);
        ctx.stroke();
        return;
      }

      if (zenEyes && (mode === 'idle' || mode === 'move')) {
        ctx.strokeStyle = '#211915';
        ctx.lineWidth = Math.max(2.1, r * 0.38);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - r * 0.92, ey + 0.2);
        ctx.quadraticCurveTo(ex, ey + r * 0.28, ex + r * 0.92, ey - 0.1);
        ctx.stroke();
        return;
      }

      const px = ex + lookX * r * 0.26;
      const py = ey + lookY * r * 0.22;
      const eyeScale = mode === 'click' || mode === 'volume' ? 1.1 : 1.0;
      const rr = r * eyeScale;

      if (isDarkFace && !isSpider) {
        // Iconic glowing circular golden/colored iris ring on dark coats
        ctx.fillStyle = '#09090d';
        ctx.beginPath();
        ctx.arc(ex, ey, rr * 1.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = eyeRingColor || '#f4c438';
        ctx.lineWidth = Math.max(2.15, rr * 0.33);
        ctx.beginPath();
        ctx.arc(ex, ey, rr * 0.86, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#07070a';
        ctx.beginPath();
        ctx.arc(px, py, rr * 0.46, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(px - rr * 0.22, py - rr * 0.22, rr * 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Expressive glossy illustrated eyes with optional colored iris rim
        if (eyeRingColor && colorLuminance(eyeRingColor) > 0.28) {
          ctx.fillStyle = eyeRingColor;
          ctx.beginPath();
          ctx.arc(ex, ey, rr * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#181415';
        ctx.beginPath();
        ctx.arc(px, py, rr * 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Crisp double catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px - rr * 0.28, py - rr * 0.28, rr * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px + rr * 0.26, py + rr * 0.25, rr * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawOne(leftX, y, radius, -1);
    drawOne(rightX, y, radius, 1);
  }

  // ==================== COZY CURLED ROLLING BALL (SCROLL) ====================
  function drawRolledBall(ctx, pet, style, state) {
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const isDark = colorLuminance(primary) < 0.22;
    const shading = style.shading !== false;
    const ink = contourInk(primary, isDark);

    ctx.save();
    ctx.translate(0, 6);
    ctx.rotate(state.rollAngle || 0);

    const r = 22;

    // Softly tucked ears nestled flush into the ball curve
    if (pet.archetype === 'cat' || pet.archetype === 'fox' || pet.archetype === 'dog') {
      ctx.fillStyle = pet.pattern === 'siamese' ? secondary : primary;
      ctx.beginPath();
      ctx.ellipse(-11, -17.5, 6, 3.8, -0.55, 0, Math.PI * 2);
      ctx.ellipse(5, -19.8, 6, 3.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (pet.archetype === 'red_panda') {
      ctx.fillStyle = '#fbf7f1';
      ctx.beginPath();
      ctx.arc(-11, -17.5, 5.2, 0, Math.PI * 2);
      ctx.arc(6, -19, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(-11, -17, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -18.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pet.archetype === 'bunny') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(-3, -20.5, 11, 4.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();

    ctx.save();
    ctx.clip();

    if (pet.pattern === 'tabby' || pet.archetype === 'red_panda') {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4.0;
      ctx.lineCap = 'round';
      [-0.75, 0.12, 0.95].forEach((ang) => {
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 14, Math.sin(ang) * 14);
        ctx.lineTo(Math.cos(ang) * 24, Math.sin(ang) * 24);
        ctx.stroke();
      });
      if (pet.archetype === 'red_panda') {
        ctx.fillStyle = '#fbf7f1';
        ctx.beginPath();
        ctx.arc(-7, -3, 8.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pet.pattern === 'calico') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(11, -7, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#26242b';
      ctx.beginPath();
      ctx.arc(-9, 12, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (pet.pattern === 'dalmatian') {
      ctx.fillStyle = secondary;
      [[-8, -8, 3.8], [10, -4, 3.4], [-4, 11, 3.9], [9, 9, 2.9]].forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (pet.archetype === 'fox' || pet.pattern === 'corgi' || pet.pattern === 'shiba' || pet.pattern === 'tuxedo') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(9, 10, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft curled tail spiral groove
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : ink;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0.3, Math.PI * 1.35);
    ctx.stroke();

    // Cozy closed eye tuck
    ctx.strokeStyle = isDark ? (style.eyeRingColor || '#f4c438') : '#211915';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-7, -3, 3.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    if (shading) {
      drawSoftShadingOverlay(ctx, 0, 0, r, r, primary, isDark);
    }
    ctx.restore();
    ctx.restore();
    ctx.restore();
  }

  // ==================== SCULPTED QUADRUPED EARS & HEAD ====================
  function drawQuadrupedEars(ctx, pet, style, state, earBack) {
    const mode = state.mode || 'idle';
    const t = state.time || 0;
    const walkPhase = state.walkPhase || 0;
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const isDark = colorLuminance(primary) < 0.22;
    const arch = pet.archetype;
    const pat = pet.pattern;
    const ink = contourInk(primary, isDark);

    const earTwitch = mode === 'idle' && (t % 5.4) > 5.18 ? Math.sin((t % 5.4) * 38) * 0.13 : 0;

    // Sculpted organic rounded-tip ear (far ear slightly smaller for 3/4 depth!)
    const drawSculptedEar = (x, y, rot, tall, baseW, tipRound, fillCol, innerCol, scale, tipCol) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      ctx.beginPath();
      ctx.moveTo(-baseW, 5);
      ctx.bezierCurveTo(-baseW * 1.05, -tall * 0.35, -baseW * 0.45, -tall, 0, -tall - tipRound);
      ctx.bezierCurveTo(baseW * 0.48, -tall, baseW * 1.02, -tall * 0.32, baseW, 5);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();

      if (tipCol || colorLuminance(fillCol) > 0.85) {
        ctx.save();
        ctx.clip();
        if (tipCol) {
          ctx.fillStyle = tipCol;
          ctx.fillRect(-baseW - 2, -tall - tipRound - 2, baseW * 2 + 4, tall * 0.42);
        }
        ctx.restore();
      }

      if (colorLuminance(fillCol) > 0.85) {
        ctx.strokeStyle = 'rgba(52,46,44,0.22)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      if (innerCol) {
        ctx.fillStyle = innerCol;
        ctx.beginPath();
        ctx.moveTo(-baseW * 0.52, 2);
        ctx.bezierCurveTo(-baseW * 0.42, -tall * 0.42, -baseW * 0.18, -tall * 0.72, 0, -tall * 0.76);
        ctx.bezierCurveTo(baseW * 0.18, -tall * 0.72, baseW * 0.44, -tall * 0.4, baseW * 0.5, 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    if (pat === 'dalmatian') {
      // Soft velvety floppy dog ears framing the cheeks
      const earFlop = mode === 'move' ? Math.sin(walkPhase) * 0.16 : 0;
      // Far ear (left)
      ctx.save();
      ctx.translate(-15, -5);
      ctx.rotate(0.24 + earBack - earFlop);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(-9, 1, -11, 16, -4, 21);
      ctx.bezierCurveTo(3, 23, 7, 13, 5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Near ear (right)
      ctx.save();
      ctx.translate(15.5, -5);
      ctx.rotate(-0.22 + earBack + earFlop);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(10, 1, 12, 16, 4, 21);
      ctx.bezierCurveTo(-3, 23, -7, 13, -5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(2, 11, 3.6, 4.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (arch === 'red_panda') {
      // Plush white-rimmed panda ears
      [[-12.5, -12, 0.94], [12.5, -12, 1.0]].forEach(([ex, ey, sc]) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#fcf8f2';
        ctx.beginPath();
        ctx.arc(0, 0, 8.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(0, 1.2, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.arc(0, 2.2, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (pat === 'corgi') {
      // Iconic big rounded-tip Corgi radar ears!
      drawSculptedEar(-12, -10, -0.26 + earBack, 21, 9.2, 3.8, primary, '#f5b8bd', 0.95);
      drawSculptedEar(12.5, -10, 0.28 + earBack + earTwitch, 21, 9.2, 3.8, primary, '#f5b8bd', 1.02);
    } else if (arch === 'fox') {
      // Tall elegant dark-tipped woodland fox ears (cleanly clipped dark tips!)
      drawSculptedEar(-11.5, -9, -0.2 + earBack, 21, 8.6, 1.8, primary, secondary, 0.94, '#2d201a');
      drawSculptedEar(12, -9, 0.22 + earBack + earTwitch, 21, 8.6, 1.8, primary, secondary, 1.02, '#2d201a');
    } else if (pat === 'siamese') {
      drawSculptedEar(-11, -10, -0.18 + earBack, 19, 8.0, 1.6, secondary, '#785a4c', 0.95);
      drawSculptedEar(11.5, -10, 0.2 + earBack + earTwitch, 19, 8.0, 1.6, secondary, '#785a4c', 1.02);
    } else if (pat === 'calico') {
      drawSculptedEar(-11, -10, -0.18 + earBack, 18.5, 8.2, 2.0, secondary, '#f5b5bc', 0.95);
      drawSculptedEar(11.5, -10, 0.2 + earBack + earTwitch, 18.5, 8.2, 2.0, '#27252c', '#5a5058', 1.02);
    } else if (pat === 'shiba') {
      drawSculptedEar(-11.5, -10, -0.22 + earBack, 16.5, 8.2, 2.2, primary, '#f2c5b8', 0.95);
      drawSculptedEar(12, -10, 0.24 + earBack + earTwitch, 16.5, 8.2, 2.2, primary, '#f2c5b8', 1.02);
    } else {
      // Classic sculpted cat ears with gentle curved silhouette
      const inner = isDark ? '#25242d' : '#f4b0b8';
      drawSculptedEar(-11, -9.5, -0.17 + earBack, 19, 8.4, 2.0, primary, inner, 0.95);
      drawSculptedEar(11.5, -9.5, 0.19 + earBack + earTwitch, 19, 8.4, 2.0, primary, inner, 1.02);
    }
  }

  function drawQuadrupedFaceDetails(ctx, pet, style, state) {
    const mode = state.mode || 'idle';
    const t = state.time || 0;
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const eyeRing = style.eyeRingColor || pet.defaultEyeRing;
    const isDark = colorLuminance(primary) < 0.22;
    const arch = pet.archetype;
    const pat = pet.pattern;

    // 3/4 subtle face shift toward the facing direction (-X) for charm & depth!
    const faceDark = isDark || pat === 'siamese';
    drawExpressiveEyes(ctx, {
      leftX: -8.8,
      rightX: 4.0,
      y: -0.6,
      radius: isDark ? 4.35 : 3.5,
      mode,
      time: t,
      lookX: state.lookX || 0,
      lookY: state.lookY || 0,
      eyeRingColor: eyeRing,
      isDarkFace: faceDark
    });

    // Subtle delicate nose, mouth & whiskers
    if (!isDark || mode === 'volume' || mode === 'shake') {
      // Cute rounded inverted-triangle nose
      ctx.fillStyle = arch === 'cat' && pat !== 'siamese' ? '#ee8596' : '#261b17';
      ctx.beginPath();
      ctx.moveTo(-4.8, 3.2);
      ctx.quadraticCurveTo(-2.4, 2.6, 0.0, 3.2);
      ctx.quadraticCurveTo(-1.0, 5.5, -2.4, 5.8);
      ctx.quadraticCurveTo(-3.8, 5.5, -4.8, 3.2);
      ctx.closePath();
      ctx.fill();

      if (mode === 'volume') {
        ctx.fillStyle = '#e8667a';
        ctx.beginPath();
        ctx.ellipse(-2.4, 9.2, 3.2, 3.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9bab';
        ctx.beginPath();
        ctx.ellipse(-2.4, 10.6, 2.0, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (mode === 'shake') {
        ctx.fillStyle = '#f2788a';
        ctx.beginPath();
        ctx.arc(-0.8, 9.0, 2.9, 0, Math.PI);
        ctx.fill();
      } else if (mode !== 'rest') {
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.45)' : '#2d201a';
        ctx.lineWidth = 1.55;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-4.6, 6.7, 2.2, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-0.2, 6.7, 2.2, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
    }

    // Soft pastel cheek blushes & subtle whiskers on cats
    if (!isDark && mode !== 'rest') {
      ctx.fillStyle = 'rgba(244, 118, 130, 0.27)';
      ctx.beginPath();
      ctx.ellipse(-13.6, 5.0, 3.5, 2.0, 0, 0, Math.PI * 2);
      ctx.ellipse(9.2, 5.0, 3.5, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();

      if (arch === 'cat') {
        ctx.strokeStyle = rgbaStr(shiftColor(primary, -0.55), 0.28);
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, 3.8); ctx.lineTo(-19.5, 2.8);
        ctx.moveTo(-14.2, 6.4); ctx.lineTo(-19.2, 7.2);
        ctx.moveTo(10.5, 3.8); ctx.lineTo(16.2, 2.8);
        ctx.moveTo(10.5, 6.4); ctx.lineTo(15.8, 7.2);
        ctx.stroke();
      }
    }
  }

  function drawQuadrupedHeadMarkings(ctx, pet, primary, secondary, shading, isDark) {
    const arch = pet.archetype;
    const pat = pet.pattern;

    if (pat === 'tabby') {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      [-5.5, -1.5, 2.5].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(fx, -16);
        ctx.quadraticCurveTo(fx - 0.5, -12, fx * 0.85, -8.5);
        ctx.stroke();
      });
      // Cheek stripes
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-19, 2.5); ctx.lineTo(-13, 3.5);
      ctx.moveTo(-18.5, 6.2); ctx.lineTo(-13.5, 6.8);
      ctx.moveTo(19, 2.5); ctx.lineTo(12, 3.5);
      ctx.moveTo(18.5, 6.2); ctx.lineTo(12.5, 6.8);
      ctx.stroke();
    } else if (pat === 'calico') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-11, -8, 13, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#27252c';
      ctx.beginPath();
      ctx.ellipse(12, -7, 11.5, 10, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'siamese') {
      // Soft gradient chocolate point face mask
      const maskGrad = ctx.createRadialGradient(-2.5, 3.5, 3, -2.5, 3.5, 13.5);
      maskGrad.addColorStop(0, secondary);
      maskGrad.addColorStop(0.7, secondary);
      maskGrad.addColorStop(1, rgbaStr(secondary, 0));
      ctx.fillStyle = maskGrad;
      ctx.beginPath();
      ctx.ellipse(-2.5, 3.5, 13.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'tuxedo') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.quadraticCurveTo(-2.5, -1, 9, 12);
      ctx.ellipse(-2.5, 10, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'corgi' || pat === 'shiba' || arch === 'fox') {
      // Crisp sculpted cream cheek-and-muzzle mask
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-2.5, 9.2, 17, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (pat === 'corgi') {
        ctx.beginPath();
        ctx.ellipse(-2.5, -2.5, 3.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pat === 'shiba') {
        ctx.beginPath();
        ctx.arc(-8.5, -6.5, 2.2, 0, Math.PI * 2);
        ctx.arc(4.2, -6.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (arch === 'red_panda') {
      ctx.fillStyle = '#fcf8f2';
      ctx.beginPath();
      ctx.ellipse(-2.5, 8.2, 11.8, 8.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cheek tufts
      ctx.beginPath();
      ctx.ellipse(-14, 5, 5.5, 4.2, 0.2, 0, Math.PI * 2);
      ctx.ellipse(10.5, 5, 5.5, 4.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Eyebrow spots
      ctx.beginPath();
      ctx.arc(-8.5, -5.8, 2.8, 0, Math.PI * 2);
      ctx.arc(4.5, -5.8, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Signature chestnut tear stripes
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8.2, 2.2); ctx.lineTo(-9.2, 10.5);
      ctx.moveTo(4.2, 2.2); ctx.lineTo(5.2, 10.5);
      ctx.stroke();
    } else if (pat === 'dalmatian') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(8.5, -7.5, 5.2, 4.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shading) {
      drawSoftShadingOverlay(ctx, 0, 0, 19.5, 16.5, primary, isDark);
    }
  }

  // Standalone sculpted head (used for walk, drag, rest, shake poses)
  function drawQuadrupedHead(ctx, pet, style, state, opts) {
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const isDark = colorLuminance(primary) < 0.22;
    const shading = style.shading !== false;
    const ink = contourInk(primary, isDark);

    ctx.save();
    ctx.translate(opts.x, opts.y);
    ctx.rotate(opts.rot || 0);

    drawQuadrupedEars(ctx, pet, style, state, opts.earBack || 0);

    // Sculpted plump cheek-head contour (softer & wider at cheeks than a plain oval!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -16.2);
    ctx.bezierCurveTo(13, -16.2, 19.8, -8, 19.6, 2.2);
    ctx.bezierCurveTo(19.4, 12.2, 11.2, 16.5, -0.5, 16.5);
    ctx.bezierCurveTo(-12.2, 16.5, -19.8, 12.0, -19.6, 2.2);
    ctx.bezierCurveTo(-19.4, -8, -13, -16.2, 0, -16.2);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawQuadrupedHeadMarkings(ctx, pet, primary, secondary, shading, isDark);
    ctx.restore();

    // Delicate chin separation line so head pops softly over torso
    if (!isDark) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-0.5, 2.2, 14.2, 0.28 * Math.PI, 0.72 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    drawQuadrupedFaceDetails(ctx, pet, style, state);
    ctx.restore();
  }

  function drawQuadrupedBodyPattern(ctx, pet, primary, secondary, eyeRing, shading, isDark, cx, cy, rx, ry) {
    const arch = pet.archetype;
    const pat = pet.pattern;
    if (pat === 'tuxedo' || pat === 'corgi' || pat === 'shiba' || arch === 'fox') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.28, cy + ry * 0.16, rx * 0.56, ry * 0.68, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'tabby') {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 7 + 3, cy - ry);
        ctx.quadraticCurveTo(cx + i * 7 + 5, cy - ry * 0.1, cx + i * 7 + 1, cy + ry * 0.25);
        ctx.stroke();
      }
      ctx.fillStyle = shiftColor(primary, 0.36);
      ctx.beginPath();
      ctx.ellipse(cx - 3, cy + ry * 0.5, rx * 0.62, ry * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'calico') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.46, cy - 1, 13, 10.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#27252c';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.36, cy + 7, 10.5, 8.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'dalmatian') {
      ctx.fillStyle = secondary;
      [
        [cx + 8, cy - 2, 4.4, 3.6, 0.2],
        [cx - 8, cy + 4, 3.8, 3.2, -0.3],
        [cx + 3, cy + 8, 4.5, 3.8, 0.1],
        [cx + 15, cy + 5, 3.1, 2.7, 0.4],
        [cx - 2, cy - 5, 2.9, 2.4, -0.1]
      ].forEach(([sx, sy, sr1, sr2, rot]) => {
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr1, sr2, rot, 0, Math.PI * 2);
        ctx.fill();
      });
      // Cute red collar + tiny golden charm
      ctx.strokeStyle = eyeRing || '#e65252';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.78, cy - ry * 0.45);
      ctx.quadraticCurveTo(cx - rx * 0.2, cy + ry * 0.05, cx + rx * 0.45, cy - ry * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#f4c438';
      ctx.beginPath();
      ctx.arc(cx - rx * 0.25, cy - ry * 0.05, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (arch === 'red_panda') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.54, rx * 0.88, ry * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shading) {
      drawSoftShadingOverlay(ctx, cx, cy, rx, ry, primary, isDark);
    }
  }

  function drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, attachX, attachY, angle, wave, styleMode) {
    const arch = pet.archetype;
    const pat = pet.pattern;
    ctx.save();
    ctx.translate(attachX, attachY);
    ctx.rotate(angle);

    if (arch === 'fox' || arch === 'red_panda') {
      // Plush sculpted brush tail with gentle tapered fur tip
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(10, -13 + wave * 0.4, 28, -10 + wave * 0.9, 34, 1 + wave * 0.7);
      ctx.bezierCurveTo(30, 15 + wave * 0.4, 12, 15, 0, 6);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      if (arch === 'red_panda') {
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        for (let sx = 8; sx <= 27; sx += 7.2) {
          ctx.beginPath();
          ctx.moveTo(sx, -16);
          ctx.quadraticCurveTo(sx + 1, 0, sx - 2, 18);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.moveTo(21, -12);
        ctx.quadraticCurveTo(25, 0, 20, 14);
        ctx.lineTo(38, 12);
        ctx.lineTo(38, -12);
        ctx.closePath();
        ctx.fill();
      }
      if (shading) drawSoftShadingOverlay(ctx, 16, 2, 18, 11, primary, isDark);
      ctx.restore();
    } else if (pat === 'corgi') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(6, wave * 0.22, 7.2, 5.6, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(9.5, 1 + wave * 0.22, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'shiba') {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 8.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(5, -6 + wave * 0.2, 8.2, 0.35, Math.PI * 1.55);
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.arc(5, -6 + wave * 0.2, 8.2, 0.52, Math.PI * 1.28);
      ctx.stroke();
    } else {
      // Gracefully tapered sculpted cat tail (thicker base -> soft rounded tip!)
      const tailCol = pat === 'siamese' ? secondary : primary;
      const isVeryLightTail = colorLuminance(tailCol) > 0.85;
      const strokeTailPath = () => {
        ctx.beginPath();
        if (styleMode === 'wrap') {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(10, 8, -4, 15, -24, 11);
        } else if (styleMode === 'stream') {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(10, -7 + wave * 0.45, 20, -14 + wave * 0.9, 29, -8 + wave);
        } else {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(10, 1.5, 19, -4 + wave * 0.4, 27, -2.5 + wave * 0.6);
        }
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      if (isVeryLightTail) {
        // Delicate warm edge so white tails (Calico/Dalmatian/Snow Cat) stay crisp against white vinyl border!
        ctx.strokeStyle = 'rgba(54,48,45,0.22)';
        ctx.lineWidth = styleMode === 'stream' ? 8.2 : 8.4;
        strokeTailPath();
      }
      ctx.strokeStyle = tailCol;
      ctx.lineWidth = styleMode === 'stream' ? 6.2 : 6.4;
      strokeTailPath();
      if (pat === 'tabby') {
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([3.8, 4.8]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  // Tapered organic quadruped leg (smooth thigh -> slender ankle -> cute rounded paw)
  function drawTaperedLeg(ctx, hipX, hipY, swingAngle, len, topW, botW, color, pawColor) {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(swingAngle);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-topW / 2, -2);
    ctx.quadraticCurveTo(-topW * 0.48, len * 0.5, -botW / 2, len - 2);
    ctx.arc(0, len - 2, botW / 2, Math.PI, 0, true);
    ctx.quadraticCurveTo(topW * 0.48, len * 0.5, topW / 2, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pawColor || color;
    ctx.beginPath();
    ctx.ellipse(-1.2, len - 1.5, botW * 0.78, botW * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ==================== QUADRUPED (CAT / DOG / FOX / RED PANDA) ====================
  function drawQuadruped(ctx, pet, style, state) {
    const mode = state.mode || 'idle';
    if (mode === 'scroll') {
      drawRolledBall(ctx, pet, style, state);
      return;
    }

    const t = state.time || 0;
    const walkPhase = state.walkPhase || 0;
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const eyeRing = style.eyeRingColor || pet.defaultEyeRing;
    const isDark = colorLuminance(primary) < 0.22;
    const shading = style.shading !== false;
    const arch = pet.archetype;
    const pat = pet.pattern;
    const ink = contourInk(primary, isDark);

    const legMain = pat === 'siamese' || arch === 'red_panda' ? secondary : primary;
    const legFar = shiftColor(legMain, isDark ? 0.09 : -0.15);
    const pawCol =
      pat === 'siamese' || arch === 'red_panda' || pat === 'tuxedo' || pat === 'corgi' || pat === 'shiba'
        ? secondary
        : primary;

    ctx.save();

    // ---------- POSE 1: MOVE (LITHE 4-LEGGED TROT) ----------
    if (mode === 'move') {
      const bounce = -Math.abs(Math.sin(walkPhase)) * 5.0;
      const bodyRock = Math.sin(walkPhase) * 0.065 + (state.movePitch || 0);
      const strideA = Math.sin(walkPhase) * 0.55;
      const strideB = Math.sin(walkPhase + Math.PI) * 0.55;
      const legLen = pat === 'corgi' ? 11 : 15;

      ctx.translate(0, 3 + bounce);
      ctx.rotate(bodyRock);

      drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, 19, 3, 0.1, Math.sin(walkPhase * 0.9) * 6.5, 'stream');

      // Far legs
      drawTaperedLeg(ctx, -10, 11, strideB, legLen, 8.2, 5.4, legFar, pawCol);
      drawTaperedLeg(ctx, 13, 11, strideA, legLen, 8.8, 5.6, legFar, pawCol);

      // Sculpted arched feline/canine torso (smooth curved back + tucked chest/belly!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.bezierCurveTo(-9, -6.5, 11, -6.5, 22, 2);
      ctx.bezierCurveTo(26, 9, 22, 18.5, 12, 19.5);
      ctx.bezierCurveTo(2, 18.5, -5, 18.5, -14, 19.5);
      ctx.bezierCurveTo(-23, 18, -24, 8, -18, 2);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawQuadrupedBodyPattern(ctx, pet, primary, secondary, eyeRing, shading, isDark, 2, 7, 23, 13.5);
      ctx.restore();
      ctx.restore();

      // Near legs
      drawTaperedLeg(ctx, -13, 12, strideA, legLen, 8.4, 5.6, legMain, pawCol);
      drawTaperedLeg(ctx, 10, 12, strideB, legLen, 9.0, 5.8, legMain, pawCol);

      drawQuadrupedHead(ctx, pet, style, state, {
        x: -16,
        y: -5.5 + Math.cos(walkPhase) * 1.7,
        rot: -0.05 + Math.sin(walkPhase) * 0.04,
        earBack: 0.08
      });

      ctx.restore();
      return;
    }

    // ---------- POSE 2: SHAKE (HORIZONTAL BELLY-UP TUMBLED DIZZY) ----------
    if (mode === 'shake') {
      const rock = Math.sin(t * 9.5) * 0.075;
      const kickA = Math.sin(t * 22) * 0.4;
      const kickB = Math.sin(t * 22 + Math.PI * 0.85) * 0.4;

      ctx.translate(2, 9);
      ctx.rotate(rock);

      drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, 22, 13, 0.25, Math.sin(t * 14) * 4, 'idle');

      drawTaperedLeg(ctx, -7, 6, Math.PI - 0.25 + kickB, 13, 7.6, 5.2, legFar, pawCol);
      drawTaperedLeg(ctx, 14, 6, Math.PI + 0.25 + kickA, 13, 8.0, 5.4, legFar, pawCol);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(4, 11, 22.5, 12.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = isDark ? '#24242d' : shiftColor(primary, 0.36);
      ctx.beginPath();
      ctx.ellipse(4, 5, 14, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (shading) drawSoftShadingOverlay(ctx, 4, 11, 22.5, 12.2, primary, isDark);
      ctx.restore();
      ctx.restore();

      drawTaperedLeg(ctx, -10, 7, Math.PI - 0.12 + kickA, 14, 7.8, 5.4, legMain, pawCol);
      drawTaperedLeg(ctx, 10, 7, Math.PI + 0.15 + kickB, 14, 8.2, 5.6, legMain, pawCol);

      drawQuadrupedHead(ctx, pet, style, state, {
        x: -18,
        y: 5,
        rot: -0.52 + Math.sin(t * 11) * 0.09
      });

      ctx.restore();
      return;
    }

    // ---------- POSE 3: REST (COZY CURLED SLEEPING LOAF) ----------
    if (mode === 'rest') {
      const breathe = Math.sin(t * 1.6);
      ctx.translate(2, 12);
      ctx.scale(1 + breathe * 0.022, 1 - breathe * 0.03);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-20, 14);
      ctx.bezierCurveTo(-22, 0, -8, -5.5, 6, -5);
      ctx.bezierCurveTo(22, -4.5, 30, 5, 27, 16);
      ctx.bezierCurveTo(24, 23, -17, 23, -20, 14);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawQuadrupedBodyPattern(ctx, pet, primary, secondary, eyeRing, shading, isDark, 4, 9, 25, 13.5);
      ctx.restore();
      ctx.restore();

      drawQuadrupedHead(ctx, pet, style, state, {
        x: -12,
        y: 5.5,
        rot: -0.09
      });

      ctx.fillStyle = pawCol;
      ctx.beginPath();
      ctx.ellipse(-18, 17, 6.4, 3.7, 0.1, 0, Math.PI * 2);
      ctx.fill();

      drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, 23, 12, 0.14, 0, 'wrap');

      ctx.restore();
      return;
    }

    // ---------- POSE 4: DRAG (STRETCHED CLINGING HOLD-ON) ----------
    if (mode === 'drag') {
      const dangle = Math.sin(t * 14) * 0.055 + (state.dragTilt || 0);
      ctx.translate(4, 3);
      ctx.rotate(-0.14 + dangle);

      drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, 22, 6, 0.32, Math.sin(t * 16) * 5, 'stream');

      const kick = Math.sin(t * 17) * 0.24;
      drawTaperedLeg(ctx, 18, 11, -0.85 + kick, 14, 7.6, 5.2, legFar, pawCol);
      drawTaperedLeg(ctx, 15, 13, -0.7 - kick, 14, 7.8, 5.4, legMain, pawCol);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(3, 8, 22, 11.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawQuadrupedBodyPattern(ctx, pet, primary, secondary, eyeRing, shading, isDark, 3, 8, 22, 11.8);
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = pawCol;
      ctx.beginPath();
      ctx.ellipse(-25, 3, 9.2, 4.6, -0.15, 0, Math.PI * 2);
      ctx.ellipse(-24, 11, 9.2, 4.6, 0.12, 0, Math.PI * 2);
      ctx.fill();

      drawQuadrupedHead(ctx, pet, style, state, {
        x: -14,
        y: -4.2,
        rot: 0.06,
        earBack: 0.18
      });

      ctx.restore();
      return;
    }

    // ---------- POSES 5, 6, 7: UNIFIED SCULPTURAL SEATED SILHOUETTE (IDLE / CLICK / VOLUME) ----------
    let bodyY = 0;
    let bodyTilt = 0;
    let scaleX = 1;
    let scaleY = 1;
    let swatLift = 0;
    let swatStrike = 0;

    if (mode === 'idle') {
      const breathe = Math.sin(t * 2.4);
      scaleX = 1 + breathe * 0.016;
      scaleY = 1 - breathe * 0.018;
    } else if (mode === 'click') {
      const p = Math.min(1, Math.max(0, state.actionProgress || 0.4));
      if (p < 0.25) {
        const k = p / 0.25;
        swatLift = k;
        bodyTilt = 0.075 * k;
        scaleX = 1 - 0.035 * k;
        scaleY = 1 + 0.045 * k;
      } else if (p < 0.65) {
        const k = (p - 0.25) / 0.4;
        const ease = 1 - Math.pow(1 - k, 3);
        swatLift = 1 - ease;
        swatStrike = Math.sin(k * Math.PI);
        bodyY = -Math.sin(k * Math.PI) * 3.5;
        bodyTilt = -0.15 * Math.sin(k * Math.PI);
        scaleX = 1 + 0.075 * Math.sin(k * Math.PI);
        scaleY = 1 - 0.055 * Math.sin(k * Math.PI);
      } else {
        const k = (p - 0.65) / 0.35;
        bodyTilt = -0.04 * (1 - k);
      }
    } else if (mode === 'volume') {
      const p = Math.min(1, Math.max(0, state.actionProgress || 0.4));
      if (p < 0.16) {
        const k = Math.sin((p / 0.16) * Math.PI * 0.5);
        bodyY = 4 * k;
        scaleX = 1 + 0.11 * k;
        scaleY = 1 - 0.11 * k;
      } else if (p < 0.76) {
        const k = (p - 0.16) / 0.6;
        const arc = Math.sin(k * Math.PI);
        bodyY = -arc * 18;
        scaleX = 1 - arc * 0.075;
        scaleY = 1 + arc * 0.1;
      } else {
        const k = (p - 0.76) / 0.24;
        const squash = Math.sin(k * Math.PI);
        bodyY = squash * 3;
        scaleX = 1 + squash * 0.09;
        scaleY = 1 - squash * 0.08;
      }
    }

    ctx.translate(0, bodyY);
    ctx.rotate(bodyTilt);
    ctx.scale(scaleX, scaleY);

    // Sweeping tail emerging seamlessly from lower haunch
    const tailWave = mode === 'click' || mode === 'volume' ? Math.sin(t * 16) * 7.5 : Math.sin(t * 2.2) * 5.8;
    drawQuadrupedTail(ctx, pet, primary, secondary, shading, isDark, 15.5, 22.5, 0, tailWave, 'idle');

    // Ears positioned on upper head (draw Dalmatian ears AFTER body so floppy ears sit warmly over cheeks!)
    if (pat !== 'dalmatian') {
      ctx.save();
      ctx.translate(-2, -10.5);
      drawQuadrupedEars(ctx, pet, style, state, 0);
      ctx.restore();
    }

    // ONE UNIFIED PLUMP CHUBBY-PEAR SILHOUETTE (Full cheeks + wider cozy rounded haunch!)
    const isVeryLight = colorLuminance(primary) > 0.85;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-2, -26.8); // Top crown
    ctx.bezierCurveTo(11.8, -26.8, 18.6, -19.5, 18.2, -9.8);
    ctx.bezierCurveTo(18.0, -4.5, 16.5, -1.8, 17.5, 1.2);
    ctx.bezierCurveTo(22.4, 8.2, 25.4, 17.6, 21.0, 24.8);
    ctx.bezierCurveTo(18.2, 27.8, 11.5, 28, 1, 28);
    ctx.lineTo(-11.2, 28);
    ctx.bezierCurveTo(-20.4, 27.5, -22.6, 19.6, -19.8, 10.0);
    ctx.bezierCurveTo(-18.4, 4.8, -17.6, 1.0, -19.0, -3.5);
    ctx.bezierCurveTo(-22.2, -9.8, -21.0, -19.6, -14.8, -24.5);
    ctx.bezierCurveTo(-11.2, -26.5, -6.5, -26.8, -2, -26.8);
    ctx.closePath();

    ctx.fillStyle = primary;
    ctx.fill();

    // Clip all body + head coat markings cleanly inside the single unified silhouette!
    ctx.save();
    ctx.clip();
    drawQuadrupedBodyPattern(ctx, pet, primary, secondary, eyeRing, false, isDark, 0, 12.5, 23, 18);

    // Head coat markings anchored at (-2, -10.5)
    ctx.save();
    ctx.translate(-2, -10.5);
    drawQuadrupedHeadMarkings(ctx, pet, primary, secondary, false, isDark);
    ctx.restore();

    if (shading) {
      drawSoftShadingOverlay(ctx, -1, 3, 24, 28, primary, isDark);
    }
    ctx.restore();

    // Delicate ink micro-contour on very light coats (Calico, Dalmatian, Snow Cat) so fur pops inside white vinyl border
    if (isVeryLight) {
      ctx.strokeStyle = 'rgba(54,48,45,0.22)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Subtle delicate seated haunch curve
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(12.2, 21.5, 7.6, -0.68 * Math.PI, -0.05 * Math.PI);
    ctx.stroke();

    ctx.restore();

    if (pat === 'dalmatian') {
      ctx.save();
      ctx.translate(-2, -10.5);
      drawQuadrupedEars(ctx, pet, style, state, 0);
      ctx.restore();
    }

    // Front Paws (Seated / Swatting / Cheering)
    ctx.save();
    ctx.fillStyle = pawCol;
    if (mode === 'click') {
      // Planted right paw
      ctx.beginPath();
      ctx.ellipse(2.5, 26.2, 5.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved shoulder-attached swatting left paw
      ctx.save();
      ctx.translate(-12.5, 8.5);
      const armAngle = 0.92 * swatLift - 0.55 * swatStrike;
      ctx.rotate(armAngle);
      roundedRectPath(ctx, -14.5, -3.8, 16.5, 7.6, 3.8);
      ctx.fill();
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.2)' : '#f5a3b3';
      ctx.beginPath();
      ctx.arc(-11.5, 0.4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (mode === 'volume') {
      ctx.beginPath();
      ctx.ellipse(-18, 3.5, 5.6, 9.2, -0.7, 0, Math.PI * 2);
      ctx.ellipse(16.5, 3.5, 5.6, 9.2, 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Neat sculpted seated front paws with subtle toe linework
      ctx.beginPath();
      ctx.ellipse(-9.2, 26.6, 5.2, 3.4, 0, 0, Math.PI * 2);
      ctx.ellipse(1.5, 26.6, 5.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-4, 17);
      ctx.quadraticCurveTo(-4.2, 22, -3.8, 27);
      ctx.stroke();
    }
    ctx.restore();

    // Expressive face details anchored at (-2, -10.5)
    ctx.save();
    ctx.translate(-2, -10.5);
    drawQuadrupedFaceDetails(ctx, pet, style, state);
    ctx.restore();

    ctx.restore();
  }

  // ==================== SPIDER RENDERER (TAPERED SEGMENTED LEGS + BIG SPARKLING EYES) ====================
  function drawTaperedSpiderLeg(ctx, x0, y0, kx, ky, fx, fy, color, kneeColor, baseW) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Femur (thicker upper segment)
    ctx.strokeStyle = color;
    ctx.lineWidth = baseW;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(kx, ky);
    ctx.stroke();

    // Tarsus (slender graceful lower leg)
    ctx.lineWidth = baseW * 0.68;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.quadraticCurveTo((kx + fx) * 0.52, (ky + fy) * 0.45, fx, fy);
    ctx.stroke();

    if (kneeColor) {
      ctx.strokeStyle = kneeColor;
      ctx.lineWidth = baseW * 0.74;
      ctx.beginPath();
      ctx.moveTo(x0 + (kx - x0) * 0.55, y0 + (ky - y0) * 0.55);
      ctx.lineTo(kx, ky);
      ctx.stroke();
    }
  }

  function drawSpider(ctx, pet, style, state) {
    const mode = state.mode || 'idle';
    if (mode === 'scroll') {
      drawRolledBall(ctx, pet, style, state);
      return;
    }

    const t = state.time || 0;
    const walkPhase = state.walkPhase || 0;
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const eyeRing = style.eyeRingColor || pet.defaultEyeRing;
    const isDark = colorLuminance(primary) < 0.28;
    const shading = style.shading !== false;
    const legW = pet.pattern === 'tarantula' ? 5.2 : 4.2;
    const kneeCol = pet.pattern === 'tarantula' ? secondary : null;

    ctx.save();

    if (mode === 'shake') {
      ctx.translate(0, 12);
      ctx.rotate(Math.sin(t * 10) * 0.09);

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 6, 20, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (shading) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 6, 20, 12.5, 0, 0, Math.PI * 2);
        ctx.clip();
        drawSoftShadingOverlay(ctx, 0, 6, 20, 12.5, primary, isDark);
        ctx.restore();
      }

      [-1, 1].forEach((side) => {
        for (let i = 0; i < 4; i++) {
          const wig = Math.sin(t * 22 + i * 1.5 + side) * 5;
          drawTaperedSpiderLeg(
            ctx,
            side * (6 + i * 3),
            2,
            side * (16 + i * 4),
            -10 + wig * 0.4,
            side * (10 + i * 3),
            -18 + wig,
            primary,
            kneeCol,
            legW
          );
        }
      });

      drawExpressiveEyes(ctx, {
        leftX: -7,
        rightX: 7,
        y: 6,
        radius: 4.4,
        mode: 'shake',
        time: t,
        lookX: 0,
        lookY: 0,
        eyeRingColor: eyeRing,
        isDarkFace: true,
        isSpider: true
      });
      ctx.restore();
      return;
    }

    let yOff = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    if (mode === 'move') {
      yOff = -Math.abs(Math.sin(walkPhase)) * 3.8;
      rot = Math.sin(walkPhase) * 0.06;
    } else if (mode === 'rest') {
      yOff = 11;
      sx = 1.08 + Math.sin(t * 1.6) * 0.02;
      sy = 0.84 - Math.sin(t * 1.6) * 0.02;
    } else if (mode === 'click') {
      const p = Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI);
      yOff = -p * 5;
      rot = 0.14 * p;
    } else if (mode === 'drag') {
      rot = -0.14;
      sx = 1.1;
      sy = 0.92;
    } else if (mode === 'volume') {
      yOff = -Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI) * 20;
    }

    ctx.translate(0, yOff);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    [-1, 1].forEach((side) => {
      for (let i = 0; i < 4; i++) {
        const phaseOffset = i * 1.55 + (side > 0 ? Math.PI : 0);
        const legSwing =
          mode === 'move'
            ? Math.sin(walkPhase * 1.5 + phaseOffset) * 8
            : mode === 'rest'
            ? 0
            : Math.sin(t * 2.4 + phaseOffset) * 1.5;

        const isSwat = mode === 'click' && i === 0 && side === -1;
        const isCheer = mode === 'volume' && i === 0;
        const isGrip = mode === 'drag' && i === 0 && side === -1;

        const startX = side * 11;
        const startY = -1 + i * 4.0;
        const kneeX = isGrip ? -26 : side * (24 + (i === 1 || i === 2 ? 4 : 0));
        const kneeY = isSwat || isCheer ? -22 : mode === 'rest' ? 8 + i * 1.4 : -10 + i * 4.4 + legSwing * 0.5;
        const footX = isSwat ? -34 : isGrip ? -36 : isCheer ? side * 26 : side * (31 - Math.abs(i - 1.5) * 3);
        const footY = isSwat ? -8 : isCheer ? -24 : isGrip ? 4 : mode === 'rest' ? 15 : 16 + i * 2 - legSwing * 0.45;

        drawTaperedSpiderLeg(ctx, startX, startY, kneeX, kneeY, footX, footY, primary, kneeCol, legW);
      }
    });

    // Plump fuzzy rear abdomen with cute dorsal chevron
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(9.5, -7.5, 16.5, 14.2, 0.16, 0, Math.PI * 2);
    ctx.fillStyle = shiftColor(primary, 0.06);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(11.5, -9, 6.4, 5.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (shading) drawSoftShadingOverlay(ctx, 9.5, -7.5, 16.5, 14.2, primary, isDark);
    ctx.restore();
    ctx.restore();

    // Sculpted domed head
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-4, 3, 17.5, 14.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (shading) drawSoftShadingOverlay(ctx, -4, 3, 17.5, 14.2, primary, isDark);
    ctx.restore();
    ctx.restore();

    // Cute fluffy iridescent chelicerae / pedipalps
    const palpBob = Math.sin(t * 5) * 1.1;
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(-10.5, 12.2 + palpBob, 4.4, 3.5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(1.5, 12.2 - palpBob, 4.4, 3.5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    drawExpressiveEyes(ctx, {
      leftX: -9.5,
      rightX: 1.0,
      y: 1.8,
      radius: 4.9,
      mode,
      time: t,
      lookX: state.lookX || 0,
      lookY: state.lookY || 0,
      eyeRingColor: eyeRing,
      isDarkFace: false,
      isSpider: true
    });
    if (mode !== 'rest') {
      [-16.2, 7.6].forEach((sx2) => {
        ctx.fillStyle = '#121216';
        ctx.beginPath();
        ctx.arc(sx2, 2.5, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx2 - 0.8, 1.7, 1.05, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // ==================== SCULPTED CRAB CLAW HELPER ====================
  function drawCrabClaw(ctx, side, snap, primary, shading, isDark) {
    ctx.save();
    ctx.translate(side * 20, -4);
    ctx.rotate(side * (-0.32 + snap * 0.65));

    // Curved arm
    ctx.strokeStyle = primary;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.quadraticCurveTo(side * 6, -2, side * 5, -9);
    ctx.stroke();

    // Sculpted upper & lower articulated pincer (crescent curve, not a Pac-Man circle!)
    ctx.translate(side * 5, -10);
    ctx.fillStyle = primary;
    // Outer big claw blade
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(side * 12, -2, side * 13, -15, side * 1, -18);
    ctx.bezierCurveTo(side * 5, -11, side * 3, -6, -side * 1, -4);
    ctx.closePath();
    ctx.fill();

    // Inner snapping thumb
    ctx.save();
    ctx.rotate(side * snap * 0.45);
    ctx.beginPath();
    ctx.moveTo(-side * 1, 1);
    ctx.bezierCurveTo(-side * 9, -3, -side * 10, -13, -side * 2, -16);
    ctx.bezierCurveTo(-side * 3, -10, -side * 2, -6, side * 1, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // ==================== SMALL & WILD (CRAB / DUCK / CAPYBARA / BUNNY / HAMSTER) ====================
  function drawSmallOrWild(ctx, pet, style, state) {
    const mode = state.mode || 'idle';
    if (mode === 'scroll') {
      drawRolledBall(ctx, pet, style, state);
      return;
    }

    const t = state.time || 0;
    const walkPhase = state.walkPhase || 0;
    const primary = style.primaryColor || pet.defaultPrimary;
    const secondary = style.secondaryColor || pet.defaultSecondary;
    const eyeRing = style.eyeRingColor || pet.defaultEyeRing;
    const isDark = colorLuminance(primary) < 0.22;
    const shading = style.shading !== false;
    const arch = pet.archetype;
    const ink = contourInk(primary, isDark);

    ctx.save();

    // ---- CRAB ----
    if (arch === 'crab') {
      if (mode === 'shake') {
        ctx.translate(0, 12);
        ctx.rotate(Math.sin(t * 11) * 0.13);
        [-1, 1].forEach((side) => {
          for (let i = 0; i < 3; i++) {
            const wig = Math.sin(t * 22 + i * 1.8 + side) * 6;
            drawTaperedSpiderLeg(
              ctx,
              side * (10 + i * 4),
              2,
              side * (18 + i * 5),
              -10 + wig * 0.4,
              side * (14 + i * 5),
              -18 + wig,
              primary,
              null,
              4.6
            );
          }
        });
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(0, 8, 24, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(0, 3, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        drawExpressiveEyes(ctx, {
          leftX: -9,
          rightX: 9,
          y: 11,
          radius: 4.5,
          mode: 'shake',
          time: t,
          lookX: 0,
          lookY: 0,
          eyeRingColor: '#ffffff',
          isDarkFace: false
        });
        ctx.restore();
        return;
      }

      const rock = mode === 'move' ? Math.sin(walkPhase * 1.5) * 0.12 : 0;
      const yOff =
        mode === 'move'
          ? -Math.abs(Math.sin(walkPhase * 1.5)) * 4
          : mode === 'volume'
          ? -Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI) * 16
          : mode === 'rest'
          ? 9
          : 0;
      ctx.translate(0, yOff);
      ctx.rotate(rock);

      // 6 tapered jointed side legs
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 3; i++) {
          const swing = mode === 'move' ? Math.sin(walkPhase * 1.8 + i * 1.6 + side) * 6.5 : 0;
          drawTaperedSpiderLeg(
            ctx,
            side * 16,
            4 + i * 4.4,
            side * (28 + i * 2),
            8 + i * 4.4 + swing * 0.4,
            side * (31 + i),
            19 + i * 2.8 - swing * 0.5,
            primary,
            null,
            4.8
          );
        }
      });

      const snap =
        mode === 'click' || mode === 'volume'
          ? Math.sin(t * 26) * 0.5
          : mode === 'drag'
          ? -0.42
          : Math.sin(t * 3) * 0.1;
      drawCrabClaw(ctx, -1, snap, primary, shading, isDark);
      drawCrabClaw(ctx, 1, snap, primary, shading, isDark);

      // Eyestalks
      ctx.strokeStyle = primary;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -8); ctx.lineTo(-10, -19);
      ctx.moveTo(9, -8); ctx.lineTo(10, -19);
      ctx.stroke();

      // Smooth sculpted domed crab shell
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-24, 5);
      ctx.bezierCurveTo(-24, -10, -12, -14, 0, -14);
      ctx.bezierCurveTo(12, -14, 24, -10, 24, 5);
      ctx.bezierCurveTo(23, 18, 12, 21, 0, 21);
      ctx.bezierCurveTo(-12, 21, -23, 18, -24, 5);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(0, 15, 19, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (shading) drawSoftShadingOverlay(ctx, 0, 4, 24, 17, primary, isDark);
      ctx.restore();
      ctx.restore();

      drawExpressiveEyes(ctx, {
        leftX: -10,
        rightX: 10,
        y: -20,
        radius: 4.8,
        mode,
        time: t,
        lookX: state.lookX || 0,
        lookY: state.lookY || 0,
        eyeRingColor: '#ffffff',
        isDarkFace: false
      });

      if (mode !== 'rest') {
        ctx.fillStyle = 'rgba(255, 215, 200, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-14, 6, 3.2, 2, 0, 0, Math.PI * 2);
        ctx.ellipse(14, 6, 3.2, 2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#3b1512';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 5, 5.2, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // ---- DUCKLING ----
    if (arch === 'duck') {
      if (mode === 'shake') {
        ctx.translate(2, 12);
        ctx.rotate(Math.sin(t * 10) * 0.1);
        const kick = Math.sin(t * 22) * 5;
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(-6, -12 + kick * 0.4, 7, 4, -0.3, 0, Math.PI * 2);
        ctx.ellipse(9, -12 - kick * 0.4, 7, 4, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(3, 6, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-16, 4, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(-28, 1, 7, 3.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
        drawExpressiveEyes(ctx, {
          leftX: -20,
          rightX: -10,
          y: 3,
          radius: 3.4,
          mode: 'shake',
          time: t,
          lookX: 0,
          lookY: 0,
          eyeRingColor: eyeRing,
          isDarkFace: false
        });
        ctx.restore();
        return;
      }

      const waddle = mode === 'move' ? Math.sin(walkPhase) * 0.11 : 0;
      const yOff =
        mode === 'move'
          ? -Math.abs(Math.sin(walkPhase)) * 5.2
          : mode === 'volume'
          ? -Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI) * 17
          : mode === 'rest'
          ? 12
          : 0;
      const sx = mode === 'rest' ? 1.12 : mode === 'drag' ? 1.14 : 1;
      const sy = mode === 'rest' ? 0.8 : mode === 'drag' ? 0.9 : 1;

      ctx.translate(0, yOff);
      ctx.rotate(waddle + (mode === 'click' ? -0.16 * Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI) : 0));
      ctx.scale(sx, sy);

      // Cute orange webbed feet
      const stride = mode === 'move' ? Math.sin(walkPhase) * 8 : 0;
      if (mode !== 'rest') {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(-7 - stride * 0.6, 24.5 + Math.max(0, stride * 0.2), 7.2, 3.4, stride * 0.03, 0, Math.PI * 2);
        ctx.ellipse(7 + stride * 0.6, 24.5 + Math.max(0, -stride * 0.2), 7.2, 3.4, -stride * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }

      // Unified sculpted S-curve plump duck silhouette (head + chest + perky tail!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-4, -26.5);
      ctx.bezierCurveTo(9, -26.5, 13.5, -16, 11.5, -6.5);
      ctx.bezierCurveTo(18, -3, 24, 1, 27.5, -1.5); // Perky duck tail tip!
      ctx.bezierCurveTo(28.5, 11, 21, 24.5, 3, 25);
      ctx.bezierCurveTo(-15, 25.5, -22, 16.5, -19.5, 4);
      ctx.bezierCurveTo(-22, -4, -21, -26.5, -4, -26.5);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (shading) drawSoftShadingOverlay(ctx, 1, 2, 24, 26, primary, isDark);
      ctx.restore();
      ctx.restore();

      // Cute top feather curl
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-3, -25.5);
      ctx.bezierCurveTo(-6, -34, 4, -35, 3.5, -26);
      ctx.closePath();
      ctx.fill();

      // Sculpted teardrop wing
      const flap =
        mode === 'click' || mode === 'volume'
          ? Math.sin(t * 28) * 0.8
          : mode === 'move'
          ? Math.sin(walkPhase) * 0.36
          : 0;
      ctx.save();
      ctx.translate(6, 7);
      ctx.rotate(-0.15 + flap);
      ctx.fillStyle = shiftColor(primary, -0.09);
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.bezierCurveTo(5, -6, 17, 1, 14, 8);
      ctx.bezierCurveTo(7, 12, -5, 8, -6, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      // Sculpted rounded duck bill
      ctx.save();
      ctx.translate(-17, -6.5);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 8.2, mode === 'volume' || mode === 'click' ? 5.6 : 4.2, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgbaStr(shiftColor(secondary, -0.45), 0.45);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-8.5, 0.5);
      ctx.quadraticCurveTo(-2, 2.2, 4.5, 0.2);
      ctx.stroke();
      ctx.restore();

      drawExpressiveEyes(ctx, {
        leftX: -11.5,
        rightX: -0.5,
        y: -12,
        radius: 3.3,
        mode,
        time: t,
        lookX: state.lookX || 0,
        lookY: state.lookY || 0,
        eyeRingColor: eyeRing,
        isDarkFace: false
      });

      ctx.fillStyle = 'rgba(244, 122, 114, 0.32)';
      ctx.beginPath();
      ctx.ellipse(4.5, -6.5, 3.4, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    // ---- CAPYBARA (SCULPTED CHILL LOAF + GLOSSY YUZU) ----
    if (arch === 'capybara') {
      if (mode === 'shake') {
        ctx.translate(2, 12);
        ctx.rotate(Math.sin(t * 9) * 0.08);
        const kick = Math.sin(t * 20) * 0.32;
        drawTaperedLeg(ctx, -9, 4, Math.PI - 0.2 + kick, 11, 6.8, 5.2, secondary, secondary);
        drawTaperedLeg(ctx, 13, 4, Math.PI + 0.2 - kick, 11, 6.8, 5.2, secondary, secondary);
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(3, 9, 24, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeRing || '#f29526';
        ctx.beginPath();
        ctx.ellipse(4, -5 + Math.sin(t * 14) * 1.5, 6.4, 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4da84c';
        ctx.beginPath();
        ctx.ellipse(8.5, -10, 4.2, 2.1, -0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(-17, 6);
        ctx.rotate(-0.45);
        roundedRectPath(ctx, -16, -11, 30, 21, 10);
        ctx.fillStyle = primary;
        ctx.fill();
        drawExpressiveEyes(ctx, {
          leftX: -6,
          rightX: 4,
          y: -1,
          radius: 3.3,
          mode: 'shake',
          time: t,
          lookX: 0,
          lookY: 0,
          eyeRingColor: '#1f1814',
          isDarkFace: false
        });
        ctx.restore();
        ctx.restore();
        return;
      }

      const yOff =
        mode === 'move'
          ? -Math.abs(Math.sin(walkPhase)) * 4.4
          : mode === 'volume'
          ? -Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI) * 15
          : mode === 'rest'
          ? 12
          : 0;
      const sx = mode === 'rest' ? 1.1 : 1;
      const sy = mode === 'rest' ? 0.84 : 1;
      ctx.translate(0, yOff);
      ctx.scale(sx, sy);

      if (mode !== 'rest') {
        const strideA = mode === 'move' ? Math.sin(walkPhase) * 0.46 : 0;
        const strideB = mode === 'move' ? Math.sin(walkPhase + Math.PI) * 0.46 : 0;
        drawTaperedLeg(ctx, -9, 14, strideB, 11, 6.8, 5.0, shiftColor(secondary, -0.1), secondary);
        drawTaperedLeg(ctx, 13, 14, strideA, 11, 7.0, 5.2, shiftColor(secondary, -0.1), secondary);
        drawTaperedLeg(ctx, -13, 15, strideA, 11, 7.2, 5.2, secondary, secondary);
        drawTaperedLeg(ctx, 9, 15, strideB, 11, 7.4, 5.4, secondary, secondary);
      }

      // Unified chill peanut-loaf capybara body
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.bezierCurveTo(-10, -8, 12, -9, 23, 0);
      ctx.bezierCurveTo(29, 8, 27, 22, 13, 24);
      ctx.lineTo(-10, 24);
      ctx.bezierCurveTo(-22, 23, -24, 11, -18, 2);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (shading) drawSoftShadingOverlay(ctx, 2, 9, 25, 16, primary, isDark);
      ctx.restore();
      ctx.restore();

      ctx.save();
      ctx.translate(mode === 'click' ? -15 : -10, mode === 'rest' ? 1 : -8);
      // Tiny cute tucked capybara ears
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(9.5, -11.5, 4.4, 3.8, 0.3, 0, Math.PI * 2);
      ctx.ellipse(-4.5, -12, 4.0, 3.6, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Iconic rounded trapezoid capybara head
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-12, -13);
      ctx.lineTo(6, -13);
      ctx.bezierCurveTo(15, -13, 16, -2, 13, 8);
      ctx.bezierCurveTo(10, 12, -11, 12, -17, 9);
      ctx.bezierCurveTo(-21, 5, -20, -10, -12, -13);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-15, 2.5, 7.2, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (shading) drawSoftShadingOverlay(ctx, -2, -1, 18, 13, primary, isDark);
      ctx.restore();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(0, 1, 13, 0.25 * Math.PI, 0.65 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Subtle nostril & chill smile
      ctx.strokeStyle = '#2d1c12';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16.5, 1); ctx.lineTo(-14.5, 2.2);
      ctx.moveTo(-13.5, 6.2); ctx.quadraticCurveTo(-9, 7.6, -6.5, 5.8);
      ctx.stroke();

      drawExpressiveEyes(ctx, {
        leftX: -7.2,
        rightX: 4.4,
        y: -2.8,
        radius: 3.1,
        mode,
        time: t,
        lookX: state.lookX || 0,
        lookY: state.lookY || 0,
        eyeRingColor: '#1f1814',
        isDarkFace: false,
        zenEyes: true
      });

      // Glossy tangerine yuzu with crisp twin green leaves!
      const yuzuBob = mode === 'move' ? -Math.abs(Math.sin(walkPhase)) * 3.5 : mode === 'volume' ? -6 : 0;
      ctx.save();
      ctx.translate(1.5, -17.5 + yuzuBob);
      ctx.fillStyle = eyeRing || '#f49624';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.0, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Gloss dot on yuzu
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-2.2, -2, 2.1, 1.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // Crisp leaves
      ctx.fillStyle = '#48a649';
      ctx.beginPath();
      ctx.ellipse(4.6, -5.6, 4.6, 2.1, -0.42, 0, Math.PI * 2);
      ctx.ellipse(-1.8, -6.2, 3.0, 1.5, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      ctx.restore();
      return;
    }

    // ---- HAMSTER & BUNNY ----
    if (mode === 'shake') {
      ctx.translate(0, 12);
      ctx.rotate(Math.sin(t * 10) * 0.12);
      const kick = Math.sin(t * 22) * 4;
      const pawCol = arch === 'hamster' ? '#f5b2bc' : shiftColor(primary, -0.05);
      ctx.fillStyle = pawCol;
      ctx.beginPath();
      ctx.ellipse(-10, -12 + kick * 0.4, 5.2, 7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(10, -12 - kick * 0.4, 5.2, 7, 0.35, 0, Math.PI * 2);
      ctx.fill();

      if (arch === 'bunny') {
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(-26, 8, 13, 5, 0.2, 0, Math.PI * 2);
        ctx.ellipse(-24, 15, 12, 4.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 5, 23, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = arch === 'hamster' ? secondary : shiftColor(primary, 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 1, 15, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawExpressiveEyes(ctx, {
        leftX: -9,
        rightX: 5,
        y: 6,
        radius: 3.8,
        mode: 'shake',
        time: t,
        lookX: 0,
        lookY: 0,
        eyeRingColor: eyeRing,
        isDarkFace: isDark
      });
      ctx.restore();
      return;
    }

    let yOff = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    if (mode === 'idle') {
      const b = Math.sin(t * 2.5);
      sx = 1 + b * 0.02;
      sy = 1 - b * 0.02;
    } else if (mode === 'move') {
      const hop = Math.abs(Math.sin(walkPhase));
      yOff = -hop * (arch === 'bunny' ? 12 : 6.5);
      tilt = arch === 'bunny' ? -0.18 * Math.cos(walkPhase) : 0.08;
      sx = arch === 'bunny' ? 1 + hop * 0.14 : 1.05;
      sy = arch === 'bunny' ? 1 - hop * 0.1 : 0.95;
    } else if (mode === 'click') {
      const p = Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI);
      yOff = -p * 5;
      tilt = -0.15 * p;
      sx = 1 + p * 0.09;
      sy = 1 - p * 0.07;
    } else if (mode === 'drag') {
      tilt = -0.18;
      sx = 1.14;
      sy = 0.88;
    } else if (mode === 'rest') {
      yOff = 13;
      sx = 1.15 + Math.sin(t * 1.6) * 0.02;
      sy = 0.76 - Math.sin(t * 1.6) * 0.02;
    } else if (mode === 'volume') {
      const jump = Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI);
      yOff = -jump * 18;
      sx = 1 - jump * 0.07;
      sy = 1 + jump * 0.11;
    }

    ctx.translate(0, yOff);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    if (arch === 'bunny') {
      // Fluffy cotton puff tail
      ctx.fillStyle = shiftColor(primary, 0.16);
      ctx.beginPath();
      ctx.arc(20, 15.5, 7.6, 0, Math.PI * 2);
      ctx.fill();
      if (colorLuminance(primary) > 0.85) {
        ctx.strokeStyle = 'rgba(54,48,45,0.2)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Expressive sculpted bunny ears (slight natural asymmetry!)
      const earSweep = mode === 'move' ? 0.5 + Math.sin(walkPhase) * 0.25 : mode === 'rest' ? 0.88 : Math.sin(t * 2.1) * 0.05;
      [[-9.5, -19, -0.22 + earSweep * 0.75], [5.5, -19, 0.38 + earSweep]].forEach(([ex, ey, erot]) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(erot);
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(0, -12.5, 5.8, 16.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (colorLuminance(primary) > 0.85) {
          ctx.strokeStyle = 'rgba(54,48,45,0.2)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(0, -11.5, 2.8, 11.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else {
      // Round hamster ears
      [[-13.5, -17.5], [12.5, -17.5]].forEach(([ex, ey]) => {
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5a8b8';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Sculpted mochi-pear silhouette (wider adorable stuffed cheeks & cozy flat base!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -19.5);
    ctx.bezierCurveTo(15, -19.5, 22.5, -7, 23, 7);
    ctx.bezierCurveTo(23.5, 21, 14, 27, 0, 27);
    ctx.bezierCurveTo(-14, 27, -23.5, 21, -23, 7);
    ctx.bezierCurveTo(-22.5, -7, -15, -19.5, 0, -19.5);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = arch === 'hamster' ? secondary : shiftColor(primary, 0.25);
    ctx.beginPath();
    ctx.ellipse(-1.5, 13.5, 15.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (shading) drawSoftShadingOverlay(ctx, 0, 5, 23, 23, primary, isDark);
    ctx.restore();
    if (colorLuminance(primary) > 0.85) {
      ctx.strokeStyle = 'rgba(54,48,45,0.2)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();

    const pawCol = arch === 'hamster' ? '#f5b2bc' : shiftColor(primary, -0.06);
    ctx.fillStyle = pawCol;
    if (mode === 'click') {
      ctx.beginPath();
      ctx.ellipse(-22, 6, 8.5, 4.4, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'drag') {
      ctx.beginPath();
      ctx.ellipse(-23, 2, 8.5, 4.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(-22, 10, 8.5, 4.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'volume') {
      ctx.beginPath();
      ctx.ellipse(-18, -1, 5, 7.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(16, -1, 5, 7.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode !== 'rest') {
      const stride = mode === 'move' ? Math.sin(walkPhase) * 8 : 0;
      ctx.beginPath();
      ctx.ellipse(-8.5 - stride * 0.65, 25, 5.4, 3.8, 0, 0, Math.PI * 2);
      ctx.ellipse(7.5 + stride * 0.65, 25, 5.4, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      if (arch === 'hamster' && mode === 'idle') {
        // Tiny folded pink hands on tummy!
        ctx.beginPath();
        ctx.ellipse(-6.5, 11.5, 3.8, 2.8, 0.35, 0, Math.PI * 2);
        ctx.ellipse(3.5, 11.5, 3.8, 2.8, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawExpressiveEyes(ctx, {
      leftX: -9.5,
      rightX: 5.2,
      y: -4.2,
      radius: 3.6,
      mode,
      time: t,
      lookX: state.lookX || 0,
      lookY: state.lookY || 0,
      eyeRingColor: eyeRing,
      isDarkFace: isDark
    });

    ctx.fillStyle = 'rgba(246, 128, 146, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-14.5, 2.5, 4.8, 3.0, 0, 0, Math.PI * 2);
    ctx.ellipse(10.2, 2.5, 4.8, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f08298';
    ctx.beginPath();
    ctx.ellipse(-2.2, 0.4, 2.5, 1.85, 0, 0, Math.PI * 2);
    ctx.fill();

    if (mode === 'volume') {
      ctx.fillStyle = '#e86a7c';
      ctx.beginPath();
      ctx.arc(-2.2, 5.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode !== 'rest') {
      ctx.strokeStyle = '#332420';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4.2, 2.5, 2.1, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.2, 2.5, 2.1, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ==================== CUSTOM IMPORTED IMAGE PET ====================
  function drawCustomImagePet(ctx, pet, style, state) {
    const img = getCustomImage(pet.imageDataUrl);
    if (!img) return;
    const mode = state.mode || 'idle';
    const t = state.time || 0;
    const walkPhase = state.walkPhase || 0;

    ctx.save();
    if (mode === 'scroll') {
      ctx.rotate(state.rollAngle || 0);
    } else if (mode === 'move') {
      ctx.translate(0, -Math.abs(Math.sin(walkPhase)) * 6.5);
      ctx.rotate(Math.sin(walkPhase) * 0.12);
    } else if (mode === 'click') {
      const p = Math.sin(Math.min(1, state.actionProgress || 0.45) * Math.PI);
      ctx.scale(1 + p * 0.14, 1 - p * 0.1);
      ctx.rotate(-0.18 * p);
    } else if (mode === 'drag') {
      ctx.rotate(-0.2);
      ctx.scale(1.12, 0.9);
    } else if (mode === 'shake') {
      ctx.translate(0, 8);
      ctx.rotate(Math.PI * 0.52 + Math.sin(t * 12) * 0.18);
    } else if (mode === 'rest') {
      ctx.translate(0, 12);
      ctx.scale(1.14, 0.78);
    } else if (mode === 'volume') {
      const jump = Math.sin(Math.min(1, state.actionProgress || 0.4) * Math.PI);
      ctx.translate(0, -jump * 17);
    } else {
      const b = Math.sin(t * 2.5);
      ctx.scale(1 + b * 0.02, 1 - b * 0.02);
    }

    const maxDim = 66;
    const ratio = Math.min(maxDim / img.width, maxDim / img.height);
    const dw = img.width * ratio;
    const dh = img.height * ratio;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  // ==================== FLOATING VFX ====================
  function drawFloatingEffects(ctx, state, scale) {
    const mode = state.mode || 'idle';
    const t = state.time || 0;
    const facing = state.facing == null ? 1 : state.facing;

    ctx.save();
    ctx.scale(scale, scale);

    if (mode === 'rest') {
      for (let i = 0; i < 3; i++) {
        const phase = (t * 0.55 + i * 0.33) % 1;
        const zx = (-10 * facing) + i * 6 + Math.sin(phase * Math.PI * 2) * 2.5;
        const zy = -2 - phase * 28;
        const alpha = Math.sin(phase * Math.PI);
        const fontSize = 10 + i * 3;
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#25242b';
        ctx.strokeText('z', zx, zy);
        ctx.fillText('z', zx, zy);
        ctx.restore();
      }
    } else if (mode === 'shake') {
      for (let i = 0; i < 3; i++) {
        const a = t * 5.0 + (i * Math.PI * 2) / 3;
        const sx = -12 * facing + Math.cos(a) * 18;
        const sy = -18 + Math.sin(a) * 5.5;
        drawStar4(ctx, sx, sy, 6.0, '#f5c23b', '#ffffff');
      }
    } else if (mode === 'click') {
      const p = Math.min(1, state.actionProgress || 0.42);
      if (p >= 0.22 && p <= 0.88) {
        const localP = (p - 0.22) / 0.66;
        const alpha = Math.sin(localP * Math.PI);
        ctx.save();
        ctx.scale(facing, 1);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#f2be3a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-28, 12, 9 + localP * 5, 2.2, 3.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-26, 12, 14 + localP * 7, 2.4, 3.5);
        ctx.stroke();
        drawStar4(ctx, -35 - localP * 4, 8, 4.8, '#f2be3a', '#ffffff');
        ctx.restore();
      }
    } else if (mode === 'scroll') {
      ctx.save();
      ctx.translate(0, 6);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#e8b337';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      const spin = (state.rollAngle || 0) * 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, 29, spin, spin + 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 29, spin + Math.PI, spin + Math.PI + 0.85);
      ctx.stroke();
      ctx.restore();
    } else if (mode === 'volume') {
      const p = Math.min(1, state.actionProgress || 0.4);
      const lift = -54 - Math.sin(p * Math.PI) * 10;
      const alpha = Math.min(1, (1 - p) * 2.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(0, lift);
      roundedRectPath(ctx, -17, -11, 34, 20, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#18181c';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = '#18181c';
      ctx.beginPath();
      ctx.moveTo(-10, -3);
      ctx.lineTo(-6, -3);
      ctx.lineTo(-2, -6.5);
      ctx.lineTo(-2, 4.5);
      ctx.lineTo(-6, 1);
      ctx.lineTo(-10, 1);
      ctx.closePath();
      ctx.fill();

      const kind = state.volumeKind || 'up';
      ctx.strokeStyle = kind === 'mute' ? '#e54d4d' : '#e8a825';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      if (kind === 'mute') {
        ctx.beginPath();
        ctx.moveTo(3, -4.5);
        ctx.lineTo(10, 2.5);
        ctx.moveTo(10, -4.5);
        ctx.lineTo(3, 2.5);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(1, -1, 4.5, -0.7, 0.7);
        ctx.stroke();
        if (kind === 'up') {
          ctx.beginPath();
          ctx.arc(1, -1, 8.2, -0.75, 0.75);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawStar4(ctx, x, y, r, fill, stroke) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.36;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function drawPetRaw(ctx, pet, style, state) {
    if (pet.customImage && pet.imageDataUrl) {
      drawCustomImagePet(ctx, pet, style, state);
      return;
    }
    switch (pet.archetype) {
      case 'spider':
        drawSpider(ctx, pet, style, state);
        break;
      case 'crab':
      case 'duck':
      case 'capybara':
      case 'hamster':
      case 'bunny':
        drawSmallOrWild(ctx, pet, style, state);
        break;
      case 'cat':
      case 'dog':
      case 'fox':
      case 'red_panda':
      default:
        drawQuadruped(ctx, pet, style, state);
        break;
    }
  }

  // ==================== CRISP DUAL-RING VINYL DIE-CUT STICKER COMPOSITOR ====================
  function renderPetSticker(ctx, x, y, pet, style, state, buffer) {
    const scale = (style.renderScale || 1) * (style.scale || 1);
    const facing = state.facing == null ? 1 : state.facing;
    const outlineEnabled = style.outlineEnabled !== false;
    const outlineWidth = Math.max(0, style.outlineWidth == null ? 3.5 : style.outlineWidth);

    const buf = buffer || renderPetSticker._defaultBuffer || (renderPetSticker._defaultBuffer = new StickerBuffer(256));
    const needed = Math.ceil(154 * scale) + 38;
    buf.ensureSize(needed);

    const bw = buf.size;
    const half = bw / 2;

    // 1. Render crisp art on offscreen canvas
    const actx = buf.artCtx;
    actx.clearRect(0, 0, bw, bw);
    actx.save();
    actx.translate(half, half);
    actx.scale(facing * scale, scale);
    drawPetRaw(actx, pet, style, state);
    actx.restore();

    ctx.save();
    ctx.translate(x, y);

    // 2. Soft grounded contact shadow
    if (style.drawGroundShadow !== false) {
      const shadowY = state.mode === 'rest' || state.mode === 'shake' ? 28.5 * scale : 29.5 * scale;
      const shadowRx =
        state.mode === 'move' || state.mode === 'rest' || state.mode === 'shake'
          ? 27 * scale
          : state.mode === 'volume'
          ? 16 * scale
          : 22 * scale;
      ctx.fillStyle = state.mode === 'volume' ? 'rgba(20, 18, 24, 0.08)' : 'rgba(20, 18, 24, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, shadowY, shadowRx, 5.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Smooth dual-ring vinyl die-cut white outline + subtle edge shadow (visible even on white pages!)
    if (outlineEnabled && outlineWidth > 0.2) {
      const mctx = buf.maskCtx;
      mctx.clearRect(0, 0, bw, bw);
      mctx.globalCompositeOperation = 'source-over';
      // Double-stamp solidifies subtle anti-alias fringe before masking -> razor-sharp vinyl edge!
      mctx.drawImage(buf.art, 0, 0);
      mctx.drawImage(buf.art, 0, 0);
      mctx.globalCompositeOperation = 'source-in';
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(0, 0, bw, bw);
      mctx.globalCompositeOperation = 'source-over';

      const r = outlineWidth * Math.max(0.68, scale);
      const bctx = buf.borderCtx;
      bctx.clearRect(0, 0, bw, bw);

      // Inner ring prevents any seam on thick borders; outer 24-step ring ensures buttery curves
      if (r > 3.0) {
        const innerR = r * 0.52;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI * 2) / 12;
          bctx.drawImage(buf.mask, Math.cos(a) * innerR, Math.sin(a) * innerR);
        }
      }
      const outerSteps = r > 3.2 ? 24 : 16;
      for (let i = 0; i < outerSteps; i++) {
        const a = (i * Math.PI * 2) / outerSteps;
        bctx.drawImage(buf.mask, Math.cos(a) * r, Math.sin(a) * r);
      }

      // Draw composed solid white vinyl sticker with clean ambient lift shadow
      ctx.save();
      ctx.shadowColor = 'rgba(20, 18, 26, 0.24)';
      ctx.shadowBlur = 7.5 * Math.max(0.75, scale);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2.6 * Math.max(0.75, scale);
      ctx.drawImage(buf.border, -half, -half);
      ctx.restore();

      // Re-draw crisp unblurred white border cleanly over shadow fringe
      ctx.drawImage(buf.border, -half, -half);
    }

    // 4. Composite full-color sculpted animal on top
    ctx.drawImage(buf.art, -half, -half);

    // 5. Floating VFX
    drawFloatingEffects(ctx, state, scale);

    ctx.restore();
  }

  function renderClickMarker(ctx, x, y, opts) {
    const mode = opts.pointerMode || 'dot';
    if (mode === 'own') return;

    const color = opts.pointerColor || '#16161a';
    const size = opts.pointerSize || 1.0;
    const clickPulse = opts.clickPulse || 0;
    const isLight = colorLuminance(color) > 0.65;
    const halo = isLight ? 'rgba(20, 20, 24, 0.72)' : 'rgba(255, 255, 255, 0.94)';

    ctx.save();
    ctx.translate(x, y);
    const bounce = 1 - Math.sin(clickPulse * Math.PI) * 0.2;
    ctx.scale(size * bounce, size * bounce);

    if (clickPulse > 0.02) {
      ctx.save();
      ctx.globalAlpha = (1 - clickPulse) * 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 7 + clickPulse * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (mode === 'dot') {
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else if (mode === 'paw') {
      const drawPawShapes = (inflate) => {
        ctx.beginPath();
        ctx.ellipse(0, 3.2, 5.4 + inflate, 4.3 + inflate, 0, 0, Math.PI * 2);
        ctx.fill();
        const toes = [
          [-5.6, -2.2, 2.05, 2.5, -0.35],
          [-2.0, -5.0, 2.1, 2.65, -0.1],
          [2.0, -5.0, 2.1, 2.65, 0.1],
          [5.6, -2.2, 2.05, 2.5, 0.35]
        ];
        toes.forEach(([tx, ty, rx, ry, rot]) => {
          ctx.beginPath();
          ctx.ellipse(tx, ty, rx + inflate, ry + inflate, rot, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      ctx.fillStyle = halo;
      drawPawShapes(1.6);
      ctx.fillStyle = color;
      drawPawShapes(0);
    }

    ctx.restore();
  }

  globalScope.MeowRenderer = {
    StickerBuffer,
    renderPetSticker,
    renderClickMarker,
    colorLuminance,
    shiftColor
  };
})(typeof window !== 'undefined' ? window : globalThis);
