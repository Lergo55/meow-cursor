const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('meowAPI', {
  platform: process.platform,
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  onSettingsUpdated: (cb) => {
    const handler = (_event, next) => cb(next);
    ipcRenderer.on('settings:updated', handler);
    return () => ipcRenderer.removeListener('settings:updated', handler);
  },
  onHookEvent: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('hook:event', handler);
    return () => ipcRenderer.removeListener('hook:event', handler);
  },
  onPermissionNeeded: (cb) => {
    const handler = (_event, kind) => cb(kind);
    ipcRenderer.on('system:permissionNeeded', handler);
    return () => ipcRenderer.removeListener('system:permissionNeeded', handler);
  },
  onUpdateAvailable: (cb) => {
    const handler = (_event, info) => cb(info);
    ipcRenderer.on('update:available', handler);
    return () => ipcRenderer.removeListener('update:available', handler);
  },
  marketReadLocalFile: (relPath) => ipcRenderer.invoke('market:readLocalFile', relPath),
  marketWriteUserPet: (relPath, contents) => ipcRenderer.invoke('market:writeUserPet', relPath, contents),
  marketDeleteUserPet: (relPath) => ipcRenderer.invoke('market:deleteUserPet', relPath),
  marketFetchText: (url) => ipcRenderer.invoke('market:fetchText', url),
  checkUpdates: () => ipcRenderer.invoke('update:check'),
  openReleaseUrl: (url) => ipcRenderer.invoke('update:openUrl', url),
  openAccessibilitySettings: () => ipcRenderer.send('system:openAccessibility'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  hideWindow: () => ipcRenderer.send('window:hide'),
  quitApp: () => ipcRenderer.send('app:quit'),
  restoreCursor: () => ipcRenderer.send('cursor:restore')
});
