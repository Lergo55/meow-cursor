const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  screen,
  globalShortcut,
  nativeImage
} = require('electron');

const { DEFAULT_SETTINGS } = require('../shared/config');
const { createCatIconPng } = require('./trayIcon');

const mac = process.platform === 'darwin';
const helperName = mac ? 'mac-hook' : 'win-hook.exe';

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
let isQuitting = false;
let currentHotkey = null;
let topmostInterval = null;
let primaryOverlayReady = false;
let lastCursorDip = null;

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const file = getSettingsPath();
    if (fs.existsSync(file)) {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      settings = Object.assign({}, DEFAULT_SETTINGS, raw, {
        actions: Object.assign({}, DEFAULT_SETTINGS.actions, raw.actions || {})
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

// ==================== NATIVE HOOK & CURSOR HELPER ====================
function sendHookCommand(cmd) {
  if (hookProc && hookProc.stdin && !hookProc.killed && hookProc.stdin.writable) {
    try {
      hookProc.stdin.write(cmd + '\n');
    } catch (_) {}
  }
}

function getNativeHwndString(win) {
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
  if (mac) return;
  const hwnds = overlayWindows
    .map((w) => getNativeHwndString(w))
    .filter(Boolean);
  if (hwnds.length > 0) {
    sendHookCommand('OVERLAY_HWNDS ' + hwnds.join(','));
  }
  sendHookCommand(settings.enabled ? 'OVERLAY_ACTIVE' : 'OVERLAY_PAUSED');
}

function syncSystemCursorVisibility() {
  const shouldHideOsCursor = primaryOverlayReady && settings.enabled && settings.pointerMode !== 'own';
  sendHookCommand(shouldHideOsCursor ? 'CURSOR_HIDE' : 'CURSOR_RESTORE');
  if (!mac) sendHookCommand(settings.enabled ? 'OVERLAY_ACTIVE' : 'OVERLAY_PAUSED');
}

function broadcastHookEvent(payload) {
  for (const win of overlayWindows) {
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send('hook:event', payload);
    }
  }
}

function convertPhysicalPoint(px, py) {
  if (mac) return { x: px, y: py };
  try {
    return screen.screenToDipPoint({ x: px, y: py });
  } catch (_) {
    return { x: px, y: py };
  }
}

function startNativeHook() {
  const exePath = app.isPackaged
    ? path.join(process.resourcesPath, 'native', 'bin', helperName)
    : path.join(__dirname, '..', '..', 'native', 'bin', helperName);
  if (!fs.existsSync(exePath)) {
    console.error('[MeowCursor] Native hook executable not found at:', exePath);
    return;
  }

  hookProc = spawn(exePath, [String(process.pid)], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  });

  hookProc.stdin.on('error', err => console.error(helperName, err));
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

  hookProc.on('error', err => console.error(helperName, err));
  hookProc.stderr.on('data', (chunk) => {
    console.error('[native helper]', chunk.toString('utf8'));
  });

  hookProc.on('exit', () => {
    hookProc = null;
    if (!isQuitting) {
      setTimeout(() => {
        if (!isQuitting && !hookProc) startNativeHook();
      }, 1500);
    }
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
  if (code === 'M' && parts.length >= 3) {
    const dip = convertPhysicalPoint(Number(parts[1]), Number(parts[2]));
    lastCursorDip = dip;
    broadcastHookEvent({ type: 'move', x: dip.x, y: dip.y });
    return;
  }
  if (code === 'D' && parts.length >= 4) {
    const dip = convertPhysicalPoint(Number(parts[2]), Number(parts[3]));
    broadcastHookEvent({ type: 'down', button: Number(parts[1]), x: dip.x, y: dip.y });
    return;
  }
  if (code === 'U' && parts.length >= 4) {
    const dip = convertPhysicalPoint(Number(parts[2]), Number(parts[3]));
    broadcastHookEvent({ type: 'up', button: Number(parts[1]), x: dip.x, y: dip.y });
    return;
  }
  if (code === 'W' && parts.length >= 4) {
    const dip = convertPhysicalPoint(Number(parts[2]), Number(parts[3]));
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
  primaryOverlayReady = false;
  syncSystemCursorVisibility();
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

    const win = new BrowserWindow({
      x,
      y,
      width,
      height,
      transparent: true,
      frame: false,
      resizable: false,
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
    });

    win.setIgnoreMouseEvents(true, { forward: false });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setContentProtection(!settings.showInScreenshots);

    if (mac) win.setBounds(d.bounds);
    const query = `?x=${x}&y=${y}&w=${width}&h=${height}&primary=${isPrimary ? '1' : '0'}`;
    win.loadFile(path.join(__dirname, '..', 'overlay', 'overlay.html'), {
      search: query
    });

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.showInactive();
        win.setAlwaysOnTop(true, 'screen-saver');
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

    if (mac) {
      win.webContents.on('render-process-gone', () => {
        primaryOverlayReady = false;
        applySettingsPatch({ pointerMode: 'own' });
      });
    }
    overlayWindows.push(win);
  }
}

function updateOverlayProtection() {
  const protect = !settings.showInScreenshots;
  for (const win of overlayWindows) {
    if (win && !win.isDestroyed()) {
      win.setContentProtection(protect);
    }
  }
}

// ==================== MAIN SETTINGS WINDOW ====================
function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const iconImg = nativeImage.createFromBuffer(createCatIconPng(64, false));

  settingsWindow = new BrowserWindow({
    width: 840,
    height: 585,
    minWidth: 780,
    minHeight: 540,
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

  settingsWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      settingsWindow.hide();
    }
  });
}

// ==================== TRAY & HOTKEY & AUTO-START ====================
function updateTrayMenu() {
  if (!tray) return;
  const zh = settings.language !== 'en';
  const iconBuf = createCatIconPng(mac ? 18 : 32, !settings.enabled);
  tray.setImage(nativeImage.createFromBuffer(iconBuf));
  tray.setToolTip(
    zh
      ? `MeowCursor — ${settings.enabled ? '运行中' : '已暂停'} (${settings.hotkey})`
      : `MeowCursor — ${settings.enabled ? 'Active' : 'Paused'} (${settings.hotkey})`
  );

  const menu = Menu.buildFromTemplate([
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
      click: () => mac ? applySettingsPatch({ pointerMode: 'own' }) : sendHookCommand('CURSOR_FORCE_RESTORE')
    },
    { type: 'separator' },
    {
      label: zh ? '退出 MeowCursor' : 'Quit MeowCursor',
      click: () => quitCleanly()
    }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const iconImg = nativeImage.createFromBuffer(createCatIconPng(mac ? 18 : 32, !settings.enabled));
  tray = new Tray(iconImg);
  if (!mac) tray.on('click', () => {
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible()) {
      settingsWindow.focus();
    } else {
      createSettingsWindow();
    }
  });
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

function applyAutoLaunch() {
  try {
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

// ==================== IPC HANDLERS ====================
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:update', (_ev, partial) => applySettingsPatch(partial));
ipcMain.on('window:minimize', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.minimize();
});
ipcMain.on('window:hide', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.hide();
});
ipcMain.on('app:quit', () => quitCleanly());
ipcMain.on('cursor:restore', () => mac ? applySettingsPatch({ pointerMode: 'own' }) : sendHookCommand('CURSOR_FORCE_RESTORE'));

// ==================== LIFECYCLE ====================
app.on('second-instance', () => {
  createSettingsWindow();
});

app.whenReady().then(() => {
  if (mac) {
    settings.pointerMode = 'own';
    // Electron supplies screen coordinates in logical points across Retina displays.
    const track = () => {
      if (!settings.enabled || isQuitting) return;
      const { x, y } = screen.getCursorScreenPoint();
      if (lastCursorDip?.x !== x || lastCursorDip?.y !== y) handleHookLine(`M ${x} ${y}`);
    };
    track();
    setInterval(track, 16);
    app.on('activate', createSettingsWindow);
  }
  loadSettings();
  createOverlayWindows();
  createSettingsWindow();
  createTray();
  registerAppHotkey();
  startNativeHook();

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

  // Periodically assert screen-saver topmost Z-order (e.g. above Windows Taskbar)
  if (!mac) topmostInterval = setInterval(() => {
    if (!settings.enabled || isQuitting) return;
    for (const win of overlayWindows) {
      if (win && !win.isDestroyed()) {
        win.setAlwaysOnTop(true, 'screen-saver');
      }
    }
  }, 2500);
});

app.on('before-quit', () => {
  isQuitting = true;
  stopNativeHook();
});

app.on('window-all-closed', (e) => {
  // Keep running in system tray unless explicitly quitting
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
