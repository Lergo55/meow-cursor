// Market module tests. Run: node --test tests/market.test.js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const M = require('../src/shared/market.js');
const UI = require('../src/settings/market-ui.js');
const root = path.join(__dirname, '..');

async function sampleEntries() {
  const { entries } = await M.loadSources([M.sampleSource()]);
  return entries;
}

test('sample index: >=8 entries, all labelled sample, required fields present', async () => {
  const entries = await sampleEntries();
  assert.ok(entries.length >= 8, `expected >=8, got ${entries.length}`);
  for (const e of entries) {
    assert.equal(e.sample, true, e.id);
    assert.ok(e.nameEn && e.nameZh && e.author && e.animalId, e.id);
    assert.ok(e.descriptionEn && e.descriptionZh, e.id);
    assert.ok(Number.isFinite(e.sizeBytes) && e.sizeBytes > 0, e.id);
    assert.ok(Number.isFinite(e.downloads), e.id);
    assert.match(e.previewColors.primary, /^#[0-9a-f]{6}$/);
    assert.equal(e.installable, true, e.id);
  }
  const cats = new Set(entries.map((e) => e.category));
  for (const c of ['cats', 'dogs', 'spiders', 'small', 'wild']) assert.ok(cats.has(c), c);
});

test('the two sprite sample packs exist on disk with exact indexed sizes', async () => {
  const entries = await sampleEntries();
  const withFiles = entries.filter((e) => e.localPath);
  assert.equal(withFiles.length, 2);
  for (const e of withFiles) {
    const file = path.join(root, e.localPath);
    const raw = fs.readFileSync(file, 'utf8');
    const lfBytes = Buffer.byteLength(raw.replace(/\r\n/g, '\n'), 'utf8');
    assert.equal(lfBytes, e.sizeBytes, e.id);
    const check = M.validateCatcursor(raw);
    assert.equal(check.ok, true, JSON.stringify(check.errors));
    assert.match(check.data.imageDataUrl, /^data:image\/png;base64,/);
    assert.equal(check.data.sample, true);
  }
});

test('sample packs import through the current importer field mapping', async () => {
  // Mirrors handleImportedFile in src/settings/app.js (v2.3.1).
  for (const name of ['onsen-capybara', 'cocoa-bunny']) {
    const data = JSON.parse(fs.readFileSync(path.join(root, 'market-samples', `${name}.catcursor`), 'utf8'));
    const newPet = {
      id: 'custom_1', category: 'custom',
      archetype: data.archetype || 'cat', pattern: data.pattern || 'solid',
      voice: data.voice || 'cat', pointerTheme: data.pointerTheme || 'yarn',
      nameEn: data.nameEn || data.name, nameZh: data.nameZh || data.name,
      defaultPrimary: data.primaryColor || '#151519',
      defaultSecondary: data.secondaryColor || '#2d2d35',
      defaultEyeRing: data.eyeRingColor || '#f2c144',
      customImage: !!data.imageDataUrl, imageDataUrl: data.imageDataUrl || null
    };
    assert.equal(newPet.customImage, true, name);
    assert.ok(newPet.nameZh && newPet.archetype && newPet.pointerTheme, name);
  }
});

test('normalizeEntry sanitizes untrusted index data', () => {
  const { entry } = M.normalizeEntry({
    id: 'Evil Pack!!', nameEn: 'Evil', author: 'x'.repeat(200),
    category: 'nope', archetype: 'dragon',
    downloadUrl: 'http://example.com/pack.catcursor',
    previewImageUrl: 'javascript:alert(1)',
    localPath: '../../etc/passwd',
    previewColors: { primary: 'red; background:url(x)', secondary: '#ABC', eyeRing: '#123456' },
    downloads: -5, sizeBytes: 'big'
  });
  assert.equal(entry.id, 'evil-pack');
  assert.equal(entry.author.length, 60);
  assert.equal(entry.category, 'custom');
  assert.equal(entry.archetype, 'cat');
  assert.equal(entry.downloadUrl, null); // non-https dropped
  assert.equal(entry.previewImageUrl, null);
  assert.equal(entry.localPath, null); // traversal dropped
  assert.equal(entry.previewColors.primary, '#ef7d3b');
  assert.equal(entry.previewColors.secondary, '#abc');
  assert.equal(entry.downloads, null);
  assert.equal(entry.installable, false);

  assert.equal(M.normalizeEntry({ nameEn: '' }).entry, null);
  assert.equal(M.normalizeEntry('nope').entry, null);
  const ok = M.normalizeEntry({ id: 'a', nameEn: 'A', downloadUrl: 'https://example.com/a.catcursor' });
  assert.equal(ok.entry.installable, true);
});

test('normalizeIndex: bare array, duplicates rejected, unknown format warned', () => {
  const bare = M.normalizeIndex([{ id: 'a', nameEn: 'A' }, { id: 'a', nameEn: 'A2' }, { bad: true }]);
  assert.equal(bare.ok, true);
  assert.equal(bare.entries.length, 1);
  assert.equal(bare.rejected.length, 2);

  const future = M.normalizeIndex({ format: 'meow-market-index-v99', entries: [{ id: 'b', nameEn: 'B' }] });
  assert.equal(future.entries.length, 1);
  assert.match(future.warnings[0], /unknown index format/);

  assert.equal(M.normalizeIndex({ nope: 1 }).ok, false);
});

test('searchEntries: query (zh/author), category filter, sorts', async () => {
  const entries = await sampleEntries();
  assert.deepEqual(M.searchEntries(entries, { query: '水豚' }).map((e) => e.id), ['onsen-capybara']);
  assert.ok(M.searchEntries(entries, { query: 'sample author a' }).length >= 2);
  assert.ok(M.searchEntries(entries, { category: 'cats' }).every((e) => e.category === 'cats'));
  const byDownloads = M.searchEntries(entries, { sort: 'downloads' });
  assert.ok(byDownloads[0].downloads >= byDownloads[1].downloads);
  const bySize = M.searchEntries(entries, { sort: 'size' });
  assert.ok(bySize[0].sizeBytes <= bySize[bySize.length - 1].sizeBytes);
});

test('validateCatcursor: errors and warnings', () => {
  assert.equal(M.validateCatcursor('{not json').errors[0].code, 'invalid-json');
  assert.equal(M.validateCatcursor('[1,2]').errors[0].code, 'not-an-object');
  assert.equal(
    M.validateCatcursor({ format: 'other-v9', nameEn: 'X' }).errors[0].code,
    'unsupported-format'
  );
  assert.equal(M.validateCatcursor({ archetype: 'cat' }).errors[0].code, 'missing-name');
  assert.equal(M.validateCatcursor({ archetype: 'cat' }, { fallbackName: 'From Index' }).ok, true);

  // svg / remote images are rejected: packs must be self-contained raster.
  const svg = M.validateCatcursor({ nameEn: 'X', imageDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' });
  assert.equal(svg.ok, false);
  assert.equal(svg.errors[0].code, 'invalid-image');
  const remote = M.validateCatcursor({ nameEn: 'X', imageDataUrl: 'https://example.com/x.png' });
  assert.equal(remote.ok, false);

  const weird = M.validateCatcursor({
    nameEn: 'X', archetype: 'dragon', voice: 'roar', pointerTheme: 'laser',
    primaryColor: 'not-a-color', sprites: { idle: 'x' }, hackerField: 1
  });
  assert.equal(weird.ok, true);
  assert.equal(weird.data.archetype, 'cat');
  assert.equal(weird.data.voice, 'cat');
  assert.equal(weird.data.pointerTheme, 'yarn');
  assert.equal(weird.data.primaryColor, '#151519');
  const codes = weird.warnings.map((w) => w.code);
  for (const c of ['missing-format', 'sprites-unsupported-v1', 'ignored-fields', 'unknown-archetype']) {
    assert.ok(codes.includes(c), c);
  }

  const big = M.validateCatcursor('{"nameEn":"' + 'x'.repeat(500) + '"}', { maxBytes: 100 });
  assert.equal(big.errors[0].code, 'package-too-large');
});

test('planInstall: color sample installs with importer-shaped patch', async () => {
  const entries = await sampleEntries();
  const entry = entries.find((e) => e.id === 'matcha-tabby');
  const text = await M.resolvePackageText(entry, null); // inline packageData, no io
  const plan = M.planInstall({ entry, packageText: text, customPets: [], idFactory: () => 'custom_test1' });
  assert.equal(plan.ok, true, JSON.stringify(plan.errors));
  assert.equal(plan.action, 'install');
  assert.equal(plan.pet.id, 'custom_test1');
  assert.equal(plan.pet.category, 'custom');
  assert.equal(plan.pet.marketId, 'matcha-tabby');
  assert.equal(plan.pet.customImage, false);
  assert.equal(plan.patch.customPets.length, 1);
  assert.equal(plan.patch.animalId, 'custom_test1');
  assert.equal(plan.patch.primaryColor, '#8cb87c');
  assert.deepEqual(plan.files.map((f) => f.relativePath), ['pets/matcha-tabby.catcursor']);
  assert.equal(plan.files[0].contents, text);

  const quiet = M.planInstall({ entry, packageText: text, customPets: [], activate: false });
  assert.equal(quiet.patch.animalId, undefined);
});

test('planInstall: reinstall updates in place, bad package fails cleanly', async () => {
  const entries = await sampleEntries();
  const entry = entries.find((e) => e.id === 'onsen-capybara');
  const text = fs.readFileSync(path.join(root, entry.localPath), 'utf8');
  const first = M.planInstall({ entry, packageText: text, customPets: [], idFactory: () => 'custom_a' });
  assert.equal(first.pet.customImage, true);

  const second = M.planInstall({ entry, packageText: text, customPets: first.patch.customPets, idFactory: () => 'custom_b' });
  assert.equal(second.action, 'update');
  assert.equal(second.pet.id, 'custom_a'); // id kept, no duplicate
  assert.equal(second.patch.customPets.length, 1);
  assert.equal(M.isInstalled(entry, second.patch.customPets), true);

  const bad = M.planInstall({ entry, packageText: '{"format":"nope"}', customPets: [] });
  assert.equal(bad.ok, false);
  assert.equal(bad.patch, null);
  assert.equal(M.planInstall({ entry, customPets: [] }).errors[0].code, 'no-package');
});

test('executeInstall: mock io, write failure leaves settings untouched', async () => {
  const entries = await sampleEntries();
  const entry = entries.find((e) => e.id === 'bread-corgi');
  const plan = M.planInstall({ entry, packageData: entry.packageData, customPets: [] });

  const calls = [];
  const ok = await M.executeInstall(plan, {
    writeFile: async (p, contents) => { calls.push(['write', p, contents.length > 0]); },
    applyPatch: async (patch) => { calls.push(['patch', patch.animalId]); }
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(calls.map((c) => c[0]), ['write', 'patch']);
  assert.deepEqual(ok.written, ['pets/bread-corgi.catcursor']);
  assert.equal(ok.patched, true);

  let patched = false;
  const failed = await M.executeInstall(plan, {
    writeFile: async () => { throw new Error('disk full'); },
    applyPatch: async () => { patched = true; }
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.stage, 'write');
  assert.equal(patched, false);

  // No io at all: plan-only mode still succeeds, parent applies patch itself.
  const planOnly = await M.executeInstall(plan, null);
  assert.equal(planOnly.ok, true);
  assert.equal(planOnly.patched, false);
});

test('planUninstall: removes pet, falls back when it was active', async () => {
  const entries = await sampleEntries();
  const entry = entries.find((e) => e.id === 'arctic-fox');
  const plan = M.planInstall({ entry, packageData: entry.packageData, customPets: [], idFactory: () => 'custom_fox' });
  const un = M.planUninstall({ entry, customPets: plan.patch.customPets, animalId: 'custom_fox' });
  assert.equal(un.ok, true);
  assert.equal(un.patch.customPets.length, 0);
  assert.equal(un.patch.animalId, 'shorthair');
  assert.deepEqual(un.filesToDelete, ['pets/arctic-fox.catcursor']);
  assert.equal(M.planUninstall({ entry, customPets: [] }).ok, false);
});

test('resolvePackageText: inline / download / local / missing source', async () => {
  const dl = M.normalizeEntry({ id: 'd', nameEn: 'D', downloadUrl: 'https://example.com/d.catcursor' }).entry;
  assert.equal(await M.resolvePackageText(dl, { fetchText: async (u) => `from ${u}` }), 'from https://example.com/d.catcursor');
  await assert.rejects(() => M.resolvePackageText(dl, null), (e) => e.code === 'no-io');

  const local = M.normalizeEntry({ id: 'l', nameEn: 'L', localPath: 'packs/l.catcursor' }).entry;
  assert.equal(await M.resolvePackageText(local, { readLocalFile: async (p) => `read ${p}` }), 'read packs/l.catcursor');

  const none = M.normalizeEntry({ id: 'n', nameEn: 'N' }).entry;
  await assert.rejects(() => M.resolvePackageText(none, {}), (e) => e.code === 'no-package-source');
});

test('remoteSource: mock fetch, https enforced, http/invalid handled', async () => {
  const good = M.remoteSource('https://example.com/index.json', {
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ format: M.MARKET_INDEX_FORMAT, entries: [{ id: 'r1', nameEn: 'Remote One' }] }) })
  });
  const result = await good.load();
  assert.equal(result.entries[0].id, 'r1');
  assert.equal(result.entries[0].source, 'remote');

  await assert.rejects(
    () => M.remoteSource('http://example.com/index.json', { fetchImpl: async () => ({}) }).load(),
    (e) => e.code === 'insecure-url'
  );
  // loopback http is allowed for a local dev index server
  const dev = M.remoteSource('http://localhost:8080/index.json', {
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => '[]' })
  });
  assert.equal((await dev.load()).ok, true);

  await assert.rejects(
    () => M.remoteSource('https://example.com/x.json', { fetchImpl: async () => ({ ok: false, status: 404, text: async () => '' }) }).load(),
    (e) => e.code === 'http-error' && e.status === 404
  );
  await assert.rejects(
    () => M.remoteSource('https://example.com/x.json', { fetchImpl: async () => ({ ok: true, status: 200, text: async () => 'not json' }) }).load(),
    (e) => e.code === 'invalid-json'
  );
});

test('localFolderSource: index.json mode and folder-scan mode (mock io)', async () => {
  const pack = JSON.stringify({ format: 'meow-cursor-pet-v1', nameEn: 'Local Cat', nameZh: '本地猫', archetype: 'cat', primaryColor: '#112233' });
  const files = {
    'packs/index.json': JSON.stringify({ format: M.MARKET_INDEX_FORMAT, entries: [{ id: 'local-cat', nameEn: 'Local Cat', localPath: 'local-cat.catcursor' }] }),
    'packs/local-cat.catcursor': pack,
    'packs/broken.catcursor': '{broken'
  };
  const io = {
    readdir: async () => ['index.json', 'local-cat.catcursor', 'broken.catcursor'],
    readFile: async (p) => {
      if (!(p in files)) throw new Error(`ENOENT ${p}`);
      return files[p];
    },
    stat: async () => ({ size: 4242 })
  };

  const indexed = await M.localFolderSource('packs', io).load();
  assert.equal(indexed.entries.length, 1);
  assert.equal(indexed.entries[0].localPath, 'packs/local-cat.catcursor'); // resolved vs folder

  const scanned = await M.localFolderSource('packs', io, { ignoreIndexFile: true }).load();
  assert.equal(scanned.entries.length, 1);
  assert.equal(scanned.entries[0].nameZh, '本地猫');
  assert.equal(scanned.entries[0].sizeBytes, 4242);
  assert.equal(scanned.entries[0].previewColors.primary, '#112233');
  assert.equal(scanned.rejected.length, 1); // broken.catcursor reported, not fatal
});

test('localFolderSource: real market-samples folder via Node io', async () => {
  const io = M.createNodeIo();
  assert.ok(io, 'Node io available');
  const dir = path.join(root, 'market-samples');

  const indexed = await M.localFolderSource(dir, io).load();
  assert.equal(indexed.entries.length, 2);
  for (const e of indexed.entries) {
    assert.ok(fs.existsSync(e.localPath), e.localPath);
    const lfBytes = Buffer.byteLength(fs.readFileSync(e.localPath, 'utf8').replace(/\r\n/g, '\n'), 'utf8');
    assert.equal(lfBytes, e.sizeBytes, e.id);
  }

  const scanned = await M.localFolderSource(dir, io, { ignoreIndexFile: true }).load();
  assert.equal(scanned.entries.length, 2);
  assert.ok(scanned.entries.every((e) => e.sample === true));
  assert.ok(scanned.entries.every((e) => e.previewImageUrl && e.previewImageUrl.startsWith('data:image/png')));
});

test('loadSources: priority merge, failing source reported not fatal', async () => {
  const { entries, perSource } = await M.loadSources([
    { kind: 'remote', label: 'down', load: async () => { throw new Error('network down'); } },
    M.sampleSource(),
    M.sampleSource() // duplicates lose to the earlier source
  ]);
  assert.equal(entries.length, M.SAMPLE_INDEX.entries.length);
  assert.equal(perSource[0].ok, false);
  assert.match(perSource[0].error, /network down/);
  assert.equal(perSource[1].ok, true);
});

test('format helpers', () => {
  assert.equal(M.formatBytes(412), '412 B');
  assert.equal(M.formatBytes(85686), '83.7 KB');
  assert.equal(M.formatBytes(null), '—');
  assert.equal(M.formatDownloads(964, 'zh'), '964');
  assert.equal(M.formatDownloads(5102, 'en'), '5.1k');
  assert.equal(M.formatDownloads(12345, 'zh'), '1.2万');
});

test('market-ui pure helpers: button states, filter fallback, i18n parity', async () => {
  const entries = await sampleEntries();
  const entry = entries[0];
  assert.equal(UI.installButtonState(entry, new Set(), new Set(), new Set()), 'install');
  assert.equal(UI.installButtonState(entry, new Set(), new Set([entry.id]), new Set()), 'installing');
  assert.equal(UI.installButtonState(entry, new Set([entry.id]), new Set(), new Set()), 'installed');
  assert.equal(UI.installButtonState(entry, new Set(), new Set(), new Set([entry.id])), 'error');
  assert.equal(UI.installButtonState({ id: 'x', installable: false }, new Set(), new Set(), new Set()), 'disabled');

  const cats = UI.filterEntries(entries, { category: 'cats', sort: 'name' });
  assert.ok(cats.length >= 2 && cats.every((e) => e.category === 'cats'));

  assert.deepEqual(Object.keys(UI.MARKET_UI_STRINGS.zh).sort(), Object.keys(UI.MARKET_UI_STRINGS.en).sort());
  assert.match(UI.MARKET_UI_CSS, /\.mk-grid/);
  assert.match(UI.MARKET_UI_CSS, /var\(--accent-grad/); // Studio tokens reused
});
