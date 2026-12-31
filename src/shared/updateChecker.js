// MeowCursor v2.4 — Privacy-first GitHub Releases update checker.
// Zero network calls by default: runs only when the user clicks "Check for updates"
// or explicitly opts into "Auto-check updates on startup".
// Pure logic + injectable fetchImpl so Node unit tests run 100% offline.

(function (globalScope) {
  'use strict';

  const REPO_LATEST_RELEASE_API = 'https://api.github.com/repos/Lergo55/meow-cursor/releases/latest';
  const REPO_RELEASES_PAGE = 'https://github.com/Lergo55/meow-cursor/releases/latest';
  const ALLOWED_RELEASE_URL_PREFIXES = [
    'https://github.com/Lergo55/meow-cursor/releases',
    'https://objects.githubusercontent.com/'
  ];

  function parseSemver(raw) {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^v/i, '');
    const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
    if (!match) return null;
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3]),
      prerelease: match[4] || null
    };
  }

  // Returns 1 if a > b, -1 if a < b, 0 if equal (or unparseable mismatch fallback).
  function compareSemver(a, b) {
    const pa = parseSemver(a);
    const pb = parseSemver(b);
    if (!pa && !pb) return 0;
    if (!pa) return -1;
    if (!pb) return 1;
    if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
    if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
    if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
    if (!pa.prerelease && pb.prerelease) return 1;
    if (pa.prerelease && !pb.prerelease) return -1;
    if (pa.prerelease && pb.prerelease) {
      return pa.prerelease === pb.prerelease ? 0 : pa.prerelease > pb.prerelease ? 1 : -1;
    }
    return 0;
  }

  function isAllowedReleaseUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return false;
    const trimmed = url.trim();
    return ALLOWED_RELEASE_URL_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
  }

  function pickReleaseAssetForPlatform(assets, platform, arch) {
    const list = Array.isArray(assets) ? assets.filter((a) => a && typeof a.name === 'string') : [];
    if (!list.length) return null;

    const plat = platform || 'win32';
    const cpu = arch || 'x64';

    if (plat === 'win32') {
      return list.find((a) => /\.exe$/i.test(a.name)) || null;
    }
    if (plat === 'darwin') {
      const wantArch = cpu === 'arm64' ? 'arm64' : 'x64';
      return (
        list.find((a) => a.name.includes(wantArch) && /\.dmg$/i.test(a.name)) ||
        list.find((a) => a.name.includes(wantArch) && /\.zip$/i.test(a.name)) ||
        list.find((a) => /\.dmg$/i.test(a.name)) ||
        null
      );
    }
    if (plat === 'linux') {
      const isArm = cpu === 'arm64';
      return (
        list.find((a) => /\.AppImage$/i.test(a.name) && (isArm ? /arm64|aarch64/i.test(a.name) : /x86_64|x64|amd64/i.test(a.name))) ||
        list.find((a) => /\.AppImage$/i.test(a.name)) ||
        list.find((a) => /\.deb$/i.test(a.name)) ||
        null
      );
    }
    return null;
  }

  async function checkLatestRelease(opts) {
    const o = opts || {};
    const currentVersion = String(o.currentVersion || '0.0.0').replace(/^v/i, '');
    const fetchFn = o.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return { ok: false, currentVersion, error: 'fetch unavailable' };
    }

    try {
      const res = await fetchFn(o.apiUrl || REPO_LATEST_RELEASE_API, {
        headers: {
          accept: 'application/vnd.github+json',
          'user-agent': 'MeowCursor-Updater/' + currentVersion
        }
      });
      if (!res || res.ok === false) {
        return {
          ok: false,
          currentVersion,
          error: `HTTP ${res && res.status ? res.status : 'error'}`
        };
      }
      const data = typeof res.json === 'function' ? await res.json() : JSON.parse(await res.text());
      if (!data || typeof data.tag_name !== 'string') {
        return { ok: false, currentVersion, error: 'Invalid release payload' };
      }

      const latestVersion = data.tag_name.trim().replace(/^v/i, '');
      const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;
      const releaseUrl = isAllowedReleaseUrl(data.html_url) ? data.html_url : REPO_RELEASES_PAGE;
      const picked = pickReleaseAssetForPlatform(data.assets, o.platform, o.arch);
      const assetUrl =
        picked && isAllowedReleaseUrl(picked.browser_download_url) ? picked.browser_download_url : null;

      return {
        ok: true,
        currentVersion,
        latestVersion,
        tagName: data.tag_name,
        hasUpdate,
        releaseUrl,
        assetName: picked ? picked.name : null,
        assetUrl: assetUrl || releaseUrl,
        publishedAt: data.published_at || null
      };
    } catch (err) {
      return {
        ok: false,
        currentVersion,
        error: String((err && err.message) || err)
      };
    }
  }

  const api = {
    REPO_LATEST_RELEASE_API,
    REPO_RELEASES_PAGE,
    parseSemver,
    compareSemver,
    isAllowedReleaseUrl,
    pickReleaseAssetForPlatform,
    checkLatestRelease
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.MeowUpdater = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
