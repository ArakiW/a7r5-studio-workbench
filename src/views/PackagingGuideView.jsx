import React from 'react';
import { CheckCircle2, XCircle, RefreshCw, Terminal, Package, Laptop, Monitor } from 'lucide-react';

export default function PackagingGuideView({ envInfo, onRefreshEnv, notify }) {
  const copy = (text) => {
    navigator.clipboard.writeText(text);
    notify('命令已复制到剪贴板');
  };

  const checks = [
    {
      name: 'Python 3 构建环境 & 密码学/ELF 依赖',
      ok: Boolean(envInfo?.python && envInfo?.pyPackagesOk),
      detail: envInfo?.python ? `${envInfo.python} (${envInfo.pyVersion || 'detected'})` : '未检测到',
      hint: '需安装 pyelftools, capstone, pycryptodome, cryptography, numpy',
    },
    {
      name: 'Clang 交叉编译器 (AArch64 + ARMv7 Thumb)',
      ok: Boolean(envInfo?.clang),
      detail: envInfo?.clang ? `${envInfo.clang} · ${envInfo.clangVersion}` : '未检测到 clang',
      hint: 'macOS: brew install llvm / xcode-select --install · Windows: winget install LLVM.LLVM',
    },
    {
      name: 'ext2 分区校验器 (e2fsck / 纯 Python 回读兜底)',
      ok: Boolean(envInfo?.e2fsck || envInfo?.e2fsckOptional),
      detail: envInfo?.e2fsck || (envInfo?.e2fsckOptional ? 'Windows 模式：自动启用纯 Python 逐字节 ext2 回读验证' : '未检测到 e2fsck'),
      hint: 'macOS: brew install e2fsprogs',
    },
    {
      name: '模块化固件源码目录 (firmware/r5 · 基线 R5 4.85)',
      ok: Boolean(envInfo?.firmwareRoot),
      detail: envInfo?.firmwareRoot
        ? `${envInfo.firmwareRoot}${envInfo.afSelfContained ? ' · AF 自包含配方就绪 (免 A7R5-Toolbox)' : ''}`
        : '未自动定位，可在「编译与签名台」手动指定',
      hint: '含 build.py、features.py 与 af_port/af_recipes.json.xz',
    },
    {
      name: '原厂 A7R V 4.00 输入配置 (inputs.json)',
      ok: Boolean(envInfo?.inputsJson),
      detail: envInfo?.inputsJson || '未检测到',
      hint: '通过 prepare_stock_inputs.py 从合法原厂 4.00 BODYDATA.DAT 本地解包生成',
    },
  ];

  const macBuildCmd = `cd a7r5-studio-workbench
npm install
npm run dist:mac   # 输出 macOS arm64 + x64 .dmg / .zip`;

  const winBuildCmd = `# Windows 10/11 PowerShell:
winget install OpenJS.NodeJS.LTS Python.Python.3.12 LLVM.LLVM
pip install pyelftools capstone pycryptodome cryptography numpy
cd a7r5-studio-workbench
npm install
npm run dist:win   # 输出 Windows x64 NSIS 安装包 + 免安装 Portable .exe`;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white">本机环境体检 &amp; macOS / Windows 桌面打包</h1>
          <p className="mt-1 text-xs text-slate-400">
            一套 Electron + React + Python 源码同时覆盖 macOS (<code className="font-mono text-slate-300">.dmg</code> / <code className="font-mono text-slate-300">.app</code>) 与 Windows x64 (<code className="font-mono text-slate-300">.exe</code> 安装包 + 绿色便携版)，并自带 GitHub Actions 双平台自动发版流水线。
          </p>
        </div>
        <button
          onClick={() => { onRefreshEnv(); notify('已重新检测本机编译环境'); }}
          className="flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-[#2b364d] bg-[#161e2e] px-3.5 py-2 text-xs text-slate-200 hover:border-slate-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>重新体检</span>
        </button>
      </div>

      {/* Dependency Doctor */}
      <div className="space-y-2.5 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div className="text-sm font-bold text-white">本机工具链健康检查 ({envInfo?.platformLabel || '...'})</div>
        {checks.map((c, idx) => (
          <div key={idx} className="flex items-start justify-between gap-3 rounded-xl border border-[#1f2636] bg-[#0e121a] p-3 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              {c.ok
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
              <div className="min-w-0">
                <div className="font-semibold text-white">{c.name}</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{c.detail}</div>
                {!c.ok && <div className="mt-1 text-[11px] text-amber-300">{c.hint}</div>}
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
              {c.ok ? '就绪' : '待安装'}
            </span>
          </div>
        ))}
      </div>

      {/* macOS & Windows Packaging Commands */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Laptop className="h-4 w-4 text-orange-400" />
              <span>macOS (.app / .dmg) 打包命令</span>
            </div>
            <button onClick={() => copy(macBuildCmd)} className="text-xs text-sky-400 hover:underline">复制</button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#07090e] p-3 font-mono text-[11px] leading-relaxed text-slate-300 select-text">
            {macBuildCmd}
          </pre>
        </div>

        <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Monitor className="h-4 w-4 text-sky-400" />
              <span>Windows x64 (.exe 安装/便携版) 打包命令</span>
            </div>
            <button onClick={() => copy(winBuildCmd)} className="text-xs text-sky-400 hover:underline">复制</button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#07090e] p-3 font-mono text-[11px] leading-relaxed text-slate-300 select-text">
            {winBuildCmd}
          </pre>
        </div>
      </div>

      <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-4 text-xs text-slate-400">
        <strong className="text-slate-200">GitHub Actions 自动双端构建：</strong>
        项目内置 <code className="font-mono text-orange-300">.github/workflows/build-workbench.yml</code>，推送标签 <code className="font-mono text-sky-300">workbench-v*</code> 即可在云端自动同时打包 macOS Apple Silicon/Intel <code className="font-mono text-slate-300">.dmg</code> 与 Windows x64 <code className="font-mono text-slate-300">.exe</code> 安装包和便携版。
      </div>
    </div>
  );
}
