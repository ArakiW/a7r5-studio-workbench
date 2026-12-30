import React, { useState, useEffect } from 'react';
import {
  HardDrive, Upload, ShieldCheck, RefreshCw, LogOut, FileText,
  Package, CheckCircle2, AlertTriangle, FolderOpen, Sparkles,
} from 'lucide-react';

export default function SdFlasherView({
  drives,
  selectedDrive,
  onSelectDrive,
  onRefreshDrives,
  builtDatPath,
  onChangeDatPath,
  envInfo,
  assetsInfo,
  resolved,
  notify,
}) {
  const [flashing, setFlashing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [flashReceipt, setFlashReceipt] = useState(null);
  const [activeLog, setActiveLog] = useState({ name: '', content: '' });
  const [deployingAssets, setDeployingAssets] = useState(false);
  const [filterBundle, setFilterBundle] = useState('30');
  const [soundPack, setSoundPack] = useState('full60');

  const curDrive = drives.find((d) => d.mountPath === selectedDrive) || null;

  useEffect(() => {
    const off = window.a7r5.onFlashProgress((ev) => setProgress(ev));
    return off;
  }, []);

  const pickDat = async () => {
    const p = await window.a7r5.pickFile({
      title: '选择已签名的 BODYDATA.DAT',
      filters: [{ name: 'Sony Firmware DAT', extensions: ['DAT', 'dat'] }],
    });
    if (p) onChangeDatPath(p);
  };

  const handleFlash = async () => {
    if (!curDrive || !builtDatPath) return;
    setFlashing(true);
    setFlashReceipt(null);
    try {
      const res = await window.a7r5.flashFirmware(builtDatPath, curDrive.mountPath);
      setFlashReceipt(res);
      if (res.mountPath && res.mountPath !== curDrive.mountPath) {
        onSelectDrive(res.mountPath);
      }
      notify(res.coldVerified
        ? 'BODYDATA.DAT 已完成冷缓存重挂与全量 SHA-256 逐字节校验！'
        : 'BODYDATA.DAT 写入并全量 SHA-256 校验通过！');
      onRefreshDrives();
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setFlashing(false);
    }
  };

  const handleEject = async () => {
    if (!curDrive) return;
    try {
      const res = await window.a7r5.ejectDrive(curDrive.mountPath);
      notify(res.output || '已安全弹出存储卡');
      setTimeout(onRefreshDrives, 1200);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    }
  };

  const handleDeployPack = async () => {
    if (!curDrive) return;
    setDeployingAssets(true);
    try {
      const res = await window.a7r5.deployAssetsPack(
        curDrive.mountPath,
        envInfo?.assetsRoot,
        resolved?.enabled,
        { filterBundle, soundPack },
      );
      notify(`已同步 ${res.deployed.length} 个配套文件到 SD 卡根目录！`);
      onRefreshDrives();
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setDeployingAssets(false);
    }
  };

  const openLog = async (logItem) => {
    try {
      const text = await window.a7r5.readCameraLog(logItem.path);
      setActiveLog({ name: logItem.name, content: text || '(日志文件为空)' });
    } catch (err) {
      notify(err?.message || String(err), 'err');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div>
          <h1 className="text-xl font-bold text-white">跨平台 SD 卡安全刷写与诊断台</h1>
          <p className="mt-1 text-xs text-slate-400">
            自动识别 macOS (<code className="font-mono text-slate-300">/Volumes/*</code>) 与 Windows (可移动驱动器) 相机存储卡；写入 <code className="font-mono text-orange-300">BODYDATA.DAT</code> 时自动规避 Finder <code className="font-mono text-slate-300">._*</code> AppleDouble 污染并执行全量 SHA-256 回读验证。
          </p>
        </div>
        <button
          onClick={onRefreshDrives}
          className="flex items-center gap-1.5 rounded-xl border border-[#2b364d] bg-[#161e2e] px-3.5 py-2 text-xs text-slate-200 hover:border-slate-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>重新扫描存储卡</span>
        </button>
      </div>

      {/* Dual-card Slot 1 safety banner */}
      {drives.filter((d) => d.isSonyCard).length >= 2 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="leading-relaxed">
            <strong>检测到双卡同时挂载：</strong>macOS 重连时可能会互换 <code className="font-mono">/Volumes/Untitled</code> 与 <code className="font-mono">Untitled 1</code> 盘名。系统已依据 <code className="font-mono">DCAL.BIN / R5NATIVE.BIN</code> 与容量自动标记 <strong>推荐 Slot 1</strong>；刷固件时请务必只把 <code className="font-mono">BODYDATA.DAT</code> 写入卡槽 1，避免卡槽 2 残留旧固件包引发冲突。
          </div>
        </div>
      )}

      {/* Connected Drives Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {drives.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-[#2b3448] bg-[#10141d] p-8 text-center text-sm text-slate-400">
            未检测到已挂载的相机或 SD 读卡器。请将相机设 USB = 大容量存储 (MSC) 连接电脑，或插入 Slot 1 SD 卡后点击「重新扫描」。
          </div>
        ) : (
          drives.map((d) => {
            const active = d.mountPath === selectedDrive;
            return (
              <div
                key={d.mountPath}
                onClick={() => onSelectDrive(d.mountPath)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  active
                    ? 'border-[#ff6b2b] bg-[#161c29]'
                    : 'border-[#202736] bg-[#11151e] hover:border-slate-500'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <HardDrive className={`h-5 w-5 ${d.isSonyCard ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <span>{d.name}</span>
                        {d.isSonyCard && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Sony 相机卡
                          </span>
                        )}
                        {d.likelySlot1 && drives.filter((x) => x.isSonyCard).length >= 2 && (
                          <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
                            推荐 Slot 1
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">{d.mountPath}</div>
                    </div>
                  </div>
                  {d.totalBytes > 0 && (
                    <div className="text-right text-[11px] text-slate-400">
                      <div>可用 {(d.freeBytes / 1073741824).toFixed(1)} GB</div>
                      <div className="text-slate-500">共 {(d.totalBytes / 1073741824).toFixed(0)} GB</div>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  <span className={`rounded px-2 py-0.5 ${d.bodydata ? 'bg-orange-500/15 text-orange-300' : 'bg-[#1a2030] text-slate-500'}`}>
                    {d.bodydata ? `BODYDATA.DAT (${(d.bodydata.bytes / 1048576).toFixed(0)}MB)` : '无 BODYDATA.DAT'}
                  </span>
                  {d.appleDoubleDat && (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-300">
                      警告: 含 ._BODYDATA.DAT（刷写时自动清理）
                    </span>
                  )}
                  <span className={`rounded px-2 py-0.5 ${d.hasR5Native ? 'bg-sky-500/15 text-sky-300' : 'bg-[#1a2030] text-slate-500'}`}>
                    {d.hasR5Native ? '含滤镜包' : '无滤镜包'}
                  </span>
                  <span className={`rounded px-2 py-0.5 ${d.r5sCount > 0 ? 'bg-violet-500/15 text-violet-300' : 'bg-[#1a2030] text-slate-500'}`}>
                    音效 {d.r5sCount} 个
                  </span>
                  {d.hasDcal && (
                    <span className={`rounded px-2 py-0.5 ${
                      d.dcalInfo?.isV3
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {d.dcalInfo?.isV3
                        ? 'DCAL.BIN (DCL3 v3 · 864B)'
                        : d.dcalInfo?.isLegacyV2
                          ? '旧版 DCAL.BIN (DCL2 800B · 需替换)'
                          : `DCAL.BIN (${d.dcalInfo?.bytes || '?'}B)`}
                    </span>
                  )}
                  {d.hasFn3Cfg && <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">FN3CFG.BIN</span>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Flash Firmware + Sync Assets */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-7">
          <div className="text-sm font-bold text-white">1. 写入 BODYDATA.DAT 到 Slot 1 根目录</div>
          <div className="flex gap-2">
            <input
              value={builtDatPath}
              onChange={(e) => onChangeDatPath(e.target.value)}
              placeholder="选择或刚编译好的 BODYDATA.DAT 路径"
              className="min-w-0 flex-1 rounded-xl border border-[#273045] bg-[#0c1018] px-3 py-2 font-mono text-xs text-slate-200 focus:border-[#ff6b2b] focus:outline-none"
            />
            <button
              onClick={pickDat}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#2b364d] bg-[#171f2e] px-3.5 py-2 text-xs text-slate-200 hover:border-slate-400"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>选择 DAT</span>
            </button>
          </div>

          {progress && (
            <div className="space-y-1.5 rounded-xl border border-[#222c40] bg-[#0d111a] p-3 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>{progress.message}</span>
                <span className="font-mono text-orange-300">{progress.percent}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#1d2536]">
                <div
                  className="h-full rounded-full bg-[#ff6b2b] transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {flashReceipt && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>
                  {flashReceipt.coldVerified
                    ? '已干净写入并完成冷缓存重挂 SHA-256 逐字节回读一致！（零 AppleDouble）'
                    : '已干净写入并逐字节回读核验一致！（零 AppleDouble）'}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] opacity-90">
                SHA-256: {flashReceipt.sha256}
              </div>
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              disabled={!curDrive || !builtDatPath || flashing}
              onClick={handleFlash}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#ff6b2b] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-orange-600/20 hover:bg-[#ff7f45] disabled:opacity-40"
            >
              <Upload className="h-4 w-4" />
              <span>{flashing ? '正在写入并校验...' : '安全写入 BODYDATA.DAT 并验签'}</span>
            </button>
            <button
              disabled={!curDrive || flashing}
              onClick={handleEject}
              className="flex items-center gap-1.5 rounded-xl border border-[#2d384f] bg-[#161e2e] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-400 disabled:opacity-40"
            >
              <LogOut className="h-4 w-4" />
              <span>安全弹出</span>
            </button>
          </div>
        </div>

        {/* Modular Companion Assets Sync */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Package className="h-4 w-4 text-violet-400" />
              <span>2. 一键同步当前方案配套 SD 卡文件</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              根据你在「模块裁剪工坊」勾选的模块，自动拷贝所需滤镜包 (<code className="font-mono text-slate-300">R5NATIVE.BIN</code>)、定制版 <code className="font-mono text-slate-300">FN3CFG.BIN</code>、屏幕校色 <code className="font-mono text-slate-300">DCAL.BIN</code>、音效 <code className="font-mono text-slate-300">.R5S</code> 与伪色 3D-LUT <code className="font-mono text-slate-300">.cube</code>：
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {(resolved?.sd_assets || ['R5NATIVE.BIN']).map((a) => (
                <span key={a} className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 font-mono text-violet-200">
                  {a === 'DCAL.BIN' ? 'DCAL.BIN (DCL3 v3 · 864B)' : a === '*.R5S' ? `*.R5S (${assetsInfo?.totalUniqueSounds || 67}首库)` : a}
                </span>
              ))}
            </div>

            {/* Filter & Full Sound Pack Selectors */}
            <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#222b3e] bg-[#0c1018] p-2.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">滤镜包选择：</span>
                <select
                  value={filterBundle}
                  onChange={(e) => setFilterBundle(e.target.value)}
                  className="rounded-lg border border-[#2a344a] bg-[#141a27] px-2 py-1 text-slate-200 focus:border-violet-400 focus:outline-none"
                >
                  <option value="30">自用三十款 (30 槽满编)</option>
                  <option value="15">常用十五款 (15 槽精选)</option>
                  <option value="none">暂不同步滤镜包</option>
                </select>
              </div>
              {resolved?.enabled?.custom_audio_4ch && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">音效库选择：</span>
                  <select
                    value={soundPack}
                    onChange={(e) => setSoundPack(e.target.value)}
                    className="rounded-lg border border-[#2a344a] bg-[#141a27] px-2 py-1 text-slate-200 focus:border-violet-400 focus:outline-none"
                  >
                    <option value="full60">全量社区音效库 (自动优选 60 首适配机内上限)</option>
                    <option value="curated6">轻量精选 6 音效</option>
                    <option value="none">暂不覆盖卡内音效</option>
                  </select>
                </div>
              )}
            </div>
            {resolved?.enabled?.dcal_lcd && (
              <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
                <strong>DCL3 v3 升级提醒：</strong>基于 R5 4.85 的固件严格要求新版 <strong>864 B</strong> 的 <code className="font-mono">DCAL.BIN</code>（ΔE₀₀=0.40），不再兼容旧版 800 B DCL2；点击下方同步将自动写入新版。
              </div>
            )}
          </div>

          <button
            disabled={!curDrive || deployingAssets || !envInfo?.assetsRoot}
            onClick={handleDeployPack}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            <span>{deployingAssets ? '正在同步资源...' : '同步配套文件到已选 SD 卡'}</span>
          </button>
        </div>
      </div>

      {/* Camera Diagnostics Log Reader (R5SOUND.LOG / R5HDR.LOG / R5LSEND.LOG / R5AIRDROP.LOG) */}
      <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <FileText className="h-4 w-4 text-sky-400" />
            <span>相机机内运行日志直读（含 AirDrop / LocalSend / 音效 / HDR）</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(curDrive?.logs || []).length === 0 ? (
              <span className="text-xs text-slate-500">当前卡片根目录暂无 R5*.LOG 日志</span>
            ) : (
              curDrive.logs.map((lf) => (
                <button
                  key={lf.name}
                  onClick={() => openLog(lf)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition ${
                    activeLog.name === lf.name
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-[#273145] bg-[#0e131d] text-slate-300 hover:border-sky-500/50'
                  }`}
                >
                  {lf.name} ({(lf.bytes / 1024).toFixed(1)} KB)
                </button>
              ))
            )}
          </div>
        </div>
        <pre className="mt-3 h-48 overflow-y-auto rounded-xl bg-[#07090e] p-3 font-mono text-[11px] leading-relaxed text-slate-300 select-text whitespace-pre-wrap">
          {activeLog.content || '点击上方日志按钮（如 R5AIRDROP.LOG / R5SOUND.LOG / R5LSEND.LOG / R5HDR.LOG）可直接查看相机真机诊断输出。'}
        </pre>
      </div>
    </div>
  );
}
