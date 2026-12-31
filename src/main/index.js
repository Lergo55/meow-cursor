const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  screen,
  globalShortcut,
  nativeImage,
  shell
} = require('electron');

const { DEFAULT_SETTINGS, detectSystemLanguage } = require('../shared/config');
const MeowMarket = require('../shared/market');
const MeowFollowers = require('../overlay/followers');
const MeowUpdater = require('../shared/updateChecker');
const { createCatIconPng } = require('./trayIcon');

const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const IS_LINUX = process.platform === 'linux';

// Linux X11/compositor requires transparent visuals enabled before app.whenReady()
if (IS_LINUX) {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let settings = Object.assign({}, DEFAULT_SETTINGS);
let settingsWindow = null;
let overlayWindows = [];
let tray = null;
let hookProc = null;
let fallbackPollTimer = null;
let receivedNativeMove = false;
let permissionNeededKind = null;
let isQuitting = false;
let currentHotkey = null;
let topmostInterval = null;
let primaryOverlayReady = false;
let lastCursorDip = null;

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function getInitialSystemLanguage() {
  let osLocale = '';
  try {
    if (typeof app.getPreferredSystemLanguages === 'function') {
      const langs = app.getPreferredSystemLanguages();
      if (Array.isArray(langs) && langs.length > 0 && langs[0]) {
        osLocale = langs[0];
      }
    }
    if (!osLocale && typeof app.getLocale === 'function') {
      osLocale = app.getLocale();
    }
  } catch (_) {
    try {
      osLocale = app.getLocale();
    } catch (__) {}
  }
  return detectSystemLanguage(process.env, osLocale);
}

function loadSettings() {
  const detectedLang = getInitialSystemLanguage();
  settings = Object.assign({}, DEFAULT_SETTINGS, {
    language: detectedLang,
    languageManual: false,
    actions: Object.assign({}, DEFAULT_SETTINGS.actions),
    specialActions: Object.assign({}, DEFAULT_SETTINGS.specialActions),
    followers: MeowFollowers.normalizeFollowerConfig(DEFAULT_SETTINGS.followers),
    festival: Object.assign({}, DEFAULT_SETTINGS.festival),
    market: Object.assign({}, DEFAULT_SETTINGS.market)
  });

  try {
    const file = getSettingsPath();
    if (fs.existsSync(file)) {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      const validSaved = raw && (raw.language === 'zh' || raw.language === 'en');
      // Respect explicit user choice; migrate legacy v2.3.0 configs that manually switched to 'en',
      // while allowing non-manual configs to follow LC_ALL / LC_MESSAGES / LANG / OS locale cleanly.
      const isManual =
        raw && (raw.languageManual === true || (raw.languageManual === undefined && raw.language === 'en'));
      const resolvedLang = isManual && validSaved ? raw.language : detectedLang;

      settings = Object.assign({}, DEFAULT_SETTINGS, raw, {
        language: resolvedLang,
        languageManual: !!isManual,
        actions: Object.assign({}, DEFAULT_SETTINGS.actions, raw.actions || {}),
        specialActions: Object.assign({}, DEFAULT_SETTINGS.specialActions, raw.specialActions || {}),
        followers: MeowFollowers.normalizeFollowerConfig(raw.followers || DEFAULT_SETTINGS.followers),
        festival: Object.assign({}, DEFAULT_SETTINGS.festival, raw.festival && typeof raw.festival === 'object' ? raw.festival : {}),
        market: Object.assign({}, DEFAULT_SETTINGS.market, raw.market && typeof raw.market === 'object' ? raw.market : {})
      });
    }
  } catch (err) {
    console.error('[MeowCursor] Failed to load settings:', err);
  }
}

function saveSettings() {
  try {
    const file = getSettingsPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.error('[MeowCursor] Failed to save settings:', err);
  }
}

// ==================== CROSS-PLATFORM NATIVE HOOK & FALLBACK POLLER ====================
function sendHookCommand(cmd) {
  if (hookProc && hookProc.stdin && !hookProc.killed && hookProc.stdin.writable) {
    try {
      hookProc.stdin.write(cmd + '\n');
    } catch (_) {}
  }
}

function getNativeHwndString(win) {
  if (!IS_WIN) return null;
  try {
    if (!win || win.isDestroyed()) return null;
    const buf = win.getNativeWindowHandle();
    if (!buf || buf.length < 4) return null;
    if (buf.length >= 8) {
      return buf.readBigUInt64LE(0).toString();
    }
    return String(buf.readUInt32LE(0));
  } catch (_) {
    return null;
  }
}

function syncOverlayHwndsToHook() {
  if (IS_WIN) {
    const hwnds = overlayWindows
      .map((w) => getNativeHwndString(w))
      .filter(Boolean);
    if (hwnds.length > 0) {
      sendHookCommand('OVERLAY_HWNDS ' + hwnds.join(','));
    }
  }
  sendHookCommand(settings.enabled ? 'OVERLAY_ACTIVE' : 'OVERLAY_PAUSED');
}

function syncSystemCursorVisibility() {
  const canHideOsCursor = !!hookProc && !permissionNeededKind;
  const shouldHideOsCursor =
    canHideOsCursor && primaryOverlayReady && settings.enabled && settings.pointerMode !== 'own';
  sendHookCommand(shouldHideOsCursor ? 'CURSOR_HIDE' : 'CURSOR_RESTORE');
  sendHookCommand(settings.enabled ? 'OVERLAY_ACTIVE' : 'OVERLAY_PAUSED');
}

function broadcastHookEvent(payload) {
  for (const win of overlayWindows) {
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send('hook:event', payload);
    }
  }
}

function convertHookPoint(px, py) {
  // macOS Quartz CGEvent coordinates are already in global DIP points
  if (IS_MAC) {
    return { x: px, y: py };
  }
  try {
    return screen.screenToDipPoint({ x: px, y: py });
  } catch (_) {
    return { x: px, y: py };
  }
}

// Graceful 60Hz cursor polling fallback (used on pure Wayland, macOS before Accessibility is granted, or dev without compiled helper)
function startFallbackCursorPolling() {
  if (fallbackPollTimer || isQuitting) return;
  let lastX = null;
  let lastY = null;
  fallbackPollTimer = setInterval(() => {
    if (isQuitting || !settings.enabled) return;
    try {
      const pt = screen.getCursorScreenPoint();
      if (pt && (pt.x !== lastX || pt.y !== lastY)) {
        lastX = pt.x;
        lastY = pt.y;
        lastCursorDip = pt;
        broadcastHookEvent({ type: 'move', x: pt.x, y: pt.y });
      }
    } catch (_) {}
  }, 16);
}

function stopFallbackCursorPolling() {
  if (fallbackPollTimer) {
    clearInterval(fallbackPollTimer);
    fallbackPollTimer = null;
  }
}

function getNativeHookBinaryPath() {
  const binName = IS_WIN ? 'win-hook.exe' : IS_MAC ? 'mac-hook' : IS_LINUX ? 'linux-hook' : null;
  if (!binName) return null;
  return app.isPackaged
    ? path.join(process.resourcesPath, 'native', 'bin', binName)
    : path.join(__dirname, '..', '..', 'native', 'bin', binName);
}

function startNativeHook() {
  const exePath = getNativeHookBinaryPath();
  if (!exePath || !fs.existsSync(exePath)) {
    console.warn('[MeowCursor] Native hook binary not found, falling back to 60Hz cursor polling:', exePath);
    startFallbackCursorPolling();
    return;
  }

  // Ensure executable permission on POSIX systems
  if (!IS_WIN) {
    try {
      fs.chmodSync(exePath, 0o755);
    } catch (_) {}
  }

  receivedNativeMove = false;
  permissionNeededKind = null;

  hookProc = spawn(exePath, [String(process.pid)], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  });

  let stdoutBuffer = '';
  let lastMoveSendMs = 0;
  let trailingMoveLine = null;
  let trailingMoveTimer = null;

  function flushTrailingMove() {
    trailingMoveTimer = null;
    if (trailingMoveLine) {
      const lineToSend = trailingMoveLine;
      trailingMoveLine = null;
      lastMoveSendMs = Date.now();
      handleHookLine(lineToSend);
    }
  }

  hookProc.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString('utf8');
    let nlIndex;
    let pendingMoveLine = null;
    while ((nlIndex = stdoutBuffer.indexOf('\n')) !== -1) {
      const line = stdoutBuffer.slice(0, nlIndex).trim();
      stdoutBuffer = stdoutBuffer.slice(nlIndex + 1);
      if (!line) continue;
      // Coalesce burst mouse-move lines within the same chunk so IPC never queues up on high-Hz mice
      if (line.startsWith('M ')) {
        pendingMoveLine = line;
      } else {
        if (pendingMoveLine || trailingMoveLine) {
          const lineToSend = pendingMoveLine || trailingMoveLine;
          pendingMoveLine = null;
          trailingMoveLine = null;
          if (trailingMoveTimer) { clearTimeout(trailingMoveTimer); trailingMoveTimer = null; }
          lastMoveSendMs = Date.now();
          handleHookLine(lineToSend);
        }
        handleHookLine(line);
      }
    }
    if (pendingMoveLine) {
      const now = Date.now();
      const elapsed = now - lastMoveSendMs;
      if (elapsed >= 6) {
        if (trailingMoveTimer) { clearTimeout(trailingMoveTimer); trailingMoveTimer = null; }
        trailingMoveLine = null;
        lastMoveSendMs = now;
        handleHookLine(pendingMoveLine);
      } else {
        trailingMoveLine = pendingMoveLine;
        if (!trailingMoveTimer) {
          trailingMoveTimer = setTimeout(flushTrailingMove, Math.max(1, 6 - elapsed));
        }
      }
    }
  });

  hookProc.stderr.on('data', (chunk) => {
    console.error('[native-hook stderr]', chunk.toString('utf8'));
  });

  hookProc.on('error', (err) => {
    console.error('[MeowCursor] Failed to launch native hook:', err);
    hookProc = null;
    startFallbackCursorPolling();
  });

  hookProc.on('exit', (code) => {
    hookProc = null;
    if (isQuitting) return;
    // On Linux Wayland without X11/XInput2, helper exits with codes 2..4 — switch cleanly to fallback poller without respawn loop
    if (IS_LINUX && code && code >= 2 && code <= 4) {
      console.warn('[MeowCursor] X11 XInput2 unavailable (code ' + code + '), using 60Hz cursor polling fallback.');
      startFallbackCursorPolling();
      return;
    }
    setTimeout(() => {
      if (!isQuitting && !hookProc) startNativeHook();
    }, 1500);
  });
}

function handleHookLine(line) {
  const parts = line.split(' ');
  const code = parts[0];

  if (code === 'READY') {
    syncOverlayHwndsToHook();
    syncSystemCursorVisibility();
    return;
  }
  if (code === 'PERMISSION_NEEDED') {
    permissionNeededKind = parts[1] || 'accessibility';
    startFallbackCursorPolling();
    syncSystemCursorVisibility();
    updateTrayMenu();
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('system:permissionNeeded', permissionNeededKind);
    }
    return;
  }
  if (code === 'M' && parts.length >= 3) {
    if (!receivedNativeMove) {
      receivedNativeMove = true;
      stopFallbackCursorPolling();
    }
    const dip = convertHookPoint(Number(parts[1]), Number(parts[2]));
    lastCursorDip = dip;
    broadcastHookEvent({ type: 'move', x: dip.x, y: dip.y });
    return;
  }
  if (code === 'D' && parts.length >= 4) {
    const dip = convertHookPoint(Number(parts[2]), Number(parts[3]));
    broadcastHookEvent({ type: 'down', button: Number(parts[1]), x: dip.x, y: dip.y });
    return;
  }
  if (code === 'U' && parts.length >= 4) {
    const dip = convertHookPoint(Number(parts[2]), Number(parts[3]));
    broadcastHookEvent({ type: 'up', button: Number(parts[1]), x: dip.x, y: dip.y });
    return;
  }
  if (code === 'W' && parts.length >= 4) {
    const dip = convertHookPoint(Number(parts[2]), Number(parts[3]));
    broadcastHookEvent({ type: 'wheel', delta: Number(parts[1]), x: dip.x, y: dip.y });
    return;
  }
  if (code === 'V' && parts.length >= 2) {
    broadcastHookEvent({ type: 'volume', kind: parts[1] });
    return;
  }
  if (code === 'C' && parts.length >= 2) {
    broadcastHookEvent({ type: 'cursorKind', kind: parts[1] });
  }
}

function stopNativeHook() {
  stopFallbackCursorPolling();
  if (!hookProc) return;
  try {
    sendHookCommand('CURSOR_RESTORE');
    sendHookCommand('QUIT');
  } catch (_) {}
  const proc = hookProc;
  hookProc = null;
  setTimeout(() => {
    try {
      if (proc && !proc.killed) proc.kill();
    } catch (_) {}
  }, 350);
}

// ==================== MULTI-MONITOR OVERLAY WINDOWS ====================
function destroyOverlayWindows() {
  for (const win of overlayWindows) {
    try {
      if (win && !win.isDestroyed()) win.destroy();
    } catch (_) {}
  }
  overlayWindows = [];
}

function createOverlayWindows() {
  destroyOverlayWindows();
  const displays = screen.getAllDisplays();
  const primaryId = screen.getPrimaryDisplay().id;

  for (const d of displays) {
    const { x, y, width, height } = d.bounds;
    const isPrimary = d.id === primaryId;

    const winOpts = {
      x,
      y,
      width,
      height,
      transparent: true,
      frame: false,
      thickFrame: false,
      // On Windows, resizable: false causes Chromium to clamp height to workArea (stopping right above the Taskbar!).
      // Keeping resizable: true + thickFrame: false + click-through allows covering 100% of d.bounds including the Taskbar.
      resizable: IS_WIN ? true : false,
      movable: false,
      minimizable: false,
      maximizable: false,
      closable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      alwaysOnTop: true,
      enableLargerThanScreen: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false
      }
    };

    if (IS_MAC) {
      winOpts.hiddenInMissionControl = true;
    } else if (IS_LINUX) {
      winOpts.type = 'toolbar';
    }

    const win = new BrowserWindow(winOpts);
    win._targetDisplayBounds = { x, y, width, height };

    win.setIgnoreMouseEvents(true, { forward: false });
    if (IS_MAC) {
      win.setAlwaysOnTop(true, 'screen-saver', 1);
      win.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true
      });
    } else {
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      if (IS_WIN) {
        win.setBounds(win._targetDisplayBounds);
      }
    }
    try {
      win.setContentProtection(!settings.showInScreenshots);
    } catch (_) {}

    const query = `?x=${x}&y=${y}&w=${width}&h=${height}&primary=${isPrimary ? '1' : '0'}`;
    win.loadFile(path.join(__dirname, '..', 'overlay', 'overlay.html'), {
      search: query
    });

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        if (IS_WIN) win.setBounds(win._targetDisplayBounds);
        win.showInactive();
        if (IS_WIN) {
          win.setBounds(win._targetDisplayBounds);
          setTimeout(() => {
            if (!win.isDestroyed()) {
              win.setBounds(win._targetDisplayBounds);
              win.setAlwaysOnTop(true, 'screen-saver');
              win.moveTop();
              syncOverlayHwndsToHook();
            }
          }, 180);
        }
        win.setAlwaysOnTop(true, 'screen-saver', IS_MAC ? 1 : 0);
        if (typeof win.moveTop === 'function') win.moveTop();
        if (lastCursorDip) {
          win.webContents.send('hook:event', { type: 'move', x: lastCursorDip.x, y: lastCursorDip.y });
        }
        syncOverlayHwndsToHook();
        if (isPrimary) {
          primaryOverlayReady = true;
          syncSystemCursorVisibility();
        }
      }
    });

    overlayWindows.push(win);
  }
}

function updateOverlayProtection() {
  const protect = !settings.showInScreenshots;
  for (const win of overlayWindows) {
    if (win && !win.isDestroyed()) {
      try {
        win.setContentProtection(protect);
      } catch (_) {}
    }
  }
}

// ==================== MAIN SETTINGS WINDOW ====================
function createSettingsWindow() {
  if (IS_MAC && app.dock) {
    app.dock.show().catch(() => {});
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const iconImg = buildWindowIcon();

  settingsWindow = new BrowserWindow({
    width: 980,
    height: 650,
    minWidth: 920,
    minHeight: 600,
    frame: false,
    transparent: true,
    resizable: false,
    center: true,
    icon: iconImg,
    title: 'MeowCursor',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.loadFile(path.join(__dirname, '..', 'settings', 'index.html'));

  settingsWindow.webContents.once('did-finish-load', () => {
    if (permissionNeededKind && settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('system:permissionNeeded', permissionNeededKind);
    }
  });

  settingsWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      settingsWindow.hide();
      if (IS_MAC && app.dock) {
        app.dock.hide();
      }
    }
  });
}

// ==================== TRAY & HOTKEY & AUTO-START ====================
function buildWindowIcon() {
  const p = path.join(__dirname, '..', 'assets', 'app-icon.png');
  if (fs.existsSync(p)) {
    const img = nativeImage.createFromPath(p);
    if (!img.isEmpty()) return img;
  }
  return nativeImage.createFromBuffer(createCatIconPng(64, false));
}

function buildTrayIcon(paused) {
  const fname = paused ? 'app-icon-paused.png' : 'app-icon.png';
  const p = path.join(__dirname, '..', 'assets', fname);
  if (fs.existsSync(p)) {
    const raw = nativeImage.createFromPath(p);
    if (!raw.isEmpty()) {
      if (IS_MAC) {
        const buf44 = raw.resize({ width: 44, height: 44, quality: 'best' }).toPNG();
        return nativeImage.createFromBuffer(buf44, { width: 22, height: 22, scaleFactor: 2 });
      }
      return raw.resize({ width: 32, height: 32, quality: 'best' });
    }
  }
  if (IS_MAC) {
    const buf = createCatIconPng(44, paused);
    return nativeImage.createFromBuffer(buf, { width: 22, height: 22, scaleFactor: 2 });
  }
  return nativeImage.createFromBuffer(createCatIconPng(32, paused));
}

function openMacAccessibilitySettings() {
  if (!IS_MAC) return;
  shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility').catch(() => {});
}

function updateTrayMenu() {
  if (!tray) return;
  const zh = settings.language === 'zh';
  tray.setImage(buildTrayIcon(!settings.enabled));
  tray.setToolTip(
    zh
      ? `MeowCursor — ${settings.enabled ? '运行中' : '已暂停'} (${settings.hotkey})`
      : `MeowCursor — ${settings.enabled ? 'Active' : 'Paused'} (${settings.hotkey})`
  );

  const template = [
    {
      label: zh ? '打开 MeowCursor 面板' : 'Open MeowCursor',
      click: () => createSettingsWindow()
    },
    {
      label: zh
        ? `${settings.enabled ? '暂停' : '恢复'}宠物指针  (${settings.hotkey})`
        : `${settings.enabled ? 'Pause' : 'Resume'} Pet Cursor  (${settings.hotkey})`,
      click: () => applySettingsPatch({ enabled: !settings.enabled })
    },
    {
      label: zh ? '恢复系统原指针' : 'Restore System Cursor',
      click: () => sendHookCommand('CURSOR_FORCE_RESTORE')
    }
  ];

  if (IS_MAC && permissionNeededKind) {
    template.push({
      label: zh ? '授予辅助功能权限（解锁点击/滚轮）' : 'Grant Accessibility Permission…',
      click: () => openMacAccessibilitySettings()
    });
  }

  template.push(
    { type: 'separator' },
    {
      label: zh ? '退出 MeowCursor' : 'Quit MeowCursor',
      click: () => quitCleanly()
    }
  );

  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  tray = new Tray(buildTrayIcon(!settings.enabled));
  if (!IS_MAC) {
    tray.on('click', () => {
      if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible()) {
        settingsWindow.focus();
      } else {
        createSettingsWindow();
      }
    });
  }
  updateTrayMenu();
}

function registerAppHotkey() {
  if (currentHotkey) {
    try {
      globalShortcut.unregister(currentHotkey);
    } catch (_) {}
    currentHotkey = null;
  }
  const accel = settings.hotkey || 'Alt+Shift+C';
  try {
    const ok = globalShortcut.register(accel, () => {
      applySettingsPatch({ enabled: !settings.enabled });
    });
    if (ok) currentHotkey = accel;
  } catch (err) {
    console.error('[MeowCursor] Failed to register hotkey:', accel, err);
  }
}

function applyLinuxAutoLaunch(enabled) {
  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  const autoDir = path.join(configHome, 'autostart');
  const desktopFile = path.join(autoDir, 'meowcursor.desktop');

  if (!enabled) {
    if (fs.existsSync(desktopFile)) fs.unlinkSync(desktopFile);
    return;
  }

  fs.mkdirSync(autoDir, { recursive: true });
  const execCmd = process.env.APPIMAGE
    ? `"${process.env.APPIMAGE}"`
    : app.isPackaged
    ? `"${process.execPath}"`
    : `"${process.execPath}" "${path.resolve(__dirname, '..', '..')}"`;

  const content = [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=MeowCursor',
    'Comment=3D Polymer-Clay Desktop Pet Cursor Companion',
    `Exec=${execCmd}`,
    'Terminal=false',
    'Categories=Utility;',
    'X-GNOME-Autostart-enabled=true'
  ].join('\n') + '\n';

  fs.writeFileSync(desktopFile, content, 'utf8');
}

function applyAutoLaunch() {
  try {
    if (IS_LINUX) {
      applyLinuxAutoLaunch(!!settings.startWithWindows);
      return;
    }
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: !!settings.startWithWindows });
    } else {
      app.setLoginItemSettings({
        openAtLogin: !!settings.startWithWindows,
        path: process.execPath,
        args: [path.resolve(__dirname, '..', '..')]
      });
    }
  } catch (err) {
    console.error('[MeowCursor] Auto-launch toggle error:', err);
  }
}

function broadcastSettings() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('settings:updated', settings);
  }
  for (const win of overlayWindows) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('settings:updated', settings);
    }
  }
}

function applySettingsPatch(partial) {
  const prevHotkey = settings.hotkey;
  const prevScreenshots = settings.showInScreenshots;
  const prevAutoLaunch = settings.startWithWindows;

  settings = Object.assign({}, settings, partial);
  if (partial && partial.actions) {
    settings.actions = Object.assign({}, settings.actions, partial.actions);
  }
  if (partial && partial.specialActions) {
    settings.specialActions = Object.assign({}, settings.specialActions, partial.specialActions);
  }
  if (partial && partial.followers) {
    settings.followers = MeowFollowers.normalizeFollowerConfig(
      Object.assign({}, settings.followers, partial.followers)
    );
  }
  if (partial && partial.festival) {
    settings.festival = Object.assign(
      {},
      DEFAULT_SETTINGS.festival,
      settings.festival,
      typeof partial.festival === 'string' ? { mode: partial.festival } : partial.festival
    );
  }
  if (partial && partial.market) {
    settings.market = Object.assign({}, DEFAULT_SETTINGS.market, settings.market, partial.market);
  }

  saveSettings();
  broadcastSettings();
  syncSystemCursorVisibility();
  updateTrayMenu();

  if (settings.hotkey !== prevHotkey) registerAppHotkey();
  if (settings.showInScreenshots !== prevScreenshots) updateOverlayProtection();
  if (settings.startWithWindows !== prevAutoLaunch) applyAutoLaunch();

  return settings;
}

function quitCleanly() {
  isQuitting = true;
  if (topmostInterval) {
    clearInterval(topmostInterval);
    topmostInterval = null;
  }
  globalShortcut.unregisterAll();
  stopNativeHook();
  destroyOverlayWindows();
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.destroy();
  }
  app.quit();
}

// ==================== MARKET & AUTO-UPDATE HELPERS ====================
function getBundledMarketSamplesRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'market-samples')
    : path.resolve(__dirname, '..', '..', 'market-samples');
}

function getUserPetsRoot() {
  return path.join(app.getPath('userData'), 'pets');
}

function isInsideDir(targetPath, baseDir) {
  const rel = path.relative(baseDir, targetPath);
  return Boolean(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

function resolveSafeMarketReadPath(relPath) {
  if (!MeowMarket.isSafeRelativePath(relPath)) {
    throw new Error('Refusing unsafe relative path');
  }
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.startsWith('market-samples/')) {
    const sub = normalized.slice('market-samples/'.length);
    const root = getBundledMarketSamplesRoot();
    const full = path.resolve(root, sub);
    if (!isInsideDir(full, root)) throw new Error('Path escapes market-samples');
    return full;
  }
  if (normalized.startsWith('pets/')) {
    const sub = normalized.slice('pets/'.length);
    const root = getUserPetsRoot();
    const full = path.resolve(root, sub);
    if (!isInsideDir(full, root)) throw new Error('Path escapes user pets');
    return full;
  }
  throw new Error('Unsupported local market path prefix');
}

function resolveSafeUserPetWritePath(relPath) {
  if (!MeowMarket.isSafeRelativePath(relPath)) {
    throw new Error('Refusing unsafe user pet path');
  }
  const normalized = relPath.replace(/\\/g, '/');
  const sub = normalized.startsWith('pets/') ? normalized.slice('pets/'.length) : normalized;
  const root = getUserPetsRoot();
  const full = path.resolve(root, sub);
  if (!isInsideDir(full, root) || !/\.catcursor$/i.test(full)) {
    throw new Error('Invalid user pet destination');
  }
  return full;
}

// ==================== IPC HANDLERS ====================
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:update', (_ev, partial) => applySettingsPatch(partial));
ipcMain.handle('market:readLocalFile', async (_ev, relPath) => {
  const full = resolveSafeMarketReadPath(relPath);
  return fs.promises.readFile(full, 'utf8');
});
ipcMain.handle('market:writeUserPet', async (_ev, relPath, contents) => {
  if (typeof contents !== 'string' || MeowMarket.byteLength(contents) > MeowMarket.MARKET_LIMITS.maxPackageBytes) {
    throw new Error('Invalid or oversized pet package');
  }
  const full = resolveSafeUserPetWritePath(relPath);
  await fs.promises.mkdir(path.dirname(full), { recursive: true });
  await fs.promises.writeFile(full, contents, 'utf8');
  return true;
});
ipcMain.handle('market:deleteUserPet', async (_ev, relPath) => {
  const full = resolveSafeUserPetWritePath(relPath);
  await fs.promises.unlink(full).catch(() => {});
  return true;
});
ipcMain.handle('market:fetchText', async (_ev, url) => {
  if (!MeowMarket.isAllowedRemoteUrl(url)) {
    throw new Error('Only HTTPS (or localhost) community index/pack URLs are allowed');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: 'application/json, text/plain, */*',
        'user-agent': 'MeowCursor-Market/' + app.getVersion()
      }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    if (MeowMarket.byteLength(text) > MeowMarket.MARKET_LIMITS.maxPackageBytes) {
      throw new Error('Remote payload exceeds 8 MB limit');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
});
ipcMain.handle('update:check', async () =>
  MeowUpdater.checkLatestRelease({
    currentVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch
  })
);
ipcMain.handle('update:openUrl', async (_ev, url) => {
  const target = MeowUpdater.isAllowedReleaseUrl(url) ? url : MeowUpdater.REPO_RELEASES_PAGE;
  await shell.openExternal(target);
  return true;
});
ipcMain.on('window:minimize', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.minimize();
});
ipcMain.on('window:hide', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.hide();
    if (IS_MAC && app.dock) app.dock.hide();
  }
});
ipcMain.on('app:quit', () => quitCleanly());
ipcMain.on('cursor:restore', () => sendHookCommand('CURSOR_FORCE_RESTORE'));
ipcMain.on('system:openAccessibility', () => openMacAccessibilitySettings());

// ==================== LIFECYCLE ====================
app.on('second-instance', () => {
  createSettingsWindow();
});

app.on('activate', () => {
  createSettingsWindow();
});

app.whenReady().then(() => {
  loadSettings();

  const initWindows = () => {
    createOverlayWindows();
    createSettingsWindow();
    createTray();
    registerAppHotkey();
    startNativeHook();

    if (settings.autoCheckUpdates) {
      setTimeout(async () => {
        if (isQuitting) return;
        const info = await MeowUpdater.checkLatestRelease({
          currentVersion: app.getVersion(),
          platform: process.platform,
          arch: process.arch
        });
        if (info && info.ok && info.hasUpdate && settingsWindow && !settingsWindow.isDestroyed()) {
          settingsWindow.webContents.send('update:available', info);
        }
      }, 4500);
    }
  };

  // On Linux X11 compositors, waiting briefly after ready ensures RGBA transparency initializes cleanly
  if (IS_LINUX) {
    setTimeout(initWindows, 180);
  } else {
    initWindows();
  }

  // Keep overlays in sync when displays are plugged/unplugged or scaled
  let displayDebounce = null;
  const rebuildOverlays = () => {
    clearTimeout(displayDebounce);
    displayDebounce = setTimeout(() => {
      if (!isQuitting) createOverlayWindows();
    }, 300);
  };
  screen.on('display-added', rebuildOverlays);
  screen.on('display-removed', rebuildOverlays);
  screen.on('display-metrics-changed', rebuildOverlays);

  // Periodically assert full monitor bounds (covering Taskbar) & screen-saver topmost Z-order
  topmostInterval = setInterval(() => {
    if (!settings.enabled || isQuitting) return;
    for (const win of overlayWindows) {
      if (win && !win.isDestroyed()) {
        if (IS_WIN && win._targetDisplayBounds) {
          const b = win.getBounds();
          const t = win._targetDisplayBounds;
          if (b.x !== t.x || b.y !== t.y || b.width !== t.width || b.height !== t.height) {
            win.setBounds(t);
          }
        }
        win.setAlwaysOnTop(true, 'screen-saver', IS_MAC ? 1 : 0);
        if (typeof win.moveTop === 'function') win.moveTop();
      }
    }
  }, 1500);
});

app.on('before-quit', () => {
  isQuitting = true;
  stopNativeHook();
});

app.on('window-all-closed', (e) => {
  // Keep running in system tray / menu bar unless explicitly quitting
  if (!isQuitting) {
    e.preventDefault();
  }
});

process.on('SIGINT', () => quitCleanly());
process.on('SIGTERM', () => quitCleanly());
process.on('uncaughtException', (err) => {
  console.error('[MeowCursor] Uncaught exception:', err);
  stopNativeHook();
});
