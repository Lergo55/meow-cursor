// 多宠物跟班物理引擎测试：模拟光标/锚点轨迹，验证跟随不重叠、不抖动。
// 运行：node --test tests/followers.test.js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_FOLLOWERS,
  SPACING_MIN,
  SPACING_MAX,
  normalizeFollowerConfig,
  FollowerChain,
  framesBounds,
  drawFollowers,
  preloadFollowers
} = require('../src/overlay/followers.js');

const DT = 1 / 60;

// 按轨迹函数 anchorAt(tSec) -> {x,y} 驱动引擎 durationSec 秒。
// onFrame(frames, anchor, tSec) 每帧回调，用于收集统计量。返回最后一帧。
function simulate(chain, anchorAt, durationSec, onFrame) {
  let frames = [];
  const steps = Math.round(durationSec / DT);
  for (let s = 0; s <= steps; s++) {
    const t = s * DT;
    const anchor = anchorAt(t);
    frames = chain.step(DT, t * 1000, anchor);
    if (onFrame) onFrame(frames, anchor, t);
  }
  return frames;
}

function minPairwiseDist(frames, anchor) {
  const pts = anchor ? [{ petX: anchor.x, petY: anchor.y }, ...frames] : frames;
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i].petX - pts[j].petX, pts[i].petY - pts[j].petY);
      if (d < min) min = d;
    }
  }
  return min;
}

function assertFiniteFrames(frames) {
  for (const f of frames) {
    for (const k of ['petX', 'petY', 'vx', 'vy', 'walkPhase', 'visualFacing']) {
      assert.ok(Number.isFinite(f[k]), `frame.${k} 应为有限数，实际 ${f[k]}`);
    }
  }
}

test('配置规范化：数量钳制 0-5、间距钳制、槽位补齐、缺省值', () => {
  assert.equal(normalizeFollowerConfig(null).count, 0);
  assert.equal(normalizeFollowerConfig({ count: 99 }).count, MAX_FOLLOWERS);
  assert.equal(normalizeFollowerConfig({ count: -3 }).count, 0);
  assert.equal(normalizeFollowerConfig({ count: 2.6 }).count, 3);
  assert.equal(normalizeFollowerConfig({ spacing: 1 }).spacing, SPACING_MIN);
  assert.equal(normalizeFollowerConfig({ spacing: 9999 }).spacing, SPACING_MAX);
  assert.equal(normalizeFollowerConfig({ spacing: 'x' }).spacing, 64);

  const cfg = normalizeFollowerConfig({
    members: [{ animalId: 'corgi', presetId: 'tricolor', scale: 5 }]
  });
  assert.equal(cfg.count, 1, 'count 缺省时取 members 长度');
  assert.equal(cfg.members.length, MAX_FOLLOWERS, '槽位永远补齐到 5');
  assert.equal(cfg.members[0].animalId, 'corgi');
  assert.equal(cfg.members[0].presetId, 'tricolor');
  assert.equal(cfg.members[0].scale, 1.3, '相对 scale 钳制到 1.3');
  assert.ok(cfg.members[1].animalId, '空槽位有默认动物');
  assert.equal(cfg.members[1].presetId, null);
});

test('数量为 0 时不产生跟班', () => {
  const chain = new FollowerChain({ count: 0 }, { initialX: 0, initialY: 0 });
  const frames = simulate(chain, (t) => ({ x: t * 300, y: 0 }), 1);
  assert.deepEqual(frames, []);
  assert.equal(framesBounds(frames, 100), null);
});

test('直线匀速跟随：不重叠、间距守恒、停下后精确静止不抖', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 0, initialY: 0, headingX: 1, headingY: 0 }
  );
  let minDist = Infinity;
  // 0-3s 以 420px/s 向右，之后停住
  const anchorAt = (t) => ({ x: Math.min(t, 3) * 420, y: 0 });
  let frames = simulate(chain, anchorAt, 3, (f, a) => {
    minDist = Math.min(minDist, minPairwiseDist(f, a));
    assertFiniteFrames(f);
  });
  assert.ok(minDist >= chain.minSeparationPx - 0.5, `运动中最小间距 ${minDist} 不应重叠`);

  // 匀速段队形长度：队尾距锚点约 5*spacing，允许小幅滞后但不许拉长失控
  const tail = frames[frames.length - 1];
  const tailDist = Math.hypot(tail.petX - 1260, tail.petY);
  assert.ok(tailDist > 5 * 64 - 30 && tailDist < 5 * 64 + 70, `队尾距离 ${tailDist}`);

  // 停稳 4 秒：间距回到 spacing 附近，且最后 1 秒逐帧位移≈0（不抖动）
  let prev = null;
  let maxStepLastSec = 0;
  frames = simulate(chain, (t) => anchorAt(3 + t), 4, (f, a, t) => {
    if (prev && t > 3) {
      for (let i = 0; i < f.length; i++) {
        const d = Math.hypot(f[i].petX - prev[i].petX, f[i].petY - prev[i].petY);
        if (d > maxStepLastSec) maxStepLastSec = d;
      }
    }
    prev = f;
  });
  assert.ok(maxStepLastSec < 0.05, `停稳后单帧最大位移 ${maxStepLastSec}px，应≈0`);
  const pts = [{ petX: 1260, petY: 0 }, ...frames];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].petX - pts[i - 1].petX, pts[i].petY - pts[i - 1].petY);
    assert.ok(Math.abs(d - 64) < 10, `第 ${i} 只与前一只间距 ${d}，应≈64`);
  }
  for (const f of frames) assert.equal(f.speed, 0);
});

test('圆周转弯：不重叠、产生摆动、队形不散', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 500, initialY: 100, headingX: 1, headingY: 0 }
  );
  const R = 260;
  const omega = 1.6; // rad/s，线速度 416px/s
  const anchorAt = (t) => ({
    x: 500 + R * Math.sin(omega * t),
    y: 100 + R * (1 - Math.cos(omega * t))
  });
  let minDist = Infinity;
  let maxSway = 0;
  let maxTailDist = 0;
  simulate(chain, anchorAt, 8, (f, a, t) => {
    if (t > 1) {
      minDist = Math.min(minDist, minPairwiseDist(f, a));
      for (const fr of f) maxSway = Math.max(maxSway, Math.abs(fr.sway));
      const tail = f[f.length - 1];
      maxTailDist = Math.max(maxTailDist, Math.hypot(tail.petX - a.x, tail.petY - a.y));
    }
    assertFiniteFrames(f);
  });
  assert.ok(minDist >= chain.minSeparationPx - 1, `转弯中最小间距 ${minDist}`);
  assert.ok(maxSway > 2.5, `转弯应产生摆动，最大 |sway|=${maxSway}`);
  assert.ok(maxTailDist < 5 * 64 + 90, `队尾不应被甩飞，最大距离 ${maxTailDist}`);
});

test('S 形轨迹 + 180 度掉头：不重叠、不抖、最终重新排队', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 0, initialY: 300, headingX: 1, headingY: 0 }
  );
  // 0-4s S 形向右；4-5s 停；5-9s 原路掉头向左；之后停住
  const anchorAt = (t) => {
    if (t < 4) return { x: t * 380, y: 300 + Math.sin(t * 2.2) * 130 };
    if (t < 5) return { x: 1520, y: 300 + Math.sin(8.8) * 130 };
    const back = Math.min(t - 5, 4);
    return { x: 1520 - back * 380, y: 300 + Math.sin(8.8) * 130 };
  };
  let minDist = Infinity;
  let frames = simulate(chain, anchorAt, 9, (f, a, t) => {
    if (t > 0.5) minDist = Math.min(minDist, minPairwiseDist(f, a));
    assertFiniteFrames(f);
  });
  assert.ok(minDist >= chain.minSeparationPx - 2, `掉头中最小间距 ${minDist}`);

  let prev = null;
  let maxStepLastSec = 0;
  frames = simulate(chain, (t) => anchorAt(9 + t), 5, (f, a, t) => {
    if (prev && t > 4) {
      for (let i = 0; i < f.length; i++) {
        maxStepLastSec = Math.max(
          maxStepLastSec,
          Math.hypot(f[i].petX - prev[i].petX, f[i].petY - prev[i].petY)
        );
      }
    }
    prev = f;
  });
  assert.ok(maxStepLastSec < 0.05, `掉头停稳后单帧最大位移 ${maxStepLastSec}px`);
  assert.ok(minPairwiseDist(frames, anchorAt(99)) >= chain.minSeparationPx - 0.5);
  // 掉头向左后，队列应排在锚点右侧（身后），朝向朝左（facing=+1）
  for (const f of frames) {
    assert.ok(f.petX > anchorAt(99).x - 5, `跟班应在锚点身后 x=${f.petX}`);
    assert.equal(f.facing, 1);
    assert.ok(f.visualFacing > 0.9);
  }
});

test('闲置各自休息：错峰入睡、步态冻结、锚点动了错峰醒来', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 0, initialY: 0, headingX: 1, headingY: 0, restDelayMs: 1200 }
  );
  const still = () => ({ x: 0, y: 0 });
  // 锚点不动：队首先睡、队尾后睡（restDelay 逐只 +1400ms 起）
  let frames = simulate(chain, still, 2.6);
  assert.equal(frames[0].mode, 'rest', '队首应先进入 rest');
  assert.notEqual(frames[4].mode, 'rest', '队尾此时不应已睡（错峰）');
  frames = simulate(chain, still, 8);
  for (const f of frames) {
    assert.equal(f.mode, 'rest');
    assert.ok(f.restBlend > 0.95, `restBlend=${f.restBlend}`);
  }
  const phases = frames.map((f) => f.walkPhase);
  frames = simulate(chain, still, 1);
  frames.forEach((f, i) => assert.equal(f.walkPhase, phases[i], '休息时步态相位冻结'));

  // 锚点重新移动：全部醒来并跟上
  frames = simulate(chain, (t) => ({ x: t * 400, y: 0 }), 3);
  for (const f of frames) assert.notEqual(f.mode, 'rest');
  const tail = frames[frames.length - 1];
  assert.ok(Math.hypot(tail.petX - 1200, tail.petY) < 5 * 64 + 80, '醒来后应跟上队伍');
});

test('步态相位各不相同且都在推进', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 0, initialY: 0, headingX: 1, headingY: 0 }
  );
  const before = simulate(chain, (t) => ({ x: t * 420, y: 0 }), 1);
  const phasesBefore = before.map((f) => f.walkPhase % (Math.PI * 2));
  const after = simulate(chain, (t) => ({ x: 420 + t * 420, y: 0 }), 1);
  after.forEach((f, i) => {
    assert.ok(f.walkPhase > before[i].walkPhase, '步态相位应推进');
    assert.equal(f.mode, 'move');
    assert.ok(f.walkBlend > 0.9);
  });
  const uniq = new Set(phasesBefore.map((p) => p.toFixed(2)));
  assert.ok(uniq.size >= 4, `各只步态相位应错开，实际 ${[...uniq]}`);
});

test('确定性：同一轨迹跑两遍结果完全一致', () => {
  const run = () => {
    const chain = new FollowerChain(
      { count: 5, spacing: 58 },
      { initialX: 100, initialY: 100, headingX: 1, headingY: 0 }
    );
    return simulate(
      chain,
      (t) => ({ x: 100 + t * 350, y: 100 + Math.sin(t * 1.7) * 160 }),
      6
    ).map((f) => [f.petX, f.petY, f.walkPhase, f.mode]);
  };
  assert.deepEqual(run(), run());
});

test('锚点瞬移（换屏）：整队跟过去，不横穿屏幕', () => {
  const chain = new FollowerChain(
    { count: 3, spacing: 64 },
    { initialX: 0, initialY: 0, headingX: 1, headingY: 0 }
  );
  simulate(chain, (t) => ({ x: t * 300, y: 0 }), 1);
  const frames = chain.step(DT, 1000, { x: 2400, y: 900 });
  for (const f of frames) {
    assert.ok(Math.hypot(f.petX - 2400, f.petY - 900) < 3 * 64 + 40, '跟班应已在新锚点附近');
  }
  assert.ok(minPairwiseDist(frames, { x: 2400, y: 900 }) >= chain.minSeparationPx - 0.5);
});

test('运行时增减数量：已有跟班位置不跳变', () => {
  const chain = new FollowerChain(
    { count: 2, spacing: 64 },
    { initialX: 0, initialY: 0, headingX: 1, headingY: 0 }
  );
  const before = simulate(chain, (t) => ({ x: t * 400, y: 0 }), 2);
  chain.setConfig({
    count: 5,
    spacing: 64,
    members: [{ animalId: 'shiba', presetId: 'red' }]
  });
  const after = chain.step(DT, 2000, { x: 800, y: 0 });
  assert.equal(after.length, 5);
  assert.equal(after[0].animalId, 'shiba', '换动物即时生效');
  assert.equal(after[0].presetId, 'red');
  for (let i = 0; i < 2; i++) {
    const d = Math.hypot(after[i].petX - before[i].petX, after[i].petY - before[i].petY);
    assert.ok(d < 30, `已有跟班不应跳变，位移 ${d}`);
  }
  chain.setConfig({ count: 1, spacing: 64 });
  assert.equal(chain.step(DT, 2100, { x: 800, y: 0 }).length, 1);
  chain.setConfig({ count: 0, spacing: 64 });
  assert.deepEqual(chain.step(DT, 2200, { x: 800, y: 0 }), []);
});

test('高速甩动不发散：快速正弦甩光标后仍能收队', () => {
  const chain = new FollowerChain(
    { count: 5, spacing: 64 },
    { initialX: 800, initialY: 450, headingX: 1, headingY: 0 }
  );
  let minDist = Infinity;
  simulate(
    chain,
    (t) => ({ x: 800 + Math.sin(t * 5.5) * 520, y: 450 + Math.cos(t * 4.1) * 300 }),
    6,
    (f, a, t) => {
      assertFiniteFrames(f);
      if (t > 0.5) minDist = Math.min(minDist, minPairwiseDist(f, a));
      for (const fr of f) {
        assert.ok(Math.hypot(fr.petX - a.x, fr.petY - a.y) < 900, '跟班不应被甩飞');
      }
    }
  );
  assert.ok(minDist >= chain.minSeparationPx - 3, `高速甩动最小间距 ${minDist}`);
  const frames = simulate(chain, () => ({ x: 800, y: 450 }), 5);
  assert.ok(minPairwiseDist(frames, { x: 800, y: 450 }) >= chain.minSeparationPx - 0.5);
  for (const f of frames) assert.equal(f.speed, 0);
});

test('渲染对接：drawFollowers 队尾先画、style 逐只覆盖、坐标偏移', () => {
  const chain = new FollowerChain(
    {
      count: 2,
      spacing: 64,
      members: [
        { animalId: 'tabby', presetId: 'silver', scale: 0.9 },
        { animalId: 'corgi', primaryColor: '#123456', secondaryColor: '#abcdef' }
      ]
    },
    { initialX: 100, initialY: 100, headingX: 1, headingY: 0 }
  );
  const frames = simulate(chain, (t) => ({ x: 100 + t * 300, y: 100 }), 0.5);

  const calls = [];
  const renderer = {
    renderPetSticker(ctx, x, y, pet, style, state, buffer) {
      calls.push({ x, y, pet, style, state, buffer });
    }
  };
  const getPetById = (id) => ({
    id,
    defaultPrimary: '#111111',
    defaultSecondary: '#222222'
  });
  const buffer = { tag: 'shared-buffer' };
  drawFollowers(
    {},
    frames,
    {
      renderer,
      getPetById,
      customPets: [],
      baseStyle: { scale: 1.2, renderScale: 0.72, shading: true, outlineEnabled: true },
      offsetX: -1920,
      offsetY: -10,
      buffer
    }
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0].pet.id, 'corgi', '队尾先画');
  assert.equal(calls[1].pet.id, 'tabby', '队首后画');
  assert.equal(calls[1].style.presetId, 'silver');
  assert.equal(calls[1].style.primaryColor, '#111111', '未设颜色用动物默认色');
  assert.ok(Math.abs(calls[1].style.scale - 1.2 * 0.9) < 1e-9, 'scale = 主宠物 × 相对');
  assert.equal(calls[0].style.primaryColor, '#123456', '自定义颜色透传');
  assert.equal(calls[0].buffer, buffer, '共用 StickerBuffer 透传');
  assert.ok(Math.abs(calls[1].x - (frames[0].petX - 1920)) < 1e-9, 'offsetX 应用');
  assert.ok(Math.abs(calls[1].y - (frames[0].petY - 10)) < 1e-9, 'offsetY 应用');
  // frame 字段与 stateMachine 同名，渲染器需要的都在
  for (const k of [
    'mode', 'walkPhase', 'walkBlend', 'restBlend', 'facing', 'visualFacing',
    'lookX', 'lookY', 'bodyBendX', 'tailLagX', 'tailLagY', 'earSpringY',
    'landingSquash', 'turnBounce', 'movePitch', 'poseBlend', 'posePop', 'time'
  ]) {
    assert.ok(k in calls[0].state, `frame 应含 ${k}`);
  }
  assert.ok(['move', 'idle', 'rest'].includes(calls[0].state.mode));
});

test('preloadFollowers 按配色预加载，framesBounds 覆盖全队', () => {
  const loaded = [];
  const renderer = {
    resolveVariantPresetId: (pet, style) => style.presetId || 'default-look',
    preloadPresetSprites: (petId, presetId) => loaded.push([petId, presetId])
  };
  preloadFollowers(
    renderer,
    { count: 2, members: [{ animalId: 'tabby', presetId: 'silver' }, { animalId: 'duck' }] },
    (id) => ({ id }),
    []
  );
  assert.deepEqual(loaded, [
    ['tabby', 'silver'],
    ['duck', 'default-look']
  ]);

  const bounds = framesBounds(
    [
      { petX: 10, petY: 20 },
      { petX: 110, petY: -30 }
    ],
    50
  );
  assert.deepEqual(bounds, { x: -40, y: -80, w: 200, h: 150 });
});
