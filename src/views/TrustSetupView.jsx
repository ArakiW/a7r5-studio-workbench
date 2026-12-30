import React, { useState } from 'react';
import {
  ShieldCheck, AlertTriangle, Laptop, Monitor, Cpu, Copy, Check,
  Download, KeyRound, Loader2, ArrowRight, CheckCircle2, HardDrive, LifeBuoy,
} from 'lucide-react';

export default function TrustSetupView({
  envInfo,
  trustConfirmed,
  onToggleTrustConfirmed,
  onProceedNext,
  notify,
}) {
  const [osTab, setOsTab] = useState(envInfo?.platform === 'win32' ? 'win' : 'mac');
  const [copied, setCopied] = useState('');
  const [downloadingKeys, setDownloadingKeys] = useState(false);

  const handleQuickDownloadKeys = async () => {
    setDownloadingKeys(true);
    try {
      const res = await window.a7r5.downloadKeys({});
      notify(`上游研究密钥已下载至 ${res.targetDir} 并全部通过 SHA-256 校验`);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    } finally {
      setDownloadingKeys(false);
    }
  };

  const copyCmd = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    notify('命令已复制到剪贴板');
    setTimeout(() => setCopied(''), 2000);
  };

  const macCmd = `git clone https://github.com/ArakiW/a7r5-rea.git && cd a7r5-rea
uv python install 3.14
A7R5_BUILD_PYTHON="$(uv python find 3.14)" sh scripts/bootstrap.sh
chmod 600 a7r5-dat-tool/keys/research-signing-private.pem
# 相机设 USB=大容量存储(MSC) 连 Mac 后执行：
.venv/bin/python -B scripts/trust_update/update_trust.py --engine kit`;

  const winSteps = [
    '1. 确认相机当前为原厂 4.00 固件，电池电量 ≥ 80%，取下竖拍手柄与无关存储卡。',
    '2. 在 Windows 上为相机普通模式 (VID 054C / PID 0E0A) 与服务模式 (VID 054C / PID 0336) 准备 WinUSB 驱动（可用 Zadig 或社区首次准备驱动助手）。',
    '3. 执行首次原机备份并妥善离线保存 cnflasha1.img 原始镜像（切勿丢失或外传）。',
    '4. 写入社区研究公钥（research-public.pem，SHA-256: 7f65b296...858a）并验证完整回读一致。',
    '5. 完成后即可回到本刷写台的「编译与签名台」与「SD 卡安全刷写」，后续所有模块化升级/降级再无需重复首次解锁！',
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/12 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>第 1 步（前置必读）· 首次刷机非可选项 · 原机备份与救砖强烈推荐</span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-white">首次信任环境写入、原机备份与救砖引导</h1>
            <p className="mt-1 text-xs text-slate-400">
              刷机前请最先阅读本页：全新原厂 4.00 机身必须先做一次信任写入并保留原机备份；已经刷过旧版魔改固件的机身核对完可直接勾选跳过。
            </p>
          </div>
          <div className="flex rounded-xl border border-[#242c3e] bg-[#0c1018] p-1">
            <button
              onClick={() => setOsTab('mac')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                osTab === 'mac' ? 'bg-[#ff6b2b] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              <span>macOS 指南</span>
            </button>
            <button
              onClick={() => setOsTab('win')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                osTab === 'win' ? 'bg-[#ff6b2b] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Windows 指南</span>
            </button>
          </div>
        </div>
      </div>

      {/* Why Step 1 is Mandatory / Strongly Recommended */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/8 p-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-rose-200">
            <KeyRound className="h-4 w-4 shrink-0 text-rose-400" />
            <span>① 首次写入：非可选项（必做）</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-rose-100/85">
            索尼原厂 4.00 更新器只信任官方签名公钥。若不先写入一次社区研究公钥（<code className="font-mono">research-public.pem</code>），相机将<strong>直接拒绝安装</strong>任何自编译的 <code className="font-mono">BODYDATA.DAT</code>。写入一次终身有效，后续升级无需重复。
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/8 p-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-200">
            <HardDrive className="h-4 w-4 shrink-0 text-amber-400" />
            <span>② 原机备份：强烈推荐（唯一退路）</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-amber-100/85">
            每台机身的 <code className="font-mono">cnflasha1.img</code> 信任与设置分区均<strong>一机一密、独一无二</strong>。刷机前离线存好本机备份，是日后 <strong>100% 无痕还原原厂信任链 / 送修还原</strong> 的唯一凭据，严禁借用他人备份。
          </p>
        </div>

        <div className="rounded-2xl border border-sky-500/35 bg-sky-500/8 p-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sky-200">
            <LifeBuoy className="h-4 w-4 shrink-0 text-sky-400" />
            <span>③ 救砖引导：强烈推荐（心里有底）</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-sky-100/85">
            提前了解 <strong>RP2040-Zero MODE5 强制刷卡</strong> 与 USB 服务恢复方案，即使未来误刷更高版本号想降回官方 4.00，或极端测试遇到开机异常，也确保 <strong>100% 可逆不会真变砖</strong>，确认退路再动手更安心。
          </p>
        </div>
      </div>

      {/* Mandatory Safety Warning */}
      <div className="flex gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="space-y-1 leading-relaxed">
          <div className="font-bold text-amber-100">刷机前四条铁律</div>
          <div>1. 首次信任写入前必须保留本机 <code className="rounded bg-amber-950/60 px-1 font-mono">cnflasha1.img</code> 原机分区备份，严禁混用他人备份。</div>
          <div>2. 机身满电直连主板 USB 口，不要经过劣质扩展坞，不要插拔电池。</div>
          <div>3. 每次升级版本号必须高于机身当前版本号（如当前 4.41 → 编译 4.42）；若需降级版本，使用下方 RP2040 MODE5 强制升级。</div>
          <div>4. 切勿将 A7CR 2.01 供体文件直接拷贝进 A7R V SD 卡刷写！</div>
        </div>
      </div>

      {/* Zero-Storage Key Guide Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/8 p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div className="space-y-1 text-slate-300">
            <div className="font-bold text-white">上游研究密钥按需下载（仓库与安装包零内置）</div>
            <div>
              支持直接从 <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-sky-300">https://gamelab.phd/api/a7r5-keys</code> 一键下载
              <code className="mx-1 font-mono text-slate-200">research-public.pem</code>、
              <code className="mx-1 font-mono text-slate-200">sony-original-public.pem</code> 与
              <code className="mx-1 font-mono text-slate-200">research-signing-private.pem</code>，
              自动校验固定 SHA-256 指纹并设置本机私钥权限。
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleQuickDownloadKeys}
          disabled={downloadingKeys}
          className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          {downloadingKeys ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          <span>一键拉取并校验上游密钥</span>
        </button>
      </div>

      {osTab === 'mac' ? (
        <div className="space-y-3 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white">macOS 首次信任环境写入（ArakiW/a7r5-rea 含 Issue #4 修复）</span>
            <button
              onClick={() => copyCmd('mac', macCmd)}
              className="flex items-center gap-1 rounded-lg border border-[#2b364d] bg-[#171f2e] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-400"
            >
              {copied === 'mac' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>复制命令</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#07090e] p-4 font-mono text-xs leading-relaxed text-emerald-200 select-text">
            {macCmd}
          </pre>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
          <div className="text-sm font-bold text-white">Windows 10 / 11 x64 首次信任环境准备流程</div>
          <div className="space-y-2 text-xs leading-relaxed text-slate-300">
            {winSteps.map((s, i) => (
              <div key={i} className="rounded-xl border border-[#1f2636] bg-[#0e121a] p-3">{s}</div>
            ))}
          </div>
        </div>
      )}

      {/* RP2040 Rescue Card */}
      <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Cpu className="h-4 w-4 text-sky-400" />
          <span>RP2040-Zero MODE5 降级与异常救砖参考</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          若已刷过更高自定义版本号（如 4.80）想降回 4.40，或模块裁剪测试遇到启动异常，可通过低成本 RP2040-Zero 串口魔改线触发索尼维护模式 <strong className="text-slate-200">MODE5</strong>，无视版本号检查直接强制刷入 Slot 1 根目录的任意有效 <code className="font-mono text-orange-300">BODYDATA.DAT</code>（含原厂 4.00 固件还原）。
        </p>
      </div>

      {/* Confirmation & Proceed to Step 2 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-[#10181d] p-4">
        <button
          type="button"
          onClick={() => onToggleTrustConfirmed && onToggleTrustConfirmed(!trustConfirmed)}
          className="flex items-center gap-2.5 text-left text-xs text-slate-200 hover:text-white"
        >
          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
            trustConfirmed
              ? 'border-emerald-400 bg-emerald-500 text-slate-950'
              : 'border-slate-500 bg-[#0b0f17]'
          }`}>
            {trustConfirmed && <Check className="h-3.5 w-3.5" />}
          </span>
          <span>
            <strong className="text-white">我已完成首次信任写入并备份了本机 cnflasha1.img</strong>
            <span className="ml-1 text-slate-400">（或我的相机之前已刷过旧版魔改固件，直接升级即可）</span>
          </span>
        </button>
        {onProceedNext && (
          <button
            type="button"
            onClick={() => {
              if (!trustConfirmed && onToggleTrustConfirmed) onToggleTrustConfirmed(true);
              onProceedNext();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-600/20 hover:bg-[#ff7f45]"
          >
            <span>前往第 2 步：挑选固件功能</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
