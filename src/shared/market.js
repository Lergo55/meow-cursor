// MeowCursor pet-pack market: index data, index sources, .catcursor
// validation and install planning. Pure logic only — no DOM, no Electron,
// no direct fs/network access. Every side effect goes through an injected
// `io` / `fetchImpl`, so the same module runs in the settings renderer
// (window.MeowMarket), the main process and plain Node tests.
//
// Format facts this module is built on (v2.3.1):
// - A .catcursor pack is plain JSON, format "meow-cursor-pet-v1"
//   (see handleImportedFile / exportCurrentPet in src/settings/app.js).
//   It carries name/archetype/pattern/voice/pointerTheme/colors and at
//   most ONE embedded image (imageDataUrl). There is no multi-frame
//   sprite support in v1; a `sprites` field is reported as a warning.
// - Installed custom pets live in settings.customPets (persisted to
//   userData/settings.json by the main process). There is no on-disk
//   user pet directory yet, so install plans include an optional file
//   copy (`pets/<id>.catcursor` under userData) for the parent/main
//   process to write if it wants one; the settings patch is the part
//   that actually makes the pet appear.

const MARKET_INDEX_FORMAT = 'meow-market-index-v1';
const CATCURSOR_FORMAT = 'meow-cursor-pet-v1';

// Mirrors src/shared/pets.js categories and archetypes, config.js voices
// and pointer themes. Duplicated (not imported) so this file has no load
// order dependency in the renderer.
const MARKET_CATEGORIES = [
  { id: 'cats', labelEn: 'Cats', labelZh: '猫咪' },
  { id: 'dogs', labelEn: 'Dogs', labelZh: '狗狗' },
  { id: 'spiders', labelEn: 'Spiders', labelZh: '蜘蛛' },
  { id: 'small', labelEn: 'Small pets', labelZh: '小宠' },
  { id: 'wild', labelEn: 'Wild', labelZh: '野生' },
  { id: 'custom', labelEn: 'Custom', labelZh: '自定义' }
];
const KNOWN_ARCHETYPES = ['cat', 'dog', 'spider', 'hamster', 'bunny', 'duck', 'red_panda', 'fox', 'crab', 'capybara'];
const KNOWN_VOICES = ['cat', 'cat_high', 'dog', 'spider', 'squeak', 'duck', 'crab'];
const KNOWN_POINTER_THEMES = [
  'yarn', 'fish', 'bell', 'bone', 'fly', 'web', 'seed', 'carrot', 'droplet',
  'bamboo', 'berry', 'shell', 'yuzu', 'moon_bell', 'fish_treat', 'gold_coin',
  'sapphire', 'heart_bread', 'red_scarf', 'magnifier', 'swim_ring',
  'maple_leaf', 'pearl', 'onsen_towel', 'apple', 'bamboo_shoot', 'meat',
  'snowball', 'lotus_leaf', 'star'
];

const MARKET_LIMITS = {
  maxPackageBytes: 8 * 1024 * 1024, // whole .catcursor text
  maxImageBytes: 6 * 1024 * 1024, // decoded imageDataUrl payload
  maxIndexBytes: 2 * 1024 * 1024, // remote/local index JSON text
  maxNameLength: 80,
  maxDescriptionLength: 300
};

// ---------------------------------------------------------------------------
// Bundled sample index. EVERY entry is sample data (sample: true): names,
// authors and download counts are illustrative, not a real community feed.
// Two entries point at real, importable packs in market-samples/ (built
// from the bundled clay sprites); the rest are color-variant packs whose
// packageData installs for real as a recolored pet, like presets/
// matcha-cat.catcursor. Replace/extend via remoteSource()/localFolderSource().
// ---------------------------------------------------------------------------

function sampleColorPack(fields) {
  // Color-variant sample: packageData is a real v1 payload (no image), so
  // installing it produces a working recolored custom pet.
  const entry = Object.assign({ sample: true, downloadUrl: null, localPath: null, previewImageUrl: null }, fields);
  entry.packageData = {
    format: CATCURSOR_FORMAT,
    nameEn: entry.nameEn,
    nameZh: entry.nameZh,
    archetype: entry.archetype,
    pattern: entry.pattern || 'solid',
    voice: entry.voice || 'cat',
    pointerTheme: entry.pointerTheme || 'yarn',
    petId: entry.animalId || null,
    primaryColor: entry.previewColors.primary,
    secondaryColor: entry.previewColors.secondary,
    eyeRingColor: entry.previewColors.eyeRing,
    shading: true,
    outlineEnabled: true,
    author: entry.author,
    version: entry.version,
    sample: true
  };
  entry.sizeBytes = JSON.stringify(entry.packageData, null, 2).length;
  return entry;
}

const SAMPLE_INDEX = {
  format: MARKET_INDEX_FORMAT,
  name: 'MeowCursor Sample Index',
  sample: true,
  entries: [
    {
      id: 'onsen-capybara',
      nameEn: 'Onsen Capybara',
      nameZh: '温泉水豚',
      author: 'MeowCursor Sample',
      animalId: 'capybara',
      archetype: 'capybara',
      category: 'wild',
      descriptionEn: 'Sample pack with a real clay sprite, bundled in market-samples/.',
      descriptionZh: '示例包，带真实软陶精灵图，文件在 market-samples/ 里。',
      sizeBytes: 85686, // exact size of market-samples/onsen-capybara.catcursor
      downloads: 1280,
      version: '1.0.0',
      updatedAt: '2026-12-31',
      previewColors: { primary: '#b67d4c', secondary: '#6d472b', eyeRing: '#f48c20' },
      previewImageUrl: null,
      downloadUrl: null,
      localPath: 'market-samples/onsen-capybara.catcursor',
      tags: ['capybara', 'onsen', 'sprite'],
      license: 'MIT',
      sample: true
    },
    {
      id: 'cocoa-bunny',
      nameEn: 'Cocoa Bunny',
      nameZh: '可可垂耳兔',
      author: 'MeowCursor Sample',
      animalId: 'bunny',
      archetype: 'bunny',
      category: 'small',
      descriptionEn: 'Sample pack with a real clay sprite, bundled in market-samples/.',
      descriptionZh: '示例包，带真实软陶精灵图，文件在 market-samples/ 里。',
      sizeBytes: 96104, // exact size of market-samples/cocoa-bunny.catcursor
      downloads: 964,
      version: '1.0.0',
      updatedAt: '2026-12-31',
      previewColors: { primary: '#c78c5d', secondary: '#f2c8bc', eyeRing: '#2e1d14' },
      previewImageUrl: null,
      downloadUrl: null,
      localPath: 'market-samples/cocoa-bunny.catcursor',
      tags: ['bunny', 'cocoa', 'sprite'],
      license: 'MIT',
      sample: true
    },
    sampleColorPack({
      id: 'matcha-tabby',
      nameEn: 'Matcha Tabby',
      nameZh: '抹茶虎斑',
      author: 'Sample Author A',
      animalId: 'tabby', archetype: 'cat', pattern: 'tabby', voice: 'cat', pointerTheme: 'fish_treat',
      category: 'cats',
      descriptionEn: 'Sample color-variant pack: a green-tea tabby recolor.',
      descriptionZh: '示例配色包：抹茶绿虎斑换色。',
      downloads: 3421, version: '1.2.0', updatedAt: null,
      previewColors: { primary: '#8cb87c', secondary: '#537a47', eyeRing: '#f7dc6f' },
      tags: ['cat', 'matcha', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'sakura-calico',
      nameEn: 'Sakura Calico',
      nameZh: '樱花三花',
      author: 'Sample Author B',
      animalId: 'calico', archetype: 'cat', pattern: 'calico', voice: 'cat', pointerTheme: 'gold_coin',
      category: 'cats',
      descriptionEn: 'Sample color-variant pack: soft pink calico.',
      descriptionZh: '示例配色包：柔粉樱花三花。',
      downloads: 2874, version: '1.0.1', updatedAt: null,
      previewColors: { primary: '#fdf3f0', secondary: '#f2a7bb', eyeRing: '#7fb069' },
      tags: ['cat', 'sakura', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'bread-corgi',
      nameEn: 'Bread Corgi',
      nameZh: '面包柯基',
      author: 'Sample Author C',
      animalId: 'corgi', archetype: 'dog', pattern: 'corgi', voice: 'dog', pointerTheme: 'heart_bread',
      category: 'dogs',
      descriptionEn: 'Sample color-variant pack: toasted-bread corgi.',
      descriptionZh: '示例配色包：烤面包色柯基。',
      downloads: 5102, version: '2.0.0', updatedAt: null,
      previewColors: { primary: '#d99a4e', secondary: '#fff6e8', eyeRing: '#5b3a1e' },
      tags: ['dog', 'corgi', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'indigo-shiba',
      nameEn: 'Indigo Shiba',
      nameZh: '靛蓝柴犬',
      author: 'Sample Author A',
      animalId: 'shiba', archetype: 'dog', pattern: 'shiba', voice: 'dog', pointerTheme: 'red_scarf',
      category: 'dogs',
      descriptionEn: 'Sample color-variant pack: indigo-dyed shiba.',
      descriptionZh: '示例配色包：靛蓝染柴犬。',
      downloads: 1733, version: '1.0.0', updatedAt: null,
      previewColors: { primary: '#3b4a7a', secondary: '#e8ecf7', eyeRing: '#e5a454' },
      tags: ['dog', 'shiba', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'peacock-jumping-spider',
      nameEn: 'Peacock Jumping Spider',
      nameZh: '孔雀跳蛛',
      author: 'Sample Author D',
      animalId: 'jumping_spider', archetype: 'spider', pattern: 'jumping', voice: 'spider', pointerTheme: 'magnifier',
      category: 'spiders',
      descriptionEn: 'Sample color-variant pack: iridescent peacock greens.',
      descriptionZh: '示例配色包：孔雀绿跳蛛。',
      downloads: 642, version: '0.9.0', updatedAt: null,
      previewColors: { primary: '#1d3a4a', secondary: '#2fd4a7', eyeRing: '#ffe08a' },
      tags: ['spider', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'pudding-hamster',
      nameEn: 'Pudding Hamster',
      nameZh: '布丁仓鼠',
      author: 'Sample Author B',
      animalId: 'hamster', archetype: 'hamster', pattern: 'golden', voice: 'squeak', pointerTheme: 'seed',
      category: 'small',
      descriptionEn: 'Sample color-variant pack: caramel-pudding hamster.',
      descriptionZh: '示例配色包：焦糖布丁仓鼠。',
      downloads: 2210, version: '1.1.0', updatedAt: null,
      previewColors: { primary: '#f2c14e', secondary: '#fff8ea', eyeRing: '#8a5a1e' },
      tags: ['hamster', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'arctic-fox',
      nameEn: 'Arctic Fox',
      nameZh: '北极狐',
      author: 'Sample Author C',
      animalId: 'fox', archetype: 'fox', pattern: 'fox', voice: 'dog', pointerTheme: 'maple_leaf',
      category: 'wild',
      descriptionEn: 'Sample color-variant pack: snow-white arctic fox.',
      descriptionZh: '示例配色包：雪白北极狐。',
      downloads: 3987, version: '1.3.2', updatedAt: null,
      previewColors: { primary: '#f4f6fa', secondary: '#dbe5f4', eyeRing: '#4da6e8' },
      tags: ['fox', 'color'], license: 'MIT'
    }),
    sampleColorPack({
      id: 'dusk-penguin',
      nameEn: 'Dusk Penguin',
      nameZh: '暮色企鹅',
      author: 'Sample Author D',
      animalId: 'penguin', archetype: 'duck', pattern: 'penguin', voice: 'duck', pointerTheme: 'snowball',
      category: 'wild',
      descriptionEn: 'Sample color-variant pack: purple-dusk penguin.',
      descriptionZh: '示例配色包：暮紫企鹅。',
      downloads: 1189, version: '1.0.0', updatedAt: null,
      previewColors: { primary: '#4a3a6b', secondary: '#f3eefc', eyeRing: '#f2a03d' },
      tags: ['penguin', 'color'], license: 'MIT'
    })
  ]
};

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function cleanString(v, maxLength) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  return maxLength ? s.slice(0, maxLength) : s;
}

function cleanColor(v, fallback) {
  return typeof v === 'string' && HEX_COLOR_RE.test(v.trim()) ? v.trim().toLowerCase() : fallback;
}

function slugifyId(raw, fallback) {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return SLUG_RE.test(s) ? s : fallback || '';
}

function byteLength(text) {
  // UTF-8 byte length without depending on Buffer/TextEncoder availability.
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; }
    else bytes += 3;
  }
  return bytes;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes == null) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDownloads(count, lang) {
  if (!Number.isFinite(count) || count == null) return '—';
  if (lang === 'zh' && count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(count));
}

function joinPath(dir, name) {
  if (!dir) return name;
  const sep = dir.includes('\\') && !dir.includes('/') ? '\\' : '/';
  return dir.replace(/[\\/]+$/, '') + sep + name;
}

function isSafeRelativePath(p) {
  if (typeof p !== 'string' || !p) return false;
  if (/^[a-zA-Z]:[\\/]/.test(p) || p.startsWith('/') || p.startsWith('\\')) return false;
  return !p.split(/[\\/]/).some((seg) => seg === '..');
}

// https everywhere; plain http only for loopback (local dev index server).
function isAllowedRemoteUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:') return true;
    if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]')) return true;
    return false;
  } catch (_) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Index entry / index normalization. Remote and local indexes are untrusted
// input: unknown fields are dropped, strings are length-capped, URLs and
// paths are checked. Nothing here is ever rendered as HTML by market-ui.js.
// ---------------------------------------------------------------------------

function normalizeEntry(raw, opts) {
  const options = opts || {};
  const errors = [];
  if (!isPlainObject(raw)) return { entry: null, errors: ['entry is not an object'] };

  const nameEn = cleanString(raw.nameEn || raw.name, MARKET_LIMITS.maxNameLength);
  const nameZh = cleanString(raw.nameZh || raw.name, MARKET_LIMITS.maxNameLength);
  const id = slugifyId(raw.id || nameEn || nameZh);
  if (!id) errors.push('missing or invalid id');
  if (!nameEn && !nameZh) errors.push('missing name');
  if (errors.length) return { entry: null, errors };

  const colors = isPlainObject(raw.previewColors) ? raw.previewColors : {};
  const categoryIds = MARKET_CATEGORIES.map((c) => c.id);
  const downloadUrl = raw.downloadUrl ? String(raw.downloadUrl) : null;
  const previewImageUrl = raw.previewImageUrl ? String(raw.previewImageUrl) : null;
  const localPath = raw.localPath ? String(raw.localPath) : null;

  const entry = {
    id,
    nameEn: nameEn || nameZh,
    nameZh: nameZh || nameEn,
    author: cleanString(raw.author, 60) || 'Unknown',
    animalId: cleanString(raw.animalId, 40) || null,
    archetype: KNOWN_ARCHETYPES.includes(raw.archetype) ? raw.archetype : 'cat',
    category: categoryIds.includes(raw.category) ? raw.category : 'custom',
    descriptionEn: cleanString(raw.descriptionEn || raw.description, MARKET_LIMITS.maxDescriptionLength),
    descriptionZh: cleanString(raw.descriptionZh || raw.description, MARKET_LIMITS.maxDescriptionLength),
    sizeBytes: Number.isFinite(raw.sizeBytes) && raw.sizeBytes >= 0 ? Math.round(raw.sizeBytes) : null,
    downloads: Number.isFinite(raw.downloads) && raw.downloads >= 0 ? Math.round(raw.downloads) : null,
    version: cleanString(raw.version, 24) || '1.0.0',
    updatedAt: cleanString(raw.updatedAt, 32) || null,
    previewColors: {
      primary: cleanColor(colors.primary, '#ef7d3b'),
      secondary: cleanColor(colors.secondary, '#fff0e4'),
      eyeRing: cleanColor(colors.eyeRing, '#241a15')
    },
    // Remote preview images / downloads must be https (loopback http ok).
    // Note: the settings window CSP (img-src 'self' data:) blocks remote
    // previews until the parent extends it or proxies via the main process.
    previewImageUrl: previewImageUrl && (isAllowedRemoteUrl(previewImageUrl) || previewImageUrl.startsWith('data:image/'))
      ? previewImageUrl : null,
    downloadUrl: downloadUrl && isAllowedRemoteUrl(downloadUrl) ? downloadUrl : null,
    localPath: localPath && isSafeRelativePath(localPath) ? localPath : null,
    packageData: isPlainObject(raw.packageData) ? raw.packageData : null,
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => cleanString(t, 24)).filter(Boolean).slice(0, 8) : [],
    license: cleanString(raw.license, 40) || null,
    sample: raw.sample === true || options.sample === true,
    source: options.source || null
  };
  if (entry.sizeBytes == null && entry.packageData) {
    entry.sizeBytes = byteLength(JSON.stringify(entry.packageData));
  }
  entry.installable = !!(entry.packageData || entry.downloadUrl || entry.localPath);
  return { entry, errors: [] };
}

function normalizeIndex(raw, opts) {
  const options = opts || {};
  const warnings = [];
  let list = null;
  let name = null;
  let sample = options.sample === true;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (isPlainObject(raw) && Array.isArray(raw.entries)) {
    list = raw.entries;
    name = cleanString(raw.name, 80) || null;
    sample = sample || raw.sample === true;
    if (raw.format && raw.format !== MARKET_INDEX_FORMAT) {
      warnings.push(`unknown index format "${String(raw.format).slice(0, 40)}", reading entries anyway`);
    }
  }
  if (!list) {
    return { ok: false, name, sample, entries: [], rejected: [], warnings, error: 'index has no entries array' };
  }
  const entries = [];
  const rejected = [];
  const seen = new Set();
  list.forEach((rawEntry, index) => {
    const { entry, errors } = normalizeEntry(rawEntry, { source: options.source, sample });
    if (!entry) { rejected.push({ index, errors }); return; }
    if (seen.has(entry.id)) { rejected.push({ index, errors: [`duplicate id "${entry.id}"`] }); return; }
    seen.add(entry.id);
    entries.push(entry);
  });
  return { ok: true, name, sample, entries, rejected, warnings, error: null };
}

// Merge normalized entry lists; earlier lists win on duplicate id, so pass
// sources in priority order (e.g. local folder before remote before sample).
function mergeEntries(entryLists) {
  const byId = new Map();
  for (const list of entryLists || []) {
    for (const entry of list || []) {
      if (entry && entry.id && !byId.has(entry.id)) byId.set(entry.id, entry);
    }
  }
  return Array.from(byId.values());
}

function searchEntries(entries, opts) {
  const options = opts || {};
  const query = cleanString(options.query, 80).toLowerCase();
  const category = options.category && options.category !== 'all' ? options.category : null;
  let out = (entries || []).filter((entry) => {
    if (category && entry.category !== category) return false;
    if (!query) return true;
    const haystack = [
      entry.nameEn, entry.nameZh, entry.author, entry.animalId,
      entry.descriptionEn, entry.descriptionZh, (entry.tags || []).join(' ')
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });
  const sort = options.sort || 'downloads';
  out = out.slice();
  if (sort === 'name') out.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  else if (sort === 'size') out.sort((a, b) => (a.sizeBytes || 0) - (b.sizeBytes || 0));
  else if (sort === 'updated') out.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  else out.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  return out;
}

// ---------------------------------------------------------------------------
// Index sources. A source is { kind, label, load(): Promise<normalizeIndex
// result> }. loadSources() runs them in priority order and merges.
// ---------------------------------------------------------------------------

function sampleSource() {
  return {
    kind: 'sample',
    label: SAMPLE_INDEX.name,
    load: async () => normalizeIndex(SAMPLE_INDEX, { source: 'sample' })
  };
}

// Fetch a JSON index from a URL. fetchImpl is injectable for tests; in the
// renderer the default fetch is blocked by CSP connect-src 'self', so the
// parent should run this in the main process (or extend the CSP) and hand
// the entries to the UI over IPC.
function remoteSource(url, opts) {
  const options = opts || {};
  return {
    kind: 'remote',
    label: String(url),
    load: async () => {
      if (!isAllowedRemoteUrl(url)) {
        throw Object.assign(new Error(`Refusing non-https index URL: ${url}`), { code: 'insecure-url' });
      }
      const fetchImpl = options.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
      if (!fetchImpl) throw Object.assign(new Error('No fetch implementation available'), { code: 'no-fetch' });
      const res = await fetchImpl(url, { headers: { accept: 'application/json' } });
      if (!res || res.ok === false) {
        throw Object.assign(new Error(`Index request failed: HTTP ${res ? res.status : '?'}`), { code: 'http-error', status: res && res.status });
      }
      const text = await res.text();
      if (byteLength(text) > MARKET_LIMITS.maxIndexBytes) {
        throw Object.assign(new Error('Index file too large'), { code: 'index-too-large' });
      }
      let parsed;
      try { parsed = JSON.parse(text); } catch (_) {
        throw Object.assign(new Error('Index is not valid JSON'), { code: 'invalid-json' });
      }
      return normalizeIndex(parsed, { source: 'remote' });
    }
  };
}

// Scan a local folder of .catcursor packs. io is injected:
//   io.readdir(dir) -> Promise<string[]>   file names
//   io.readFile(path) -> Promise<string>   utf8 text
//   io.stat(path) -> Promise<{size}>       optional
// If the folder contains market-index.json / index.json it is used as the
// index (entry localPath values resolve relative to the folder); otherwise
// each .catcursor file becomes an entry synthesized from its own header.
function localFolderSource(dir, io, opts) {
  const options = opts || {};
  return {
    kind: 'local',
    label: String(dir),
    load: async () => {
      if (!io || typeof io.readdir !== 'function' || typeof io.readFile !== 'function') {
        throw Object.assign(new Error('localFolderSource needs io.readdir and io.readFile'), { code: 'no-io' });
      }
      const names = await io.readdir(dir);
      const indexName = names.find((n) => n === 'market-index.json') || names.find((n) => n === 'index.json');
      if (indexName && !options.ignoreIndexFile) {
        const text = await io.readFile(joinPath(dir, indexName));
        if (byteLength(text) > MARKET_LIMITS.maxIndexBytes) {
          throw Object.assign(new Error('Index file too large'), { code: 'index-too-large' });
        }
        const result = normalizeIndex(JSON.parse(text), { source: 'local' });
        result.entries.forEach((entry) => {
          if (entry.localPath) entry.localPath = joinPath(dir, entry.localPath);
        });
        return result;
      }
      const entries = [];
      const rejected = [];
      for (const name of names.filter((n) => /\.catcursor$/i.test(n)).sort()) {
        const filePath = joinPath(dir, name);
        try {
          const text = await io.readFile(filePath);
          const check = validateCatcursor(text, { fallbackName: name.replace(/\.catcursor$/i, '') });
          if (!check.ok) { rejected.push({ index: name, errors: check.errors.map((e) => e.code) }); continue; }
          const d = check.data;
          let size = byteLength(text);
          if (typeof io.stat === 'function') {
            try { const st = await io.stat(filePath); if (st && Number.isFinite(st.size)) size = st.size; } catch (_) {}
          }
          const { entry, errors } = normalizeEntry({
            id: slugifyId(d.petId ? `${d.petId}-${name}` : name, slugifyId(name)),
            nameEn: d.nameEn, nameZh: d.nameZh,
            author: d.author || 'Local',
            animalId: d.petId || null,
            archetype: d.archetype,
            category: 'custom',
            descriptionEn: d.descriptionEn || '', descriptionZh: d.descriptionZh || '',
            sizeBytes: size, downloads: null,
            version: d.version || '1.0.0',
            previewColors: { primary: d.primaryColor, secondary: d.secondaryColor, eyeRing: d.eyeRingColor },
            previewImageUrl: d.imageDataUrl || null,
            localPath: filePath,
            sample: d.sample === true
          }, { source: 'local' });
          if (entry) entries.push(entry);
          else rejected.push({ index: name, errors });
        } catch (err) {
          rejected.push({ index: name, errors: [String(err && err.message || err)] });
        }
      }
      return { ok: true, name: String(dir), sample: false, entries, rejected, warnings: [], error: null };
    }
  };
}

// Node fs adapter for the main process / tests. Returns null where require
// is unavailable (settings renderer with contextIsolation).
function createNodeIo() {
  try {
    if (typeof require === 'undefined') return null;
    const fsp = require('fs/promises');
    const path = require('path');
    return {
      readdir: (dir) => fsp.readdir(dir),
      readFile: (p) => fsp.readFile(p, 'utf8'),
      stat: async (p) => { const st = await fsp.stat(p); return { size: st.size }; },
      writeFile: async (p, contents) => {
        await fsp.mkdir(path.dirname(p), { recursive: true });
        await fsp.writeFile(p, contents, 'utf8');
      },
      deleteFile: (p) => fsp.unlink(p).catch(() => {})
    };
  } catch (_) {
    return null;
  }
}

async function loadSources(sources) {
  const perSource = [];
  const lists = [];
  for (const source of sources || []) {
    try {
      const result = await source.load();
      perSource.push({ kind: source.kind, label: source.label, ok: result.ok, count: result.entries.length, rejected: result.rejected, error: result.error });
      if (result.ok) lists.push(result.entries);
    } catch (err) {
      perSource.push({ kind: source.kind, label: source.label, ok: false, count: 0, rejected: [], error: String(err && err.message || err), code: err && err.code });
    }
  }
  return { entries: mergeEntries(lists), perSource };
}

// ---------------------------------------------------------------------------
// .catcursor validation. Stricter than the current importer (which accepts
// any JSON and trusts imageDataUrl blindly): market packages come from
// other people, so format, colors, image mime/size and string lengths are
// checked. Defaults mirror handleImportedFile in src/settings/app.js.
// ---------------------------------------------------------------------------

const IMAGE_DATA_URL_RE = /^data:image\/(png|webp|gif|jpeg);base64,([A-Za-z0-9+/=]+)$/;
const KNOWN_PACKAGE_FIELDS = new Set([
  'format', 'name', 'nameEn', 'nameZh', 'archetype', 'pattern', 'voice',
  'pointerTheme', 'petId', 'primaryColor', 'secondaryColor', 'eyeRingColor',
  'shading', 'outlineEnabled', 'imageDataUrl',
  'author', 'version', 'descriptionEn', 'descriptionZh', 'sample'
]);

function validateCatcursor(input, opts) {
  const options = opts || {};
  const errors = [];
  const warnings = [];
  let data = input;

  if (typeof input === 'string') {
    if (byteLength(input) > (options.maxBytes || MARKET_LIMITS.maxPackageBytes)) {
      return { ok: false, errors: [{ code: 'package-too-large', message: 'Package exceeds size limit' }], warnings, data: null };
    }
    try { data = JSON.parse(input); } catch (_) {
      return { ok: false, errors: [{ code: 'invalid-json', message: 'Package is not valid JSON' }], warnings, data: null };
    }
  }
  if (!isPlainObject(data)) {
    return { ok: false, errors: [{ code: 'not-an-object', message: 'Package must be a JSON object' }], warnings, data: null };
  }
  if (data.format != null && data.format !== CATCURSOR_FORMAT) {
    errors.push({ code: 'unsupported-format', message: `Unsupported format "${String(data.format).slice(0, 40)}"` });
  } else if (data.format == null) {
    warnings.push({ code: 'missing-format', message: 'No format field; assuming meow-cursor-pet-v1' });
  }
  if (data.sprites != null) {
    warnings.push({ code: 'sprites-unsupported-v1', message: 'Multi-frame sprites are not supported by the v1 format/renderer and will be ignored' });
  }
  const unknown = Object.keys(data).filter((k) => !KNOWN_PACKAGE_FIELDS.has(k) && k !== 'sprites');
  if (unknown.length) {
    warnings.push({ code: 'ignored-fields', message: `Unknown fields ignored: ${unknown.slice(0, 8).join(', ')}` });
  }

  const fallbackName = cleanString(options.fallbackName, MARKET_LIMITS.maxNameLength);
  const nameEn = cleanString(data.nameEn || data.name, MARKET_LIMITS.maxNameLength) || fallbackName;
  const nameZh = cleanString(data.nameZh || data.name, MARKET_LIMITS.maxNameLength) || fallbackName;
  if (!nameEn && !nameZh) {
    errors.push({ code: 'missing-name', message: 'Package has no name' });
  }

  let archetype = data.archetype || 'cat';
  if (!KNOWN_ARCHETYPES.includes(archetype)) {
    warnings.push({ code: 'unknown-archetype', message: `Unknown archetype "${String(archetype).slice(0, 24)}", falling back to cat` });
    archetype = 'cat';
  }
  let voice = data.voice || 'cat';
  if (!KNOWN_VOICES.includes(voice)) {
    warnings.push({ code: 'unknown-voice', message: `Unknown voice "${String(voice).slice(0, 24)}", falling back to cat` });
    voice = 'cat';
  }
  let pointerTheme = data.pointerTheme || 'yarn';
  if (!KNOWN_POINTER_THEMES.includes(pointerTheme)) {
    warnings.push({ code: 'unknown-pointer-theme', message: `Unknown pointerTheme "${String(pointerTheme).slice(0, 24)}", falling back to yarn` });
    pointerTheme = 'yarn';
  }

  let imageDataUrl = null;
  if (data.imageDataUrl != null) {
    const match = typeof data.imageDataUrl === 'string' && data.imageDataUrl.match(IMAGE_DATA_URL_RE);
    if (!match) {
      // Deliberately rejects svg+xml and remote URLs: a market pack must
      // be self-contained raster data, never markup or a network fetch.
      errors.push({ code: 'invalid-image', message: 'imageDataUrl must be data:image/(png|webp|gif|jpeg);base64,...' });
    } else {
      const decodedBytes = Math.floor(match[2].length * 3 / 4);
      if (decodedBytes > MARKET_LIMITS.maxImageBytes) {
        errors.push({ code: 'image-too-large', message: 'Embedded image exceeds size limit' });
      } else {
        imageDataUrl = data.imageDataUrl;
      }
    }
  }

  const normalized = {
    format: CATCURSOR_FORMAT,
    nameEn: nameEn || nameZh,
    nameZh: nameZh || nameEn,
    archetype,
    pattern: cleanString(data.pattern, 40) || 'solid',
    voice,
    pointerTheme,
    petId: cleanString(data.petId, 40) || null,
    primaryColor: cleanColor(data.primaryColor, '#151519'),
    secondaryColor: cleanColor(data.secondaryColor, '#2d2d35'),
    eyeRingColor: cleanColor(data.eyeRingColor, '#f2c144'),
    shading: data.shading !== false,
    outlineEnabled: data.outlineEnabled !== false,
    imageDataUrl,
    author: cleanString(data.author, 60) || null,
    version: cleanString(data.version, 24) || null,
    descriptionEn: cleanString(data.descriptionEn, MARKET_LIMITS.maxDescriptionLength),
    descriptionZh: cleanString(data.descriptionZh, MARKET_LIMITS.maxDescriptionLength),
    sample: data.sample === true
  };
  if (data.primaryColor && normalized.primaryColor === '#151519' && String(data.primaryColor).toLowerCase() !== '#151519') {
    warnings.push({ code: 'invalid-color', message: 'primaryColor is not a hex color, using default' });
  }

  return { ok: errors.length === 0, errors, warnings, data: errors.length === 0 ? normalized : null };
}

// Build the customPets entry exactly as handleImportedFile does, plus
// market provenance (marketId/marketVersion/author) so reinstalls update
// in place and the UI can show "installed" state. Extra fields persist
// harmlessly in settings.json.
function buildCustomPet(data, entry, opts) {
  const options = opts || {};
  const idFactory = options.idFactory || (() => 'custom_' + Date.now());
  return {
    id: options.id || idFactory(),
    category: 'custom',
    archetype: data.archetype,
    pattern: data.pattern,
    voice: data.voice,
    pointerTheme: data.pointerTheme,
    nameEn: data.nameEn,
    nameZh: data.nameZh,
    defaultPrimary: data.primaryColor,
    defaultSecondary: data.secondaryColor,
    defaultEyeRing: data.eyeRingColor,
    customImage: !!data.imageDataUrl,
    imageDataUrl: data.imageDataUrl || null,
    marketId: entry ? entry.id : null,
    marketVersion: entry ? entry.version : data.version,
    author: (entry && entry.author) || data.author || null
  };
}

function installedMarketIds(customPets) {
  return new Set((customPets || []).map((p) => p && p.marketId).filter(Boolean));
}

function isInstalled(entry, customPets) {
  return !!entry && installedMarketIds(customPets).has(entry.id);
}

// Resolve the raw .catcursor text for an entry through injected io:
//   io.fetchText(url) -> Promise<string>        for downloadUrl entries
//   io.readLocalFile(localPath) -> Promise<string>
// Inline packageData (color-variant packs) needs no io at all.
async function resolvePackageText(entry, io) {
  if (!entry) throw Object.assign(new Error('No entry'), { code: 'no-entry' });
  if (entry.packageData) return JSON.stringify(entry.packageData, null, 2);
  if (entry.downloadUrl) {
    if (!io || typeof io.fetchText !== 'function') {
      throw Object.assign(new Error('Downloading needs io.fetchText (run in main process; renderer CSP blocks it)'), { code: 'no-io' });
    }
    const text = await io.fetchText(entry.downloadUrl);
    if (byteLength(text) > MARKET_LIMITS.maxPackageBytes) {
      throw Object.assign(new Error('Downloaded package too large'), { code: 'package-too-large' });
    }
    return text;
  }
  if (entry.localPath) {
    if (!io || typeof io.readLocalFile !== 'function') {
      throw Object.assign(new Error('Local pack needs io.readLocalFile'), { code: 'no-io' });
    }
    return io.readLocalFile(entry.localPath);
  }
  throw Object.assign(new Error('Entry has no package source (sample without a file?)'), { code: 'no-package-source' });
}

// Pure install plan: validate + compute the settings patch and the optional
// on-disk copy. Nothing is written here; executeInstall() applies it.
// Reinstalling the same marketId replaces the existing pet in place
// (keeping its id, so animalId stays valid) instead of duplicating it.
function planInstall(input) {
  const { entry, customPets } = input || {};
  const activate = !input || input.activate !== false;
  const petsDirName = slugifyId(input && input.petsDirName, 'pets');
  const packageText = input && typeof input.packageText === 'string'
    ? input.packageText
    : input && input.packageData ? JSON.stringify(input.packageData) : null;

  if (!entry || !entry.id) {
    return { ok: false, action: null, errors: [{ code: 'no-entry', message: 'No market entry' }], warnings: [], pet: null, patch: null, files: [] };
  }
  if (packageText == null) {
    return { ok: false, action: null, errors: [{ code: 'no-package', message: 'No package data; resolve it first with resolvePackageText()' }], warnings: [], pet: null, patch: null, files: [] };
  }

  const check = validateCatcursor(packageText, { fallbackName: entry.nameEn || entry.nameZh });
  if (!check.ok) {
    return { ok: false, action: null, errors: check.errors, warnings: check.warnings, pet: null, patch: null, files: [] };
  }
  const warnings = check.warnings.slice();
  if (entry.animalId && check.data.petId && entry.animalId !== check.data.petId) {
    warnings.push({ code: 'animal-mismatch', message: `Index says animal "${entry.animalId}" but package says "${check.data.petId}"` });
  }

  const existing = (customPets || []).find((p) => p && p.marketId === entry.id) || null;
  const pet = buildCustomPet(check.data, entry, {
    id: existing ? existing.id : undefined,
    idFactory: input.idFactory
  });
  const nextCustomPets = existing
    ? (customPets || []).map((p) => (p.id === existing.id ? pet : p))
    : (customPets || []).concat([pet]);

  const patch = { customPets: nextCustomPets };
  if (activate) {
    // Same activation patch handleImportedFile applies after an import.
    patch.animalId = pet.id;
    patch.primaryColor = pet.defaultPrimary;
    patch.secondaryColor = pet.defaultSecondary;
    patch.eyeRingColor = pet.defaultEyeRing;
  }

  return {
    ok: true,
    action: existing ? 'update' : 'install',
    errors: [],
    warnings,
    pet,
    patch,
    // Optional copy for a user pet directory (parent joins this onto
    // app.getPath('userData')). The settings patch above is authoritative.
    files: [{ relativePath: `${petsDirName}/${slugifyId(entry.id, 'pet')}.catcursor`, contents: packageText }],
    entry
  };
}

// Apply a plan through injected io. File copy first, settings patch last:
// if writing fails, settings are left untouched.
//   io.writeFile(relativePath, contents) -> Promise<void>   optional
//   io.applyPatch(patch) -> Promise<void>|void              optional
async function executeInstall(plan, io) {
  if (!plan || !plan.ok) {
    return { ok: false, stage: 'plan', error: 'Install plan is not ok', written: [], patched: false };
  }
  const written = [];
  if (io && typeof io.writeFile === 'function') {
    try {
      for (const file of plan.files) {
        await io.writeFile(file.relativePath, file.contents);
        written.push(file.relativePath);
      }
    } catch (err) {
      return { ok: false, stage: 'write', error: String(err && err.message || err), written, patched: false };
    }
  }
  if (io && typeof io.applyPatch === 'function') {
    try {
      await io.applyPatch(plan.patch);
    } catch (err) {
      return { ok: false, stage: 'patch', error: String(err && err.message || err), written, patched: false };
    }
    return { ok: true, stage: 'done', error: null, written, patched: true };
  }
  return { ok: true, stage: 'done', error: null, written, patched: false };
}

function planUninstall(input) {
  const { entry, marketId, customPets, animalId } = input || {};
  const id = marketId || (entry && entry.id);
  const petsDirName = slugifyId(input && input.petsDirName, 'pets');
  const target = (customPets || []).find((p) => p && p.marketId === id) || null;
  if (!id || !target) {
    return { ok: false, errors: [{ code: 'not-installed', message: 'Pack is not installed' }], patch: null, filesToDelete: [] };
  }
  const patch = { customPets: (customPets || []).filter((p) => p.id !== target.id) };
  if (animalId === target.id) patch.animalId = 'shorthair'; // BUILTIN_PETS[0]
  return {
    ok: true,
    errors: [],
    removedPetId: target.id,
    patch,
    filesToDelete: [`${petsDirName}/${slugifyId(id, 'pet')}.catcursor`]
  };
}

const MeowMarket = {
  MARKET_INDEX_FORMAT,
  CATCURSOR_FORMAT,
  MARKET_CATEGORIES,
  KNOWN_ARCHETYPES,
  KNOWN_VOICES,
  KNOWN_POINTER_THEMES,
  MARKET_LIMITS,
  SAMPLE_INDEX,
  slugifyId,
  byteLength,
  formatBytes,
  formatDownloads,
  joinPath,
  isSafeRelativePath,
  isAllowedRemoteUrl,
  normalizeEntry,
  normalizeIndex,
  mergeEntries,
  searchEntries,
  sampleSource,
  remoteSource,
  localFolderSource,
  createNodeIo,
  loadSources,
  validateCatcursor,
  buildCustomPet,
  installedMarketIds,
  isInstalled,
  resolvePackageText,
  planInstall,
  executeInstall,
  planUninstall
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MeowMarket;
} else if (typeof window !== 'undefined') {
  window.MeowMarket = MeowMarket;
}
