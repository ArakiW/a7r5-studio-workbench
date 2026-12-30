'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

const LOG_FILES = ['R5SOUND.LOG', 'R5HDR.LOG', 'R5LSEND.LOG', 'R5AIRDROP.LOG'];

function inspectDcalFile(filePath) {
  try {
    const st = fs.statSync(filePath);
    const fd = fs.openSync(filePath, 'r');
    const hdr = Buffer.alloc(16);
    try {
      fs.readSync(fd, hdr, 0, Math.min(16, st.size), 0);
    } finally {
      fs.closeSync(fd);
    }
    const magic = hdr.slice(0, 4).toString('ascii');
    const version = st.size >= 8 ? hdr.readUInt32LE(4) : 0;
    const isV3 = st.size === 864 && magic === 'DCL3' && version === 3;
    const isLegacyV2 = (st.size === 800 || st.size === 712) && magic === 'DCL2';
    return { exists: true, bytes: st.size, magic, version, isV3, isLegacyV2 };
  } catch {
    return { exists: false, bytes: 0, magic: '', version: 0, isV3: false, isLegacyV2: false };
  }
}

function sha256File(filePath, onProgress) {
  return new Promise((resolve, reject) => {
    const stat = fs.statSync(filePath);
    const total = stat.size;
    let done = 0;
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath, { highWaterMark: 4 << 20 });
    stream.on('data', (chunk) => {
      hash.update(chunk);
      done += chunk.length;
      if (onProgress) onProgress(done, total);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve({ sha256: hash.digest('hex'), bytes: total }));
  });
}

function inspectVolume(mountPath, labelHint = '', totalBytes = 0, freeBytes = 0) {
  let entries = [];
  try {
    entries = fs.readdirSync(mountPath);
  } catch {
    return null;
  }
  const upperSet = new Set(entries.map((e) => e.toUpperCase()));
  const hasDcim = upperSet.has('DCIM');
  const hasPrivate = upperSet.has('PRIVATE');
  const hasAvf = upperSet.has('AVF_INFO') || upperSet.has('M4ROOT') || upperSet.has('SONY');
  const isSonyCard = hasDcim || hasPrivate || hasAvf;

  const findExact = (targetUpper) => entries.find((e) => e.toUpperCase() === targetUpper) || null;
  const bodydatName = findExact('BODYDATA.DAT');
  let bodydata = null;
  if (bodydatName) {
    try {
      const st = fs.statSync(path.join(mountPath, bodydatName));
      bodydata = { name: bodydatName, bytes: st.size, mtime: st.mtime.toISOString() };
    } catch { /* ignore */ }
  }
  const r5sFiles = entries.filter((e) => e.toUpperCase().endsWith('.R5S') && !e.startsWith('._'));
  const appleDoubleDat = entries.includes('._BODYDATA.DAT');
  const logs = [];
  for (const lf of LOG_FILES) {
    const exact = findExact(lf);
    if (exact) {
      try {
        const st = fs.statSync(path.join(mountPath, exact));
        logs.push({ name: lf, path: path.join(mountPath, exact), bytes: st.size, mtime: st.mtime.toISOString() });
      } catch { /* ignore */ }
    }
  }

  const dcalName = findExact('DCAL.BIN');
  const dcalInfo = dcalName ? inspectDcalFile(path.join(mountPath, dcalName)) : null;
  const hasR5Native = Boolean(findExact('R5NATIVE.BIN'));
  const hasFn3Cfg = Boolean(findExact('FN3CFG.BIN'));
  const hasDcal = Boolean(dcalName);
  const hasLensWb = Boolean(findExact('LENSWB.BIN'));

  // Slot 1 heuristic: macOS swaps /Volumes/Untitled <-> /Volumes/Untitled 1 across reconnects.
  // Identify Slot 1 dynamically by companion markers (DCAL.BIN, R5NATIVE.BIN, FN3CFG.BIN, .R5S) and capacity.
  let slotScore = 0;
  if (hasDcal) slotScore += 4;
  if (hasR5Native) slotScore += 4;
  if (hasFn3Cfg) slotScore += 2;
  if (r5sFiles.length > 0) slotScore += 2;
  if (totalBytes >= 380 * 1024 * 1024 * 1024) slotScore += 1;

  return {
    mountPath,
    name: labelHint || path.basename(mountPath) || mountPath,
    totalBytes,
    freeBytes,
    isSonyCard,
    slotScore,
    likelySlot1: false,
    hasDcim,
    hasPrivate,
    bodydata,
    appleDoubleDat,
    hasR5Native,
    hasFn3Cfg,
    hasDcal,
    dcalInfo,
    hasLensWb,
    r5sCount: r5sFiles.length,
    r5sFiles: r5sFiles.slice(0, 80),
    logs,
  };
}

function rankAndTagDrives(results) {
  results.sort(
    (a, b) => Number(b.isSonyCard) - Number(a.isSonyCard)
      || b.slotScore - a.slotScore
      || b.totalBytes - a.totalBytes,
  );
  const sony = results.filter((d) => d.isSonyCard);
  if (sony.length === 1) {
    sony[0].likelySlot1 = true;
  } else if (sony.length >= 2) {
    if (sony[0].slotScore > sony[1].slotScore || sony[0].totalBytes > sony[1].totalBytes) {
      sony[0].likelySlot1 = true;
    }
  }
  return results;
}

async function listDrivesMac() {
  const results = [];
  let names = [];
  try {
    names = fs.readdirSync('/Volumes');
  } catch {
    return results;
  }
  for (const name of names) {
    if (name === 'Macintosh HD' || name === 'Recovery' || name === 'PMHOME' || name.startsWith('.')) continue;
    const mp = path.join('/Volumes', name);
    let total = 0;
    let free = 0;
    try {
      const st = fs.statfsSync(mp);
      total = Number(st.blocks) * Number(st.bsize);
      free = Number(st.bavail) * Number(st.bsize);
    } catch { /* ignore */ }
    const info = inspectVolume(mp, name, total, free);
    if (info) results.push(info);
  }
  return rankAndTagDrives(results);
}

async function listDrivesWindows() {
  const results = [];
  const psCmd = "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | Select-Object DeviceID,VolumeName,Size,FreeSpace | ConvertTo-Json -Compress";
  try {
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', psCmd], { timeout: 6000 });
    const trimmed = stdout.trim();
    if (!trimmed) return results;
    const parsed = JSON.parse(trimmed);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    for (const d of items) {
      if (!d || !d.DeviceID) continue;
      const volName = String(d.VolumeName || '').trim();
      if (volName.toUpperCase() === 'PMHOME') continue;
      const mp = d.DeviceID.endsWith('\\') ? d.DeviceID : `${d.DeviceID}\\`;
      const label = volName ? `${volName} (${d.DeviceID})` : d.DeviceID;
      const info = inspectVolume(mp, label, Number(d.Size || 0), Number(d.FreeSpace || 0));
      if (info) results.push(info);
    }
  } catch {
    // Fallback probe D:\..Z:\
    for (let code = 68; code <= 90; code++) {
      const mp = `${String.fromCharCode(code)}:\\`;
      if (fs.existsSync(mp)) {
        const info = inspectVolume(mp, `${String.fromCharCode(code)}:`, 0, 0);
        if (info && info.isSonyCard) results.push(info);
      }
    }
  }
  return rankAndTagDrives(results);
}

async function listDrives() {
  if (process.platform === 'darwin') return listDrivesMac();
  if (process.platform === 'win32') return listDrivesWindows();
  // Linux fallback
  const results = [];
  for (const base of ['/media', '/run/media', '/mnt']) {
    if (!fs.existsSync(base)) continue;
    for (const entry of fs.readdirSync(base)) {
      const mp = path.join(base, entry);
      const info = inspectVolume(mp, entry, 0, 0);
      if (info) results.push(info);
    }
  }
  return rankAndTagDrives(results);
}

async function parseDiskutilInfo(target) {
  try {
    const { stdout } = await execFileAsync('diskutil', ['info', target], { timeout: 8000 });
    const out = {};
    for (const line of stdout.split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Safely copy BODYDATA.DAT to target SD root with ZERO AppleDouble metadata (._*),
 * media cache flush (macOS unmount/remount cold readback; Windows Write-VolumeCache),
 * and full SHA-256 readback verification.
 */
async function flashFirmwareToDrive(sourcePath, mountPath, onProgress) {
  if (!fs.existsSync(sourcePath)) throw new Error('待刷写的 BODYDATA.DAT 文件不存在');
  if (!fs.existsSync(mountPath)) throw new Error('目标 SD 卡未挂载');

  const srcStat = fs.statSync(sourcePath);
  if (srcStat.size < 100 * 1024 * 1024) {
    throw new Error(`文件体积异常 (${srcStat.size} B)，不是有效的索尼 A7R V BODYDATA.DAT`);
  }

  // Verify UFU magic header
  const magicBuf = Buffer.alloc(8);
  const fdCheck = fs.openSync(sourcePath, 'r');
  try {
    fs.readSync(fdCheck, magicBuf, 0, 8, 0);
  } finally {
    fs.closeSync(fdCheck);
  }
  if (!magicBuf.equals(Buffer.from([0x89, 0x55, 0x46, 0x55, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    throw new Error('文件魔数不是索尼 UFU 固件包 (89 55 46 55)');
  }

  if (onProgress) onProgress({ phase: 'hash_source', percent: 5, message: '正在计算源固件 SHA-256...' });
  const srcDigest = await sha256File(sourcePath, (done, total) => {
    if (onProgress) onProgress({ phase: 'hash_source', percent: 5 + Math.round((done / total) * 20), message: '正在计算源固件 SHA-256...' });
  });

  let effectiveMount = mountPath;
  let dstPath = path.join(effectiveMount, 'BODYDATA.DAT');
  let appleDouble = path.join(effectiveMount, '._BODYDATA.DAT');
  try { if (fs.existsSync(appleDouble)) fs.unlinkSync(appleDouble); } catch { /* ignore */ }
  try { if (fs.existsSync(dstPath)) fs.unlinkSync(dstPath); } catch { /* ignore */ }

  if (onProgress) onProgress({ phase: 'copy', percent: 26, message: '正在安全写入 SD 卡根目录 BODYDATA.DAT...' });

  // Stream copy with fsync (works cleanly on both macOS without xattrs AND Windows)
  await new Promise((resolve, reject) => {
    let copied = 0;
    const total = srcStat.size;
    const rs = fs.createReadStream(sourcePath, { highWaterMark: 4 << 20 });
    const ws = fs.createWriteStream(dstPath, { highWaterMark: 4 << 20 });
    rs.on('data', (chunk) => {
      copied += chunk.length;
      if (onProgress) {
        onProgress({
          phase: 'copy',
          percent: 26 + Math.round((copied / total) * 42),
          message: `正在写入 BODYDATA.DAT (${(copied / 1048576).toFixed(0)} / ${(total / 1048576).toFixed(0)} MB)...`,
        });
      }
    });
    rs.on('error', reject);
    ws.on('error', reject);
    ws.on('finish', () => {
      try {
        const fd = fs.openSync(dstPath, 'r+');
        fs.fsyncSync(fd);
        fs.closeSync(fd);
      } catch { /* ignore */ }
      resolve();
    });
    rs.pipe(ws);
  });

  let coldVerified = false;
  if (process.platform === 'darwin') {
    try { await execFileAsync('xattr', ['-c', dstPath]); } catch { /* ignore */ }
    try { if (fs.existsSync(appleDouble)) fs.unlinkSync(appleDouble); } catch { /* ignore */ }
    try { await execFileAsync('sync', []); } catch { /* ignore */ }

    // On real mounted /Volumes/* disks, unmount + remount via BSD device node so macOS UBC page cache
    // is completely invalidated before SHA-256 readback, and re-read Mount Point in case Untitled swaps!
    if (effectiveMount.startsWith('/Volumes/')) {
      const dinfo = await parseDiskutilInfo(effectiveMount);
      const devNode = dinfo && dinfo['Device Node'];
      if (devNode && /^\/dev\/disk\d+s\d+$/.test(devNode)) {
        if (onProgress) onProgress({ phase: 'flush', percent: 70, message: '正在落盘重挂存储卡以执行冷缓存真回读...' });
        try {
          await execFileAsync('diskutil', ['unmount', devNode], { timeout: 20000 });
          await execFileAsync('diskutil', ['mount', devNode], { timeout: 20000 });
          const afterInfo = await parseDiskutilInfo(devNode);
          if (afterInfo && afterInfo['Mount Point'] && fs.existsSync(afterInfo['Mount Point'])) {
            effectiveMount = afterInfo['Mount Point'];
            dstPath = path.join(effectiveMount, 'BODYDATA.DAT');
            appleDouble = path.join(effectiveMount, '._BODYDATA.DAT');
            coldVerified = true;
          }
        } catch {
          // If mount/unmount was blocked by another process, ensure mounted and continue regular readback
          try { await execFileAsync('diskutil', ['mount', devNode], { timeout: 15000 }); } catch { /* ignore */ }
        }
      }
    }
  } else if (process.platform === 'win32') {
    // Best-effort flush Windows volume write cache before readback
    const m = /^([A-Za-z]):/.exec(effectiveMount);
    if (m) {
      if (onProgress) onProgress({ phase: 'flush', percent: 70, message: `正在刷新 ${m[1]}: 卷写入缓存...` });
      try {
        await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-Command', `Write-VolumeCache -DriveLetter '${m[1]}' -ErrorAction SilentlyContinue`],
          { timeout: 15000 },
        );
      } catch { /* ignore on older Windows without Storage module */ }
    }
  }

  if (onProgress) {
    onProgress({
      phase: 'verify',
      percent: 72,
      message: coldVerified
        ? '正在执行冷缓存全量 SHA-256 回读校验...'
        : '正在回读 SD 卡全量 SHA-256 校验...',
    });
  }
  const dstDigest = await sha256File(dstPath, (done, total) => {
    if (onProgress) {
      onProgress({
        phase: 'verify',
        percent: 72 + Math.round((done / total) * 28),
        message: `正在回读验证 (${(done / 1048576).toFixed(0)} / ${(total / 1048576).toFixed(0)} MB)...`,
      });
    }
  });

  if (dstDigest.sha256 !== srcDigest.sha256 || dstDigest.bytes !== srcDigest.bytes) {
    throw new Error(`SD 卡回读校验失败！源=${srcDigest.sha256.slice(0, 16)} 卡=${dstDigest.sha256.slice(0, 16)}`);
  }

  if (onProgress) {
    onProgress({
      phase: 'done',
      percent: 100,
      message: coldVerified
        ? '写入完成且冷缓存重挂全量 SHA-256 逐字节一致！'
        : '写入完成且全量 SHA-256 逐字节一致！',
    });
  }
  return {
    passed: true,
    mountPath: effectiveMount,
    dstPath,
    bytes: dstDigest.bytes,
    sha256: dstDigest.sha256,
    coldVerified,
    appleDoubleClean: !fs.existsSync(appleDouble),
  };
}

async function ejectDrive(mountPath) {
  if (process.platform === 'darwin') {
    const info = await parseDiskutilInfo(mountPath);
    const whole = info && info['Part of Whole'] ? `/dev/${info['Part of Whole']}` : null;
    const mediaName = String((info && (info['Device / Media Name'] || info['Media Name'])) || '');
    const isSonyCamera = /SONY|ILCE|DSC|MS-LUN|PMHOME/i.test(mediaName);

    // If this volume belongs to a multi-LUN Sony camera, eject ALL Sony camera LUNs cleanly
    // so the camera disconnects USB cleanly with zero half-mounted slots.
    if (isSonyCamera) {
      const ejected = [];
      try {
        const { stdout } = await execFileAsync('diskutil', ['list', 'external'], { timeout: 10000 });
        const wholeDisks = Array.from(stdout.matchAll(/^(\/dev\/disk\d+)\s/gm)).map((m) => m[1]);
        for (const d of wholeDisks) {
          const di = await parseDiskutilInfo(d);
          const text = JSON.stringify(di || {});
          if (/SONY|ILCE|DSC|MS-LUN|PMHOME/i.test(text) || d === whole) {
            try {
              await execFileAsync('diskutil', ['eject', d], { timeout: 15000 });
              ejected.push(d);
            } catch { /* ignore individual LUN already ejected */ }
          }
        }
      } catch { /* fallback below */ }
      if (ejected.length > 0) {
        return { ok: true, output: `已安全弹出全部索尼相机磁盘 (${ejected.join(', ')})，可以安全拔线` };
      }
    }

    const target = whole || mountPath;
    const { stdout, stderr } = await execFileAsync('diskutil', ['eject', target], { timeout: 15000 });
    return { ok: true, output: (stdout + stderr).trim() || `已安全弹出 ${target}` };
  }
  if (process.platform === 'win32') {
    const driveLetter = mountPath.slice(0, 2);
    const ps = `$v = New-Object -comObject Shell.Application; $v.Namespace(17).ParseName('${driveLetter}').InvokeVerb('Eject'); Start-Sleep -Milliseconds 800`;
    await execFileAsync('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 15000 });
    const stillThere = fs.existsSync(mountPath);
    return {
      ok: true,
      output: stillThere
        ? `已向 ${driveLetter} 发送弹出指令（若仍有资源管理器窗口占用该盘，请关闭后再拔线）`
        : `已安全弹出 ${driveLetter}，可以安全拔卡/拔线`,
    };
  }
  return { ok: false, output: '请手动安全卸载存储卡' };
}

function readCameraLog(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const buf = fs.readFileSync(filePath);
  // Tail up to 128 KB for crisp UI rendering
  const slice = buf.length > 131072 ? buf.subarray(buf.length - 131072) : buf;
  return slice.toString('utf8');
}

function writeCompanionFile(mountPath, fileName, bufferOrSrcPath, isBuffer = false) {
  if (!fs.existsSync(mountPath)) throw new Error('目标 SD 卡未挂载');
  const dst = path.join(mountPath, fileName);
  const appleDouble = path.join(mountPath, `._${fileName}`);
  if (isBuffer) {
    fs.writeFileSync(dst, bufferOrSrcPath);
  } else {
    fs.copyFileSync(bufferOrSrcPath, dst);
  }
  try {
    const fd = fs.openSync(dst, 'r+');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
  } catch { /* ignore */ }
  try { if (fs.existsSync(appleDouble)) fs.unlinkSync(appleDouble); } catch { /* ignore */ }
  return { ok: true, dst, bytes: fs.statSync(dst).size };
}

module.exports = {
  listDrives,
  flashFirmwareToDrive,
  ejectDrive,
  readCameraLog,
  writeCompanionFile,
  sha256File,
  inspectDcalFile,
};
