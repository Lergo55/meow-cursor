// Unit tests for src/shared/updateChecker.js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../src/shared/updateChecker.js');

const SAMPLE_ASSETS = [
  { name: 'MeowCursor-2.5.0-Portable.exe', browser_download_url: 'https://github.com/Lergo55/meow-cursor/releases/download/v2.5.0/MeowCursor-2.5.0-Portable.exe' },
  { name: 'MeowCursor-2.5.0-macOS-arm64.dmg', browser_download_url: 'https://github.com/Lergo55/meow-cursor/releases/download/v2.5.0/MeowCursor-2.5.0-macOS-arm64.dmg' },
  { name: 'MeowCursor-2.5.0-macOS-x64.dmg', browser_download_url: 'https://github.com/Lergo55/meow-cursor/releases/download/v2.5.0/MeowCursor-2.5.0-macOS-x64.dmg' },
  { name: 'MeowCursor-2.5.0-Linux-x86_64.AppImage', browser_download_url: 'https://github.com/Lergo55/meow-cursor/releases/download/v2.5.0/MeowCursor-2.5.0-Linux-x86_64.AppImage' },
  { name: 'MeowCursor-2.5.0-Linux-amd64.deb', browser_download_url: 'https://github.com/Lergo55/meow-cursor/releases/download/v2.5.0/MeowCursor-2.5.0-Linux-amd64.deb' }
];

test('semver parsing and comparison', () => {
  assert.equal(U.compareSemver('2.4.0', '2.3.1'), 1);
  assert.equal(U.compareSemver('v2.4.0', '2.4.0'), 0);
  assert.equal(U.compareSemver('2.3.9', '2.4.0'), -1);
  assert.equal(U.compareSemver('3.0.0', '2.9.9'), 1);
  assert.equal(U.compareSemver('2.4.0', '2.4.0-beta.1'), 1);
});

test('platform asset selection picks matching OS & architecture', () => {
  assert.equal(U.pickReleaseAssetForPlatform(SAMPLE_ASSETS, 'win32', 'x64').name, 'MeowCursor-2.5.0-Portable.exe');
  assert.equal(U.pickReleaseAssetForPlatform(SAMPLE_ASSETS, 'darwin', 'arm64').name, 'MeowCursor-2.5.0-macOS-arm64.dmg');
  assert.equal(U.pickReleaseAssetForPlatform(SAMPLE_ASSETS, 'darwin', 'x64').name, 'MeowCursor-2.5.0-macOS-x64.dmg');
  assert.equal(U.pickReleaseAssetForPlatform(SAMPLE_ASSETS, 'linux', 'x64').name, 'MeowCursor-2.5.0-Linux-x86_64.AppImage');
});

test('URL whitelist rejects external or unsafe URLs', () => {
  assert.equal(U.isAllowedReleaseUrl('https://github.com/Lergo55/meow-cursor/releases/tag/v2.4.0'), true);
  assert.equal(U.isAllowedReleaseUrl('https://evil.example.com/MeowCursor.exe'), false);
  assert.equal(U.isAllowedReleaseUrl('javascript:alert(1)'), false);
});

test('checkLatestRelease detects newer release and handles up-to-date & errors', async () => {
  const mockFetchNew = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      tag_name: 'v2.5.0',
      html_url: 'https://github.com/Lergo55/meow-cursor/releases/tag/v2.5.0',
      published_at: '2026-12-31T00:00:00Z',
      assets: SAMPLE_ASSETS
    })
  });

  const newer = await U.checkLatestRelease({
    currentVersion: '2.4.0',
    platform: 'linux',
    arch: 'x64',
    fetchImpl: mockFetchNew
  });
  assert.equal(newer.ok, true);
  assert.equal(newer.hasUpdate, true);
  assert.equal(newer.latestVersion, '2.5.0');
  assert.equal(newer.assetName, 'MeowCursor-2.5.0-Linux-x86_64.AppImage');

  const same = await U.checkLatestRelease({
    currentVersion: '2.5.0',
    platform: 'win32',
    arch: 'x64',
    fetchImpl: mockFetchNew
  });
  assert.equal(same.ok, true);
  assert.equal(same.hasUpdate, false);

  const errRes = await U.checkLatestRelease({
    currentVersion: '2.4.0',
    fetchImpl: async () => ({ ok: false, status: 403 })
  });
  assert.equal(errRes.ok, false);
  assert.match(errRes.error, /403/);
});
