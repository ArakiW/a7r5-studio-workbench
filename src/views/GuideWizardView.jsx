import React, { useState, useEffect } from 'react';
import {
  CheckCircle2, Circle, AlertTriangle, ArrowRight, Download, KeyRound,
  Cpu, HardDrive, Layers, ShieldCheck, Sparkles, ExternalLink, Copy,
  FolderOpen, Loader2, Package, RefreshCw, Wrench, Volume2, Camera, Film, Zap, Wifi,
} from 'lucide-react';

const SONY_R5_URL_CN = 'https://service.sony.com.cn/products/di/ILCE-7RM5.html';
const SONY_R5_URL_GL = 'https://www.sony.com/electronics/support/e-mount-body-ilce-7-series/ilce-7rm5/downloads';
const SONY_A7CR_URL_CN = 'https://service.sony.com.cn/products/di/ILCE-7CR.html';
const SONY_A7CR_URL_GL = 'https://www.sony.com/electronics/support/e-mount-body-ilce-7-series/ilce-7cr/downloads';
const PYTHON_URL = 'https://www.python.org/downloads/';
const LLVM_URL = 'https://github.com/llvm/llvm-project/releases';

const SHOWCASE_PILLARS = [
  {
    icon: Camera,
    accent: 'text-orange-400',
    border: 'border-orange-500/25',
    bg: 'from-orange-500/10 to-transparent',
    title: '画质、色彩与对焦跃升',
    specs: ['DCL3 v3 ΔE₀₀=0.40', 'AI Auto + ADAM KP14/15', '30 槽滤镜 + FL2/FL3', 'HD60 半按不糊'],
    desc: '12 路硬件级 LCD 校色（EVF 原厂直通）、100% 自包含 A7CR AI 自动主体识别（免外部工具箱）、30 槽自定义滤镜与 FL2/FL3 自动互斥防偏色、8 种画幅（含 5:4 与 XPan），以及副厂镜头协议与白平衡校准。',
  },
  {
    icon: Sparkles,
    accent: 'text-sky-400',
    border: 'border-sky-500/25',
    bg: 'from-sky-500/10 to-transparent',
    title: '机内五大计算摄影引擎',
    specs: ['ISO 21496-1 Ultra HDR', '2.4 亿像素机内直出', '48 张景深合成', '5 模式实时多重曝光'],
    desc: '全部经过 Ver. 4.47 真机 7 项数据安全与无锁 IPC 验证：14-bit ARW 直出全平台点亮 Ultra HDR（含 15MP 夜景纯净）、16 张像素转换直出 2.4 亿 JPG、双卡源卡隔离对焦堆栈、30ms 鬼影多重曝光、7 档旁轴亮线与无损 DCT 裁切。',
  },
  {
    icon: Film,
    accent: 'text-violet-400',
    border: 'border-violet-500/25',
    bg: 'from-violet-500/10 to-transparent',
    title: '电影机 Big 6 与专业监看',
    specs: ['Big 6 电影机主屏', '原生 17³ 硬件 3D-LUT', 'Plan-B 960 槽波形图', 'IRE% + 灰卡色温表'],
    desc: '完整解锁 Cinema Line Big 6 主屏、Flexible ISO 与原生 17³ 3D-LUT（内置 ARRI 伪色 LUT），升级上游 4.85 Plan-B 960 槽波形图（关闭态 CP 零开销旁路）与中心像素测光/灰卡色温表，AVCAM 保持 100% 原厂稳定。',
  },
  {
    icon: Zap,
    accent: 'text-emerald-400',
    border: 'border-emerald-500/25',
    bg: 'from-emerald-500/10 to-transparent',
    title: '极速电子快门、音效与无线快传',
    specs: ['1/25600 s + 12b RAW', '电子 Hi++ 连拍', '4 通道 · 67 首全量音效', '36 槽 Fn + LocalSend'],
    desc: '机械/前帘永久硬锁原厂安全上限，电子快门安全耦合 RAW 12-bit 解锁 1/25600 s 与 APS-C 提速；4 通道零冲突自定义音效（含 67 首完整音效库，高速连拍自动回退原厂音）、3 页 36 槽触控 Fn 与机内 LocalSend Wi-Fi 快传。',
  },
];

export default function GuideWizardView({
  envInfo,
  keyStatus,
  assetsInfo,
  resolved,
  drives,
  builtDatPath,
  trustConfirmed,
  onToggleTrustConfirmed,
  onRefreshEnv,
  onRefreshKeys,
  onPickA7crDat,
  onSetInputsJson,
  onNavigate,
  notify,
}) {
  const [busyAction, setBusyAction] = useState('');
  const [prepProgress, setPrepProgress] = useState(null);

  useEffect(() => {
    const off = window.a7r5.onPrepProgress((ev) => {
      setPrepProgress(ev);
    });
    return off;
  }, []);

  const isWin = envInfo?.platform === 'win32';
  const needsA7cr = Boolean(resolved?.derived?.needs_a7cr_donor);

  const pythonOk = Boolean(envInfo?.python && envInfo?.pyPackagesOk);
  const pythonFound = Boolean(envInfo?.python);
  const clangOk = Boolean(envInfo?.clang);
  const keysOk = Boolean(keyStatus?.allReady);
  const inputsOk = Boolean(envInfo?.inputsJson);
  const a7crOk = !needsA7cr || Boolean(envInfo?.a7crDat);
  const envAllReady = pythonOk && clangOk && keysOk && inputsOk && a7crOk;
  const sonyDrives = drives.filter((d) => d.isSonyCard);

  const missingList = [];
  if (!pythonFound) missingList.push('Python 3.12+');
  else if (!pythonOk) missingList.push('Python 编译依赖包 (可一键安装)');
  if (!clangOk) missingList.push('LLVM Clang 编译器');
  if (!keysOk) missingList.push('上游研究签名密钥 (可一键拉取)');
  if (!inputsOk) missingList.push('原厂 A7R V 4.00 解包输入 (选原厂 DAT 一键生成)');
  if (!a7crOk) missingList.push('原厂 A7CR 2.01 BODYDATA.DAT (或取消勾选 AI Auto)');

  const copyText = (text, label = '命令已复制') => {
    navigator.clipboard.writeText(text);
    notify(label);
  };

  const openUrl = (url) => window.a7r5.openExternal(url);

  const handleInstallPip = async () => {
    if (!envInfo?.python) {
      notify('请先安装 Python 3.12+ 并点击右上角刷新环境', 'err');
      return;
    }
    setBusyAction('pip');
    setPrepProgress({ percent: 15, message: '正在运行 pip install 安装 Python 编译依赖...' });
    try {
      await window.a7r5.installPythonDeps(envInfo.python);
      setPrepProgress({ percent: 100, message: 'Python 编译依赖全部安装成功！' });
      await onRefreshEnv();
      notify('Python 编译依赖安装完成！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
      setPrepProgress(null);
    } finally {
      setBusyAction('');
    }
  };

  const handleDownloadKeys = async () => {
    setBusyAction('keys');
    try {
      const res = await window.a7r5.downloadKeys({});
      await onRefreshKeys();
      notify(`已从 ${res.usedSource} 下载并校验全部 3 份上游密钥！`);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setBusyAction('');
    }
  };

  const handleImportKeysDir = async () => {
    const dir = await window.a7r5.pickDir({ title: '选择包含 3 份上游 .pem 密钥的目录' });
    if (!dir) return;
    setBusyAction('keys');
    try {
      await window.a7r5.importKeysDir(dir);
      await onRefreshKeys();
      notify('本地上游密钥导入并校验通过！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setBusyAction('');
    }
  };

  const handleUnpackStockDat = async () => {
    if (!pythonOk) {
      notify('请先完成第 1 项 Python 与依赖包安装，再执行一键解包', 'err');
      return;
    }
    const datPath = await window.a7r5.pickFile({
      title: '选择索尼官方 A7R V Ver. 4.00 BODYDATA.DAT',
      filters: [{ name: 'Sony Firmware DAT', extensions: ['DAT', 'dat'] }],
    });
    if (!datPath) return;
    setBusyAction('stock');
    setPrepProgress({ percent: 5, message: '正在启动原厂 A7R V 4.00 校验与解包...' });
    try {
      const res = await window.a7r5.prepareStockFromDat({
        python: envInfo.python,
        stockDat: datPath,
        firmwareRoot: envInfo.firmwareRoot,
      });
      await onSetInputsJson(res.inputs_json);
      notify('原厂 A7R V 4.00 解包与 9 项 SHA-256 校验全部通过！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
      setPrepProgress(null);
    } finally {
      setBusyAction('');
    }
  };

  const handlePickExistingInputs = async () => {
    const p = await window.a7r5.pickFile({
      title: '选择已生成的 inputs.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (p) {
      await onSetInputsJson(p);
      notify('已绑定 inputs.json');
    }
  };

  const steps = [
    {
      num: '1',
      id: 'trust',
      title: '首次写入·原机备份·救砖',
      sub: trustConfirmed ? '已确认 / 已解锁' : '首次必做 · 强烈推荐',
      done: Boolean(trustConfirmed),
      highlight: !trustConfirmed,
    },
    {
      num: '2',
      id: 'guide',
      title: '备齐电脑环境与原厂底包',
      sub: envAllReady ? '全部就绪' : `还差 ${missingList.length} 项`,
      done: envAllReady,
      highlight: trustConfirmed && !envAllReady,
    },
    {
      num: '3',
      id: 'matrix',
      title: '挑选固件功能与控温',
      sub: resolved ? `已选 ${resolved.budget.enabled_count}/19 项` : '19 项可选',
      done: Boolean(resolved),
    },
    {
      num: '4',
      id: 'builder',
      title: '自定义版本编译签名',
      sub: builtDatPath ? '已有 BODYDATA.DAT' : '生成 Ver. 4.47',
      done: Boolean(builtDatPath),
    },
    {
      num: '5',
      id: 'flasher',
      title: '写入卡槽 1 与 67 音效',
      sub: sonyDrives.length > 0 ? `已挂载 ${sonyDrives.length} 张卡` : '插卡冷缓存验签',
      done: false,
    },
  ];

  const nextAction = !trustConfirmed
    ? {
        label: '刷机前请先确认第 1 步「首次信任环境写入、原机备份与救砖引导」（原厂首次必做；已有魔改点右侧直接标记完成）！',
        cta: { text: '前往第 1 步：首次写入与救砖指引', tab: 'trust' },
        cta2: null,
        markTrust: true,
      }
    : !envAllReady
      ? {
          label: '第 1 步已确认！请按下方清单把电脑环境与原厂 4.00 底包一键补齐（带官方下载入口）。',
          cta: null,
        }
      : !builtDatPath
        ? {
            label: '信任前提与所有编译素材均已 100% 就绪！可以挑选功能方案，或直接编译 Ver. 4.47！',
            cta: { text: '前往第 2 步：挑选固件功能', tab: 'matrix' },
            cta2: { text: '直接去编译 Ver. 4.47', tab: 'builder' },
          }
        : {
            label: '信任前提已确认且检测到就绪的 BODYDATA.DAT，可直接写入卡槽 1 并同步全量配套资源！',
            cta: { text: '前往第 4 步：写入卡槽 1', tab: 'flasher' },
            cta2: { text: '重新裁剪/编译新版本', tab: 'matrix' },
          };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Flagship Studio Hero + 5-Step Guided Pipeline */}
      <div className="relative overflow-hidden rounded-3xl border border-[#252e42] bg-gradient-to-br from-[#141a27] via-[#11151f] to-[#1a1312] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#ff6b2b]/40 bg-[#ff6b2b]/12 px-3 py-1 text-[11px] font-semibold text-orange-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Sony α7R V (ILCE-7RM5) · Ver. 4.47 全功能模块化固件工坊</span>
            </div>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-white">
              跟着这 5 步走，零门槛定制并刷入你的专属 A7R V 固件
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              基于上游 <strong className="text-white">R5 4.85 + DCL3 v3</strong> 并已通过 Ver. <strong className="text-orange-300">4.47 真机全项验证</strong>（7 项双卡/原图安全修复 + 无锁 IPC 根治死锁）。
              全量配套资源已随包就绪：
              <span className="ml-1 font-mono text-emerald-300">
                {assetsInfo?.totalUniqueSounds ? `${assetsInfo.totalUniqueSounds} 首全量音效库` : '配套音效'} ·
                {assetsInfo?.hasFilter30 ? ' 30/15 槽滤镜包' : ' 滤镜包'} ·
                {assetsInfo?.hasDcalV3 ? ' 864B DCL3 v3 校色' : ' DCL3 v3'}
              </span>。
            </p>
          </div>
          <button
            onClick={() => { onRefreshEnv(); onRefreshKeys(); notify('已重新体检本机全部环境与素材'); }}
            className="flex items-center gap-1.5 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>重新检测全部状态</span>
          </button>
        </div>

        {/* Visual 5-Step Stepper */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
          {steps.map((s) => (
            <button
              key={s.num}
              onClick={() => onNavigate(s.id)}
              className={`group flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                s.done
                  ? 'border-emerald-500/35 bg-emerald-500/8 hover:border-emerald-400'
                  : s.highlight
                    ? 'border-[#ff6b2b]/60 bg-[#ff6b2b]/10 hover:border-[#ff6b2b]'
                    : 'border-[#252e42] bg-[#0e121b]/80 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                  s.done
                    ? 'bg-emerald-500 text-slate-950'
                    : s.highlight
                      ? 'bg-[#ff6b2b] text-white'
                      : 'bg-[#1f2738] text-slate-300'
                }`}>
                  {s.done ? '✓' : s.num}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
              <div className="mt-2.5">
                <div className="text-xs font-bold text-white">{s.title}</div>
                <div className={`mt-0.5 text-[10px] ${s.done ? 'text-emerald-300' : 'text-slate-400'}`}>{s.sub}</div>
              </div>
            </button>
          ))}
        </div>

        {/* Smart Next-Action Banner */}
        <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
          trustConfirmed && envAllReady
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
            : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
        }`}>
          <div className="flex items-center gap-2 font-medium">
            {trustConfirmed && envAllReady
              ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              : <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />}
            <span>{nextAction.label}</span>
          </div>
          {(nextAction.cta || nextAction.markTrust) && (
            <div className="flex flex-wrap gap-2">
              {nextAction.markTrust && onToggleTrustConfirmed && (
                <button
                  onClick={() => { onToggleTrustConfirmed(true); notify('已标记：本机已完成首次信任或已是魔改固件'); }}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
                >
                  我已是魔改固件 / 已备份（跳过）
                </button>
              )}
              {nextAction.cta2 && (
                <button
                  onClick={() => onNavigate(nextAction.cta2.tab)}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
                >
                  {nextAction.cta2.text}
                </button>
              )}
              {nextAction.cta && (
                <button
                  onClick={() => onNavigate(nextAction.cta.tab)}
                  className="flex items-center gap-1 rounded-xl bg-[#ff6b2b] px-3.5 py-1.5 font-bold text-white hover:bg-[#ff7f45]"
                >
                  <span>{nextAction.cta.text}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Progress Bar for 1-click pip / stock-400 unpack */}
      {prepProgress && (
        <div className="rounded-2xl border border-sky-500/35 bg-[#0e1624] p-4 text-xs">
          <div className="flex items-center justify-between text-sky-200">
            <span className="flex items-center gap-2 font-semibold">
              {busyAction ? <Loader2 className="h-4 w-4 animate-spin text-sky-400" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              <span>{prepProgress.message}</span>
            </span>
            {typeof prepProgress.percent === 'number' && (
              <span className="font-mono text-sky-300">{prepProgress.percent}%</span>
            )}
          </div>
          {typeof prepProgress.percent === 'number' && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#1a253a]">
              <div className="h-full rounded-full bg-sky-400 transition-all duration-300" style={{ width: `${prepProgress.percent}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Step 1 & 2 All-in-One Checklist: Trust/Backup/Rescue FIRST, then PC Env & Stock DAT */}
      <section className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">刷机前置体检清单（先确认机身信任与原机备份，再配齐电脑素材）</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              从上往下逐项变绿即可无缝走完全部流程；每一项都自带官方获取渠道或一键按钮。
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${
            trustConfirmed && envAllReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
          }`}>
            {trustConfirmed && envAllReady ? '全部就绪 ✓' : `待确认 ${(trustConfirmed ? 0 : 1) + missingList.length} 项`}
          </span>
        </div>

        <div className="space-y-3">
          {/* Row 0 (TOP PRIORITY!): First-time Trust Write + Original Backup + Unbrick Guide */}
          <div className={`rounded-2xl border p-4 ${
            trustConfirmed
              ? 'border-emerald-500/30 bg-[#0e1517]'
              : 'border-rose-500/45 bg-gradient-to-r from-[#221216] to-[#151218]'
          }`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 max-w-3xl">
                {trustConfirmed
                  ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  : <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>⓪ 首次信任环境写入、原机备份与救砖引导</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      trustConfirmed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-200'
                    }`}>
                      {trustConfirmed ? '已确认 ✓' : '首次刷机非可选项 · 备份与救砖强烈推荐'}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-300">
                    <div>
                      • <strong className="text-rose-300">为什么不是可选项（首次必做）</strong>：索尼原厂 4.00 更新器只认官方公钥，不先用 <code className="font-mono text-slate-200">a7r5-rea</code> 写入一次社区公钥，相机将直接拒绝安装任何自编译 <code className="font-mono text-orange-300">BODYDATA.DAT</code>（终身仅做一次，已是魔改机身可跳过）。
                    </div>
                    <div>
                      • <strong className="text-amber-300">为什么强烈推荐做原机备份与救砖预习</strong>：每台相机的 <code className="font-mono text-slate-200">cnflasha1.img</code> 一机一密，它是未来 <strong>100% 恢复官方信任链/送修还原</strong> 的唯一底牌；同时提前了解 <strong>RP2040 MODE5 救砖与降级</strong>，才能确保整个刷机过程 100% 可逆、不怕手滑。
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  onClick={() => onNavigate('trust')}
                  className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-3.5 py-1.5 font-bold text-white hover:bg-[#ff7f45]"
                >
                  <span>进入第 1 步详细指引</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {onToggleTrustConfirmed && (
                  <button
                    onClick={() => {
                      onToggleTrustConfirmed(!trustConfirmed);
                      notify(!trustConfirmed ? '已标记：本机已完成首次信任与备份' : '已重置第 1 步确认状态');
                    }}
                    className="rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-slate-200 hover:border-slate-400"
                  >
                    {trustConfirmed ? '取消已确认' : '已解锁/已备份，标记完成'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Row 1: Python + pip deps */}
          <div className={`rounded-2xl border p-4 ${pythonOk ? 'border-emerald-500/25 bg-[#0e1517]' : 'border-[#273046] bg-[#0e121b]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {pythonOk ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>① Python 3.12+ 与加密/ELF 依赖包</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${pythonOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {pythonOk ? `已就绪 (${envInfo.pyVersion})` : pythonFound ? '已装 Python，缺依赖包' : '未安装 Python'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {pythonOk
                      ? <span className="font-mono text-[11px] text-slate-400">{envInfo.python}</span>
                      : '用于驱动本地解包、二进制补丁装配、ext2/FAT12 打包与 RSA-2048 签名。'}
                  </div>
                </div>
              </div>
              {!pythonOk && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {!pythonFound ? (
                    <>
                      <button
                        onClick={() => openUrl(PYTHON_URL)}
                        className="flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>官网下载 Python</span>
                      </button>
                      <button
                        onClick={() => copyText(isWin ? 'winget install Python.Python.3.12' : 'brew install python', '已复制一键安装命令')}
                        className="flex items-center gap-1 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-slate-200 hover:border-slate-400"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>复制 {isWin ? 'winget' : 'brew'} 安装命令</span>
                      </button>
                    </>
                  ) : (
                    <button
                      disabled={Boolean(busyAction)}
                      onClick={handleInstallPip}
                      className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-3.5 py-1.5 font-bold text-white hover:bg-[#ff7f45] disabled:opacity-50"
                    >
                      {busyAction === 'pip' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      <span>一键自动安装依赖包 (pip)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: LLVM Clang */}
          <div className={`rounded-2xl border p-4 ${clangOk ? 'border-emerald-500/25 bg-[#0e1517]' : 'border-[#273046] bg-[#0e121b]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {clangOk ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>② LLVM Clang 交叉编译器 (ARM64 + Thumb)</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${clangOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {clangOk ? '已就绪' : '未安装'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {clangOk
                      ? <span className="font-mono text-[11px]">{envInfo.clang} · {envInfo.clangVersion}</span>
                      : isWin
                        ? 'Windows 请安装 LLVM (安装界面勾选 Add LLVM to PATH，装完重开本软件即可自动识别)。'
                        : 'macOS 运行 xcode-select --install 或 brew install llvm 即可。'}
                  </div>
                </div>
              </div>
              {!clangOk && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    onClick={() => openUrl(LLVM_URL)}
                    className="flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>下载 LLVM</span>
                  </button>
                  <button
                    onClick={() => copyText(isWin ? 'winget install LLVM.LLVM' : 'xcode-select --install', '已复制安装命令')}
                    className="flex items-center gap-1 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-slate-200 hover:border-slate-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>复制 {isWin ? 'winget' : '终端'} 命令</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Upstream Keys (gamelab.phd zero-storage) */}
          <div className={`rounded-2xl border p-4 ${keysOk ? 'border-emerald-500/25 bg-[#0e1517]' : 'border-amber-500/35 bg-[#18140f]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {keysOk ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>③ 上游社区签名密钥 (3 份 .pem · 零内置按需获取)</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${keysOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {keysOk ? `已验签 ${keyStatus.readyCount}/3` : `未下载 (${keyStatus?.readyCount || 0}/3)`}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    本程序与开源仓库绝不内置私钥；点击右侧按钮直接从 <code className="font-mono text-sky-300">gamelab.phd</code> 白名单接口拉取并强制校验 3 份 SHA-256 指纹。
                  </div>
                </div>
              </div>
              {!keysOk && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    disabled={Boolean(busyAction)}
                    onClick={handleDownloadKeys}
                    className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-3.5 py-1.5 font-bold text-white hover:bg-[#ff7f45] disabled:opacity-50"
                  >
                    {busyAction === 'keys' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    <span>一键下载并验签</span>
                  </button>
                  <button
                    disabled={Boolean(busyAction)}
                    onClick={handleImportKeysDir}
                    className="flex items-center gap-1 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-slate-200 hover:border-slate-400"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>手动导入目录</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Row 4: Stock Sony A7R V 4.00 BODYDATA.DAT -> 1-click GUI unpack! */}
          <div className={`rounded-2xl border p-4 ${inputsOk ? 'border-emerald-500/25 bg-[#0e1517]' : 'border-amber-500/35 bg-[#18140f]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {inputsOk ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <Package className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>④ 原厂 Sony A7R V Ver. 4.00 官方固件底包 (inputs.json)</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${inputsOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {inputsOk ? '9 项解包输入已就绪' : '必填 · 选中原厂 DAT 一键自动解包'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-400">
                    {inputsOk ? (
                      <span className="font-mono text-[11px]">{envInfo.inputsJson}</span>
                    ) : (
                      <>
                        因版权原因本包不含索尼原厂二进制。请从索尼官网下载 <strong className="text-slate-200">ILCE-7RM5 Ver. 4.00</strong> 的 <code className="font-mono text-orange-300">BODYDATA.DAT</code>（大小 <code className="font-mono">754,525,608 B</code>，SHA-256 <code className="font-mono">51e1176a...c2e2</code>），再点右侧按钮<strong className="text-white">一键全自动解包</strong>，无需任何命令行！
                      </>
                    )}
                  </div>
                  {!inputsOk && (
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                      <button onClick={() => openUrl(SONY_R5_URL_CN)} className="inline-flex items-center gap-1 text-sky-400 hover:underline">
                        <ExternalLink className="h-3 w-3" /> 索尼中国官网 (A7R V 下载页)
                      </button>
                      <span className="text-slate-600">|</span>
                      <button onClick={() => openUrl(SONY_R5_URL_GL)} className="inline-flex items-center gap-1 text-sky-400 hover:underline">
                        <ExternalLink className="h-3 w-3" /> Sony Global Support (ILCE-7RM5)
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  disabled={Boolean(busyAction)}
                  onClick={handleUnpackStockDat}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-bold transition disabled:opacity-50 ${
                    inputsOk
                      ? 'border border-[#2d3850] bg-[#161e2e] text-slate-200 hover:border-slate-400'
                      : 'bg-[#ff6b2b] text-white hover:bg-[#ff7f45]'
                  }`}
                >
                  {busyAction === 'stock' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  <span>{inputsOk ? '重新选择 4.00 DAT 解包' : '选择原厂 4.00 DAT 一键解包'}</span>
                </button>
                {!inputsOk && (
                  <button
                    disabled={Boolean(busyAction)}
                    onClick={handlePickExistingInputs}
                    className="flex items-center gap-1 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-slate-200 hover:border-slate-400"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>已有 inputs.json</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Row 5: Optional Sony A7CR 2.01 Donor */}
          <div className={`rounded-2xl border p-4 ${a7crOk ? 'border-emerald-500/25 bg-[#0e1517]' : 'border-amber-500/35 bg-[#18140f]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {a7crOk ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                    <span>⑤（可选）原厂 Sony A7CR Ver. 2.01 BODYDATA.DAT</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${a7crOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {!needsA7cr ? '当前方案不需要（免供体）' : envInfo?.a7crDat ? '已指定供体' : '已勾选 AI Auto · 需指定'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-400">
                    {envInfo?.a7crDat ? (
                      <span className="font-mono text-[11px]">{envInfo.a7crDat}</span>
                    ) : (
                      <>
                        仅在勾选 <strong className="text-slate-200">「A7CR AI Auto 自动主体识别」</strong> 时用于自动提取官方 AI 分类模型（已 100% 自包含配方，不再需要外部 A7R5-Toolbox）。若选「冰凉极省电」或取消勾选 AI Auto，则完全跳过此项！
                      </>
                    )}
                  </div>
                  {!envInfo?.a7crDat && (
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                      <button onClick={() => openUrl(SONY_A7CR_URL_CN)} className="inline-flex items-center gap-1 text-sky-400 hover:underline">
                        <ExternalLink className="h-3 w-3" /> 索尼中国官网 (A7CR 下载页)
                      </button>
                      <span className="text-slate-600">|</span>
                      <button onClick={() => openUrl(SONY_A7CR_URL_GL)} className="inline-flex items-center gap-1 text-sky-400 hover:underline">
                        <ExternalLink className="h-3 w-3" /> Sony Global Support (ILCE-7CR)
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={onPickA7crDat}
                className="flex items-center gap-1.5 rounded-xl border border-[#2d3850] bg-[#161e2e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-400"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{envInfo?.a7crDat ? '更换 A7CR DAT' : '选择 A7CR 2.01 DAT'}</span>
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* Flagship Ver. 4.47 Firmware Full Capability Showcase */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Ver. 4.47 全部 19 项固件能力全景展示</h2>
            <p className="text-xs text-slate-400">
              所有能力均支持在「第 1 步 · 固件全景与裁剪」中物理开关裁剪，按场景控温省电。
            </p>
          </div>
          <button
            onClick={() => onNavigate('matrix')}
            className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-600/20 hover:bg-[#ff7f45]"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>进入 19 项全景裁剪工坊</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {SHOWCASE_PILLARS.map((p, idx) => {
            const Icon = p.icon;
            return (
              <div
                key={idx}
                className={`rounded-2xl border ${p.border} bg-gradient-to-br ${p.bg} bg-[#11151f] p-5`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1a2234]">
                    <Icon className={`h-5 w-5 ${p.accent}`} />
                  </div>
                  <div className="text-sm font-bold text-white">{p.title}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.specs.map((sp) => (
                    <span key={sp} className="rounded-lg border border-white/10 bg-[#0b0f18]/80 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      {sp}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-400">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
