// MeowCursor v2.4 — 节日皮肤（festival）模块。
// 22只×3节日=66套一体成型新模型在 sprites/<id>/festival-<节日>/，
// overlay 判定节日后以 presetId='festival-<节日>' 整套加载，不再叠加配饰图。
//
// 浏览器里挂 window.MeowFestival，Node 里 module.exports，
// 日期判定是纯逻辑，可直接用 node --test 跑 tests/festival.test.js。
//
// 三个节日配饰图（3D 软陶风、透明底 256x256，配饰居中偏上，绘制时
// 按画布 y=206 锚点贴到宠物头顶）：
//   src/assets/sprites/festival/spring.png     春节：红帽 + 金元宝 + 小灯笼（围巾
//     两端垂在两侧、帽檐下中央留空，内容底边 y=178，双眼不被遮挡）
//   src/assets/sprites/festival/christmas.png  圣诞：圣诞帽 + 红绿围巾（围巾两端垂在
//     两侧、帽檐下中央留空，内容底边 y=158，双眼不被遮挡）
//   src/assets/sprites/festival/halloween.png  万圣：南瓜帽 + 紫色小斗篷领（斗篷只在
//     两侧展开、中央留空，内容底边 y=182，双眼不被遮挡）
//
// 与现有代码的对接（父级在 overlay.js / settings 集成，本文件不改它们）
// ------------------------------------------------------------------
// 1) overlay.html 在 overlay.js 之前加一行：
//      <script src="../shared/festival.js"></script>
// 2) 启动 / applySettings 时预加载（重复调用幂等，已加载的不重下）：
//      window.MeowFestival.preloadFestivalSprites();
//    配饰图默认按 overlay 页面相对路径 ../assets/sprites/festival/ 加载；
//    若页面位置不同，先调 setFestivalSpriteBaseUrl(url) 或给
//    preloadFestivalSprites(url) 传目录（与 petRenderer 的 spriteBaseUrl
//    同理，petRenderer 默认 ../assets/sprites）。
// 3) 每帧（或设置变化时）判定当前节日，绘制主宠物之后叠画配饰：
//      const festivalId = window.MeowFestival.resolveFestival(settings);
//      if (festivalId) {
//        window.MeowFestival.drawFestivalOverlay(
//          ctx, frame.petX - displayBounds.x, frame.petY - displayBounds.y,
//          pet, petStyle, frame, festivalId);
//      }
//    x/y 为宠物中心锚点（与 renderPetSticker 同坐标系），宠物约
//    54px * style.scale，配饰宽约宠物宽的 0.9 倍、贴在头顶上方；
//    frame 直接传 stateMachine.step 的返回值（facing/visualFacing 决定
//    左右翻转，mode/restBlend/time 决定 idle/rest 轻微浮动）。
//    图未加载完时静默跳过（返回 false），不报错；脏矩形需把宠物
//    头顶上方约 1 个宠物高的区域一并算入，否则配饰会被裁掉。
// 4) 设置项：settings.festival = { mode: 'auto' | 'off' | 'spring' |
//    'christmas' | 'halloween' }。auto 按日期自动判定（见下），off 关闭，
//    其余为手动常驻对应节日。缺省 / 未知 mode 按 auto 处理。
//    设置页下拉选项可直接用 FESTIVALS（id/labelZh/labelEn）生成，
//    另加 auto（自动）/ off（关闭）两项。
//
// auto 日期规则（本地日期，含首尾）
// --------------------------------
//   圣诞 christmas：12 月 20 日 – 12 月 26 日
//   万圣 halloween：10 月 28 日 – 10 月 31 日
//   春节 spring：农历新年（正月初一）前后各 7 天，含首尾共 15 天；
//     内置 2026–2028 年日期表（2026-02-17、2027-02-06、2028-01-26），
//     表外年份春节不自动触发（手动模式不受影响），到期需补表。

(function (globalScope) {
  'use strict';

  var FESTIVALS = [
    { id: 'spring', labelZh: '春节', labelEn: 'Spring Festival' },
    { id: 'christmas', labelZh: '圣诞', labelEn: 'Christmas' },
    { id: 'halloween', labelZh: '万圣', labelEn: 'Halloween' }
  ];

  var FESTIVAL_IDS = FESTIVALS.map(function (f) { return f.id; });

  // 农历新年（正月初一）日期表：[年, 月, 日]
  var LUNAR_NEW_YEAR_DATES = [
    [2026, 2, 17],
    [2027, 2, 6],
    [2028, 1, 26]
  ];
  var SPRING_WINDOW_DAYS = 7; // 春节窗口：新年前后各 7 天

  var PET_BASE_SIZE = 54; // 宠物基准边长 px（实际 54 * style.scale）
  var OVERLAY_SIZE_RATIO = 0.9; // 配饰绘制边长 = 宠物宽 * 0.9
  var SPRITE_ANCHOR_Y = 206 / 256; // 配饰底边在 256 画布上的位置（制图时统一对齐）
  var HEAD_OFFSET_RATIO = 0.18; // 配饰底边位于宠物中心上方 0.18 * 宠物高处（额头上方，不遮脸）

  function isFestivalId(id) {
    return FESTIVAL_IDS.indexOf(id) !== -1;
  }

  // 本地日期 -> 整数天序号（用 UTC 午夜算差，避免夏令时 23/25 小时天干扰）
  function dayNumber(year, month, day) {
    return Math.round(Date.UTC(year, month - 1, day) / 86400000);
  }

  // 纯逻辑：给定日期命中哪个节日（auto 规则），无命中返回 null。
  function festivalForDate(date) {
    if (date === null || date === undefined) return null;
    var d = date instanceof Date ? date : new Date(date);
    if (!d || Number.isNaN(d.getTime())) return null;
    var year = d.getFullYear();
    var month = d.getMonth() + 1;
    var day = d.getDate();

    if (month === 12 && day >= 20 && day <= 26) return 'christmas';
    if (month === 10 && day >= 28 && day <= 31) return 'halloween';

    var today = dayNumber(year, month, day);
    for (var i = 0; i < LUNAR_NEW_YEAR_DATES.length; i++) {
      var cny = LUNAR_NEW_YEAR_DATES[i];
      var diff = today - dayNumber(cny[0], cny[1], cny[2]);
      if (diff >= -SPRING_WINDOW_DAYS && diff <= SPRING_WINDOW_DAYS) return 'spring';
    }
    return null;
  }

  // 规范化 settings.festival.mode：合法值原样返回，其余一律 'auto'。
  function normalizeFestivalMode(settings) {
    var festival = settings && settings.festival;
    var mode = typeof festival === 'string'
      ? festival
      : festival && festival.mode;
    if (mode === 'off' || isFestivalId(mode)) return mode;
    return 'auto';
  }

  // 按设置判定当前应显示的节日 id，无则 null。
  // settings.festival.mode: 'auto' 按日期 / 'off' 关闭 / 节日 id 手动常驻。
  function resolveFestival(settings, date) {
    var mode = normalizeFestivalMode(settings);
    if (mode === 'off') return null;
    if (isFestivalId(mode)) return mode;
    return festivalForDate(date === undefined ? new Date() : date);
  }

  // ---------------- 配饰图预加载（仅浏览器环境） ----------------
  var spriteBaseUrl = '../assets/sprites/festival';
  var spriteCache = {}; // id -> { img, loaded, failed }

  function setFestivalSpriteBaseUrl(url) {
    if (typeof url !== 'string' || url.length === 0) return;
    var next = url.replace(/\/+$/, '');
    if (next === spriteBaseUrl) return;
    spriteBaseUrl = next;
    spriteCache = {}; // 目录变了，旧图作废，下次预加载重新拉
  }

  // 预加载 3 张配饰图。baseUrl 可选（配饰图目录），onLoad 可选
  // （每张图加载完成时回调 festivalId，供父级触发重绘）。
  // Node / 无 Image 环境静默返回空对象；重复调用幂等。
  function preloadFestivalSprites(baseUrl, onLoad) {
    if (typeof baseUrl === 'function') {
      onLoad = baseUrl;
      baseUrl = undefined;
    }
    if (baseUrl !== undefined) setFestivalSpriteBaseUrl(baseUrl);
    if (typeof Image === 'undefined') return spriteCache;

    FESTIVAL_IDS.forEach(function (id) {
      var entry = spriteCache[id];
      if (entry && (entry.loaded || entry.loading)) return;
      entry = { img: null, loaded: false, failed: false, loading: true };
      spriteCache[id] = entry;
      var img = new Image();
      img.onload = function () {
        entry.img = img;
        entry.loaded = true;
        entry.loading = false;
        if (typeof onLoad === 'function') {
          try { onLoad(id); } catch (_e) { /* 回调异常不影响加载 */ }
        }
      };
      img.onerror = function () {
        entry.failed = true;
        entry.loading = false;
      };
      img.src = spriteBaseUrl + '/' + id + '.png';
      entry.img = img;
    });
    return spriteCache;
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  // 在宠物头顶绘制节日配饰。
  //   ctx: CanvasRenderingContext2D
  //   x, y: 宠物中心锚点（与 renderPetSticker 同坐标系）
  //   pet: 宠物对象（当前未用，保留给将来按物种微调）
  //   style: 与主宠物同一份 style，取 style.scale（缺省 1）
  //   frame: stateMachine.step 返回值（可缺省）；facing/visualFacing
  //     +1 朝左（美术默认）/ -1 朝右时水平翻转；mode/restBlend/time
  //     驱动 idle/rest 轻微浮动，rest 时配饰随趴下姿势略下沉。
  //   festivalId: 'spring' | 'christmas' | 'halloween'
  // 图未加载完 / 参数不合法时静默跳过。返回是否真的画了。
  function drawFestivalOverlay(ctx, x, y, pet, style, frame, festivalId) {
    if (!ctx || typeof ctx.drawImage !== 'function') return false;
    if (!isFestivalId(festivalId)) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;

    var entry = spriteCache[festivalId];
    if (!entry || !entry.loaded || !entry.img) {
      preloadFestivalSprites(); // 忘了预加载时顺手补上，本帧先跳过
      return false;
    }

    var scale = style && Number.isFinite(style.scale) && style.scale > 0
      ? style.scale
      : 1;
    var petSize = PET_BASE_SIZE * scale;
    var size = petSize * OVERLAY_SIZE_RATIO;

    var f = frame || {};
    var facing = Number.isFinite(f.visualFacing) ? f.visualFacing
      : Number.isFinite(f.facing) ? f.facing
      : 1;
    var flip = facing < 0 ? -1 : 1;

    var time = Number.isFinite(f.time) ? f.time : Date.now() / 1000;
    var restBlend = Number.isFinite(f.restBlend)
      ? clamp01(f.restBlend)
      : f.mode === 'rest' ? 1 : 0;
    var walkBlend = Number.isFinite(f.walkBlend) ? clamp01(f.walkBlend) : 0;

    // idle/rest 呼吸浮动（rest 更慢更轻），走路时叠一点步态小跳
    var bob = Math.sin(time * (restBlend > 0.5 ? 1.4 : 2.2)) *
      1.1 * scale * (1 - 0.4 * restBlend) * (1 - walkBlend);
    if (walkBlend > 0 && Number.isFinite(f.walkPhase)) {
      bob -= Math.abs(Math.sin(f.walkPhase)) * 1.5 * scale * walkBlend;
    }
    var restDrop = restBlend * petSize * 0.1; // 趴下时头变低，配饰跟着下沉
    var sway = Math.sin(time * 1.7) * 0.02 * (1 - walkBlend); // 极轻微摆动

    var bottomY = y - petSize * HEAD_OFFSET_RATIO + bob + restDrop;
    var topY = bottomY - SPRITE_ANCHOR_Y * size;

    ctx.save();
    ctx.translate(x, topY + size / 2);
    ctx.rotate(sway * flip);
    ctx.scale(flip, 1);
    ctx.drawImage(entry.img, -size / 2, -size / 2, size, size);
    ctx.restore();
    return true;
  }

  var api = {
    FESTIVALS: FESTIVALS,
    FESTIVAL_IDS: FESTIVAL_IDS,
    LUNAR_NEW_YEAR_DATES: LUNAR_NEW_YEAR_DATES,
    isFestivalId: isFestivalId,
    festivalForDate: festivalForDate,
    normalizeFestivalMode: normalizeFestivalMode,
    resolveFestival: resolveFestival,
    setFestivalSpriteBaseUrl: setFestivalSpriteBaseUrl,
    preloadFestivalSprites: preloadFestivalSprites,
    drawFestivalOverlay: drawFestivalOverlay
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.MeowFestival = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
