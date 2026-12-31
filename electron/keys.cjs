'use strict';

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');

const PRIMARY_BASE_URL = 'https://gamelab.phd/api/a7r5-keys';
const FALLBACK_BASE_URL = 'https://raw.githubusercontent.com/ArakiW/a7r5-rea/main/a7r5-dat-tool/keys';

// Public cryptographic fingerprints only — ZERO key material is bundled in repo or app releases.
const KEY_SPECS = [
  {
    fileName: 'research-public.pem',
    inputField: 'public_key',
    label: '社区研究公钥',
    expectedSha256: '7f65b296987df665da217de514e785f75238e686ddd18952fa425fc47e8c858a',
    expectedBytes: 451,
    pemPrefix: '-----BEGIN PUBLIC KEY-----',
    isPrivate: false,
  },
  {
    fileName: 'sony-original-public.pem',
    inputField: 'sony_public_key',
    label: '索尼原厂公钥',
    expectedSha256: '8281413b5607446939613e07d020b2c7d8ee2371349099de56bc8288f7be0a43',
    expectedBytes: 451,
    pemPrefix: '-----BEGIN PUBLIC KEY-----',
    isPrivate: false,
  },
  {
    fileName: 'research-signing-private.pem',
    inputField: 'private_key',
    label: '社区研究签名私钥',
    expectedSha256: '3c64a0897fca201a1480e4d504719f354d1362ce05e1dcfc83efede9daeb405e',
    expectedBytes: 1703,
    pemPrefix: '-----BEGIN ',
    isPrivate: true,
  },
];

function getDefaultKeysDir(userDataDir) {
  if (userDataDir) return path.join(userDataDir, 'upstream-keys');
  return path.join(os.homedir(), '.a7r5-studio-workbench', 'upstream-keys');
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function verifyKeyBuffer(spec, buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    return { ok: false, error: `${spec.fileName} 内容为空` };
  }
  const actualSha = sha256Buffer(buf);
  const actualBytes = buf.length;
  const text = buf.toString('utf8');
  if (!text.startsWith(spec.pemPrefix)) {
    return { ok: false, error: `${spec.fileName} 不是合法的 PEM 文件` };
  }
  if (actualBytes !== spec.expectedBytes) {
    return {
      ok: false,
      error: `${spec.fileName} 字节长度不匹配（预期 ${spec.expectedBytes} B，实际 ${actualBytes} B）`,
    };
  }
  if (actualSha !== spec.expectedSha256) {
    return {
      ok: false,
      error: `${spec.fileName} SHA-256 校验失败（预期 ${spec.expectedSha256.slice(0, 12)}...，实际 ${actualSha.slice(0, 12)}...）`,
    };
  }
  return { ok: true, sha256: actualSha, bytes: actualBytes };
}

function inspectSingleKeyFile(spec, filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return {
      fileName: spec.fileName,
      inputField: spec.inputField,
      label: spec.label,
      isPrivate: spec.isPrivate,
      path: filePath || '',
      exists: false,
      verified: false,
      bytes: 0,
      sha256: '',
      expectedSha256: spec.expectedSha256,
      error: '未找到文件',
    };
  }
  try {
    const buf = fs.readFileSync(filePath);
    const chk = verifyKeyBuffer(spec, buf);
    return {
      fileName: spec.fileName,
      inputField: spec.inputField,
      label: spec.label,
      isPrivate: spec.isPrivate,
      path: filePath,
      exists: true,
      verified: chk.ok,
      bytes: buf.length,
      sha256: sha256Buffer(buf),
      expectedSha256: spec.expectedSha256,
      error: chk.ok ? null : chk.error,
    };
  } catch (err) {
    return {
      fileName: spec.fileName,
      inputField: spec.inputField,
      label: spec.label,
      isPrivate: spec.isPrivate,
      path: filePath,
      exists: true,
      verified: false,
      bytes: 0,
      sha256: '',
      expectedSha256: spec.expectedSha256,
      error: err?.message || String(err),
    };
  }
}

function inspectKeysDir(dirPath) {
  const files = KEY_SPECS.map((spec) =>
    inspectSingleKeyFile(spec, dirPath ? path.join(dirPath, spec.fileName) : '')
  );
  const readyCount = files.filter((f) => f.verified).length;
  const keyPaths = {};
  for (const f of files) {
    if (f.verified) keyPaths[f.inputField] = f.path;
  }
  return {
    dir: dirPath || '',
    allReady: readyCount === KEY_SPECS.length,
    readyCount,
    totalCount: KEY_SPECS.length,
    files,
    keyPaths,
  };
}

function inspectInputsJsonKeys(inputsJsonPath) {
  if (!inputsJsonPath || !fs.existsSync(inputsJsonPath)) return null;
  try {
    const baseDir = path.dirname(path.resolve(inputsJsonPath));
    const raw = JSON.parse(fs.readFileSync(inputsJsonPath, 'utf8'));
    const resolveField = (v) => {
      if (typeof v !== 'string' || !v.trim()) return '';
      return path.isAbsolute(v) ? v : path.resolve(baseDir, v);
    };
    const files = KEY_SPECS.map((spec) => inspectSingleKeyFile(spec, resolveField(raw[spec.inputField])));
    const readyCount = files.filter((f) => f.verified).length;
    const keyPaths = {};
    for (const f of files) {
      if (f.verified) keyPaths[f.inputField] = f.path;
    }
    const pubResolved = resolveField(raw.public_key);
    return {
      dir: pubResolved ? path.dirname(pubResolved) : '',
      allReady: readyCount === KEY_SPECS.length,
      readyCount,
      totalCount: KEY_SPECS.length,
      files,
      keyPaths,
    };
  } catch {
    return null;
  }
}

function inspectActiveKeys({ userDataDir, inputsJson, customKeysDir } = {}) {
  const defaultDir = getDefaultKeysDir(userDataDir);
  const home = os.homedir();
  const candidates = [];
  if (customKeysDir) candidates.push({ source: 'custom', dir: customKeysDir });
  candidates.push({ source: 'workbench_cache', dir: defaultDir });
  candidates.push({ source: 'local_rea', dir: path.join(home, '.gemini/antigravity/scratch/a7r5-rea/a7r5-dat-tool/keys') });
  candidates.push({ source: 'local_rea_home', dir: path.join(home, 'a7r5-rea/a7r5-dat-tool/keys') });

  for (const c of candidates) {
    const st = inspectKeysDir(c.dir);
    if (st.allReady) {
      return {
        ...st,
        source: c.source,
        activeDir: c.dir,
        defaultDir,
        primaryBaseUrl: PRIMARY_BASE_URL,
        manifestUrl: `${PRIMARY_BASE_URL}/manifest.json`,
      };
    }
  }

  const fromInputs = inspectInputsJsonKeys(inputsJson);
  if (fromInputs && fromInputs.allReady) {
    return {
      ...fromInputs,
      source: 'inputs_json',
      activeDir: fromInputs.dir,
      defaultDir,
      primaryBaseUrl: PRIMARY_BASE_URL,
      manifestUrl: `${PRIMARY_BASE_URL}/manifest.json`,
    };
  }

  const fallbackStatus = inspectKeysDir(defaultDir);
  return {
    ...fallbackStatus,
    source: 'missing',
    activeDir: defaultDir,
    defaultDir,
    primaryBaseUrl: PRIMARY_BASE_URL,
    manifestUrl: `${PRIMARY_BASE_URL}/manifest.json`,
  };
}

function fetchBuffer(urlStr, timeoutMs = 15000, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch {
      return reject(new Error(`无效 URL: ${urlStr}`));
    }
    const isLocalHttp = parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      return reject(new Error(`安全限制：仅允许 HTTPS 密钥下载源 (${parsed.protocol})`));
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'A7R5-Studio-Workbench/4.47',
          Accept: 'application/x-pem-file, application/json, text/plain, */*',
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          return resolve(fetchBuffer(nextUrl, timeoutMs, redirectsLeft - 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} (${urlStr})`));
        }
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > 64 * 1024) {
            req.destroy(new Error('响应体积超过 64 KiB 安全上限'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new Error(`请求超时 (${timeoutMs}ms): ${urlStr}`)));
    req.on('error', reject);
  });
}

function writeVerifiedKeyAtomically(targetDir, spec, buf) {
  const chk = verifyKeyBuffer(spec, buf);
  if (!chk.ok) throw new Error(chk.error);
  fs.mkdirSync(targetDir, { recursive: true });
  if (process.platform !== 'win32') {
    try { fs.chmodSync(targetDir, 0o700); } catch { /* ignore */ }
  }
  const dst = path.join(targetDir, spec.fileName);
  const tmp = `${dst}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, buf, { mode: spec.isPrivate ? 0o600 : 0o644 });
  if (process.platform !== 'win32') {
    try { fs.chmodSync(tmp, spec.isPrivate ? 0o600 : 0o644); } catch { /* ignore */ }
  }
  fs.renameSync(tmp, dst);
  if (process.platform !== 'win32') {
    try { fs.chmodSync(dst, spec.isPrivate ? 0o600 : 0o644); } catch { /* ignore */ }
  }
  return { fileName: spec.fileName, path: dst, sha256: chk.sha256, bytes: chk.bytes };
}

async function downloadFromBase(baseUrl, targetDir, checkManifest) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  let manifestInfo = null;
  if (checkManifest) {
    const mbuf = await fetchBuffer(`${cleanBase}/manifest.json`, 12000);
    const manifest = JSON.parse(mbuf.toString('utf8'));
    if (manifest.schemaVersion !== 1 || !manifest.files) {
      throw new Error('manifest.json 格式无效或 schemaVersion 不匹配');
    }
    const byName = new Map();
    if (Array.isArray(manifest.files)) {
      for (const item of manifest.files) {
        if (item && (item.name || item.file || item.filename)) {
          byName.set(item.name || item.file || item.filename, item);
        }
      }
    } else if (typeof manifest.files === 'object') {
      for (const [k, v] of Object.entries(manifest.files)) {
        byName.set(k, v);
      }
    }
    for (const spec of KEY_SPECS) {
      const m = byName.get(spec.fileName);
      if (m && m.sha256 && String(m.sha256).toLowerCase() !== spec.expectedSha256) {
        throw new Error(`远端清单 ${spec.fileName} SHA-256 与内置固定指纹不一致，已中止下载`);
      }
    }
    manifestInfo = manifest;
  }

  const downloaded = [];
  for (const spec of KEY_SPECS) {
    const url = `${cleanBase}/${spec.fileName}`;
    const buf = await fetchBuffer(url, 15000);
    downloaded.push(writeVerifiedKeyAtomically(targetDir, spec, buf));
  }
  return { downloaded, manifest: manifestInfo };
}

async function downloadUpstreamKeys({
  targetDir,
  userDataDir,
  baseUrl = PRIMARY_BASE_URL,
  allowFallback = true,
} = {}) {
  const dstDir = targetDir || getDefaultKeysDir(userDataDir);
  const errors = [];

  try {
    const isProxy = baseUrl === PRIMARY_BASE_URL || baseUrl.includes('/a7r5-keys');
    const res = await downloadFromBase(baseUrl, dstDir, isProxy);
    return {
      ok: true,
      usedSource: baseUrl,
      targetDir: dstDir,
      downloaded: res.downloaded,
      status: inspectKeysDir(dstDir),
    };
  } catch (err) {
    errors.push(`主站 (${baseUrl}): ${err?.message || String(err)}`);
  }

  if (allowFallback && baseUrl !== FALLBACK_BASE_URL) {
    try {
      const res = await downloadFromBase(FALLBACK_BASE_URL, dstDir, false);
      return {
        ok: true,
        usedSource: FALLBACK_BASE_URL,
        targetDir: dstDir,
        downloaded: res.downloaded,
        warnings: errors,
        status: inspectKeysDir(dstDir),
      };
    } catch (err) {
      errors.push(`备用 GitHub Raw (${FALLBACK_BASE_URL}): ${err?.message || String(err)}`);
    }
  }

  throw new Error(`上游密钥拉取失败：\n${errors.join('\n')}`);
}

function importLocalKeysDir({ sourceDir, targetDir, userDataDir }) {
  if (!sourceDir || !fs.existsSync(sourceDir)) {
    throw new Error('所选本地密钥目录不存在');
  }
  const dstDir = targetDir || getDefaultKeysDir(userDataDir);
  const imported = [];
  for (const spec of KEY_SPECS) {
    const src = path.join(sourceDir, spec.fileName);
    if (!fs.existsSync(src)) {
      throw new Error(`目录中缺少 ${spec.fileName}`);
    }
    const buf = fs.readFileSync(src);
    imported.push(writeVerifiedKeyAtomically(dstDir, spec, buf));
  }
  return {
    ok: true,
    usedSource: sourceDir,
    targetDir: dstDir,
    imported,
    status: inspectKeysDir(dstDir),
  };
}

function clearCachedKeys({ targetDir, userDataDir } = {}) {
  const dstDir = targetDir || getDefaultKeysDir(userDataDir);
  let removed = 0;
  for (const spec of KEY_SPECS) {
    const p = path.join(dstDir, spec.fileName);
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
      removed++;
    }
  }
  return { ok: true, removed, targetDir: dstDir, status: inspectKeysDir(dstDir) };
}

module.exports = {
  PRIMARY_BASE_URL,
  FALLBACK_BASE_URL,
  KEY_SPECS,
  getDefaultKeysDir,
  inspectKeysDir,
  inspectActiveKeys,
  downloadUpstreamKeys,
  importLocalKeysDir,
  clearCachedKeys,
};
