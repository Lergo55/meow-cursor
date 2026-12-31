// MeowCursor pet-pack market UI fragment (v2.4).
//
// Self-contained: this file does not modify app.js / index.html. The parent
// integrates it by (1) loading ../shared/market.js then ./market-ui.js,
// (2) adding a rail button + <section class="view-pane" id="viewMarket">
// with an empty container, and (3) calling:
//
//   const market = window.MeowMarketUI.mountMarket(container, {
//     lang: settings.language,               // 'zh' | 'en'
//     entries,                               // from MeowMarket.loadSources()
//     installedIds: MeowMarket.installedMarketIds(settings.customPets),
//     activePetMarketId,                     // optional, for the 使用中 state
//     onInstall: async (entry) => { ... },   // resolve+plan+execute+patch
//     onUse: (entry) => { ... },             // optional
//     onRefresh: async () => { ... }         // optional
//   });
//   market.update({ entries, installedIds, lang });  // after settings change
//
// Styling reuses the Studio design tokens from styles.css (--surface,
// --ink, --accent-grad, --radius-*, --shadow-sm ...); classes are mk-*
// prefixed. The CSS is injected once as <style id="meow-market-style">;
// MARKET_UI_CSS is also exported if the parent prefers styles.css.
// Entry data is untrusted (remote index): everything renders through
// textContent, never innerHTML, and colors are hex-checked before use.

const MARKET_UI_STRINGS = {
  zh: {
    title: '宠物包市场',
    searchPlaceholder: '搜索名称、作者或动物…',
    sortDownloads: '下载量',
    sortName: '名称',
    sortSize: '大小',
    all: '全部',
    sampleBadge: '示例',
    sampleNote: '示例数据：内置示例索引，作者与下载量为示意；接上社区索引（URL / 本地文件夹）后自动替换。',
    install: '安装',
    installing: '安装中…',
    installed: '已安装',
    use: '使用',
    inUse: '使用中',
    retry: '重试',
    installFailed: '安装失败',
    notInstallable: '暂不可安装',
    downloads: '次下载',
    refresh: '刷新',
    empty: '没有符合条件的宠物包',
    categories: { cats: '猫咪', dogs: '狗狗', spiders: '蜘蛛', small: '小宠', wild: '野生', custom: '自定义' }
  },
  en: {
    title: 'Pet Pack Market',
    searchPlaceholder: 'Search name, author or animal…',
    sortDownloads: 'Downloads',
    sortName: 'Name',
    sortSize: 'Size',
    all: 'All',
    sampleBadge: 'Sample',
    sampleNote: 'Sample data: built-in demo index; authors and download counts are illustrative until a community index (URL / local folder) is connected.',
    install: 'Install',
    installing: 'Installing…',
    installed: 'Installed',
    use: 'Use',
    inUse: 'In use',
    retry: 'Retry',
    installFailed: 'Install failed',
    notInstallable: 'Not installable',
    downloads: 'downloads',
    refresh: 'Refresh',
    empty: 'No pet packs match',
    categories: { cats: 'Cats', dogs: 'Dogs', spiders: 'Spiders', small: 'Small pets', wild: 'Wild', custom: 'Custom' }
  }
};

const MARKET_UI_CSS = `
.mk-root { display: flex; flex-direction: column; gap: 12px; }
.mk-toolbar { display: flex; align-items: center; gap: 8px; }
.mk-search {
  flex: 1; min-width: 0; padding: 8px 13px; border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--border, rgba(54,34,20,.085));
  background: rgba(255,255,255,.85); color: var(--ink, #241a15);
  font-size: 12.5px; font-weight: 600; outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.mk-search:focus { border-color: var(--accent, #ef7d3b); box-shadow: 0 0 0 3px var(--accent-ring, rgba(239,125,59,.28)); }
.mk-sort {
  padding: 8px 10px; border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--border, rgba(54,34,20,.085));
  background: rgba(255,255,255,.85); color: var(--ink-muted, #7c6d63);
  font-size: 12px; font-weight: 750; cursor: pointer; outline: none;
}
.mk-refresh {
  padding: 8px 13px; border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--border, rgba(54,34,20,.085));
  background: var(--surface, #fff); color: var(--ink, #241a15);
  font-size: 12px; font-weight: 800; cursor: pointer; transition: all .14s ease;
}
.mk-refresh:hover:not(:disabled) { background: var(--ink, #241a15); color: #fff; }
.mk-refresh:disabled { opacity: .55; cursor: default; }
.mk-cats { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.mk-cat {
  padding: 6px 12px; border-radius: var(--radius-pill, 999px);
  border: 1px solid var(--border, rgba(54,34,20,.085));
  background: rgba(255,255,255,.8); color: var(--ink-muted, #7c6d63);
  font-size: 12px; font-weight: 750; cursor: pointer; transition: all .15s ease;
}
.mk-cat:hover { background: #fff; color: var(--ink, #241a15); }
.mk-cat.active {
  background: var(--ink, #241a15); border-color: var(--ink, #241a15); color: #fff;
  box-shadow: 0 4px 12px rgba(36,26,21,.16);
}
.mk-cat-count { opacity: .65; font-weight: 650; margin-left: 4px; }
.mk-sample-note {
  font-size: 11.5px; font-weight: 650; line-height: 1.45;
  color: var(--accent-deep, #dc6321);
  background: var(--accent-soft, #fff0e4);
  border: 1px dashed rgba(220,102,42,.34);
  border-radius: var(--radius-md, 14px); padding: 9px 12px;
}
.mk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(186px, 1fr)); gap: 10px; }
.mk-card {
  position: relative; display: flex; flex-direction: column; gap: 7px;
  border: 1.5px solid var(--border, rgba(54,34,20,.085));
  background: var(--surface, #fff); border-radius: 16px; padding: 10px;
  box-shadow: var(--shadow-sm, 0 2px 8px rgba(56,32,16,.045));
  transition: transform .16s cubic-bezier(.34,1.56,.64,1), border-color .15s ease, box-shadow .15s ease;
}
.mk-card:hover { transform: translateY(-2px); border-color: rgba(239,125,59,.42); box-shadow: 0 8px 18px rgba(176,98,48,.1); }
.mk-preview {
  position: relative; height: 92px; border-radius: 12px; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: var(--surface-soft, #f7f1ea);
}
.mk-preview img { max-width: 88%; max-height: 88%; object-fit: contain; display: block; }
.mk-preview-emoji { font-size: 44px; line-height: 1; filter: drop-shadow(0 5px 8px rgba(56,32,16,.18)); }
.mk-preview-dots { position: absolute; left: 8px; bottom: 8px; display: flex; gap: 4px; }
.mk-dot { width: 13px; height: 13px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.9); box-shadow: 0 1px 4px rgba(0,0,0,.16); }
.mk-badge {
  position: absolute; top: 8px; right: 8px; padding: 2px 8px;
  border-radius: var(--radius-pill, 999px); font-size: 10px; font-weight: 850;
  color: var(--accent-deep, #dc6321); background: rgba(255,240,228,.94);
  border: 1px solid rgba(239,125,59,.3);
}
.mk-name { font-size: 13px; font-weight: 850; color: var(--ink, #241a15); line-height: 1.25; }
.mk-author { font-size: 11px; font-weight: 650; color: var(--ink-subtle, #a39488); }
.mk-desc {
  font-size: 11.5px; font-weight: 550; line-height: 1.45; color: var(--ink-muted, #7c6d63);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  min-height: 33px;
}
.mk-meta { display: flex; gap: 10px; font-size: 10.5px; font-weight: 700; color: var(--ink-subtle, #a39488); }
.mk-actions { display: flex; gap: 6px; margin-top: auto; }
.mk-install {
  flex: 1; padding: 7px 12px; border-radius: 10px; border: 1px solid transparent;
  background: var(--accent-grad, linear-gradient(135deg,#f79856,#ea6d2c));
  color: #fff; font-size: 12px; font-weight: 850; cursor: pointer;
  box-shadow: 0 4px 10px rgba(239,125,59,.24); transition: all .14s ease;
}
.mk-install:hover:not(:disabled) { filter: brightness(1.04); }
.mk-install:disabled { cursor: default; box-shadow: none; }
.mk-install.is-installing { opacity: .75; }
.mk-install.is-installed {
  background: var(--mint-soft, rgba(31,184,120,.14)); color: var(--mint, #1fb878);
  border-color: rgba(31,184,120,.35);
}
.mk-install.is-error { background: #fdecea; color: #c0392b; border-color: rgba(192,57,43,.35); }
.mk-install.is-disabled { background: var(--surface-soft, #f7f1ea); color: var(--ink-subtle, #a39488); }
.mk-use {
  padding: 7px 13px; border-radius: 10px;
  border: 1px solid var(--border, rgba(54,34,20,.085));
  background: var(--surface, #fff); color: var(--ink, #241a15);
  font-size: 12px; font-weight: 800; cursor: pointer; transition: all .14s ease;
}
.mk-use:hover:not(:disabled) { background: var(--ink, #241a15); color: #fff; }
.mk-use:disabled { opacity: .6; cursor: default; }
.mk-error { font-size: 11px; font-weight: 650; color: #c0392b; line-height: 1.4; word-break: break-word; }
.mk-empty {
  text-align: center; padding: 34px 12px; font-size: 12.5px; font-weight: 650;
  color: var(--ink-subtle, #a39488);
  border: 1.5px dashed var(--border-strong, rgba(54,34,20,.14));
  border-radius: var(--radius-md, 14px); background: rgba(255,255,255,.55);
}
.mk-spinner {
  display: inline-block; width: 11px; height: 11px; margin-right: 6px;
  border: 2px solid rgba(255,255,255,.45); border-top-color: #fff; border-radius: 50%;
  vertical-align: -1px; animation: mk-spin .7s linear infinite;
}
@keyframes mk-spin { to { transform: rotate(360deg); } }
`;

const ANIMAL_EMOJI = {
  shorthair: '🐈‍⬛', tabby: '🐱', calico: '🐱', siamese: '🐱',
  corgi: '🐶', shiba: '🐕', dalmatian: '🐶',
  jumping_spider: '🕷️', tarantula: '🕷️',
  hamster: '🐹', bunny: '🐰', duck: '🐥', hedgehog: '🦔',
  red_panda: '🦝', fox: '🦊', crab: '🦀', capybara: '🦫',
  panda: '🐼', tiger: '🐯', penguin: '🐧', frog: '🐸', owl: '🦉',
  cat: '🐱', dog: '🐶', spider: '🕷️', capybara_arch: '🦫'
};

function marketUiStrings(lang) {
  return MARKET_UI_STRINGS[lang] || MARKET_UI_STRINGS.en;
}

function safeColor(v, fallback) {
  return typeof v === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.trim()) ? v.trim() : fallback;
}

// Pure filtering/sorting (delegates to MeowMarket when loaded).
function filterEntries(entries, opts) {
  const options = opts || {};
  const market = typeof window !== 'undefined' ? window.MeowMarket : null;
  if (market && typeof market.searchEntries === 'function') {
    return market.searchEntries(entries, options);
  }
  const query = String(options.query || '').trim().toLowerCase();
  const category = options.category && options.category !== 'all' ? options.category : null;
  const out = (entries || []).filter((entry) => {
    if (category && entry.category !== category) return false;
    if (!query) return true;
    return [entry.nameEn, entry.nameZh, entry.author, entry.animalId, entry.descriptionEn, entry.descriptionZh]
      .join(' ').toLowerCase().includes(query);
  });
  if (options.sort === 'name') out.sort((a, b) => String(a.nameEn).localeCompare(String(b.nameEn)));
  else if (options.sort === 'size') out.sort((a, b) => (a.sizeBytes || 0) - (b.sizeBytes || 0));
  else out.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  return out;
}

// Pure button-state derivation, unit-testable without a DOM.
// Returns 'install' | 'installing' | 'installed' | 'error' | 'disabled'.
function installButtonState(entry, installedIds, pendingIds, errorIds) {
  if (!entry) return 'disabled';
  if (pendingIds && pendingIds.has(entry.id)) return 'installing';
  if (installedIds && installedIds.has(entry.id)) return 'installed';
  if (errorIds && errorIds.has(entry.id)) return 'error';
  if (entry.installable === false) return 'disabled';
  return 'install';
}

function formatBytesFallback(bytes) {
  const market = typeof window !== 'undefined' ? window.MeowMarket : null;
  if (market) return market.formatBytes(bytes);
  if (!Number.isFinite(bytes) || bytes == null) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDownloadsFallback(count, lang) {
  const market = typeof window !== 'undefined' ? window.MeowMarket : null;
  if (market) return market.formatDownloads(count, lang);
  if (!Number.isFinite(count) || count == null) return '—';
  if (lang === 'zh' && count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(count));
}

function mountMarket(container, options) {
  if (!container || typeof document === 'undefined') {
    throw new Error('mountMarket needs a DOM container');
  }
  const opts = options || {};
  let lang = opts.lang === 'zh' ? 'zh' : 'en';
  let entries = Array.isArray(opts.entries) ? opts.entries : [];
  let installedIds = new Set(opts.installedIds || []);
  let activePetMarketId = opts.activePetMarketId || null;
  let query = '';
  let category = 'all';
  let sort = 'downloads';
  const pendingIds = new Set();
  const errors = new Map(); // entryId -> message

  if (!document.getElementById('meow-market-style')) {
    const style = document.createElement('style');
    style.id = 'meow-market-style';
    style.textContent = MARKET_UI_CSS;
    document.head.appendChild(style);
  }

  const root = document.createElement('div');
  root.className = 'mk-root';
  container.textContent = '';
  container.appendChild(root);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  async function handleInstall(entry) {
    if (pendingIds.has(entry.id) || installedIds.has(entry.id)) return;
    if (typeof opts.onInstall !== 'function') return;
    pendingIds.add(entry.id);
    errors.delete(entry.id);
    render();
    try {
      await opts.onInstall(entry);
      installedIds.add(entry.id);
    } catch (err) {
      errors.set(entry.id, String((err && err.message) || err));
    } finally {
      pendingIds.delete(entry.id);
      render();
    }
  }

  function renderCard(entry) {
    const s = marketUiStrings(lang);
    const card = el('article', 'mk-card');

    const colors = entry.previewColors || {};
    const primary = safeColor(colors.primary, '#ef7d3b');
    const secondary = safeColor(colors.secondary, '#fff0e4');
    const eyeRing = safeColor(colors.eyeRing, '#241a15');

    const preview = el('div', 'mk-preview');
    preview.style.background = `radial-gradient(circle at 50% 38%, ${secondary} 0%, ${primary}33 72%, ${primary}55 100%)`;
    if (entry.previewImageUrl) {
      const img = document.createElement('img');
      img.alt = lang === 'zh' ? entry.nameZh : entry.nameEn;
      img.loading = 'lazy';
      // CSP img-src 'self' data: allows data: previews; remote https
      // previews need a CSP extension or main-process proxy (see report).
      img.src = entry.previewImageUrl;
      img.addEventListener('error', () => {
        img.remove();
        preview.appendChild(el('span', 'mk-preview-emoji', ANIMAL_EMOJI[entry.animalId] || ANIMAL_EMOJI[entry.archetype] || '🐾'));
      });
      preview.appendChild(img);
    } else {
      preview.appendChild(el('span', 'mk-preview-emoji', ANIMAL_EMOJI[entry.animalId] || ANIMAL_EMOJI[entry.archetype] || '🐾'));
    }
    const dots = el('span', 'mk-preview-dots');
    [primary, secondary, eyeRing].forEach((c) => {
      const dot = el('span', 'mk-dot');
      dot.style.background = c;
      dots.appendChild(dot);
    });
    preview.appendChild(dots);
    if (entry.sample) preview.appendChild(el('span', 'mk-badge', s.sampleBadge));
    card.appendChild(preview);

    card.appendChild(el('div', 'mk-name', lang === 'zh' ? entry.nameZh || entry.nameEn : entry.nameEn || entry.nameZh));
    card.appendChild(el('div', 'mk-author', entry.author || ''));
    card.appendChild(el('p', 'mk-desc', lang === 'zh' ? entry.descriptionZh || entry.descriptionEn || '' : entry.descriptionEn || entry.descriptionZh || ''));

    const meta = el('div', 'mk-meta');
    meta.appendChild(el('span', null, `⬇ ${formatDownloadsFallback(entry.downloads, lang)} ${s.downloads}`));
    meta.appendChild(el('span', null, formatBytesFallback(entry.sizeBytes)));
    if (entry.version) meta.appendChild(el('span', null, `v${entry.version}`));
    card.appendChild(meta);

    const state = installButtonState(entry, installedIds, pendingIds, new Set(errors.keys()));
    const actions = el('div', 'mk-actions');
    const installBtn = el('button', 'mk-install');
    installBtn.type = 'button';
    if (state === 'installing') {
      installBtn.classList.add('is-installing');
      installBtn.disabled = true;
      installBtn.appendChild(el('span', 'mk-spinner'));
      installBtn.appendChild(document.createTextNode(s.installing));
    } else if (state === 'installed') {
      installBtn.classList.add('is-installed');
      installBtn.disabled = true;
      installBtn.textContent = `✓ ${s.installed}`;
    } else if (state === 'error') {
      installBtn.classList.add('is-error');
      installBtn.textContent = s.retry;
      installBtn.addEventListener('click', () => handleInstall(entry));
    } else if (state === 'disabled') {
      installBtn.classList.add('is-disabled');
      installBtn.disabled = true;
      installBtn.textContent = s.notInstallable;
    } else {
      installBtn.textContent = s.install;
      installBtn.addEventListener('click', () => handleInstall(entry));
    }
    actions.appendChild(installBtn);

    if (state === 'installed' && typeof opts.onUse === 'function') {
      const useBtn = el('button', 'mk-use', activePetMarketId === entry.id ? s.inUse : s.use);
      useBtn.type = 'button';
      useBtn.disabled = activePetMarketId === entry.id;
      useBtn.addEventListener('click', async () => {
        try { await opts.onUse(entry); activePetMarketId = entry.id; } catch (_) { /* parent reports */ }
        render();
      });
      actions.appendChild(useBtn);
    }
    card.appendChild(actions);

    if (errors.has(entry.id)) {
      card.appendChild(el('div', 'mk-error', `${s.installFailed}：${errors.get(entry.id)}`));
    }
    return card;
  }

  function render() {
    const s = marketUiStrings(lang);
    root.textContent = '';

    const toolbar = el('div', 'mk-toolbar');
    const search = document.createElement('input');
    search.className = 'mk-search';
    search.type = 'search';
    search.placeholder = s.searchPlaceholder;
    search.value = query;
    search.setAttribute('aria-label', s.searchPlaceholder);
    search.addEventListener('input', () => {
      query = search.value;
      const pos = search.selectionStart;
      render();
      const next = root.querySelector('.mk-search');
      if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
    });
    toolbar.appendChild(search);

    const sortSelect = document.createElement('select');
    sortSelect.className = 'mk-sort';
    [['downloads', s.sortDownloads], ['name', s.sortName], ['size', s.sortSize]].forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      option.selected = sort === value;
      sortSelect.appendChild(option);
    });
    sortSelect.addEventListener('change', () => { sort = sortSelect.value; render(); });
    toolbar.appendChild(sortSelect);

    if (typeof opts.onRefresh === 'function') {
      const refreshBtn = el('button', 'mk-refresh', s.refresh);
      refreshBtn.type = 'button';
      refreshBtn.addEventListener('click', async () => {
        refreshBtn.disabled = true;
        try { await opts.onRefresh(); } finally { render(); }
      });
      toolbar.appendChild(refreshBtn);
    }
    root.appendChild(toolbar);

    const cats = el('div', 'mk-cats');
    const present = ['all'].concat(Object.keys(s.categories).filter((id) => entries.some((e) => e.category === id)));
    present.forEach((id) => {
      const count = id === 'all' ? entries.length : entries.filter((e) => e.category === id).length;
      const btn = el('button', 'mk-cat' + (category === id ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', category === id ? 'true' : 'false');
      btn.appendChild(document.createTextNode(id === 'all' ? s.all : s.categories[id]));
      btn.appendChild(el('span', 'mk-cat-count', String(count)));
      btn.addEventListener('click', () => { category = id; render(); });
      cats.appendChild(btn);
    });
    root.appendChild(cats);

    if (entries.some((e) => e.sample)) {
      root.appendChild(el('p', 'mk-sample-note', s.sampleNote));
    }

    const visible = filterEntries(entries, { query, category, sort });
    if (!visible.length) {
      root.appendChild(el('div', 'mk-empty', s.empty));
      return;
    }
    const grid = el('div', 'mk-grid');
    visible.forEach((entry) => grid.appendChild(renderCard(entry)));
    root.appendChild(grid);
  }

  render();

  return {
    update(next) {
      if (!next) return;
      if (Array.isArray(next.entries)) entries = next.entries;
      if (next.installedIds) installedIds = new Set(next.installedIds);
      if (next.lang) lang = next.lang === 'zh' ? 'zh' : 'en';
      if ('activePetMarketId' in next) activePetMarketId = next.activePetMarketId;
      render();
    },
    destroy() {
      root.remove();
    }
  };
}

const MeowMarketUI = {
  MARKET_UI_CSS,
  MARKET_UI_STRINGS,
  marketUiStrings,
  filterEntries,
  installButtonState,
  mountMarket
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MeowMarketUI;
} else if (typeof window !== 'undefined') {
  window.MeowMarketUI = MeowMarketUI;
}
