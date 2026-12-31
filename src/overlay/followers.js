// MeowCursor v2.4 — 多宠物跟班（followers）物理引擎。
//
// 纯逻辑、零 DOM 依赖：浏览器里挂 window.MeowFollowers，Node 里 module.exports，
// 因此可直接用 node --test 跑 tests/followers.test.js。
//
// 设计要点
// --------
// 链式跟随：锚点（anchor）走过的路被记录成一条带弧长的轨迹（breadcrumb trail），
// 第 i 只跟班的目标点 = 轨迹上距锚点头部 (i+1)*spacing 弧长处的点。
// 这样整队沿锚点走过的路径排队转弯，天然有延迟、不会抄近路叠在一起。
// 每只跟班再叠加：
//   - 目标平滑（越靠后平滑越慢 = 各自延迟）+ 目标速度前馈（跟得紧、不拉长队形）
//   - 各自的步态相位偏移与步频微差（确定性伪随机，无 Math.random，可复现）
//   - 转弯摆动：锚点转弯时产生离心侧向力，驱动每只跟班的欠阻尼弹簧，
//     越靠后弹簧越软，摆动像鞭子一样逐只滞后
//   - 闲置休息：锚点停稳后每只按各自的 restDelay 错峰进入 rest，
//     锚点再动时也按各自的唤醒距离错峰醒来
//   - 防重叠：积分后做位置式分离求解（PBD），锚点视为不可移动的身体，
//     并消掉撞入对方的速度分量，避免贴身时抖动
//   - 防抖动：目标静止时有死区吸附；mode/步态按实际位移速度判定，
//     被分离求解顶住时不会原地踏步
//
// 与现有代码的对接（父级在 overlay.js 集成，本文件不改 overlay.js）
// ------------------------------------------------------------------
// 1) overlay.html 在 overlay.js 之前加一行：
//      <script src="./followers.js"></script>
// 2) 创建（锚点建议传主宠物位置 frame.petX/petY，队列排在主宠物身后；
//    传光标坐标则队列直接跟光标，二选一，引擎不关心）：
//      const followers = new window.MeowFollowers.FollowerChain(settings.followers, {
//        initialX: displayBounds.x + displayBounds.width / 2,
//        initialY: displayBounds.y + displayBounds.height / 2,
//        scale: settings.scale || 1
//      });
// 3) applySettings 里同步配置（增减数量会保留已有跟班的位置，不跳变）：
//      followers.setConfig(settings.followers);
//      followers.setScale(settings.scale || 1);
//      window.MeowFollowers.preloadFollowers(window.MeowRenderer, settings.followers,
//        window.MeowPets.getPetById, settings.customPets);
// 4) tick 里在 stateMachine.step 之后步进，并把跟班并入脏矩形：
//      const followerFrames = followers.step(dt, nowMs, { x: frame.petX, y: frame.petY });
//      const fb = window.MeowFollowers.framesBounds(followerFrames, pad);
//      // dirtyRect 与 fb（先减 displayBounds 转本地坐标）取并集；
//      // cursorInView/petInView 的提前返回也要把 fb 是否在屏内算进去，
//      // 否则主宠物出屏、跟班还在屏内时会被清掉不画。
// 5) 绘制（在 drawPet 之前画跟班，主宠物压在最前；drawFollowers 内部
//    从队尾往队首画，靠前的压靠后的）：
//      window.MeowFollowers.drawFollowers(ctx, followerFrames, {
//        renderer: window.MeowRenderer,
//        getPetById: window.MeowPets.getPetById,
//        customPets: settings.customPets,
//        baseStyle: petStyle,          // 与主宠物同一份 style，逐只覆盖 preset/颜色/相对 scale
//        offsetX: -displayBounds.x,    // 全局坐标 -> 本屏本地坐标
//        offsetY: -displayBounds.y,
//        buffer: stickerBuffer         // 与主宠物共用即可：renderPetSticker 同步绘制后立即贴出
//      });
//    每帧 frame 的字段与 stateMachine.step 的返回值同名同义
//    （mode/walkPhase/walkBlend/restBlend/facing/visualFacing/lookX/lookY/
//     bodyBendX/tailLagX/tailLagY/earSpringY/landingSquash/turnBounce/
//     movePitch/poseBlend/posePop/time 等），可直接喂给
//    MeowRenderer.renderPetSticker(ctx, x, y, pet, style, frame, buffer)。
//    mode 只会出现 'move' | 'idle' | 'rest'，都是渲染器已支持的姿态。
//
// 配置形状（建议父级加进 config.js 的 DEFAULT_SETTINGS）
// ------------------------------------------------------
//   followers: {
//     count: 0,            // 0..5，0 = 关闭跟班（默认关，不改变现有行为）
//     spacing: 64,         // 相邻两只的中心距 px（未乘 scale），范围 44..120
//     members: [           // 固定 5 个槽位，count 只决定启用前几只，
//       { animalId: 'tabby', presetId: null,        // 减数量不丢已选配置
//         primaryColor: null, secondaryColor: null, // null = 用该动物的默认色
//         scale: 1 },                              // 相对主宠物的大小 0.7..1.3
//       ... 共 5 项
//     ]
//   }
// animalId/presetId 的合法值与主宠物一致（pets.js 的 BUILTIN_PETS 及其 presets）；
// 本文件不校验动物是否存在，绘制时 getPetById 自带兜底。

(function (globalScope) {
  'use strict';

  const MAX_FOLLOWERS = 5;
  const SPACING_MIN = 44;
  const SPACING_MAX = 120;
  const SPACING_DEFAULT = 64;
  // 默认槽位动物（均为 pets.js 中存在的 id，presetId null = 默认配色）
  const DEFAULT_MEMBER_ANIMALS = ['tabby', 'corgi', 'bunny', 'duck', 'panda'];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function finiteOr(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  // 确定性伪随机：同一 (seed, index, salt) 永远同值，保证测试可复现、行为稳定。
  function hash01(seed, index, salt) {
    let h = (seed | 0) ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  function normalizeMember(raw, index) {
    const m = raw && typeof raw === 'object' ? raw : {};
    return {
      animalId:
        typeof m.animalId === 'string' && m.animalId ? m.animalId : DEFAULT_MEMBER_ANIMALS[index],
      presetId: typeof m.presetId === 'string' && m.presetId ? m.presetId : null,
      primaryColor: typeof m.primaryColor === 'string' && m.primaryColor ? m.primaryColor : null,
      secondaryColor:
        typeof m.secondaryColor === 'string' && m.secondaryColor ? m.secondaryColor : null,
      scale: clamp(finiteOr(m.scale, 1), 0.7, 1.3)
    };
  }

  // 把任意外部配置（设置文件/UI 传入，可能缺字段或越界）规范化成引擎可直接用的形状。
  // members 永远补齐到 5 个槽位；count 缺省时取 members 的实际长度。
  function normalizeFollowerConfig(raw) {
    const cfg = raw && typeof raw === 'object' ? raw : {};
    const rawMembers = Array.isArray(cfg.members)
      ? cfg.members
      : Array.isArray(cfg.pets)
        ? cfg.pets
        : [];
    const members = [];
    for (let i = 0; i < MAX_FOLLOWERS; i++) members.push(normalizeMember(rawMembers[i], i));
    const count =
      cfg.count == null
        ? clamp(rawMembers.length, 0, MAX_FOLLOWERS)
        : clamp(Math.round(finiteOr(cfg.count, 0)), 0, MAX_FOLLOWERS);
    return {
      count,
      spacing: clamp(finiteOr(cfg.spacing, SPACING_DEFAULT), SPACING_MIN, SPACING_MAX),
      members
    };
  }

  const DEFAULT_FOLLOWER_CONFIG = normalizeFollowerConfig({ count: 0 });

  function expLerp(current, target, rate, dt) {
    return current + (target - current) * (1 - Math.exp(-rate * dt));
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  class FollowerChain {
    // config: 见文件头配置形状（会被 normalizeFollowerConfig 规范化）
    // opts: { initialX, initialY, headingX, headingY, scale, restDelayMs, seed }
    //   heading 为锚点初始朝向（队列排在其反方向），缺省朝左 (-1,0)，
    //   与主宠物美术默认朝左、初始站在光标右侧的现有布局一致。
    constructor(config, opts) {
      const o = opts || {};
      this.config = normalizeFollowerConfig(config);
      this.scale = clamp(finiteOr(o.scale, 1), 0.5, 2.0);
      this.restDelayMs = Math.max(800, finiteOr(o.restDelayMs, 5500));
      this.seed = o.seed == null ? 20261231 : o.seed | 0;

      this.time = 0; // 秒，内部时钟（只由 dt 推进，确定性）
      this.anchorX = finiteOr(o.initialX, 400);
      this.anchorY = finiteOr(o.initialY, 300);
      this.anchorVx = 0;
      this.anchorVy = 0;
      const hx = finiteOr(o.headingX, -1);
      const hy = finiteOr(o.headingY, 0);
      const hLen = Math.hypot(hx, hy) || 1;
      this.headingX = hx / hLen;
      this.headingY = hy / hLen;
      this.headingAngle = Math.atan2(this.headingY, this.headingX);
      this.turnRate = 0; // rad/s，平滑后的锚点转向速率
      this.lastAnchorMoveMs = 0; // 锚点上次明显移动的内部时刻

      this.trail = []; // [{x,y,cum}] cum 为自轨迹起点的累计弧长，头部在数组末尾
      this.members = [];
      this._syncMembers(true);
      this._seedTrail();
      this._placeQueue();
    }

    get count() {
      return this.members.length;
    }

    get spacingPx() {
      return this.config.spacing * this.scale;
    }

    // 身体直径近似：主宠物 1.0x 时渲染约 54px 宽，取 52 留一点贴身感；
    // 间距调得比身体还小时以间距为准（用户主动要挤，就允许轻微重叠）。
    get minSeparationPx() {
      return Math.min(this.spacingPx * 0.92, 52 * this.scale);
    }

    setScale(scale) {
      this.scale = clamp(finiteOr(scale, 1), 0.5, 2.0);
    }

    // 运行时改配置：已有跟班保留位置/状态，只增删尾部；换动物/配色即时生效。
    setConfig(config) {
      this.config = normalizeFollowerConfig(config);
      this._syncMembers(false);
    }

    // 把整队瞬移到锚点身后（换屏、锚点跳变时用），清速度与轨迹。
    reset(x, y, headingX, headingY) {
      this.anchorX = finiteOr(x, this.anchorX);
      this.anchorY = finiteOr(y, this.anchorY);
      this.anchorVx = 0;
      this.anchorVy = 0;
      if (headingX != null || headingY != null) {
        const hx = finiteOr(headingX, this.headingX);
        const hy = finiteOr(headingY, this.headingY);
        const len = Math.hypot(hx, hy);
        if (len > 0.001) {
          this.headingX = hx / len;
          this.headingY = hy / len;
          this.headingAngle = Math.atan2(this.headingY, this.headingX);
        }
      }
      this.turnRate = 0;
      this.lastAnchorMoveMs = this.time * 1000;
      this._seedTrail();
      this._placeQueue();
    }

    _syncMembers(initial) {
      const want = this.config.count;
      while (this.members.length > want) this.members.pop();
      for (let i = 0; i < want; i++) {
        const cfg = this.config.members[i];
        if (this.members[i]) {
          Object.assign(this.members[i].cfg, cfg);
          continue;
        }
        const behind = (i + 1) * this.spacingPx;
        this.members.push({
          index: i,
          cfg: Object.assign({}, cfg),
          x: this.anchorX - this.headingX * behind,
          y: this.anchorY - this.headingY * behind,
          vx: 0,
          vy: 0,
          prevVx: 0,
          prevVy: 0,
          actualSpeed: 0, // 按实际位移平滑的速度，决定 mode/步态
          targetX: 0,
          targetY: 0,
          targetVx: 0,
          targetVy: 0,
          hasTarget: false,
          sway: 0, // 转弯侧向摆动偏移 px（沿轨迹法线）
          swayVel: 0,
          facing: this.headingX <= 0 ? 1 : -1, // +1 朝左（美术默认），-1 朝右，与 stateMachine 一致
          visualFacing: this.headingX <= 0 ? 1 : -1,
          lastFlipMs: -1000,
          mode: 'idle',
          prevMode: 'idle',
          poseBlend: 1,
          posePop: 0,
          walkPhase: i * 1.73 + hash01(this.seed, i, 1) * Math.PI, // 各自步态相位
          walkBlend: 0,
          restBlend: 0,
          leanAngle: 0,
          bodyBendX: 0,
          bodyBendVelX: 0,
          tailLagX: 0,
          tailLagY: 0,
          tailVelX: 0,
          tailVelY: 0,
          earSpringY: 0,
          earVelY: 0,
          landingSquash: 0,
          turnBounce: 0,
          peakSpeed: 0,
          settledSinceMs: null,
          // 各自的性格参数（确定性）
          gaitScale: 0.92 + hash01(this.seed, i, 2) * 0.16,
          restDelayMs: this.restDelayMs + i * 1400 + hash01(this.seed, i, 3) * 900,
          wakeDistPx: 7 + i * 4 + hash01(this.seed, i, 4) * 4,
          swayStiffness: 96 - i * 11,
          swayDampingRatio: 0.34 + hash01(this.seed, i, 5) * 0.1
        });
      }
      if (initial) {
        for (const m of this.members) {
          m.targetX = m.x;
          m.targetY = m.y;
          m.hasTarget = true;
        }
      }
    }

    _seedTrail() {
      // 在锚点身后预铺一段直轨迹，队列一出生就有目标点，不会挤成一团。
      const keep = this.spacingPx * (MAX_FOLLOWERS + 2) + 320;
      this.trail = [];
      const step = 8;
      for (let d = keep; d >= 0; d -= step) {
        this.trail.push({
          x: this.anchorX - this.headingX * d,
          y: this.anchorY - this.headingY * d,
          cum: keep - d
        });
      }
      this.trail.push({ x: this.anchorX, y: this.anchorY, cum: keep });
    }

    _placeQueue() {
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        const behind = (i + 1) * this.spacingPx;
        m.x = this.anchorX - this.headingX * behind;
        m.y = this.anchorY - this.headingY * behind;
        m.vx = 0;
        m.vy = 0;
        m.prevVx = 0;
        m.prevVy = 0;
        m.actualSpeed = 0;
        m.targetX = m.x;
        m.targetY = m.y;
        m.targetVx = 0;
        m.targetVy = 0;
        m.hasTarget = true;
        m.sway = 0;
        m.swayVel = 0;
        m.mode = 'idle';
        m.prevMode = 'idle';
        m.walkBlend = 0;
        m.restBlend = 0;
        m.settledSinceMs = null;
      }
    }

    _pushTrail(x, y) {
      const trail = this.trail;
      const head = trail[trail.length - 1];
      const dx = x - head.x;
      const dy = y - head.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        // 头部点跟随锚点精确位置，目标点不会有 3px 量级的台阶抖动
        head.x = x;
        head.y = y;
        return;
      }
      trail.push({ x, y, cum: head.cum + d });
      // 只保留队列需要的弧长 + 余量；cum 不回绕，裁剪不影响采样
      const keep = this.spacingPx * (MAX_FOLLOWERS + 2) + 320;
      const minCum = trail[trail.length - 1].cum - keep;
      let drop = 0;
      while (drop < trail.length - 2 && trail[drop + 1].cum < minCum) drop++;
      if (drop > 0) trail.splice(0, drop);
    }

    // 轨迹上距头部 distanceBehind 弧长处的点，及该处切线方向（指向头部）。
    _sampleTrail(distanceBehind) {
      const trail = this.trail;
      const head = trail[trail.length - 1];
      const targetCum = head.cum - distanceBehind;
      if (targetCum <= trail[0].cum) {
        const a = trail[0];
        const b = trail[1] || head;
        const tx = b.x - a.x;
        const ty = b.y - a.y;
        const len = Math.hypot(tx, ty) || 1;
        const extra = trail[0].cum - targetCum;
        return {
          x: a.x - (tx / len) * extra,
          y: a.y - (ty / len) * extra,
          tangentX: tx / len,
          tangentY: ty / len
        };
      }
      for (let i = trail.length - 1; i > 0; i--) {
        const b = trail[i];
        const a = trail[i - 1];
        if (a.cum <= targetCum) {
          const seg = Math.max(0.001, b.cum - a.cum);
          const t = (targetCum - a.cum) / seg;
          const tx = b.x - a.x;
          const ty = b.y - a.y;
          const len = Math.hypot(tx, ty) || 1;
          return {
            x: a.x + tx * t,
            y: a.y + ty * t,
            tangentX: tx / len,
            tangentY: ty / len
          };
        }
      }
      return { x: head.x, y: head.y, tangentX: this.headingX, tangentY: this.headingY };
    }

    // 步进一帧。dt 秒（内部钳制 0.001..0.04，与 stateMachine 一致）；
    // nowMs 可传 performance.now()，仅作兼容，内部时钟以 dt 为准；
    // anchor 为 {x, y} 全局坐标（主宠物或光标）。返回 frame 数组（队首在前）。
    step(dt, nowMs, anchor) {
      const clampedDt = clamp(finiteOr(dt, 1 / 60), 0.001, 0.04);
      this.time += clampedDt;
      const nowInternalMs = this.time * 1000;

      const ax = anchor && anchor.x != null ? finiteOr(anchor.x, this.anchorX) : this.anchorX;
      const ay = anchor && anchor.y != null ? finiteOr(anchor.y, this.anchorY) : this.anchorY;
      const jumpX = ax - this.anchorX;
      const jumpY = ay - this.anchorY;
      const jumpDist = Math.hypot(jumpX, jumpY);

      if (this.members.length === 0) {
        this.anchorX = ax;
        this.anchorY = ay;
        return [];
      }

      // 锚点瞬移（换屏/光标跳变）：整队跟过去，不横穿屏幕拖一条长队
      if (jumpDist > Math.max(520, this.spacingPx * 9)) {
        this.reset(ax, ay, jumpX, jumpY);
        return this._frames();
      }

      // 锚点速度与朝向（平滑，低速时保持旧朝向避免原地乱转）
      const instVx = jumpX / clampedDt;
      const instVy = jumpY / clampedDt;
      const velFactor = 1 - Math.exp(-12 * clampedDt);
      this.anchorVx += (instVx - this.anchorVx) * velFactor;
      this.anchorVy += (instVy - this.anchorVy) * velFactor;
      const anchorSpeed = Math.hypot(this.anchorVx, this.anchorVy);
      if (jumpDist > 1.5) this.lastAnchorMoveMs = nowInternalMs;
      if (anchorSpeed > 60) {
        const angle = Math.atan2(this.anchorVy, this.anchorVx);
        const dAngle = angleDiff(angle, this.headingAngle);
        const instTurnRate = dAngle / clampedDt;
        this.turnRate = expLerp(this.turnRate, clamp(instTurnRate, -6, 6), 7, clampedDt);
        this.headingAngle += dAngle * (1 - Math.exp(-10 * clampedDt));
        this.headingX = Math.cos(this.headingAngle);
        this.headingY = Math.sin(this.headingAngle);
      } else {
        this.turnRate = expLerp(this.turnRate, 0, 6, clampedDt);
      }

      this.anchorX = ax;
      this.anchorY = ay;
      this._pushTrail(ax, ay);

      const spacing = this.spacingPx;
      const startPositions = this.members.map((m) => ({ x: m.x, y: m.y }));

      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];

        // ---- 目标点：轨迹弧长定位 + 转弯摆动侧移 ----
        const sample = this._sampleTrail((i + 1) * spacing);
        // 离心摆动：转弯越急、速度越快，往弯道外侧甩得越多；弹簧越靠后越软
        const swayTarget = clamp(
          -this.turnRate * anchorSpeed * 0.0055 * (1 + i * 0.22),
          -22 * this.scale,
          22 * this.scale
        );
        const swayDamping = 2 * m.swayDampingRatio * Math.sqrt(m.swayStiffness);
        m.swayVel +=
          ((swayTarget - m.sway) * m.swayStiffness - m.swayVel * swayDamping) * clampedDt;
        m.sway += m.swayVel * clampedDt;
        // 法线 = 切线旋转 +90°（屏幕坐标）；sway 符号已在 swayTarget 里取向外侧
        const normalX = -sample.tangentY;
        const normalY = sample.tangentX;
        const rawTargetX = sample.x + normalX * m.sway;
        const rawTargetY = sample.y + normalY * m.sway;

        // 目标平滑：越靠后越慢，形成逐只延迟
        if (!m.hasTarget) {
          m.targetX = rawTargetX;
          m.targetY = rawTargetY;
          m.hasTarget = true;
        } else {
          const smoothRate = 17 - i * 1.7;
          const prevTargetX = m.targetX;
          const prevTargetY = m.targetY;
          m.targetX = expLerp(m.targetX, rawTargetX, smoothRate, clampedDt);
          m.targetY = expLerp(m.targetY, rawTargetY, smoothRate, clampedDt);
          // 目标速度前馈（平滑 + 限幅），匀速跟随时不拉长队形
          const tvx = clamp((m.targetX - prevTargetX) / clampedDt, -2800, 2800);
          const tvy = clamp((m.targetY - prevTargetY) / clampedDt, -2800, 2800);
          const tvFactor = 1 - Math.exp(-11 * clampedDt);
          m.targetVx += (tvx - m.targetVx) * tvFactor;
          m.targetVy += (tvy - m.targetVy) * tvFactor;
        }

        // ---- 休息中的跟班：锚点没明显动、目标没漂远，就继续睡 ----
        const toTargetX = m.targetX - m.x;
        const toTargetY = m.targetY - m.y;
        const distToTarget = Math.hypot(toTargetX, toTargetY);
        const anchorIdleMs = nowInternalMs - this.lastAnchorMoveMs;
        if (
          m.mode === 'rest' &&
          distToTarget < Math.max(m.wakeDistPx, spacing * 0.3) &&
          anchorSpeed < 40
        ) {
          m.vx = 0;
          m.vy = 0;
          this._updatePose(m, clampedDt, nowInternalMs, anchorIdleMs, distToTarget);
          continue;
        }

        // ---- 速度追踪：前馈 + 比例修正，越靠后修正越柔、极速越高（能追上队）----
        const chaseRate = 10.5 - i * 0.85;
        const maxSpeed = (1500 + i * 260) * Math.max(0.8, this.scale);
        let desiredVx = m.targetVx + toTargetX * chaseRate;
        let desiredVy = m.targetVy + toTargetY * chaseRate;
        const desiredSpeed = Math.hypot(desiredVx, desiredVy);
        if (desiredSpeed > maxSpeed) {
          desiredVx = (desiredVx / desiredSpeed) * maxSpeed;
          desiredVy = (desiredVy / desiredSpeed) * maxSpeed;
        }
        const trackRate = 15 - i * 1.3;
        const trackFactor = 1 - Math.exp(-trackRate * clampedDt);
        m.vx += (desiredVx - m.vx) * trackFactor;
        m.vy += (desiredVy - m.vy) * trackFactor;

        // 死区吸附：目标基本静止且已贴到位就精确停下，杜绝微抖
        const targetSpeed = Math.hypot(m.targetVx, m.targetVy);
        if (distToTarget < 0.7 && targetSpeed < 10 && Math.hypot(m.vx, m.vy) < 18) {
          m.x = m.targetX;
          m.y = m.targetY;
          m.vx = 0;
          m.vy = 0;
        } else {
          let stepX = m.vx * clampedDt;
          let stepY = m.vy * clampedDt;
          // 防过冲：单帧位移不超过到目标的距离 + 小余量（目标在动时靠前馈跟上）
          const stepLen = Math.hypot(stepX, stepY);
          const maxStep = distToTarget + targetSpeed * clampedDt + 1.5;
          if (stepLen > maxStep && stepLen > 0.001) {
            stepX = (stepX / stepLen) * maxStep;
            stepY = (stepY / stepLen) * maxStep;
            m.vx = stepX / clampedDt;
            m.vy = stepY / clampedDt;
          }
          m.x += stepX;
          m.y += stepY;
        }
      }

      // ---- 防重叠 + 防拉断：位置式约束求解 ----
      this._solveConstraints();

      // ---- 姿态更新（按实际位移速度，避免被顶住时原地踏步）----
      const anchorIdleMs = nowInternalMs - this.lastAnchorMoveMs;
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        const moved = Math.hypot(m.x - startPositions[i].x, m.y - startPositions[i].y);
        const instSpeed = moved / clampedDt;
        m.actualSpeed = expLerp(m.actualSpeed, instSpeed, 14, clampedDt);
        if (m.actualSpeed < 2 && instSpeed < 2) m.actualSpeed = 0;
        const distToTarget = Math.hypot(m.targetX - m.x, m.targetY - m.y);
        this._updatePose(m, clampedDt, nowInternalMs, anchorIdleMs, distToTarget);
      }

      return this._frames();
    }

    _solveConstraints() {
      const minSep = this.minSeparationPx;
      const maxLink = this.spacingPx * 1.8;
      const bodies = [{ x: this.anchorX, y: this.anchorY, member: null }];
      for (const m of this.members) bodies.push({ x: m.x, y: m.y, member: m });

      // 分离：任意两只（包括锚点）中心距不得小于 minSep
      const separate = () => {
        for (let a = 0; a < bodies.length; a++) {
          for (let b = a + 1; b < bodies.length; b++) {
            const A = bodies[a];
            const B = bodies[b];
            let dx = B.x - A.x;
            let dy = B.y - A.y;
            let dist = Math.hypot(dx, dy);
            if (dist >= minSep) continue;
            if (dist < 0.001) {
              // 完全重合时按序号给确定性方向，避免除零和随机抖动
              const angle = (b * 2.399963) % (Math.PI * 2); // 黄金角错开
              dx = Math.cos(angle);
              dy = Math.sin(angle);
              dist = 0.001;
            }
            const push = minSep - dist;
            const nx = dx / dist;
            const ny = dy / dist;
            const aMovable = A.member != null;
            const bMovable = B.member != null;
            if (aMovable && bMovable) {
              A.x -= (nx * push) / 2;
              A.y -= (ny * push) / 2;
              B.x += (nx * push) / 2;
              B.y += (ny * push) / 2;
            } else if (bMovable) {
              B.x += nx * push;
              B.y += ny * push;
            } else if (aMovable) {
              A.x -= nx * push;
              A.y -= ny * push;
            }
          }
        }
      };

      for (let iter = 0; iter < 8; iter++) {
        separate();
        // 绳长上限：与前一只拉得太开时拉回（极端拉伸兜底，正常跟随不触发）
        for (let i = 1; i < bodies.length; i++) {
          const A = bodies[i - 1];
          const B = bodies[i];
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxLink && dist > 0.001) {
            const pull = dist - maxLink;
            B.x -= (dx / dist) * pull;
            B.y -= (dy / dist) * pull;
          }
        }
      }
      // 不重叠优先于绳长：最后再分离两遍，绳长拉回不得把两只重新挤到一起
      separate();
      separate();

      // 写回并消掉撞入对方的速度分量：贴身时不再持续往里挤（防抖）
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        const body = bodies[i + 1];
        m.x = body.x;
        m.y = body.y;
        for (let j = 0; j < bodies.length; j++) {
          if (j === i + 1) continue;
          const other = bodies[j];
          const dx = m.x - other.x;
          const dy = m.y - other.y;
          const dist = Math.hypot(dx, dy);
          if (dist > minSep + 0.5 || dist < 0.001) continue;
          const nx = dx / dist;
          const ny = dy / dist;
          const vn = m.vx * nx + m.vy * ny;
          if (vn < 0) {
            m.vx -= vn * nx;
            m.vy -= vn * ny;
          }
        }
      }
    }

    _updatePose(m, dt, nowMs, anchorIdleMs, distToTarget) {
      const speed = m.actualSpeed;
      if (speed > m.peakSpeed) m.peakSpeed = speed;

      // 落地压扁：高速停下时触发（与 stateMachine 同款手感）
      if (speed < 8 && m.peakSpeed > 260) {
        m.landingSquash = Math.min(0.95, m.peakSpeed / 640);
        m.peakSpeed = 0;
      }
      if (m.landingSquash > 0) m.landingSquash = Math.max(0, m.landingSquash - dt * 5.8);
      if (m.turnBounce > 0) m.turnBounce = Math.max(0, m.turnBounce - dt * 9.5);

      // 朝向：带迟滞 + 翻转冷却；静止时看向前一只
      const pred = m.index === 0 ? null : this.members[m.index - 1];
      const predX = pred ? pred.x : this.anchorX;
      const predY = pred ? pred.y : this.anchorY;
      if (nowMs - m.lastFlipMs > 140) {
        let desiredFacing = m.facing;
        if (speed > 40 && Math.abs(m.vx) > Math.abs(m.vy) * 0.22 && Math.abs(m.vx) > 24) {
          desiredFacing = m.vx < 0 ? 1 : -1;
        } else if (speed <= 40 && Math.abs(predX - m.x) > 14) {
          desiredFacing = predX < m.x ? 1 : -1;
        }
        if (desiredFacing !== m.facing) {
          m.facing = desiredFacing;
          m.lastFlipMs = nowMs;
          m.turnBounce = 1.0;
        }
      }
      if (m.visualFacing !== m.facing) {
        const diff = m.facing - m.visualFacing;
        const stepFlip = Math.sign(diff) * 18.5 * dt;
        m.visualFacing =
          Math.abs(stepFlip) >= Math.abs(diff) ? m.facing : m.visualFacing + stepFlip;
      }

      // 步态时钟：速度耦合 + 各自步频微差；静止/休息时冻结
      if (m.mode === 'move' || speed > 18) {
        const gaitRate = (7.4 + Math.min(5.6, speed * 0.013)) * m.gaitScale;
        m.walkPhase += gaitRate * dt;
      }

      // 二级弹簧：身体弯曲 / 尾巴滞后 / 耳朵（参数与 stateMachine 同量级）
      const ax = (m.vx - m.prevVx) / dt;
      const ay = (m.vy - m.prevVy) / dt;
      m.prevVx = m.vx;
      m.prevVy = m.vy;
      const bendTarget = clamp((-ax * m.facing) * 0.0014 + (-m.vx * m.facing) * 0.0045, -6.5, 6.5);
      m.bodyBendVelX += ((bendTarget - m.bodyBendX) * 160 - m.bodyBendVelX * 15) * dt;
      m.bodyBendX += m.bodyBendVelX * dt;
      const tailTargetX = clamp((-m.vx * m.facing) * 0.012, -12, 12);
      const tailTargetY = clamp(-m.vy * 0.014, -12, 12);
      m.tailVelX += ((tailTargetX - m.tailLagX) * 140 - m.tailVelX * 14) * dt;
      m.tailVelY += ((tailTargetY - m.tailLagY) * 140 - m.tailVelY * 14) * dt;
      m.tailLagX += m.tailVelX * dt;
      m.tailLagY += m.tailVelY * dt;
      const earTarget = clamp(-ay * 0.0012, -5, 5);
      m.earVelY += ((earTarget - m.earSpringY) * 180 - m.earVelY * 16) * dt;
      m.earSpringY += m.earVelY * dt;

      // 模式选择（迟滞防闪烁）：move / idle / rest
      const settled = speed < 14 && distToTarget < Math.max(8, this.spacingPx * 0.16);
      if (settled) {
        if (m.settledSinceMs == null) m.settledSinceMs = nowMs;
      } else {
        m.settledSinceMs = null;
      }
      const settledMs = m.settledSinceMs == null ? 0 : nowMs - m.settledSinceMs;
      let nextMode;
      if (m.mode === 'move' ? speed > 16 || distToTarget > this.spacingPx * 0.34 : speed > 36) {
        nextMode = 'move';
      } else if (settled && anchorIdleMs > m.restDelayMs && settledMs > 600) {
        nextMode = 'rest';
      } else {
        nextMode = 'idle';
      }
      if (nextMode !== m.mode) {
        m.prevMode = m.mode;
        m.mode = nextMode;
        m.poseBlend = 0;
        m.posePop = 1.0;
      }
      if (m.poseBlend < 1) m.poseBlend = Math.min(1, m.poseBlend + dt * 9.5);
      if (m.posePop > 0) m.posePop = Math.max(0, m.posePop - dt * 5.2);

      m.walkBlend = expLerp(m.walkBlend, m.mode === 'move' ? 1 : 0, m.mode === 'move' ? 19 : 13, dt);
      m.restBlend = expLerp(m.restBlend, m.mode === 'rest' ? 1 : 0, m.mode === 'rest' ? 4.8 : 15, dt);

      const targetLean =
        m.mode === 'move' && speed > 25
          ? clamp((m.vy / Math.max(140, speed)) * 0.19, -0.22, 0.22)
          : 0;
      m.leanAngle = expLerp(m.leanAngle, targetLean, 14, dt);
    }

    _frames() {
      return this.members.map((m) => {
        const pred = m.index === 0 ? null : this.members[m.index - 1];
        const predX = pred ? pred.x : this.anchorX;
        const predY = pred ? pred.y : this.anchorY;
        const gx = predX - m.x;
        const gy = predY - m.y;
        const gDist = Math.max(1, Math.hypot(gx, gy));
        return {
          index: m.index,
          animalId: m.cfg.animalId,
          presetId: m.cfg.presetId,
          primaryColor: m.cfg.primaryColor,
          secondaryColor: m.cfg.secondaryColor,
          scale: m.cfg.scale,
          // 位置（全局坐标，与 stateMachine frame 的 petX/petY 同义）
          petX: m.x,
          petY: m.y,
          x: m.x,
          y: m.y,
          vx: m.vx,
          vy: m.vy,
          speed: m.actualSpeed,
          sway: m.sway,
          // 以下字段与 stateMachine.step 返回值同名同义，可直接喂 renderPetSticker
          mode: m.mode,
          prevMode: m.prevMode,
          poseBlend: m.poseBlend,
          posePop: m.posePop,
          time: this.time,
          walkPhase: m.walkPhase,
          walkSpeed: Math.min(1, m.actualSpeed / 420),
          walkBlend: m.walkBlend,
          restBlend: m.restBlend,
          scrollBlend: 0,
          dizzyBlend: 0,
          dragBlend: 0,
          movePitch: m.leanAngle,
          dragTilt: 0,
          bodyBendX: m.bodyBendX,
          landingSquash: m.landingSquash,
          turnBounce: m.turnBounce,
          tailLagX: m.tailLagX,
          tailLagY: m.tailLagY,
          earSpringY: m.earSpringY,
          rollAngle: 0,
          facing: m.facing,
          visualFacing: m.visualFacing,
          lookX: (gx / gDist) * m.facing,
          lookY: gy / gDist,
          actionProgress: 0,
          clickPulse: 0,
          propInteractProgress: 0,
          propInteractActive: false,
          propSpin: 0,
          propWiggle: 0,
          volumeKind: 'up',
          specialActive: false,
          specialKind: null,
          specialMotion: null,
          specialEffect: null,
          specialPose: null,
          specialProgress: 0,
          specialSource: null,
          petId: m.cfg.animalId,
          cursorX: this.anchorX,
          cursorY: this.anchorY
        };
      });
    }
  }

  // 跟班整体包围盒（全局坐标），供父级并入 overlay 的脏矩形；无跟班返回 null。
  function framesBounds(frames, pad) {
    if (!frames || frames.length === 0) return null;
    const p = pad == null ? 0 : pad;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const f of frames) {
      if (f.petX < minX) minX = f.petX;
      if (f.petY < minY) minY = f.petY;
      if (f.petX > maxX) maxX = f.petX;
      if (f.petY > maxY) maxY = f.petY;
    }
    return { x: minX - p, y: minY - p, w: maxX - minX + p * 2, h: maxY - minY + p * 2 };
  }

  // 预加载跟班用到的配色精灵（与 overlay.applySettings 里主宠物的做法一致）。
  function preloadFollowers(renderer, config, getPetById, customPets, festivalPresetId) {
    if (!renderer || !renderer.preloadPresetSprites || !getPetById) return;
    const cfg = normalizeFollowerConfig(config);
    for (let i = 0; i < cfg.count; i++) {
      const member = cfg.members[i];
      const pet = getPetById(member.animalId, customPets);
      if (festivalPresetId) {
        renderer.preloadPresetSprites(pet.id, festivalPresetId);
      }
      const resolved = renderer.resolveVariantPresetId
        ? renderer.resolveVariantPresetId(pet, { presetId: member.presetId })
        : member.presetId;
      if (resolved) renderer.preloadPresetSprites(pet.id, resolved);
    }
  }

  // 绘制全部跟班：队尾先画、队首后画（靠前的压靠后的，主宠物由父级最后画）。
  // deps: { renderer, getPetById, customPets, baseStyle, offsetX, offsetY, buffer }
  //   baseStyle 与主宠物共用（shading/outline/renderScale 等），逐只覆盖
  //   presetId/primaryColor/secondaryColor，scale = baseStyle.scale * 该只相对 scale。
  //   buffer 可与主宠物共用同一个 StickerBuffer（同步绘制，顺序复用安全）。
  function drawFollowers(ctx, frames, deps) {
    if (!ctx || !frames || frames.length === 0 || !deps) return;
    const renderer = deps.renderer;
    const getPetById = deps.getPetById;
    if (!renderer || !renderer.renderPetSticker || !getPetById) return;
    const baseStyle = deps.baseStyle || {};
    const inheritedFestival =
      typeof baseStyle.presetId === 'string' && baseStyle.presetId.startsWith('festival-')
        ? baseStyle.presetId
        : null;
    const offsetX = deps.offsetX || 0;
    const offsetY = deps.offsetY || 0;
    for (let i = frames.length - 1; i >= 0; i--) {
      const f = frames[i];
      const pet = getPetById(f.animalId, deps.customPets);
      const style = Object.assign({}, baseStyle, {
        presetId: inheritedFestival || f.presetId || null,
        primaryColor: f.primaryColor || pet.defaultPrimary,
        secondaryColor: f.secondaryColor || pet.defaultSecondary,
        scale: (baseStyle.scale || 1) * (f.scale || 1),
        renderScale: baseStyle.renderScale == null ? 0.72 : baseStyle.renderScale,
        drawGroundShadow: baseStyle.drawGroundShadow !== false
      });
      renderer.renderPetSticker(ctx, f.petX + offsetX, f.petY + offsetY, pet, style, f, deps.buffer);
    }
  }

  const api = {
    MAX_FOLLOWERS,
    SPACING_MIN,
    SPACING_MAX,
    SPACING_DEFAULT,
    DEFAULT_FOLLOWER_CONFIG,
    normalizeFollowerConfig,
    FollowerChain,
    framesBounds,
    preloadFollowers,
    drawFollowers
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.MeowFollowers = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
