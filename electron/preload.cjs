'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('a7r5', {
  platform: process.platform,
  arch: process.arch,

  getCatalog: () => ipcRenderer.invoke('catalog:get'),
  resolveFeatures: (selectedIds) => ipcRenderer.invoke('features:resolve', selectedIds),

  detectEnvironment: (overrides) => ipcRenderer.invoke('env:detect', overrides),
  installPythonDeps: (pythonPath) => ipcRenderer.invoke('env:installPyDeps', pythonPath),
  prepareStockFromDat: (opts) => ipcRenderer.invoke('stock:prepareFromDat', opts),
  inspectAssets: (assetsRoot) => ipcRenderer.invoke('assets:inspect', assetsRoot),
  onPrepProgress: (cb) => {
    const listener = (_e, ev) => cb(ev);
    ipcRenderer.on('prep:progress', listener);
    return () => ipcRenderer.removeListener('prep:progress', listener);
  },
  pickFile: (opts) => ipcRenderer.invoke('dialog:pickFile', opts),
  pickDir: (opts) => ipcRenderer.invoke('dialog:pickDir', opts),
  saveFile: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  hashFile: (p) => ipcRenderer.invoke('file:hash', p),

  inspectKeys: (opts) => ipcRenderer.invoke('keys:inspect', opts),
  downloadKeys: (opts) => ipcRenderer.invoke('keys:download', opts),
  importKeysDir: (sourceDir) => ipcRenderer.invoke('keys:importDir', sourceDir),
  clearKeys: () => ipcRenderer.invoke('keys:clear'),

  startBuild: (opts) => ipcRenderer.invoke('build:start', opts),
  cancelBuild: () => ipcRenderer.invoke('build:cancel'),
  onBuildEvent: (cb) => {
    const listener = (_e, ev) => cb(ev);
    ipcRenderer.on('build:event', listener);
    return () => ipcRenderer.removeListener('build:event', listener);
  },

  listDrives: () => ipcRenderer.invoke('drives:list'),
  flashFirmware: (sourcePath, mountPath) => ipcRenderer.invoke('drives:flash', { sourcePath, mountPath }),
  ejectDrive: (mountPath) => ipcRenderer.invoke('drives:eject', mountPath),
  readCameraLog: (filePath) => ipcRenderer.invoke('drives:readLog', filePath),
  deployCompanion: (mountPath, fileName, sourcePath) =>
    ipcRenderer.invoke('drives:deployCompanion', { mountPath, fileName, sourcePath }),
  deployAssetsPack: (mountPath, assetsRoot, enabledFeatures, opts = {}) =>
    ipcRenderer.invoke('drives:deployAssetsPack', { mountPath, assetsRoot, enabledFeatures, ...opts }),
  onFlashProgress: (cb) => {
    const listener = (_e, ev) => cb(ev);
    ipcRenderer.on('flash:progress', listener);
    return () => ipcRenderer.removeListener('flash:progress', listener);
  },

  getFn3Catalog: () => ipcRenderer.invoke('fn3:catalog'),
  getFn3Default: (enabledMap) => ipcRenderer.invoke('fn3:defaultForFeatures', enabledMap),
  saveFn3ToFile: (cfg, filePath) => ipcRenderer.invoke('fn3:saveToFile', { cfg, filePath }),
  writeFn3ToDrive: (cfg, mountPath, resetZero = false) =>
    ipcRenderer.invoke('fn3:writeToDrive', { cfg, mountPath, resetZero }),
  loadFn3FromFile: (filePath) => ipcRenderer.invoke('fn3:loadFromFile', filePath),
});
