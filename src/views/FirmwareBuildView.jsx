import React, { useState, useEffect, useRef } from 'react';
import {
  Play, Square, FolderOpen, FileCode, CheckCircle2, XCircle,
  Loader2, ArrowRight, ShieldCheck, Layers, AlertTriangle, Terminal,
  KeyRound, Download, RefreshCw, Trash2, Sparkles,
} from 'lucide-react';

const STAGE_LIST = [
  { id: '01-ap', label: '01 编译 AP (appFw.so)' },
  { id: '02-cp', label: '02 编译 CP (cpapp-b.bin)' },
  { id: '02b-waveform-v2', label: '02b Plan-B 波形图 / DCL3 v3 / MLUT / 快门 CP 补丁' },
  { id: '02c-af-port', label: '02c A7CR AI Auto + ADAM KP14/15 移植（自包含）' },
  { id: '03-retained-features', label: '03 AVCAM / MPR / 专属图标资源' },
  { id: '04-partitions', label: '04 打包分区（含 ADAM KP14/15）& ext2 完整性校验' },
  { id: '05-package', label: '05 加密、RSA-2048 签名与明文回读验签' },
];

const BASE_OFFICIAL_LABEL = '4.00';

function checkVersionInput(v) {
  const s = String(v || '').trim();
  const m = /^([0-9])\.([0-9]{2})$/.exec(s);
  if (!m) {
    return { ok: false, msg: '格式须为 X.YY（如 4.41、4.99、5.00，最高 9.99）' };
  }
  const major = Number(m[1]);
  const minor = Number(m[2]);
  if (major < 4 || (major === 4 && minor <= 0)) {
    return { ok: false, msg: `必须严格高于官方基线固件 ${BASE_OFFICIAL_LABEL}（最低 4.01）` };
  }
  return { ok: true, major, minor, normalized: `${major}.${String(minor).padStart(2, '0')}` };
}

function bumpVersionMinor(v) {
  const r = checkVersionInput(v);
  if (!r.ok) return '4.47';
  let maj = r.major;
  let min = r.minor + 1;
  if (min > 99) {
    maj = Math.min(9, maj + 1);
    min = 0;
  }
  return `${maj}.${String(min).padStart(2, '0')}`;
}

export default function FirmwareBuildView({
  resolved,
  envInfo,
  onRefreshEnv,
  onBuildSuccess,
  onGoFlash,
  onGoMatrix,
  notify,
}) {
  const [version, setVersion] = useState('4.47');
  const [stageMode, setStageMode] = useState('all');
  const [paths, setPaths] = useState({
    python: '',
    firmwareRoot: '',
    toolboxCore: '',
    inputsJson: '',
    a7crDat: '',
    donorCache: '',
    e2fsck: '',
    outputRoot: '',
  });
  const [keyStatus, setKeyStatus] = useState(null);
  const [keyBusy, setKeyBusy] = useState(false);
  const [unpackBusy, setUnpackBusy] = useState(false);
  const [unpackMsg, setUnpackMsg] = useState('');
  const [running, setRunning] = useState(false);
  const [stageStatus, setStageStatus] = useState({});
  const [logs, setLogs] = useState([]);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const logRef = useRef(null);

  useEffect(() => {
    if (!envInfo) return;
    setPaths((prev) => ({
      python: envInfo.python || prev.python || '',
      firmwareRoot: envInfo.firmwareRoot || prev.firmwareRoot || '',
      toolboxCore: envInfo.toolboxCore || prev.toolboxCore || '',
      inputsJson: envInfo.inputsJson || prev.inputsJson || '',
      a7crDat: envInfo.a7crDat || prev.a7crDat || '',
      donorCache: envInfo.donorCache || prev.donorCache || '',
      e2fsck: envInfo.e2fsck || prev.e2fsck || '',
      outputRoot: prev.outputRoot || '',
    }));
  }, [envInfo]);

  const handleQuickUnpackStock = async () => {
    if (!paths.python || !envInfo?.pyPackagesOk) {
      notify('请先在「0. 新手向导」安装 Python 与依赖包', 'err');
      return;
    }
    const datPath = await window.a7r5.pickFile({
      title: '选择索尼官方 A7R V Ver. 4.00 BODYDATA.DAT',
      filters: [{ name: 'Sony Firmware DAT', extensions: ['DAT', 'dat'] }],
    });
    if (!datPath) return;
    setUnpackBusy(true);
    setUnpackMsg('正在校验并解包原厂 4.00 BODYDATA.DAT...');
    const off = window.a7r5.onPrepProgress((ev) => {
      if (ev?.message) setUnpackMsg(`${ev.percent ?? ''}% ${ev.message}`);
    });
    try {
      const res = await window.a7r5.prepareStockFromDat({
        python: paths.python,
        stockDat: datPath,
        firmwareRoot: paths.firmwareRoot,
      });
      setPaths((p) => ({ ...p, inputsJson: res.inputs_json }));
      await onRefreshEnv({ inputsJson: res.inputs_json });
      notify('原厂 4.00 BODYDATA.DAT 解包成功，已自动填入 inputs.json！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      off();
      setUnpackBusy(false);
      setUnpackMsg('');
    }
  };

  useEffect(() => {
    const off = window.a7r5.onBuildEvent((ev) => {
      if (ev.type === 'stage_start') {
        setStageStatus((s) => ({ ...s, [ev.stage]: { state: 'running' } }));
      } else if (ev.type === 'stage_done') {
        setStageStatus((s) => ({ ...s, [ev.stage]: { state: 'done', seconds: ev.seconds } }));
      } else if (ev.type === 'log' || ev.type === 'stderr') {
        setLogs((prev) => [...prev.slice(-400), { text: ev.line, err: ev.type === 'stderr' }]);
      }
    });
    return off;
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const refreshKeys = async (inputsOverride) => {
    try {
      const st = await window.a7r5.inspectKeys({ inputsJson: inputsOverride ?? paths.inputsJson });
      setKeyStatus(st);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    refreshKeys(paths.inputsJson);
  }, [paths.inputsJson]);

  const handleDownloadKeys = async () => {
    setKeyBusy(true);
    try {
      const res = await window.a7r5.downloadKeys({});
      await refreshKeys(paths.inputsJson);
      notify(`已从 ${res.usedSource} 下载并完成全部 3 份上游密钥 SHA-256 校验`);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setKeyBusy(false);
    }
  };

  const handleImportKeysDir = async () => {
    const dir = await window.a7r5.pickDir({ title: '选择包含 3 份上游 .pem 密钥的本地目录' });
    if (!dir) return;
    setKeyBusy(true);
    try {
      await window.a7r5.importKeysDir(dir);
      await refreshKeys(paths.inputsJson);
      notify('本地上游密钥导入并校验通过');
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setKeyBusy(false);
    }
  };

  const handleClearKeys = async () => {
    setKeyBusy(true);
    try {
      const res = await window.a7r5.clearKeys();
      await refreshKeys(paths.inputsJson);
      notify(`已清除本机缓存目录中的 ${res.removed} 份密钥文件`);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setKeyBusy(false);
    }
  };

  const pickFileInto = async (key, title, filters = []) => {
    const p = await window.a7r5.pickFile({ title, filters });
    if (p) setPaths((prev) => ({ ...prev, [key]: p }));
  };
  const pickDirInto = async (key, title) => {
    const p = await window.a7r5.pickDir({ title });
    if (p) setPaths((prev) => ({ ...prev, [key]: p }));
  };

  const versionState = checkVersionInput(version);

  const handleStart = async () => {
    if (!versionState.ok) {
      setErrorMsg(`版本号无效：${versionState.msg}`);
      notify(versionState.msg, 'err');
      return;
    }
    setErrorMsg('');
    setResult(null);
    setLogs([]);
    setStageStatus({});
    setRunning(true);
    try {
      const res = await window.a7r5.startBuild({
        ...paths,
        clang: envInfo?.clang || '',
        version: versionState.normalized,
        stage: stageMode,
        resolvedFeatures: resolved,
      });
      setResult(res);
      onBuildSuccess(res.datPath);
    } catch (err) {
      setErrorMsg(err?.message || String(err));
      notify('编译失败，请查看下方日志', 'err');
    } finally {
      setRunning(false);
    }
  };

  const handleCancel = async () => {
    await window.a7r5.cancelBuild();
    setRunning(false);
    notify('已中止当前编译任务', 'err');
  };

  const needsA7cr = resolved.derived.needs_a7cr_donor;
  const activeStages = STAGE_LIST.filter((st) => {
    if (st.id === '02b-waveform-v2' && !resolved.derived.stage_02b_ap && !resolved.derived.stage_02b_cp) return false;
    if (st.id === '02c-af-port' && !resolved.derived.stage_02c_af) return false;
    if (st.id === '05-package' && stageMode !== 'all') return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Selected Profile Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">模块化固件编译与 RSA 签名台</h1>
            <span className="rounded-full bg-[#ff6b2b]/15 px-2.5 py-0.5 text-xs font-semibold text-orange-300">
              {resolved.is_full_profile ? '全功能 19/19 (逐字节验证版)' : `自定义裁剪 ${resolved.budget.enabled_count}/19 模块`}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            热负荷预估 <strong style={{ color: resolved.budget.thermal_grade.color }}>{resolved.budget.thermal_score}/100 ({resolved.budget.thermal_grade.label_zh})</strong> ·
            {needsA7cr ? ' 需要 A7CR 2.01 供体' : ' 免 A7CR 2.01（纯单文件 A7R V 4.00 构建）'} ·
            支持 macOS & Windows 本地离线编译签名，私钥绝不离开本机。
          </p>
        </div>
          <button
            onClick={onGoMatrix}
            className="flex items-center gap-1.5 rounded-xl border border-[#2a3449] bg-[#161d2b] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-400"
          >
            <Layers className="h-3.5 w-3.5 text-[#ff6b2b]" />
            <span>修改勾选模块</span>
          </button>
        </div>

      {/* Zero-Storage Upstream Signing Keys Card (gamelab.phd Cloudflare Proxy) */}
      <div className={`rounded-2xl border p-4 ${
        keyStatus?.allReady
          ? 'border-emerald-500/30 bg-[#11191d]'
          : 'border-amber-500/40 bg-[#1a1510]'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <KeyRound className={`mt-0.5 h-4 w-4 shrink-0 ${keyStatus?.allReady ? 'text-emerald-400' : 'text-amber-400'}`} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">上游社区研究密钥（零内置 · 按需拉取校验）</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  keyStatus?.allReady
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {keyStatus?.allReady
                    ? `已就绪 ${keyStatus.readyCount}/3 (${keyStatus.source === 'workbench_cache' ? '本机安全缓存' : keyStatus.source === 'inputs_json' ? 'inputs.json' : '本机已检测'})`
                    : `未就绪 ${keyStatus?.readyCount || 0}/3`}
                </span>
              </div>
              <p className="mt-1 text-[11.5px] text-slate-400">
                本软件与代码仓库<strong className="text-slate-200">均不内置任何 .pem 密钥</strong>。点击一键下载将直接从
                <code className="mx-1 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10.5px] text-sky-300">
                  https://gamelab.phd/api/a7r5-keys
                </code>
                拉取上游公开研究密钥并强制校验 SHA-256 指纹与 <code className="font-mono text-[10.5px]">chmod 600</code> 权限。
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadKeys}
              disabled={keyBusy}
              className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              {keyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>{keyStatus?.allReady ? '重新从 gamelab.phd 下载校验' : '一键从 gamelab.phd 下载并校验'}</span>
            </button>
            <button
              type="button"
              onClick={handleImportKeysDir}
              disabled={keyBusy}
              className="flex items-center gap-1 rounded-xl border border-[#2a3449] bg-[#161d2b] px-3 py-2 text-xs text-slate-200 hover:border-slate-400 disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5 text-slate-300" />
              <span>导入本地目录</span>
            </button>
            {keyStatus?.defaultDir && (
              <button
                type="button"
                onClick={() => window.a7r5.openPath(keyStatus.activeDir || keyStatus.defaultDir)}
                className="rounded-xl border border-[#2a3449] bg-[#161d2b] px-2.5 py-2 text-xs text-slate-300 hover:border-slate-400"
                title="打开本机密钥缓存目录"
              >
                打开目录
              </button>
            )}
            {keyStatus?.source === 'workbench_cache' && (
              <button
                type="button"
                onClick={handleClearKeys}
                disabled={keyBusy}
                className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                title="清空本机缓存的上游密钥"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {keyStatus?.files && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {keyStatus.files.map((f) => (
              <div
                key={f.fileName}
                className={`rounded-xl border px-3 py-2 text-[11px] ${
                  f.verified
                    ? 'border-emerald-500/25 bg-emerald-500/8 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/8 text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-semibold">
                  <span className="truncate">{f.label}</span>
                  {f.verified
                    ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    : <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                </div>
                <div className="mt-0.5 truncate font-mono text-[10px] opacity-80">{f.fileName}</div>
                <div className="mt-0.5 truncate font-mono text-[10px] opacity-70">
                  {f.verified ? `SHA256: ${f.sha256.slice(0, 16)}… (${f.bytes} B)` : (f.error || '待下载')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inputs & Version Config Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-7">
          <div className="text-sm font-bold text-white">编译输入与路径配置</div>

          <PathRow
            label="固件源码目录 (firmware/r5)"
            value={paths.firmwareRoot}
            onChange={(v) => setPaths((p) => ({ ...p, firmwareRoot: v }))}
            onPick={() => pickDirInto('firmwareRoot', '选择 firmware/r5 目录')}
          />
          <PathRow
            label="原厂 4.00 输入配置 (inputs.json)"
            value={paths.inputsJson}
            onChange={(v) => setPaths((p) => ({ ...p, inputsJson: v }))}
            onPick={() => pickFileInto('inputsJson', '选择 inputs.json', [{ name: 'JSON', extensions: ['json'] }])}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#222c42] bg-[#0c1018] px-3 py-2 text-[11px]">
            <span className="text-slate-400">
              {unpackMsg || '只有官方 A7R V 4.00 BODYDATA.DAT、还没有 inputs.json？'}
            </span>
            <button
              type="button"
              disabled={unpackBusy || running}
              onClick={handleQuickUnpackStock}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-[#ff6b2b]/20 px-2.5 py-1 font-semibold text-orange-300 hover:bg-[#ff6b2b]/30 disabled:opacity-50"
            >
              {unpackBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              <span>选择原厂 4.00 DAT 一键解包</span>
            </button>
          </div>
          {needsA7cr ? (
            <>
              <PathRow
                label="原厂 A7CR 2.01 BODYDATA.DAT (AI Auto 供体)"
                value={paths.a7crDat}
                onChange={(v) => setPaths((p) => ({ ...p, a7crDat: v }))}
                onPick={() => pickFileInto('a7crDat', '选择 A7CR 2.01 BODYDATA.DAT', [{ name: 'DAT', extensions: ['DAT', 'dat'] }])}
              />
              <PathRow
                label="A7CR 供体缓存目录 (donor-cache)"
                value={paths.donorCache}
                onChange={(v) => setPaths((p) => ({ ...p, donorCache: v }))}
                onPick={() => pickDirInto('donorCache', '选择供体缓存目录')}
              />
            </>
          ) : (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-xs text-emerald-300">
              当前方案未启用 AI Auto，已自动跳过 A7CR 2.01 供体依赖，可直接单文件编译！
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <label className="text-slate-400">自定义固件版本号</label>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  强制 &gt; 官方 {BASE_OFFICIAL_LABEL}
                </span>
              </div>
              <div className="flex gap-1.5">
                <input
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="4.47"
                  className={`min-w-0 flex-1 rounded-xl border bg-[#0c1018] px-3 py-2 font-mono text-sm text-white focus:outline-none ${
                    versionState.ok ? 'border-[#273045] focus:border-[#ff6b2b]' : 'border-rose-500/80 focus:border-rose-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setVersion(bumpVersionMinor(version))}
                  title="版本号 +0.01"
                  className="shrink-0 rounded-xl border border-[#2b364d] bg-[#171f2e] px-2.5 py-2 font-mono text-xs font-semibold text-orange-300 hover:border-orange-400"
                >
                  +0.01
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {['4.01', '4.47', '4.50', '5.00'].map((presetVer) => (
                  <button
                    key={presetVer}
                    type="button"
                    onClick={() => setVersion(presetVer)}
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] transition ${
                      version === presetVer
                        ? 'border-[#ff6b2b] bg-[#ff6b2b]/20 text-orange-200'
                        : 'border-[#273045] bg-[#0e131d] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {presetVer}
                  </button>
                ))}
              </div>
              {versionState.ok ? (
                <div className="mt-1 text-[10.5px] text-emerald-400/90">
                  ✓ 高于官方 {BASE_OFFICIAL_LABEL}（支持 4.01–9.99；升级时请高于机身当前版本）
                </div>
              ) : (
                <div className="mt-1 text-[10.5px] text-rose-400">
                  ✗ {versionState.msg}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">构建阶段</label>
              <select
                value={stageMode}
                onChange={(e) => setStageMode(e.target.value)}
                className="w-full rounded-xl border border-[#273045] bg-[#0c1018] px-3 py-2 text-sm text-white focus:border-[#ff6b2b] focus:outline-none"
              >
                <option value="all">完整打包并签名 (生成 BODYDATA.DAT)</option>
                <option value="components">仅编译校验组件 (AP/CP/MPR/分区)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            {!running ? (
              <button
                onClick={handleStart}
                disabled={!versionState.ok}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition ${
                  versionState.ok
                    ? 'bg-[#ff6b2b] shadow-lg shadow-orange-600/25 hover:bg-[#ff7f45]'
                    : 'cursor-not-allowed bg-slate-700/70 text-slate-400'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                <span>开始编译并签名 Ver. {versionState.ok ? versionState.normalized : '无效'}</span>
              </button>
            ) : (
              <button
                onClick={handleCancel}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white hover:bg-rose-500 transition"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>中止编译</span>
              </button>
            )}
          </div>
        </div>

        {/* Pipeline Progress Tracker */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-white">构建流水线 ({activeStages.length} 阶段)</span>
              {running && <Loader2 className="h-4 w-4 animate-spin text-[#ff6b2b]" />}
            </div>
            <div className="space-y-2">
              {activeStages.map((st) => {
                const info = stageStatus[st.id];
                const isDone = info?.state === 'done';
                const isRun = info?.state === 'running';
                return (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      isDone
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : isRun
                          ? 'border-[#ff6b2b]/50 bg-[#ff6b2b]/10 text-orange-200'
                          : 'border-[#1f2636] bg-[#0e121a] text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isDone ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        : isRun ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff6b2b]" />
                          : <div className="h-2.5 w-2.5 rounded-full bg-slate-600" />}
                      <span>{st.label}</span>
                    </div>
                    {info?.seconds && <span className="font-mono text-[10px] opacity-80">{info.seconds}</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Build Receipt */}
          {result && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                <span>构建与独立解密验签全部通过！</span>
              </div>
              {result.report?.package && (
                <div className="mt-1.5 space-y-1 font-mono text-[11px] text-emerald-100/90">
                  <div className="truncate">SHA-256: {result.report.package.sha256}</div>
                  <div>大小: {(result.report.package.bytes / 1048576).toFixed(2)} MB</div>
                </div>
              )}
              <div className="mt-3 flex gap-2">
                {result.datPath && (
                  <button
                    onClick={onGoFlash}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <span>直接刷入 SD 卡</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={() => window.a7r5.openPath(result.datPath || result.runDir)}
                  className="rounded-lg border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/20"
                >
                  打开目录
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div className="break-all">{errorMsg}</div>
            </div>
          )}
        </div>
      </div>

      {/* Live Build Console */}
      <div className="rounded-2xl border border-[#222938] bg-[#0c0f16] p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <Terminal className="h-3.5 w-3.5 text-[#ff6b2b]" />
            <span>实时编译日志输出</span>
          </div>
          <span>{logs.length} 行</span>
        </div>
        <div
          ref={logRef}
          className="h-56 overflow-y-auto rounded-xl bg-[#07090e] p-3 font-mono text-[11px] leading-relaxed select-text"
        >
          {logs.length === 0 ? (
            <div className="text-slate-600">点击上方「开始编译并签名」后，此处将实时输出每阶段编译、链接、ext2 校验与 RSA 签名日志...</div>
          ) : (
            logs.map((l, idx) => (
              <div key={idx} className={l.err ? 'text-rose-300' : l.text.startsWith('STAGE_') ? 'text-orange-300 font-semibold' : 'text-slate-300'}>
                {l.text}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function PathRow({ label, value, onChange, onPick }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-slate-400">{label}</label>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-[#273045] bg-[#0c1018] px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-[#ff6b2b] focus:outline-none"
        />
        <button
          onClick={onPick}
          className="flex shrink-0 items-center gap-1 rounded-xl border border-[#2b364d] bg-[#171f2e] px-3 py-1.5 text-xs text-slate-200 hover:border-slate-400"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>选择</span>
        </button>
      </div>
    </div>
  );
}
