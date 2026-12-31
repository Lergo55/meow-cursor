// 节日皮肤模块测试：日期判定（auto 窗口边界）+ 手动/off 模式。
// 运行：node --test tests/festival.test.js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  FESTIVALS,
  festivalForDate,
  normalizeFestivalMode,
  resolveFestival,
  preloadFestivalSprites,
  drawFestivalOverlay
} = require('../src/shared/festival.js');

// 本地日期构造（月从 1 起，免得测试里数错 monthIndex）
const d = (y, m, day) => new Date(y, m - 1, day);

test('FESTIVALS 清单：三个节日 id 与中英文名齐全', () => {
  assert.deepEqual(FESTIVALS, [
    { id: 'spring', labelZh: '春节', labelEn: 'Spring Festival' },
    { id: 'christmas', labelZh: '圣诞', labelEn: 'Christmas' },
    { id: 'halloween', labelZh: '万圣', labelEn: 'Halloween' }
  ]);
});

test('圣诞窗口 12/20–12/26（含首尾）', () => {
  assert.equal(festivalForDate(d(2026, 12, 19)), null);
  assert.equal(festivalForDate(d(2026, 12, 20)), 'christmas');
  assert.equal(festivalForDate(d(2026, 12, 25)), 'christmas');
  assert.equal(festivalForDate(d(2026, 12, 26)), 'christmas');
  assert.equal(festivalForDate(d(2026, 12, 27)), null);
  assert.equal(festivalForDate(d(2027, 12, 24)), 'christmas', '每年都触发');
});

test('万圣窗口 10/28–10/31（含首尾）', () => {
  assert.equal(festivalForDate(d(2026, 10, 27)), null);
  assert.equal(festivalForDate(d(2026, 10, 28)), 'halloween');
  assert.equal(festivalForDate(d(2026, 10, 31)), 'halloween');
  assert.equal(festivalForDate(d(2026, 11, 1)), null);
});

test('春节窗口：农历新年前后各 7 天（2026-02-17）', () => {
  assert.equal(festivalForDate(d(2026, 2, 9)), null, '新年前 8 天不触发');
  assert.equal(festivalForDate(d(2026, 2, 10)), 'spring', '新年前 7 天触发');
  assert.equal(festivalForDate(d(2026, 2, 17)), 'spring', '正月初一');
  assert.equal(festivalForDate(d(2026, 2, 24)), 'spring', '新年后 7 天触发');
  assert.equal(festivalForDate(d(2026, 2, 25)), null, '新年后 8 天不触发');
});

test('春节窗口：2027-02-06 与 2028-01-26（含跨月）', () => {
  assert.equal(festivalForDate(d(2027, 1, 29)), null);
  assert.equal(festivalForDate(d(2027, 1, 30)), 'spring');
  assert.equal(festivalForDate(d(2027, 2, 6)), 'spring');
  assert.equal(festivalForDate(d(2027, 2, 13)), 'spring');
  assert.equal(festivalForDate(d(2027, 2, 14)), null);

  assert.equal(festivalForDate(d(2028, 1, 18)), null);
  assert.equal(festivalForDate(d(2028, 1, 19)), 'spring');
  assert.equal(festivalForDate(d(2028, 1, 26)), 'spring');
  assert.equal(festivalForDate(d(2028, 2, 2)), 'spring', '窗口跨到 2 月');
  assert.equal(festivalForDate(d(2028, 2, 3)), null);
});

test('无节日日期与非法日期返回 null', () => {
  assert.equal(festivalForDate(d(2026, 1, 1)), null);
  assert.equal(festivalForDate(d(2026, 6, 15)), null);
  assert.equal(festivalForDate(d(2026, 3, 1)), null);
  assert.equal(festivalForDate(new Date('not-a-date')), null);
  assert.equal(festivalForDate(null), null);
  assert.equal(festivalForDate(undefined), null);
});

test('auto 模式按日期判定', () => {
  const settings = { festival: { mode: 'auto' } };
  assert.equal(resolveFestival(settings, d(2026, 12, 25)), 'christmas');
  assert.equal(resolveFestival(settings, d(2026, 10, 31)), 'halloween');
  assert.equal(resolveFestival(settings, d(2026, 2, 17)), 'spring');
  assert.equal(resolveFestival(settings, d(2026, 6, 15)), null);
});

test('off 模式永远关闭（哪怕正值节日）', () => {
  const settings = { festival: { mode: 'off' } };
  assert.equal(resolveFestival(settings, d(2026, 12, 25)), null);
  assert.equal(resolveFestival(settings, d(2026, 2, 17)), null);
  assert.equal(resolveFestival(settings, d(2026, 10, 31)), null);
});

test('手动模式常驻对应节日（与日期无关）', () => {
  const ordinaryDay = d(2026, 6, 15);
  assert.equal(resolveFestival({ festival: { mode: 'spring' } }, ordinaryDay), 'spring');
  assert.equal(resolveFestival({ festival: { mode: 'christmas' } }, ordinaryDay), 'christmas');
  assert.equal(resolveFestival({ festival: { mode: 'halloween' } }, ordinaryDay), 'halloween');
  // 手动优先于日期：圣诞节手动选春节，显示春节
  assert.equal(
    resolveFestival({ festival: { mode: 'spring' } }, d(2026, 12, 25)),
    'spring'
  );
});

test('缺省 / 未知 mode 按 auto 处理，字符串写法也认', () => {
  assert.equal(normalizeFestivalMode(null), 'auto');
  assert.equal(normalizeFestivalMode({}), 'auto');
  assert.equal(normalizeFestivalMode({ festival: {} }), 'auto');
  assert.equal(normalizeFestivalMode({ festival: { mode: 'bogus' } }), 'auto');
  assert.equal(normalizeFestivalMode({ festival: 'off' }), 'off');
  assert.equal(resolveFestival(null, d(2026, 12, 25)), 'christmas');
  assert.equal(resolveFestival({}, d(2026, 6, 15)), null);
  assert.equal(resolveFestival({ festival: 'halloween' }, d(2026, 6, 15)), 'halloween');
});

test('resolveFestival 不传日期时用今天，不抛错', () => {
  const id = resolveFestival({ festival: { mode: 'auto' } });
  assert.ok(id === null || ['spring', 'christmas', 'halloween'].includes(id));
});

test('Node 环境预加载与绘制静默跳过，不抛错', () => {
  assert.deepEqual(preloadFestivalSprites(), {});
  const ctx = {
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    drawImage() { throw new Error('图未加载时不该画'); }
  };
  // 图未加载（Node 无 Image）-> 返回 false
  assert.equal(
    drawFestivalOverlay(ctx, 100, 100, {}, { scale: 1 }, { mode: 'idle', facing: 1, time: 0 }, 'spring'),
    false
  );
  // 非法 festivalId / 坐标 -> 返回 false
  assert.equal(drawFestivalOverlay(ctx, 100, 100, {}, {}, {}, 'bogus'), false);
  assert.equal(drawFestivalOverlay(ctx, NaN, 100, {}, {}, {}, 'spring'), false);
  assert.equal(drawFestivalOverlay(null, 100, 100, {}, {}, {}, 'spring'), false);
});

test('图加载后绘制：尺寸为宠物宽 0.9 倍、朝右翻转', () => {
  const loadedSrcs = [];
  global.Image = class {
    set src(v) {
      loadedSrcs.push(v);
      if (this.onload) this.onload();
    }
  };
  try {
    preloadFestivalSprites();
    assert.deepEqual(loadedSrcs.sort(), [
      '../assets/sprites/festival/christmas.png',
      '../assets/sprites/festival/halloween.png',
      '../assets/sprites/festival/spring.png'
    ]);

    const calls = [];
    const ctx = {
      save() {}, restore() {}, rotate() {},
      translate(x, y) { calls.push(['translate', x, y]); },
      scale(x, y) { calls.push(['scale', x, y]); },
      drawImage(img, x, y, w, h) { calls.push(['drawImage', x, y, w, h]); }
    };
    const frame = { mode: 'idle', facing: -1, visualFacing: -1, time: 0, restBlend: 0, walkBlend: 0 };
    assert.equal(
      drawFestivalOverlay(ctx, 200, 200, {}, { scale: 2 }, frame, 'christmas'),
      true
    );
    // 宠物 54*2=108，配饰边长 108*0.9=97.2；朝右（facing -1）水平翻转
    assert.deepEqual(calls.find((c) => c[0] === 'scale'), ['scale', -1, 1]);
    const draw = calls.find((c) => c[0] === 'drawImage');
    assert.ok(Math.abs(draw[3] - 97.2) < 1e-9 && Math.abs(draw[4] - 97.2) < 1e-9);
    // 配饰中心在宠物中心正上方（头顶），x 对齐宠物中心
    const translate = calls.find((c) => c[0] === 'translate');
    assert.equal(translate[1], 200);
    assert.ok(translate[2] < 200, '配饰应在宠物中心上方');
  } finally {
    delete global.Image;
  }
});
