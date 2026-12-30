'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { loadCatalogData, resolveFeatures } = require('./resolver.cjs');
const {
  listDrives,
  flashFirmwareToDrive,
  ejectDrive,
  readCameraLog,
  writeCompanionFile,
  sha256File,
  inspectDcalFile,
} = require('./drives.cjs');
const {
  detectEnvironment,
  runModularBuild,
  cancelActiveBuild,
  prepareStockInputsFromDat,
  installPythonDeps,
} = require('./builder.cjs');
const {
  inspectActiveKeys,
  downloadUpstreamKeys,
  importLocalKeysDir,
  clearCachedKeys,
} = require('./keys.cjs');
const {
  buildModuleAwareDefaultConfig,
  encodeFn3,
  decodeFn3,
  getSlotCatalogForUi,
} = require('./fn3.cjs');

let mainWindow = null;

function createWindow() {
  const isMac = process.platform === 'darwin';
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b0d11',
    title: 'A7R5 Studio Workbench',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 16, y: 16 } : undefined,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.VITE_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendEvent(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

app.whenReady().then(() => {
  // Feature catalog & resolver
  ipcMain.handle('catalog:get', () => loadCatalogData());
  ipcMain.handle('features:resolve', (_e, selectedIds) => resolveFeatures(selectedIds));

  // Environment detection, 1-click dependency install & stock 4.00 DAT unpacker
  ipcMain.handle('env:detect', (_e, overrides) => detectEnvironment({ ...(overrides || {}), userDataDir: app.getPath('userData') }));
  ipcMain.handle('env:installPyDeps', (_e, pythonPath) => {
    return installPythonDeps(pythonPath, (ev) => sendEvent('prep:progress', ev));
  });
  ipcMain.handle('stock:prepareFromDat', (_e, opts = {}) => {
    return prepareStockInputsFromDat(
      { ...opts, userDataDir: app.getPath('userData') },
      (ev) => sendEvent('prep:progress', ev),
    );
  });
  ipcMain.handle('assets:inspect', (_e, assetsRoot) => {
    const res = {
      assetsRoot: assetsRoot || '',
      hasFilter30: false,
      hasFilter15: false,
      hasDcalV3: false,
      hasLensWb: false,
      hasFalseColorLut: false,
      curatedSoundCount: 0,
      communitySoundCount: 0,
      totalUniqueSounds: 0,
    };
    if (!assetsRoot || !fs.existsSync(assetsRoot)) return res;
    res.hasFilter30 = fs.existsSync(path.join(assetsRoot, 'filter-bundles/自用三十款.bin'));
    res.hasFilter15 = fs.existsSync(path.join(assetsRoot, 'filter-bundles/常用十五款.bin'));
    const dcalPath = ['tools/display-cal-cam/solver/DCAL.BIN', 'dcal/DCAL.BIN']
      .map((r) => path.join(assetsRoot, r))
      .find((p) => fs.existsSync(p));
    if (dcalPath) res.hasDcalV3 = Boolean(inspectDcalFile(dcalPath).isV3);
    res.hasLensWb = fs.existsSync(path.join(assetsRoot, 'lenswb/LENSWB.BIN'));
    res.hasFalseColorLut = fs.existsSync(path.join(assetsRoot, 'firmware/r5/luts/SLOG3_FalseColor_ARRI.cube'));
    const seen = new Set();
    const sDir = path.join(assetsRoot, 'sounds');
    if (fs.existsSync(sDir)) {
      for (const f of fs.readdirSync(sDir)) {
        if (f.toUpperCase().endsWith('.R5S') && !f.startsWith('._')) {
          res.curatedSoundCount += 1;
          seen.add(f.toLowerCase());
        }
      }
    }
    const cDir = path.join(assetsRoot, 'sounds/community-67');
    if (fs.existsSync(cDir)) {
      for (const f of fs.readdirSync(cDir)) {
        if (f.toUpperCase().endsWith('.R5S') && !f.startsWith('._')) {
          res.communitySoundCount += 1;
          seen.add(f.toLowerCase());
        }
      }
    }
    res.totalUniqueSounds = seen.size;
    return res;
  });
  ipcMain.handle('dialog:pickFile', async (_e, opts = {}) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: opts.title || '选择文件',
      properties: ['openFile'],
      filters: opts.filters || [],
    });
    return res.canceled ? null : res.filePaths[0];
  });
  ipcMain.handle('dialog:pickDir', async (_e, opts = {}) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: opts.title || '选择文件夹',
      properties: ['openDirectory', 'createDirectory'],
    });
    return res.canceled ? null : res.filePaths[0];
  });
  ipcMain.handle('dialog:saveFile', async (_e, opts = {}) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: opts.title || '保存文件',
      defaultPath: opts.defaultPath || '',
      filters: opts.filters || [],
    });
    return res.canceled ? null : res.filePath;
  });
  ipcMain.handle('shell:openPath', (_e, p) => shell.showItemInFolder(p));
  ipcMain.handle('shell:openExternal', (_e, url) => shell.openExternal(url));
  ipcMain.handle('file:hash', (_e, p) => sha256File(p));

  // Upstream zero-storage signing keys (fetched on demand from gamelab.phd Cloudflare proxy)
  ipcMain.handle('keys:inspect', (_e, opts = {}) => {
    return inspectActiveKeys({
      userDataDir: app.getPath('userData'),
      inputsJson: opts.inputsJson,
      customKeysDir: opts.customKeysDir,
    });
  });
  ipcMain.handle('keys:download', async (_e, opts = {}) => {
    return downloadUpstreamKeys({
      userDataDir: app.getPath('userData'),
      baseUrl: opts.baseUrl,
      allowFallback: opts.allowFallback !== false,
    });
  });
  ipcMain.handle('keys:importDir', async (_e, sourceDir) => {
    return importLocalKeysDir({
      sourceDir,
      userDataDir: app.getPath('userData'),
    });
  });
  ipcMain.handle('keys:clear', () => {
    return clearCachedKeys({ userDataDir: app.getPath('userData') });
  });

  // Modular firmware builder
  ipcMain.handle('build:start', async (_e, opts) => {
    return runModularBuild({ ...opts, userDataDir: app.getPath('userData') }, (ev) => sendEvent('build:event', ev));
  });
  ipcMain.handle('build:cancel', () => cancelActiveBuild());

  // Cross-platform SD card scanner, safe flasher, assets & camera logs
  ipcMain.handle('drives:list', () => listDrives());
  ipcMain.handle('drives:flash', async (_e, { sourcePath, mountPath }) => {
    return flashFirmwareToDrive(sourcePath, mountPath, (ev) => sendEvent('flash:progress', ev));
  });
  ipcMain.handle('drives:eject', (_e, mountPath) => ejectDrive(mountPath));
  ipcMain.handle('drives:readLog', (_e, filePath) => readCameraLog(filePath));
  ipcMain.handle('drives:deployCompanion', (_e, { mountPath, fileName, sourcePath }) => {
    return writeCompanionFile(mountPath, fileName, sourcePath, false);
  });
  ipcMain.handle('drives:deployAssetsPack', async (_e, {
    mountPath,
    assetsRoot,
    enabledFeatures,
    filterBundle = '30',
    soundPack = 'full60',
  }) => {
    if (!assetsRoot || !fs.existsSync(assetsRoot)) throw new Error('未找到资源仓库目录');
    const deployed = [];
    const tryCopy = (relPath, dstName) => {
      const full = path.join(assetsRoot, relPath);
      if (fs.existsSync(full)) {
        writeCompanionFile(mountPath, dstName, full, false);
        deployed.push(dstName);
        return true;
      }
      return false;
    };
    if (filterBundle === '15') {
      if (!tryCopy('filter-bundles/常用十五款.bin', 'R5NATIVE.BIN')) {
        tryCopy('filter-bundles/自用三十款.bin', 'R5NATIVE.BIN');
      }
    } else if (filterBundle !== 'none') {
      if (!tryCopy('filter-bundles/自用三十款.bin', 'R5NATIVE.BIN')) {
        tryCopy('filter-bundles/常用十五款.bin', 'R5NATIVE.BIN');
      }
    }
    if (enabledFeatures?.dcal_lcd) {
      const dcalCandidates = [
        'tools/display-cal-cam/solver/DCAL.BIN',
        'dcal/DCAL.BIN',
      ];
      let copiedDcal = false;
      for (const rel of dcalCandidates) {
        const full = path.join(assetsRoot, rel);
        if (!fs.existsSync(full)) continue;
        const info = inspectDcalFile(full);
        if (info.isV3) {
          writeCompanionFile(mountPath, 'DCAL.BIN', full, false);
          deployed.push('DCAL.BIN (DCL3 v3 · 864B)');
          copiedDcal = true;
          break;
        }
      }
      if (!copiedDcal) {
        deployed.push('⚠️ 未找到 864B DCL3 v3 DCAL.BIN（旧 800B DCL2 已跳过）');
      }
    }
    if (enabledFeatures?.lens_wb_cal) tryCopy('lenswb/LENSWB.BIN', 'LENSWB.BIN');
    if (enabledFeatures?.fn_3pages) {
      const fnBuf = encodeFn3(buildModuleAwareDefaultConfig(enabledFeatures));
      writeCompanionFile(mountPath, 'FN3CFG.BIN', fnBuf, true);
      deployed.push('FN3CFG.BIN (模块化定制)');
    }
    if (enabledFeatures?.custom_audio_4ch && soundPack !== 'none') {
      const MAX_CAMERA_SOUNDS = 60; // Firmware R5SOUND_MAX_FILES = 60
      const soundList = [];
      const seenNames = new Set();
      const collectDir = (dirPath) => {
        if (!fs.existsSync(dirPath)) return;
        for (const f of fs.readdirSync(dirPath).sort()) {
          if (f.toUpperCase().endsWith('.R5S') && !f.startsWith('._')) {
            const key = f.toLowerCase();
            if (!seenNames.has(key)) {
              seenNames.add(key);
              soundList.push({ name: f, full: path.join(dirPath, f) });
            }
          }
        }
      };
      collectDir(path.join(assetsRoot, 'sounds'));
      if (soundPack === 'full60') {
        collectDir(path.join(assetsRoot, 'sounds/community-67'));
      }
      const limit = soundPack === 'full60' ? MAX_CAMERA_SOUNDS : soundList.length;
      for (const item of soundList.slice(0, limit)) {
        writeCompanionFile(mountPath, item.name, item.full, false);
        deployed.push(item.name);
      }
    }
    if (enabledFeatures?.cinema_mlut) {
      const cubeSrc = path.join(assetsRoot, 'firmware/r5/luts/SLOG3_FalseColor_ARRI.cube');
      if (fs.existsSync(cubeSrc)) {
        const lutDir = path.join(mountPath, 'PRIVATE', 'SONY', 'PRO', 'LUT');
        fs.mkdirSync(lutDir, { recursive: true });
        writeCompanionFile(lutDir, 'SLOG3_FalseColor_ARRI.cube', cubeSrc, false);
        deployed.push('PRIVATE/SONY/PRO/LUT/SLOG3_FalseColor_ARRI.cube');
      }
    }
    return { ok: true, deployed };
  });

  // 3-Page Fn Configurator
  ipcMain.handle('fn3:catalog', () => getSlotCatalogForUi());
  ipcMain.handle('fn3:defaultForFeatures', (_e, enabledMap) => buildModuleAwareDefaultConfig(enabledMap));
  ipcMain.handle('fn3:saveToFile', async (_e, { cfg, filePath }) => {
    const buf = encodeFn3(cfg);
    fs.writeFileSync(filePath, buf);
    return { ok: true, bytes: buf.length, filePath };
  });
  ipcMain.handle('fn3:writeToDrive', async (_e, { cfg, mountPath, resetZero }) => {
    const buf = resetZero ? Buffer.alloc(0) : encodeFn3(cfg);
    return writeCompanionFile(mountPath, 'FN3CFG.BIN', buf, true);
  });
  ipcMain.handle('fn3:loadFromFile', async (_e, filePath) => {
    const buf = fs.readFileSync(filePath);
    return decodeFn3(buf);
  });

  createWindow();

  // Optional automated visual verification mode (--capture-dir /path)
  const capIdx = process.argv.indexOf('--capture-dir');
  if (capIdx !== -1 && process.argv[capIdx + 1]) {
    const capDir = process.argv[capIdx + 1];
    fs.mkdirSync(capDir, { recursive: true });
    mainWindow.webContents.once('did-finish-load', async () => {
      const tabs = ['guide', 'matrix', 'builder', 'flasher', 'fn3', 'trust', 'env'];
      for (const tab of tabs) {
        await mainWindow.webContents.executeJavaScript(`window.__a7r5SetTab && window.__a7r5SetTab('${tab}')`);
        await new Promise((r) => setTimeout(r, 450));
        const img = await mainWindow.webContents.capturePage();
        fs.writeFileSync(path.join(capDir, `${tab}.png`), img.toPNG());
      }
      app.quit();
    });
  }

  // Optional automated packaged-.app end-to-end IPC self-test (--selftest-ipc /tmp/out)
  const stIdx = process.argv.indexOf('--selftest-ipc');
  if (stIdx !== -1 && process.argv[stIdx + 1]) {
    const stDir = process.argv[stIdx + 1];
    fs.mkdirSync(stDir, { recursive: true });
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        const report = await mainWindow.webContents.executeJavaScript(`(async () => {
          const env = await window.a7r5.detectEnvironment();
          const cat = await window.a7r5.getCatalog();
          const icePreset = cat.presets.find((p) => p.id === 'ice_cool_pure');
          const resolved = await window.a7r5.resolveFeatures(icePreset.features);
          const fn3 = await window.a7r5.getFn3Default(resolved.enabled);
          const drives = await window.a7r5.listDrives();
          const stages = [];
          const off = window.a7r5.onBuildEvent((ev) => {
            if (ev.type === 'stage_done') stages.push(ev.stage);
          });
          const buildRes = await window.a7r5.startBuild({
            python: env.python,
            clang: env.clang,
            firmwareRoot: env.firmwareRoot,
            toolboxCore: env.toolboxCore,
            inputsJson: env.inputsJson,
            a7crDat: env.a7crDat,
            donorCache: env.donorCache,
            e2fsck: env.e2fsck,
            outputRoot: ${JSON.stringify(stDir)},
            version: '4.47',
            stage: 'components',
            resolvedFeatures: resolved,
          });
          off();
          return {
            ok: true,
            envDetected: { python: !!env.python, clang: !!env.clang, e2fsck: !!env.e2fsck, firmwareRoot: !!env.firmwareRoot },
            enabledCount: resolved.budget.enabled_count,
            fn3StillPages: fn3.stillPages ? fn3.stillPages.length : 0,
            fn3MoviePages: fn3.moviePages ? fn3.moviePages.length : 0,
            drivesCount: drives.length,
            stages,
            buildPassed: buildRes.report && buildRes.report.passed,
            apSha: buildRes.report && buildRes.report.components && buildRes.report.components.AP && buildRes.report.components.AP.sha256,
          };
        })()`);
        fs.writeFileSync(path.join(stDir, 'selftest_report.json'), JSON.stringify(report, null, 2));
        app.exit(0);
      } catch (err) {
        fs.writeFileSync(path.join(stDir, 'selftest_error.txt'), String(err && err.stack || err));
        app.exit(2);
      }
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
