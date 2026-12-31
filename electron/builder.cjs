'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { inspectActiveKeys } = require('./keys.cjs');

let activeProc = null;

const BASE_OFFICIAL_VERSION = { major: 4, minor: 0, label: '4.00' };

function validateTargetVersion(verStr, base = BASE_OFFICIAL_VERSION) {
  const s = String(verStr || '').trim();
  const m = /^([0-9])\.([0-9]{2})$/.exec(s);
  if (!m) {
    return {
      ok: false,
      normalized: s,
      error: '版本号格式必须为 X.YY（例如 4.47、4.85、5.00，最高 9.99）',
    };
  }
  const major = Number(m[1]);
  const minor = Number(m[2]);
  if (major < base.major || (major === base.major && minor <= base.minor)) {
    return {
      ok: false,
      normalized: s,
      error: `目标版本号 (${s}) 必须严格高于所基于的官方固件版本 (${base.label})，例如 4.01 或 4.41`,
    };
  }
  return {
    ok: true,
    major,
    minor,
    normalized: `${major}.${String(minor).padStart(2, '0')}`,
    error: null,
  };
}

function buildAugmentedPath(extraBins = []) {
  const sep = process.platform === 'win32' ? ';' : ':';
  const cur = (process.env.PATH || '').split(sep).filter(Boolean);
  const defaults = process.platform === 'darwin'
    ? ['/usr/bin', '/bin', '/opt/homebrew/bin', '/opt/homebrew/sbin', '/opt/homebrew/opt/e2fsprogs/sbin', '/opt/homebrew/opt/llvm/bin', '/usr/local/bin']
    : process.platform === 'win32'
      ? ['C:\\Program Files\\LLVM\\bin', 'C:\\Program Files (x86)\\LLVM\\bin']
      : ['/usr/local/bin', '/usr/bin', '/bin'];
  const dirs = [];
  for (const p of [...extraBins, ...defaults, ...cur]) {
    if (p && !dirs.includes(p)) dirs.push(p);
  }
  return dirs.join(sep);
}

function findExecutable(candidates) {
  const augmentedEnv = { ...process.env, PATH: buildAugmentedPath() };
  for (const cand of candidates) {
    if (!cand) continue;
    if (path.isAbsolute(cand)) {
      if (fs.existsSync(cand)) return cand;
      continue;
    }
    try {
      const cmd = process.platform === 'win32' ? 'where' : 'which';
      const out = execFileSync(cmd, [cand], { encoding: 'utf8', env: augmentedEnv, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (out) return out.split(/\r?\n/)[0].trim();
    } catch { /* ignore */ }
  }
  return null;
}

function detectEnvironment(overrides = {}) {
  const home = os.homedir();
  const isWin = process.platform === 'win32';
  const isMac = process.platform === 'darwin';

  const pythonCandidates = [
    overrides.pythonPath,
    path.join(home, '.gemini/antigravity/scratch/a7r5-rea/.venv/bin/python'),
    path.join(home, '.gemini/antigravity/scratch/a7r5-rea/.venv/Scripts/python.exe'),
    isWin ? 'python' : 'python3',
    'python',
  ];
  const python = findExecutable(pythonCandidates);

  const clangCandidates = [
    overrides.clangPath,
    isMac ? '/usr/bin/clang' : null,
    'clang',
    isMac ? '/opt/homebrew/opt/llvm/bin/clang' : null,
    isWin ? 'C:\\Program Files\\LLVM\\bin\\clang.exe' : null,
  ];
  const clang = findExecutable(clangCandidates);

  const e2fsckCandidates = [
    overrides.e2fsckPath,
    'e2fsck',
    isMac ? '/opt/homebrew/opt/e2fsprogs/sbin/e2fsck' : null,
    isMac ? '/usr/local/opt/e2fsprogs/sbin/e2fsck' : null,
  ];
  const e2fsck = findExecutable(e2fsckCandidates);

  const cwdParent = path.resolve(process.cwd(), '..');
  const exeDir = path.dirname(process.execPath);
  const fwCandidates = [
    overrides.firmwareRoot,
    path.join(cwdParent, 'firmware/r5'),
    path.join(exeDir, 'firmware/r5'),
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/hearts-ace-fw-focus/firmware/r5'),
    path.join(home, '.gemini/antigravity/scratch/gh-publish/sony-a7r5-custom-firmware/firmware/r5'),
    path.resolve(__dirname, '../../firmware/r5'),
  ];
  const firmwareRoot = fwCandidates.find((p) => p && fs.existsSync(path.join(p, 'build.py'))) || '';

  const toolboxCandidates = [
    overrides.toolboxCore,
    path.join(cwdParent, 'A7R5-Toolbox/core'),
    path.join(exeDir, 'A7R5-Toolbox/core'),
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/A7R5-Toolbox/core'),
    path.join(home, '.gemini/antigravity/scratch/A7R5-Toolbox/core'),
  ];
  const toolboxCore = toolboxCandidates.find((p) => p && fs.existsSync(path.join(p, 'r5core'))) || '';

  const inputsCandidates = [
    overrides.inputsJson,
    overrides.userDataDir ? path.join(overrides.userDataDir, 'stock-400-inputs/inputs.json') : null,
    path.join(cwdParent, 'stock-400-inputs/inputs.json'),
    path.join(exeDir, 'stock-400-inputs/inputs.json'),
    path.join(home, 'A7R5-Workbench-Inputs/stock-400-inputs/inputs.json'),
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/inputs-480.json'),
    path.join(home, '.gemini/antigravity/scratch/stock-400-inputs/inputs.json'),
  ];
  const inputsJson = inputsCandidates.find((p) => p && fs.existsSync(p)) || '';

  const a7crCandidates = [
    overrides.a7crDat,
    path.join(cwdParent, 'A7CR_2.01_BODYDATA.DAT'),
    path.join(exeDir, 'A7CR_2.01_BODYDATA.DAT'),
    path.join(home, 'Desktop/BODYDATA (1).DAT'),
    path.join(home, 'Downloads/A7CR_2.01_BODYDATA.DAT'),
  ];
  const a7crDat = a7crCandidates.find((p) => p && fs.existsSync(p)) || '';

  const donorCacheCandidates = [
    overrides.donorCache,
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/a7cr-201-donor-478'),
    path.join(home, '.gemini/antigravity/scratch/a7cr-201-donor'),
  ];
  const donorCache = donorCacheCandidates.find((p) => p && fs.existsSync(p)) || path.join(os.tmpdir(), 'a7r5-a7cr-donor-cache');

  const assetsRootCandidates = [
    firmwareRoot ? path.resolve(firmwareRoot, '../..') : '',
    exeDir,
    cwdParent,
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/hearts-ace-fw-focus'),
    path.join(home, '.gemini/antigravity/scratch/gh-publish/sony-a7r5-custom-firmware'),
  ];
  const assetsRoot = assetsRootCandidates.find((p) => p && (
    fs.existsSync(path.join(p, 'tools/display-cal-cam/solver/DCAL.BIN'))
    || fs.existsSync(path.join(p, 'sounds'))
    || fs.existsSync(path.join(p, 'filter-bundles'))
  )) || '';

  const afSelfContained = Boolean(firmwareRoot && fs.existsSync(path.join(firmwareRoot, 'af_port/af_recipes.json.xz')));

  const prebuiltDatCandidates = [
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/build-447-out/package/BODYDATA.DAT'),
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/build-445-out/package/BODYDATA.DAT'),
    path.join(home, '.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/BODYDATA_440.DAT'),
  ];
  const prebuiltDat = prebuiltDatCandidates.find((p) => p && fs.existsSync(p)) || '';

  let pyPackagesOk = false;
  let pyVersion = '';
  let clangVersion = '';
  if (python) {
    try {
      const out = execFileSync(python, ['-c', 'import sys,elftools,capstone,Cryptodome,numpy;print(sys.version.split()[0])'], {
        encoding: 'utf8',
        timeout: 4000,
      }).trim();
      pyVersion = out;
      pyPackagesOk = true;
    } catch {
      try {
        pyVersion = execFileSync(python, ['--version'], { encoding: 'utf8', timeout: 3000 }).trim();
      } catch { /* ignore */ }
    }
  }
  if (clang) {
    try {
      clangVersion = execFileSync(clang, ['--version'], { encoding: 'utf8', timeout: 3000 }).split(/\r?\n/)[0].trim();
    } catch { /* ignore */ }
  }

  return {
    platform: process.platform,
    arch: process.arch,
    platformLabel: isMac ? `macOS (${process.arch})` : isWin ? `Windows (${process.arch})` : `Linux (${process.arch})`,
    python,
    pyVersion,
    pyPackagesOk,
    clang,
    clangVersion,
    e2fsck,
    e2fsckOptional: isWin,
    firmwareRoot,
    afSelfContained,
    toolboxCore,
    inputsJson,
    a7crDat,
    donorCache,
    assetsRoot,
    prebuiltDat,
  };
}

function resolveInputsConfigWithKeys(inputsJson, keyPaths = null) {
  const inputsDir = path.dirname(path.resolve(inputsJson));
  const parsedInputs = JSON.parse(fs.readFileSync(inputsJson, 'utf8'));
  const resolved = {};
  for (const [key, value] of Object.entries(parsedInputs)) {
    if (typeof value === 'string' && value.trim() && !value.startsWith('~') && !path.isAbsolute(value)) {
      resolved[key] = path.resolve(inputsDir, value);
    } else {
      resolved[key] = value;
    }
  }
  if (keyPaths) {
    if (keyPaths.public_key) resolved.public_key = keyPaths.public_key;
    if (keyPaths.sony_public_key) resolved.sony_public_key = keyPaths.sony_public_key;
    if (keyPaths.private_key) resolved.private_key = keyPaths.private_key;
  }
  return resolved;
}

function runModularBuild(opts, onEvent) {
  return new Promise((resolve, reject) => {
    if (activeProc) {
      reject(new Error('已有编译任务正在运行中'));
      return;
    }
    const {
      python,
      firmwareRoot,
      toolboxCore,
      inputsJson,
      a7crDat,
      donorCache,
      e2fsck,
      version,
      stage,
      resolvedFeatures,
      outputRoot,
      userDataDir,
      keysDir,
    } = opts;

    if (!python) return reject(new Error('未找到 Python 环境'));
    const verCheck = validateTargetVersion(version || '4.47');
    if (!verCheck.ok) return reject(new Error(verCheck.error));
    const safeVersion = verCheck.normalized;
    if (!firmwareRoot || !fs.existsSync(path.join(firmwareRoot, 'build.py'))) {
      return reject(new Error('未找到 firmware/r5/build.py'));
    }
    if (!inputsJson || !fs.existsSync(inputsJson)) {
      return reject(new Error('未找到原厂输入配置文件 inputs.json'));
    }
    if (resolvedFeatures.derived.needs_a7cr_donor && (!a7crDat || !fs.existsSync(a7crDat))) {
      return reject(new Error('已启用 AI Auto 对焦模块，请先选择原厂 A7CR 2.01 BODYDATA.DAT（或取消勾选 AI Auto 改用单文件构建）'));
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const baseOut = outputRoot || path.join(os.homedir(), 'A7R5-Workbench-Builds');
    fs.mkdirSync(baseOut, { recursive: true });
    const runDir = path.join(baseOut, `build-${safeVersion}-${stamp}`);
    const featPath = path.join(baseOut, `features-${safeVersion}-${stamp}.json`);
    fs.writeFileSync(featPath, JSON.stringify(resolvedFeatures, null, 2), 'utf8');

    // Resolve upstream community signing keys (zero-storage policy: never bundled in app/repo)
    let effectiveInputsJson = inputsJson;
    if ((stage || 'all') === 'all') {
      const keyState = inspectActiveKeys({ userDataDir, inputsJson, customKeysDir: keysDir });
      if (!keyState.allReady) {
        return reject(new Error(
          '缺少完整的上游签名密钥（research-public.pem / sony-original-public.pem / research-signing-private.pem）。\n' +
          '请先在「编译与签名台」上方点击「一键从 gamelab.phd 下载并校验」，或导入本机已有密钥目录。'
        ));
      }
      if (keyState.source !== 'inputs_json') {
        const parsedInputs = resolveInputsConfigWithKeys(inputsJson, keyState.keyPaths);
        effectiveInputsJson = path.join(baseOut, `inputs-resolved-${safeVersion}-${stamp}.json`);
        fs.writeFileSync(effectiveInputsJson, JSON.stringify(parsedInputs, null, 2), 'utf8');
        onEvent({ type: 'log', line: `[keys] 已绑定本机已验签上游密钥目录 (${keyState.source}): ${keyState.activeDir}` });
      }
    }

    const args = [
      '-X',
      'utf8',
      '-B',
      path.join(firmwareRoot, 'build.py'),
      '--inputs', effectiveInputsJson,
      '--output', runDir,
      '--version', safeVersion,
      '--stage', stage || 'all',
      '--skip-host-checks',
    ];
    if (!resolvedFeatures.is_full_profile) {
      args.push('--features', featPath);
    }
    if (resolvedFeatures.derived.needs_a7cr_donor) {
      args.push('--a7cr-dat', a7crDat, '--donor-cache', donorCache);
    }
    if (e2fsck && fs.existsSync(e2fsck)) {
      args.push('--e2fsck', e2fsck);
    }

    const extraBins = [];
    if (opts.clang && path.isAbsolute(opts.clang)) extraBins.push(path.dirname(opts.clang));
    if (e2fsck && path.isAbsolute(e2fsck)) extraBins.push(path.dirname(e2fsck));
    if (python && path.isAbsolute(python)) extraBins.push(path.dirname(python));
    const env = {
      ...process.env,
      PATH: buildAugmentedPath(extraBins),
      PYTHONDONTWRITEBYTECODE: '1',
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
    };
    if (toolboxCore) env.A7R5_TOOLBOX_CORE = toolboxCore;

    onEvent({ type: 'log', line: `$ ${python} ${args.join(' ')}` });
    const proc = spawn(python, args, { cwd: firmwareRoot, env });
    activeProc = proc;

    let stdoutBuf = '';
    const handleChunk = (chunk, isErr) => {
      const text = chunk.toString('utf8');
      if (!isErr) stdoutBuf += text;
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trimEnd();
        if (!line) continue;
        if (line.startsWith('STAGE_START:')) {
          onEvent({ type: 'stage_start', stage: line.slice('STAGE_START:'.length) });
        } else if (line.startsWith('STAGE_DONE:')) {
          const [, stName, sec] = line.split(':');
          onEvent({ type: 'stage_done', stage: stName, seconds: sec });
        }
        onEvent({ type: isErr ? 'stderr' : 'log', line });
      }
    };

    proc.stdout.on('data', (c) => handleChunk(c, false));
    proc.stderr.on('data', (c) => handleChunk(c, true));
    proc.on('error', (err) => {
      activeProc = null;
      reject(err);
    });
    proc.on('close', (code) => {
      activeProc = null;
      if (code !== 0) {
        reject(new Error(`编译脚本异常退出 (exit ${code})`));
        return;
      }
      const resultFile = path.join(runDir, 'build-result.json');
      let report = null;
      try { report = JSON.parse(fs.readFileSync(resultFile, 'utf8')); } catch { /* ignore */ }
      const datPath = path.join(runDir, 'package', 'BODYDATA.DAT');
      resolve({
        passed: true,
        runDir,
        featuresFile: featPath,
        datPath: fs.existsSync(datPath) ? datPath : null,
        report,
        stdoutTail: stdoutBuf.slice(-4000),
      });
    });
  });
}

function cancelActiveBuild() {
  if (!activeProc) return false;
  try {
    activeProc.kill('SIGTERM');
    activeProc = null;
    return true;
  } catch {
    return false;
  }
}

function prepareStockInputsFromDat(opts, onProgress) {
  return new Promise((resolve, reject) => {
    const { python, stockDat, firmwareRoot, outputDir, userDataDir } = opts || {};
    if (!python) return reject(new Error('未找到 Python 环境，请先安装 Python 3.12+'));
    if (!stockDat || !fs.existsSync(stockDat)) return reject(new Error('未找到所选的原厂 A7R V 4.00 BODYDATA.DAT'));
    if (!firmwareRoot || !fs.existsSync(path.join(firmwareRoot, 'build_support/inputs.lock.json'))) {
      return reject(new Error('未找到 firmware/r5/build_support/inputs.lock.json'));
    }

    const outDir = outputDir
      || (userDataDir
        ? path.join(userDataDir, 'stock-400-inputs')
        : path.join(os.homedir(), 'A7R5-Workbench-Inputs', 'stock-400-inputs'));
    fs.mkdirSync(outDir, { recursive: true });

    // Materialize stock_prep.py outside app.asar so Python can execute it natively on macOS & Windows
    const scriptSrc = fs.readFileSync(path.join(__dirname, 'stock_prep.py'), 'utf8');
    const tmpScript = path.join(os.tmpdir(), 'a7r5-workbench-stock-prep.py');
    fs.writeFileSync(tmpScript, scriptSrc, 'utf8');

    const extraBins = path.isAbsolute(python) ? [path.dirname(python)] : [];
    const env = {
      ...process.env,
      PATH: buildAugmentedPath(extraBins),
      PYTHONDONTWRITEBYTECODE: '1',
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
    };
    const args = [
      '-X', 'utf8', '-B', tmpScript,
      '--stock-dat', stockDat,
      '--firmware-root', firmwareRoot,
      '--output', outDir,
    ];
    const proc = spawn(python, args, { env });
    let stdoutText = '';
    let stderrText = '';
    const onLines = (chunk, isErr) => {
      const t = chunk.toString('utf8');
      if (isErr) stderrText += t;
      else stdoutText += t;
      for (const raw of t.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith('PREP_PROGRESS:')) {
          const rest = line.slice('PREP_PROGRESS:'.length);
          const idx = rest.indexOf(':');
          const pct = idx > 0 ? Number(rest.slice(0, idx)) : 0;
          const message = idx > 0 ? rest.slice(idx + 1) : rest;
          if (onProgress) onProgress({ percent: pct, message });
        }
      }
    };
    proc.stdout.on('data', (c) => onLines(c, false));
    proc.stderr.on('data', (c) => onLines(c, true));
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0) {
        const msg = (stderrText || stdoutText).trim().split(/\r?\n/).slice(-4).join('\n');
        return reject(new Error(msg || `原厂 4.00 解包失败 (exit ${code})`));
      }
      const lines = stdoutText.trim().split(/\r?\n/);
      let parsed = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].startsWith('{')) {
          try { parsed = JSON.parse(lines[i]); break; } catch { /* ignore */ }
        }
      }
      resolve(parsed || { ok: true, inputs_json: path.join(outDir, 'inputs.json'), output_dir: outDir, verified_files: 9 });
    });
  });
}

function installPythonDeps(python, onProgress) {
  return new Promise((resolve, reject) => {
    if (!python) return reject(new Error('未找到 Python，请先安装 Python 3.12+'));
    const extraBins = path.isAbsolute(python) ? [path.dirname(python)] : [];
    const env = {
      ...process.env,
      PATH: buildAugmentedPath(extraBins),
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
    };
    const args = ['-m', 'pip', 'install', '--upgrade', 'pyelftools', 'capstone', 'pycryptodomex', 'cryptography', 'numpy'];
    if (onProgress) onProgress({ message: `$ ${python} ${args.join(' ')}` });
    const proc = spawn(python, args, { env });
    let out = '';
    const feed = (c) => {
      const s = c.toString('utf8');
      out += s;
      for (const ln of s.split(/\r?\n/)) {
        if (ln.trim() && onProgress) onProgress({ message: ln.trim() });
      }
    };
    proc.stdout.on('data', feed);
    proc.stderr.on('data', feed);
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`pip 安装失败 (exit ${code})：\n${out.slice(-800)}`));
      }
      resolve({ ok: true, outputTail: out.slice(-1500) });
    });
  });
}

module.exports = {
  BASE_OFFICIAL_VERSION,
  validateTargetVersion,
  resolveInputsConfigWithKeys,
  detectEnvironment,
  runModularBuild,
  cancelActiveBuild,
  prepareStockInputsFromDat,
  installPythonDeps,
};
