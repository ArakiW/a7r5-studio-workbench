'use strict';

const fs = require('fs');
const path = require('path');

let cachedCatalog = null;

function loadCatalogData() {
  if (!cachedCatalog) {
    const snap = path.join(__dirname, 'catalog-snapshot.json');
    cachedCatalog = JSON.parse(fs.readFileSync(snap, 'utf8'));
  }
  return cachedCatalog;
}

function resolveFeatures(selectedIds) {
  const { catalog, order } = loadCatalogData();
  const byId = Object.fromEntries(catalog.map((m) => [m.id, m]));
  const enabled = {};

  if (!selectedIds) {
    for (const fid of order) enabled[fid] = true;
  } else if (Array.isArray(selectedIds)) {
    const wanted = new Set(selectedIds);
    for (const fid of order) enabled[fid] = wanted.has(fid);
  } else {
    for (const fid of order) enabled[fid] = Boolean(selectedIds[fid]);
  }

  enabled.core_base = true;

  const autoAdded = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const fid of order) {
      if (!enabled[fid]) continue;
      for (const dep of byId[fid].requires || []) {
        if (dep in enabled && !enabled[dep]) {
          enabled[dep] = true;
          autoAdded.push([fid, dep]);
          changed = true;
        }
      }
    }
  }

  const isFull = order.every((fid) => enabled[fid]);
  const needsCompJpeg = ['ultra_hdr', 'focus_stack', 'pixel_shift_240m', 'rangefinder_crop', 'multi_exposure'].some((k) => enabled[k]);
  const needsProTools = ['rangefinder_crop', 'spot_meter', 'multi_exposure'].some((k) => enabled[k]);
  const needsStackRuntime = ['focus_stack', 'pixel_shift_240m'].some((k) => enabled[k]);
  const needsVidbst = ['s1_hires_hd60', 'eshutter_burst_raw', 'cinema_mlut'].some((k) => enabled[k]);
  const needsCompWorker = needsCompJpeg || needsProTools || needsStackRuntime || enabled.localsend_wifi;
  const needsCpOrientIpc = ['waveform_v2', 'dcal_lcd', 'lens_wb_cal', 'spot_meter', 's1_hires_hd60', 'eshutter_burst_raw'].some((k) => enabled[k]);
  const needsCpOpd = ['waveform_v2', 'spot_meter', 'lens_wb_cal'].some((k) => enabled[k]);
  const needsStage02bCp = needsCpOrientIpc || needsCpOpd || enabled.cinema_mlut || enabled.third_party_lens_unlock;
  const needsA7crDonor = Boolean(enabled.ai_auto_af);

  const mutexPairs = [];
  const seenPairs = new Set();
  for (const fid of order) {
    if (!enabled[fid]) continue;
    for (const other of byId[fid].conflicts_runtime || []) {
      if (enabled[other]) {
        const pair = [fid, other].sort();
        const key = pair.join('|');
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          const a = byId[pair[0]];
          const b = byId[pair[1]];
          mutexPairs.push({
            a: pair[0],
            b: pair[1],
            severity: 'mutex',
            title_zh: `拍摄互斥：${a.short_zh} ↔ ${b.short_zh}`,
            detail_zh: '两者均可安全共存于同一固件，但在相机内无法同时开启拍摄（机内四向互斥锁会自动关闭另一方）。若你日常只用其中一项，裁掉另一项可进一步降低固件体积与发热。',
          });
        }
      }
    }
  }

  const warnings = [];
  if (enabled.waveform_v2 && enabled.cinema_mlut && enabled.localsend_wifi) {
    warnings.push({
      severity: 'heat',
      title_zh: '视频 + 波形图 + 无线快传高热组合提示',
      detail_zh: '同时使用视频 3D-LUT、实时波形图与 LocalSend 无线传输会导致机身持续高功耗发热；建议录制长视频时保持 LocalSend 处于关闭档。',
    });
  }
  if (enabled.pixel_shift_240m && enabled.ultra_hdr && enabled.focus_stack) {
    warnings.push({
      severity: 'heat',
      title_zh: '多路高算力计算摄影已同时启用',
      detail_zh: '你同时选入了 Ultra HDR、景深合成与 2.4 亿高像素。待机虽已优化为 1Hz Futex 零扫卡，但拍摄合成阶段 CPU 满载较易发热，请注意散热与电量。',
    });
  }
  if (enabled.ultra_hdr && enabled.localsend_wifi) {
    warnings.push({
      severity: 'synergy',
      title_zh: '联动增益：Ultra HDR + LocalSend 自动协同',
      detail_zh: '检测到同时勾选「机内 Ultra HDR」与「LocalSend 无线快传」，开启边拍边传后将自动把合成完成的 Ultra HDR 成片直推至手机/电脑。',
    });
  }
  if (!needsA7crDonor) {
    warnings.push({
      severity: 'info',
      title_zh: '单文件轻量构建模式（免 A7CR 2.01 供体）',
      detail_zh: '已关闭 AI Auto 主体识别，本次编译仅需原厂 A7R V 4.00 BODYDATA.DAT 单份文件即可完成，且跳过 02c-af-port 全部补丁。',
    });
  }

  const mutexSet = new Set(['ultra_hdr', 'focus_stack', 'pixel_shift_240m', 'multi_exposure', 'eshutter_burst_raw']);
  const enabledList = order.filter((fid) => enabled[fid]).map((fid) => byId[fid]);
  const idleMw = enabledList.reduce((acc, m) => acc + m.idle_mw, 0);
  const nonMutexActive = enabledList.filter((m) => !mutexSet.has(m.id)).reduce((acc, m) => acc + m.active_mw, 0);
  const mutexPeak = enabledList.filter((m) => mutexSet.has(m.id)).reduce((mx, m) => Math.max(mx, m.active_mw), 0);
  const activeMw = nonMutexActive + mutexPeak;

  const fullIdle = catalog.reduce((acc, m) => acc + m.idle_mw, 0);
  const fullNonMutex = catalog.filter((m) => !mutexSet.has(m.id)).reduce((acc, m) => acc + m.active_mw, 0);
  const fullActive = fullNonMutex + 310;
  const standbyScore = Math.min(100, Math.round((idleMw / Math.max(1, fullIdle)) * 100));
  const activeScore = Math.min(100, Math.round((activeMw / Math.max(1, fullActive)) * 100));
  const thermalScore = Math.min(100, Math.round(standbyScore * 0.35 + activeScore * 0.65));

  let thermalGrade;
  if (thermalScore <= 25) thermalGrade = { id: 'ice', label_zh: '冰凉极省电', color: '#10b981' };
  else if (thermalScore <= 50) thermalGrade = { id: 'cool', label_zh: '清凉均衡', color: '#38bdf8' };
  else if (thermalScore <= 75) thermalGrade = { id: 'warm', label_zh: '中高负载', color: '#f59e0b' };
  else thermalGrade = { id: 'hot', label_zh: '满血高热负荷', color: '#ef4444' };

  const bgThreads = 1 + (needsCompWorker ? 1 : 0) + (enabled.localsend_wifi ? 1 : 0) + (enabled.multi_exposure ? 1 : 0);
  const cpHooks = enabledList.reduce((acc, m) => acc + m.cp_hooks, 0);
  const rxKb = enabledList.reduce((acc, m) => acc + m.rx_kb, 0) + (needsCompWorker && !enabled.ultra_hdr ? 24 : 0);

  const sdAssets = [];
  const enabledMids = [];
  for (const m of enabledList) {
    for (const a of m.sd_assets || []) if (!sdAssets.includes(a)) sdAssets.push(a);
    for (const mid of m.mids || []) if (!enabledMids.includes(mid)) enabledMids.push(mid);
  }

  return {
    schema_version: 1,
    is_full_profile: isFull,
    enabled,
    enabled_ids: order.filter((fid) => enabled[fid]),
    disabled_ids: order.filter((fid) => !enabled[fid]),
    auto_added: autoAdded,
    derived: {
      comp_worker_core: needsCompWorker,
      comp_jpeg_engine: needsCompJpeg,
      pro_tools_core: needsProTools,
      stack_runtime_core: needsStackRuntime,
      vidbst_core: needsVidbst,
      cp_orient_ipc: needsCpOrientIpc,
      cp_opd_hook: needsCpOpd,
      stage_02b_cp: needsStage02bCp,
      stage_02b_ap: Boolean(enabled.waveform_v2),
      stage_02c_af: Boolean(enabled.ai_auto_af),
      needs_a7cr_donor: needsA7crDonor,
    },
    budget: {
      idle_mw_est: idleMw,
      active_mw_est: activeMw,
      standby_score: standbyScore,
      active_score: activeScore,
      thermal_score: thermalScore,
      thermal_grade: thermalGrade,
      bg_threads_max: bgThreads,
      cp_hooks: cpHooks,
      rx_kb_est: rxKb,
      enabled_count: enabledList.length,
      total_count: catalog.length,
    },
    mutex_pairs: mutexPairs,
    warnings,
    sd_assets: sdAssets,
    enabled_mids: enabledMids,
  };
}

module.exports = {
  loadCatalogData,
  resolveFeatures,
};
