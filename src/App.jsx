import React, { useEffect, useState, useCallback } from 'react';
import {
  Cpu, HardDrive, Sliders, ShieldCheck, Wrench,
  RefreshCw, CheckCircle2, AlertTriangle, Layers, Thermometer, Compass,
} from 'lucide-react';
import GuideWizardView from './views/GuideWizardView.jsx';
import ModularMatrixView from './views/ModularMatrixView.jsx';
import FirmwareBuildView from './views/FirmwareBuildView.jsx';
import SdFlasherView from './views/SdFlasherView.jsx';
import FnStudioView from './views/FnStudioView.jsx';
import TrustSetupView from './views/TrustSetupView.jsx';
import PackagingGuideView from './views/PackagingGuideView.jsx';

const NAV_ITEMS = [
  { id: 'guide', step: '0', label: '新手向导与全景', sub: '5 步总览 · 缺件一键补齐', icon: Compass },
  { id: 'trust', step: '1', label: '首次写入·备份·救砖', sub: '首次必做 · 强烈推荐必读', icon: ShieldCheck },
  { id: 'matrix', step: '2', label: '固件全景与裁剪', sub: '19 模块 · 控温 · 互斥', icon: Layers },
  { id: 'builder', step: '3', label: '编译与 RSA 签名', sub: '生成 BODYDATA.DAT', icon: Cpu },
  { id: 'flasher', step: '4', label: 'SD 卡安全刷写', sub: '冷校验 · 67 音效 · 日志', icon: HardDrive },
  { id: 'fn3', step: '5', label: '3 页 Fn 配置台', sub: '36 槽 · FN3CFG.BIN', icon: Sliders },
  { id: 'env', step: '', label: '环境体检与打包', sub: '工具链 · DMG / EXE', icon: Wrench },
];

export default function App() {
  const [tab, setTab] = useState('guide');
  const [catalogData, setCatalogData] = useState(null);
  const [selectedIds, setSelectedIds] = useState(null);
  const [resolved, setResolved] = useState(null);
  const [envOverrides, setEnvOverrides] = useState({});
  const [envInfo, setEnvInfo] = useState(null);
  const [keyStatus, setKeyStatus] = useState(null);
  const [assetsInfo, setAssetsInfo] = useState(null);
  const [drives, setDrives] = useState([]);
  const [selectedDrive, setSelectedDrive] = useState('');
  const [builtDatPath, setBuiltDatPath] = useState('');
  const [trustConfirmed, setTrustConfirmed] = useState(() => {
    try { return localStorage.getItem('a7r5_wb_trust_confirmed') === '1'; } catch { return false; }
  });
  const [toast, setToast] = useState(null);

  const toggleTrustConfirmed = useCallback((val) => {
    const next = typeof val === 'boolean' ? val : !trustConfirmed;
    setTrustConfirmed(next);
    try { localStorage.setItem('a7r5_wb_trust_confirmed', next ? '1' : '0'); } catch { /* ignore */ }
  }, [trustConfirmed]);

  const notify = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3800 ? null : prev));
    }, 4000);
  }, []);

  const refreshDrives = useCallback(async () => {
    try {
      const list = await window.a7r5.listDrives();
      setDrives(list);
      setSelectedDrive((prev) => {
        if (prev && list.some((d) => d.mountPath === prev)) return prev;
        const sony = list.find((d) => d.likelySlot1) || list.find((d) => d.isSonyCard) || list[0];
        return sony ? sony.mountPath : '';
      });
    } catch { /* ignore */ }
  }, []);

  const refreshKeys = useCallback(async (inputsJsonOverride) => {
    try {
      const st = await window.a7r5.inspectKeys({ inputsJson: inputsJsonOverride });
      setKeyStatus(st);
    } catch { /* ignore */ }
  }, []);

  const refreshEnv = useCallback(async (nextOverrides) => {
    try {
      let merged = envOverrides;
      if (nextOverrides && typeof nextOverrides === 'object') {
        merged = { ...envOverrides, ...nextOverrides };
        setEnvOverrides(merged);
      }
      const info = await window.a7r5.detectEnvironment(merged);
      setEnvInfo(info);
      if (info.prebuiltDat) {
        setBuiltDatPath((prev) => prev || info.prebuiltDat);
      }
      if (info.assetsRoot) {
        try {
          const aInfo = await window.a7r5.inspectAssets(info.assetsRoot);
          setAssetsInfo(aInfo);
        } catch { /* ignore */ }
      }
      await refreshKeys(info.inputsJson);
    } catch { /* ignore */ }
  }, [envOverrides, refreshKeys]);

  useEffect(() => {
    window.__a7r5SetTab = (t) => setTab(t);
    (async () => {
      const cat = await window.a7r5.getCatalog();
      setCatalogData(cat);
      const flagshipPreset = cat.presets.find((p) => p.id === 'flagship_all') || cat.presets[cat.presets.length - 1];
      setSelectedIds(flagshipPreset.features);
      const res = await window.a7r5.resolveFeatures(flagshipPreset.features);
      setResolved(res);
    })();
    refreshEnv();
    refreshDrives();
    const timer = setInterval(refreshDrives, 6000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSelection = useCallback(async (nextIds) => {
    setSelectedIds(nextIds);
    const res = await window.a7r5.resolveFeatures(nextIds);
    setResolved(res);
  }, []);

  const toggleFeature = useCallback(async (fid) => {
    if (!resolved || fid === 'core_base') return;
    const set = new Set(resolved.enabled_ids);
    if (set.has(fid)) {
      set.delete(fid);
    } else {
      set.add(fid);
    }
    await updateSelection(Array.from(set));
  }, [resolved, updateSelection]);

  const applyPreset = useCallback(async (preset) => {
    await updateSelection(preset.features);
    notify(`已切换方案：${preset.name_zh}（${preset.features.length} 项模块）`);
  }, [updateSelection, notify]);

  const handlePickA7crDat = async () => {
    const p = await window.a7r5.pickFile({
      title: '选择索尼官方 A7CR Ver. 2.01 BODYDATA.DAT',
      filters: [{ name: 'Sony Firmware DAT', extensions: ['DAT', 'dat'] }],
    });
    if (p) {
      await refreshEnv({ a7crDat: p });
      notify('已绑定 A7CR 2.01 供体固件');
    }
  };

  const handleSetInputsJson = async (p) => {
    await refreshEnv({ inputsJson: p });
  };

  const thermal = resolved?.budget;
  const sonyDrives = drives.filter((d) => d.isSonyCard);

  return (
    <div className="flex h-screen w-screen flex-col bg-[#0b0d11] text-[#e8ecf3] select-none">
      {/* Top Studio Bar */}
      <header className="app-drag flex h-12 shrink-0 items-center justify-between border-b border-[#1f2533] bg-[#0f131b] px-4 pl-20">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff6b2b] to-[#c2410c] text-xs font-black text-white shadow-sm shadow-orange-600/30">
            α
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white">
              <span>A7R5 Studio Workbench</span>
              <span className="rounded bg-[#1e2636] px-1.5 py-0.5 text-[10px] font-medium text-orange-300">
                Ver. 4.47 · Base R5 4.85
              </span>
              {envInfo && (
                <span className="rounded bg-[#181e2c] px-1.5 py-0.5 text-[10px] text-slate-400">
                  {envInfo.platformLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live Telemetry Pills */}
        <div className="app-no-drag flex items-center gap-3 text-xs">
          {thermal && (
            <button
              onClick={() => setTab('matrix')}
              className="flex items-center gap-2 rounded-full border border-[#242c3d] bg-[#141925] px-3 py-1 hover:border-[#364159] transition"
              title="查看热功耗与模块依赖"
            >
              <Thermometer className="h-3.5 w-3.5" style={{ color: thermal.thermal_grade.color }} />
              <span className="text-slate-400">热负荷</span>
              <span className="font-semibold" style={{ color: thermal.thermal_grade.color }}>
                {thermal.thermal_score}/100 · {thermal.thermal_grade.label_zh}
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-300">{thermal.enabled_count}/{thermal.total_count} 模块</span>
            </button>
          )}

          <button
            onClick={() => { refreshDrives(); setTab('flasher'); }}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 transition ${
              sonyDrives.length > 0
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                : 'border-[#242c3d] bg-[#141925] text-slate-400 hover:text-slate-200'
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" />
            <span>
              {sonyDrives.length > 0
                ? `已连接 ${sonyDrives.length} 张相机卡`
                : '未检测到 SD 卡'}
            </span>
          </button>

          <button
            onClick={() => { refreshDrives(); refreshEnv(); notify('已刷新设备与环境状态'); }}
            className="rounded-lg border border-[#242c3d] bg-[#141925] p-1.5 text-slate-400 hover:border-slate-500 hover:text-white transition"
            title="刷新 SD 卡与环境状态"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Left Navigation Rail */}
        <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-[#1f2533] bg-[#0d1118] p-3">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                    active
                      ? 'bg-gradient-to-r from-[#ff6b2b]/20 to-[#ff6b2b]/5 text-white ring-1 ring-[#ff6b2b]/40'
                      : 'text-slate-400 hover:bg-[#151b27] hover:text-slate-100'
                  }`}
                >
                  {item.step ? (
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                      active ? 'bg-[#ff6b2b] text-white' : 'bg-[#1a2233] text-slate-400'
                    }`}>
                      {item.step}
                    </span>
                  ) : (
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#ff6b2b]' : 'text-slate-500'}`} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">{item.label}</div>
                    <div className="truncate text-[10px] text-slate-500">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Compact Safety Guard Footer */}
          <div className="rounded-xl border border-[#1f2636] bg-[#111622] p-3 text-[11px] leading-relaxed text-slate-400">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Ver. 4.47 真机安全底线</span>
            </div>
            <div>• AVCAM 100% 逐字节原厂</div>
            <div>• 机械快门 ≤1/8000s · ≤10fps</div>
            <div>• OSAL 入站 IPC 100% 无锁</div>
            <div>• 冷缓存回读 + 零 AppleDouble</div>
          </div>
        </aside>

        {/* Active View Content */}
        <main className="min-w-0 flex-1 overflow-y-auto bg-[#0b0d11] p-6">
          {tab === 'guide' && (
            <GuideWizardView
              envInfo={envInfo}
              keyStatus={keyStatus}
              assetsInfo={assetsInfo}
              resolved={resolved}
              drives={drives}
              builtDatPath={builtDatPath}
              trustConfirmed={trustConfirmed}
              onToggleTrustConfirmed={toggleTrustConfirmed}
              onRefreshEnv={() => refreshEnv()}
              onRefreshKeys={() => refreshKeys(envInfo?.inputsJson)}
              onPickA7crDat={handlePickA7crDat}
              onSetInputsJson={handleSetInputsJson}
              onNavigate={setTab}
              notify={notify}
            />
          )}

          {tab === 'matrix' && catalogData && resolved && (
            <ModularMatrixView
              catalogData={catalogData}
              resolved={resolved}
              onToggle={toggleFeature}
              onApplyPreset={applyPreset}
              onProceedBuild={() => setTab('builder')}
            />
          )}

          {tab === 'builder' && resolved && (
            <FirmwareBuildView
              resolved={resolved}
              envInfo={envInfo}
              onRefreshEnv={refreshEnv}
              onBuildSuccess={(datPath) => {
                if (datPath) setBuiltDatPath(datPath);
                notify('自定义模块化固件编译并验签成功！');
              }}
              onGoFlash={() => setTab('flasher')}
              onGoMatrix={() => setTab('matrix')}
              notify={notify}
            />
          )}

          {tab === 'flasher' && (
            <SdFlasherView
              drives={drives}
              selectedDrive={selectedDrive}
              onSelectDrive={setSelectedDrive}
              onRefreshDrives={refreshDrives}
              builtDatPath={builtDatPath}
              onChangeDatPath={setBuiltDatPath}
              envInfo={envInfo}
              assetsInfo={assetsInfo}
              resolved={resolved}
              notify={notify}
            />
          )}

          {tab === 'fn3' && (
            <FnStudioView
              resolved={resolved}
              drives={drives}
              selectedDrive={selectedDrive}
              notify={notify}
            />
          )}

          {tab === 'trust' && (
            <TrustSetupView
              envInfo={envInfo}
              trustConfirmed={trustConfirmed}
              onToggleTrustConfirmed={toggleTrustConfirmed}
              onProceedNext={() => setTab('matrix')}
              notify={notify}
            />
          )}

          {tab === 'env' && (
            <PackagingGuideView envInfo={envInfo} onRefreshEnv={refreshEnv} notify={notify} />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm shadow-2xl backdrop-blur ${
          toast.tone === 'err'
            ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
            : 'border-emerald-500/40 bg-[#111926]/95 text-emerald-200'
        }`}>
          {toast.tone === 'err'
            ? <AlertTriangle className="h-4 w-4 text-rose-400" />
            : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
