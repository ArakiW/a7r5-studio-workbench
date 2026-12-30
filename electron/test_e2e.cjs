'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { loadCatalogData, resolveFeatures } = require('./resolver.cjs');
const { detectEnvironment } = require('./builder.cjs');
const { flashFirmwareToDrive, readCameraLog, writeCompanionFile, sha256File, inspectDcalFile } = require('./drives.cjs');
const { buildModuleAwareDefaultConfig, encodeFn3, decodeFn3 } = require('./fn3.cjs');

async function main() {
  console.log('=== E2E TEST 1: Finder Stripped-PATH Environment Detection ===');
  const origPath = process.env.PATH;
  process.env.PATH = '/usr/bin:/bin:/usr/sbin:/sbin';
  try {
    const env = detectEnvironment();
    assert(env.python && env.pyPackagesOk, `Python failed under Finder PATH: ${JSON.stringify(env)}`);
    assert(env.clang, `clang failed under Finder PATH: ${JSON.stringify(env)}`);
    assert(env.e2fsck, `e2fsck failed under Finder PATH: ${JSON.stringify(env)}`);
    assert(env.firmwareRoot, 'firmwareRoot not auto-detected');
    assert(env.inputsJson, 'inputsJson not auto-detected');
    console.log(`  [PASS] Finder PATH auto-detected: python=${env.pyVersion}, clang=${env.clang}, e2fsck=${env.e2fsck}`);
  } finally {
    process.env.PATH = origPath;
  }

  console.log('=== E2E TEST 2: Safe SD Flasher (AppleDouble Purge + Reject Corrupt + Full 720MB SHA-256 Readback) ===');
  const fakeSd = path.join(os.tmpdir(), 'r5-e2e-fake-sd');
  fs.rmSync(fakeSd, { recursive: true, force: true });
  fs.mkdirSync(path.join(fakeSd, 'DCIM'), { recursive: true });

  // 2a. Reject invalid/small file
  const badDat = path.join(os.tmpdir(), 'r5-e2e-bad.dat');
  fs.writeFileSync(badDat, Buffer.alloc(1024, 0x41));
  let rejected = false;
  try {
    await flashFirmwareToDrive(badDat, fakeSd);
  } catch (err) {
    rejected = true;
    console.log(`  [PASS] Correctly rejected bogus file: ${err.message}`);
  }
  assert(rejected, 'Must reject invalid DAT');
  fs.unlinkSync(badDat);

  // 2b. Pre-plant AppleDouble ._BODYDATA.DAT hazard & flash real 720 MB Ver. 4.47 BODYDATA.DAT
  const datCandidates = [
    '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/build-447-out/package/BODYDATA.DAT',
    '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/build-445-out/package/BODYDATA.DAT',
    '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/BODYDATA_440.DAT',
  ];
  const realDat = datCandidates.find((p) => fs.existsSync(p));
  assert(realDat, 'No prebuilt BODYDATA.DAT found for E2E test');
  const expectedDigest = await sha256File(realDat);
  fs.writeFileSync(path.join(fakeSd, '._BODYDATA.DAT'), Buffer.from('AppleDoubleJunk'));
  fs.writeFileSync(path.join(fakeSd, 'BODYDATA.DAT'), Buffer.from('stale'));
  const phases = new Set();
  let lastPct = -1;
  const receipt = await flashFirmwareToDrive(realDat, fakeSd, (ev) => {
    phases.add(ev.phase);
    assert(ev.percent >= lastPct, `Progress regressed: ${ev.percent} < ${lastPct}`);
    lastPct = ev.percent;
  });
  assert(receipt.passed === true);
  assert(receipt.appleDoubleClean === true);
  assert(!fs.existsSync(path.join(fakeSd, '._BODYDATA.DAT')), '._BODYDATA.DAT must be deleted!');
  assert.strictEqual(receipt.bytes, expectedDigest.bytes);
  assert.strictEqual(receipt.sha256, expectedDigest.sha256);
  assert.strictEqual(lastPct, 100);
  assert(phases.has('hash_source') && phases.has('copy') && phases.has('verify') && phases.has('done'));
  console.log(`  [PASS] 720 MB flash + AppleDouble purge + full SHA-256 readback verified (${receipt.sha256.slice(0, 16)}...)`);

  // 2b2. DCL3 v3 864B companion write & verify
  const dcalV3Src = '/Users/arakiw/.gemini/antigravity/brain/39ebf69e-e91f-4ae6-854e-27909f535807/scratch/hearts-ace-fw-focus/tools/display-cal-cam/solver/DCAL.BIN';
  if (fs.existsSync(dcalV3Src)) {
    const dRes = writeCompanionFile(fakeSd, 'DCAL.BIN', dcalV3Src, false);
    assert.strictEqual(dRes.bytes, 864);
    assert.strictEqual(inspectDcalFile(path.join(fakeSd, 'DCAL.BIN')).isV3, true);
    console.log('  [PASS] Companion DCL3 v3 DCAL.BIN (864 B) deployed and verified');
  }

  // 2c. Companion file write + FN3CFG.BIN roundtrip + Log Reader
  const ice = resolveFeatures(['core_base', 'third_party_lens_unlock', 's1_hires_hd60', 'fn_3pages', 'qol_unlocks']);
  const fnCfg = buildModuleAwareDefaultConfig(ice.enabled);
  const fnBuf = encodeFn3(fnCfg);
  const compRes = writeCompanionFile(fakeSd, 'FN3CFG.BIN', fnBuf, true);
  assert.strictEqual(compRes.bytes, 320);
  const rereadFn = decodeFn3(fs.readFileSync(path.join(fakeSd, 'FN3CFG.BIN')));
  assert.deepStrictEqual(rereadFn.still, fnCfg.still);
  assert.deepStrictEqual(rereadFn.movie, fnCfg.movie);

  const sampleLog = path.join(fakeSd, 'R5AIRDROP.LOG');
  fs.writeFileSync(sampleLog, 'NAN_SUPPORT=1\nHCI0=UP\n', 'utf8');
  assert.strictEqual(readCameraLog(sampleLog), 'NAN_SUPPORT=1\nHCI0=UP\n');
  console.log('  [PASS] Companion FN3CFG.BIN write/readback & camera log reader verified');

  // Cleanup 720 MB temp copy
  fs.rmSync(fakeSd, { recursive: true, force: true });
  console.log('\nALL WORKBENCH E2E TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
