'use strict';

const assert = require('assert');
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const { loadCatalogData, resolveFeatures } = require('./resolver.cjs');
const { buildModuleAwareDefaultConfig, encodeFn3, decodeFn3 } = require('./fn3.cjs');
const { listDrives, inspectDcalFile } = require('./drives.cjs');
const { validateTargetVersion, resolveInputsConfigWithKeys } = require('./builder.cjs');
const {
  PRIMARY_BASE_URL,
  KEY_SPECS,
  downloadUpstreamKeys,
  inspectKeysDir,
  clearCachedKeys,
} = require('./keys.cjs');
const os = require('os');

async function main() {
  const { catalog, presets } = loadCatalogData();
  assert(catalog.length === 19, `Expected 19 catalog modules, got ${catalog.length}`);
  assert(presets.length === 6, `Expected 6 presets, got ${presets.length}`);

  // 1. Check JS vs Python exact parity across ALL 6 presets (cross-platform discovery)
  const pyCandidates = [
    '/Users/arakiw/.gemini/antigravity/scratch/a7r5-rea/.venv/bin/python',
    process.platform === 'win32' ? 'python' : 'python3',
  ];
  const py = pyCandidates.find((p) => !path.isAbsolute(p) || fs.existsSync(p));
  const pyScriptCandidates = [
    path.resolve(__dirname, '../../firmware/r5/features.py'),
    '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/hearts-ace-fw-focus/firmware/r5/features.py',
  ];
  const pyScript = pyScriptCandidates.find((p) => fs.existsSync(p));
  if (py && pyScript) {
    for (const preset of presets) {
      const jsRes = resolveFeatures(preset.features);
      const pyOut = execFileSync(py, ['-X', 'utf8', '-B', pyScript, '--preset', preset.id], { encoding: 'utf8' });
      const pyRes = JSON.parse(pyOut);
      assert.deepStrictEqual(jsRes.enabled_ids, pyRes.enabled_ids, `enabled_ids mismatch on ${preset.id}`);
      assert.deepStrictEqual(jsRes.derived, pyRes.derived, `derived mismatch on ${preset.id}`);
      assert.deepStrictEqual(jsRes.budget, pyRes.budget, `budget mismatch on ${preset.id}`);
      assert.strictEqual(jsRes.mutex_pairs.length, pyRes.mutex_pairs.length, `mutex count mismatch on ${preset.id}`);
      console.log(`  [PASS] Preset parity ${preset.id.padEnd(18)} | thermal=${jsRes.budget.thermal_score}/100 (${jsRes.budget.thermal_grade.label_zh}) | rx~${jsRes.budget.rx_kb_est}KB | mutex=${jsRes.mutex_pairs.length}`);
    }
  } else {
    for (const preset of presets) {
      const jsRes = resolveFeatures(preset.features);
      assert(jsRes.enabled_ids.includes('core_base'));
    }
    console.log('  [PASS] JS resolver presets verified (Python features.py not colocated)');
  }

  // 1b. Verify custom firmware version validation (strictly > base official 4.00)
  for (const bad of ['4.00', '3.99', '0.01', '4.4', '10.00', '4.4a', '', '5.1']) {
    assert.strictEqual(validateTargetVersion(bad).ok, false, `Should reject invalid/low version ${bad}`);
  }
  for (const good of ['4.01', '4.40', '4.99', '5.00', '5.01', '9.99']) {
    const r = validateTargetVersion(good);
    assert.strictEqual(r.ok, true, `Should accept valid version ${good}`);
    assert.strictEqual(r.normalized, good);
  }
  console.log('  [PASS] Custom target version guard (strictly > base 4.00, 4.01..9.99)');

  // 1c. Regression test: relative paths inside stock-400-inputs/inputs.json must resolve to absolute paths
  // when inputs-resolved-*.json is emitted into a separate builds directory (fixes original_fdat failure)
  const tmpInputsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a7r5-inputs-rel-'));
  try {
    const srcJson = path.join(tmpInputsDir, 'inputs.json');
    fs.writeFileSync(srcJson, JSON.stringify({
      original_dat: path.join(tmpInputsDir, 'BODYDATA.DAT'),
      original_fdat: 'firmware.fdat',
      original_tar: 'firmware.tar',
      updater: 'updater.img',
      stock_ap: 'appFw.so',
      stock_cp: 'cpapp-b.bin',
    }, null, 2), 'utf8');
    const resolvedCfg = resolveInputsConfigWithKeys(srcJson, {
      public_key: '/tmp/k/research-public.pem',
      sony_public_key: '/tmp/k/sony-original-public.pem',
      private_key: '/tmp/k/research-signing-private.pem',
    });
    assert.strictEqual(resolvedCfg.original_fdat, path.join(tmpInputsDir, 'firmware.fdat'));
    assert.strictEqual(resolvedCfg.stock_ap, path.join(tmpInputsDir, 'appFw.so'));
    assert.strictEqual(resolvedCfg.private_key, '/tmp/k/research-signing-private.pem');
  } finally {
    fs.rmSync(tmpInputsDir, { recursive: true, force: true });
  }
  console.log('  [PASS] Relative inputs.json path resolution when writing inputs-resolved-*.json');

  // 2. Check core_base is never removable
  const emptyRes = resolveFeatures([]);
  assert.deepStrictEqual(emptyRes.enabled_ids, ['core_base']);
  assert.strictEqual(emptyRes.derived.needs_a7cr_donor, false);
  assert.strictEqual(emptyRes.derived.comp_worker_core, false);
  console.log('  [PASS] core_base enforcement & zero-worker minimal check');

  // 3. Check FN3CFG.BIN v3 roundtrip & module filtering (incl. 0x649 LocalSend & 0x64a Shutter Sound; never 0x636)
  const fullCfg = buildModuleAwareDefaultConfig(null);
  fullCfg.still[1][10] = 0x64a; // Custom Shutter Sound (never 0x636 sentinel!)
  fullCfg.still[1][11] = 0x649; // LocalSend slot
  const bin = encodeFn3(fullCfg);
  assert.strictEqual(bin.length, 320);
  const decoded = decodeFn3(bin);
  assert.deepStrictEqual(decoded.still, fullCfg.still);
  assert.deepStrictEqual(decoded.movie, fullCfg.movie);
  assert.strictEqual(decoded.page1Override, true);
  assert(!decoded.still.flat().includes(0x636), 'FN3CFG must never emit Sony 0x636 sentinel');

  const iceRes = resolveFeatures(presets.find((p) => p.id === 'ice_cool_pure').features);
  const iceFn = buildModuleAwareDefaultConfig(iceRes.enabled);
  assert(!iceFn.still[1].includes(0x63b), 'Ice-cool FN3 must exclude disabled UHDR 0x63b');
  assert(!iceFn.still[1].includes(0x649), 'Ice-cool FN3 must exclude disabled LocalSend 0x649');
  assert(iceFn.still[1].includes(0x635), 'Ice-cool FN3 must keep core Filter 0x635');
  assert.strictEqual(encodeFn3(iceFn).length, 320);
  console.log('  [PASS] FN3CFG.BIN v3 CRC32 encode/decode & module-aware filtering');

  // 3b. Verify DCL3 v3 (864 B) detection & legacy DCL2 (800 B) rejection
  const dcalV3Path = '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/hearts-ace-fw-focus/tools/display-cal-cam/solver/DCAL.BIN';
  if (fs.existsSync(dcalV3Path)) {
    const v3 = inspectDcalFile(dcalV3Path);
    assert.strictEqual(v3.isV3, true, `Expected DCL3 v3 864B, got ${JSON.stringify(v3)}`);
    assert.strictEqual(v3.bytes, 864);
    assert.strictEqual(v3.magic, 'DCL3');
  }
  const fakeLegacyDcal = path.join(os.tmpdir(), 'test-dcl2-legacy.bin');
  const legacyBuf = Buffer.alloc(800, 0);
  legacyBuf.write('DCL2', 0, 'ascii');
  legacyBuf.writeUInt32LE(2, 4);
  fs.writeFileSync(fakeLegacyDcal, legacyBuf);
  try {
    const v2 = inspectDcalFile(fakeLegacyDcal);
    assert.strictEqual(v2.isV3, false);
    assert.strictEqual(v2.isLegacyV2, true);
  } finally {
    fs.unlinkSync(fakeLegacyDcal);
  }
  console.log('  [PASS] DCL3 v3 (864 B) verification & legacy DCL2 (800 B) detection');

  // 4. Live drive scan check
  const drives = await listDrives();
  console.log(`  [PASS] Cross-platform drive scan (${process.platform}): found ${drives.length} removable/external volume(s)`);
  for (const d of drives) {
    console.log(`         - ${d.mountPath} (Sony=${d.isSonyCard}, BODYDATA=${d.bodydata ? (d.bodydata.bytes / 1048576).toFixed(0) + 'MB' : 'none'}, R5S=${d.r5sCount}, Logs=${d.logs.map((l) => l.name).join(',') || 'none'})`);
  }
  // 5. Live Cloudflare zero-storage key proxy verification (https://gamelab.phd/api/a7r5-keys)
  const tmpKeyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a7r5-keys-test-'));
  try {
    const dl = await downloadUpstreamKeys({ targetDir: tmpKeyDir, baseUrl: PRIMARY_BASE_URL, allowFallback: false });
    assert.strictEqual(dl.ok, true);
    assert.strictEqual(dl.status.allReady, true);
    assert.strictEqual(dl.status.readyCount, 3);
    if (process.platform !== 'win32') {
      const privMode = fs.statSync(path.join(tmpKeyDir, 'research-signing-private.pem')).mode & 0o777;
      assert.strictEqual(privMode, 0o600, `Private key must be chmod 0600, got ${privMode.toString(8)}`);
    }
    // Tamper detection check
    fs.writeFileSync(path.join(tmpKeyDir, 'research-public.pem'), '-----BEGIN PUBLIC KEY-----\nTAMPERED\n');
    const badInspect = inspectKeysDir(tmpKeyDir);
    assert.strictEqual(badInspect.allReady, false, 'Tampered key must fail SHA-256 verification');
    assert.strictEqual(badInspect.readyCount, 2);
    const clr = clearCachedKeys({ targetDir: tmpKeyDir });
    assert.strictEqual(clr.removed, 3);
    console.log(`  [PASS] Live Cloudflare key proxy (${PRIMARY_BASE_URL}): 3/3 SHA-256 verified, chmod 0600, tamper rejected`);
  } finally {
    fs.rmSync(tmpKeyDir, { recursive: true, force: true });
  }

  // 6. Verify ZERO .pem files exist anywhere in Workbench source tree!
  const wbRoot = path.resolve(__dirname, '..');
  const walkPem = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === 'release' || ent.name === '.git') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkPem(full);
      else if (ent.name.toLowerCase().endsWith('.pem')) {
        throw new Error(`Zero-storage violation: found bundled PEM in Workbench: ${full}`);
      }
    }
  };
  walkPem(wbRoot);
  console.log('  [PASS] Zero-storage audit: 0 .pem files inside Workbench source tree');

  console.log('ALL CORE WORKBENCH TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
