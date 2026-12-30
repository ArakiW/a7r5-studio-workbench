import React, { useMemo, useState } from 'react';
import {
  Flame, Snowflake, Link2, AlertTriangle, Sparkles, Lock,
  Cpu, Zap, ArrowRight, Check, Info, Layers, Search, MapPin,
} from 'lucide-react';

const MODULE_MENU_HINT = {
  core_base: { menu: '曝光/颜色 → 颜色/色调 · 拍摄 → 影像质量(纵横比)', spec: '30 槽滤镜 · 8 画幅 · FL2/FL3 互斥' },
  ai_auto_af: { menu: '对焦 → 被摄体识别 → 自动 (AI Auto)', spec: '100% 自包含免 Toolbox · KP14/15' },
  third_party_lens_unlock: { menu: '自动生效（开机 CP 底层放行）', spec: '12 处副厂协议/命令掩码解锁' },
  lens_wb_cal: { menu: '拍摄 → 镜头补偿 → 副厂矫正', spec: '按镜头热插拔自动恢复色偏校准' },
  s1_hires_hd60: { menu: '设置 → 寻像器/显示屏 → 半按高清取景', spec: '3×3 合并 60fps 零锯齿' },
  dcal_lcd: { menu: '设置 → 寻像器/显示屏 → 屏幕校色', spec: 'DCL3 v3 12 路硬件 · ΔE₀₀=0.40' },
  cinema_mlut: { menu: '视频 Big 6 主屏 · 曝光/颜色 → LUT 管理', spec: '原生 17³ 硬件 3D-LUT · 含伪色' },
  waveform_v2: { menu: '设置 → 寻像器/显示屏 → 波形图显示', spec: 'Plan-B 960 槽 · 关态零 CP 开销' },
  spot_meter: { menu: '曝光/颜色 → 斑马线显示 → 像素测光/色温表', spec: '中心 IRE% + 灰卡色温/偏移' },
  ultra_hdr: { menu: '曝光/颜色 → 颜色/色调 → 机内 Ultra HDR', spec: '5 档含夜景 · 256 槽双卡去重' },
  focus_stack: { menu: '拍摄 → 驱动模式(底部) → 智能景深合成', spec: '6 档可调 · 48 张防丢 · 双卡隔离' },
  pixel_shift_240m: { menu: '拍摄 → 驱动模式(底部) → 多帧高像素合成', spec: '最高 2.4 亿像素 (19008×12672)' },
  rangefinder_crop: { menu: '拍摄 → 影像质量/录制 → 旁轴亮线/焦距裁切', spec: '1.15x–2.5x 七档亮线 + 无损裁切' },
  multi_exposure: { menu: '曝光/颜色 → 颜色/色调 → 多重曝光(叠图)', spec: '30ms 鬼影 · 2s 检视兼容 · 无锁 IPC' },
  eshutter_burst_raw: { menu: '拍摄 → 驱动模式 → RAW 色深 / 电子连拍加速', spec: '1/25600s · 12-bit · APS-C 提速' },
  custom_audio_4ch: { menu: '设置 → 声音选项 → 自定义快门/对焦/录像音', spec: '4 通道 · 67 首音效库 · Hi+ 自动回退' },
  fn_3pages: { menu: '按 Fn 键左右触控滑动 / C4 翻页', spec: '3 页 × 12 槽 = 36 槽 · 0x64a/0x649' },
  localsend_wifi: { menu: '网络 → 传输/远程 → LocalSend 无线快传 · 回放 Fn', spec: 'OpenSSL 3.0 直传手机/PC' },
  qol_unlocks: { menu: '自动生效（电池/弹窗/卡速底层解限）', spec: '副厂电量% · 去弹窗 · 解卡速锁' },
};

const CATEGORY_ORDER = [
  { id: 'core', label: '核心基座（必选）', desc: '滤镜 · FL2/FL3 自愈 · 8 画幅 · 冷核 Futex 框架' },
  { id: 'optics', label: '对焦、光学与显示', desc: 'AI Auto · 副厂协议/白平衡 · HD60 · LCD 校色' },
  { id: 'cinema', label: '电影机视频与监看', desc: 'Big 6 · 原生 17³ 3D-LUT · 波形图 V2 · 测光色温' },
  { id: 'computational', label: '机内计算摄影（高算力）', desc: 'Ultra HDR · 景深合成 · 2.4 亿高像素 · 旁轴 · 重曝' },
  { id: 'speed', label: '速度与电子快门解限', desc: 'RAW 14/12-bit 耦合 1/25600 s 与电子 Hi++ 连拍' },
  { id: 'ux', label: '交互、音效、无线与日常解限', desc: '4 通道零冲突音效 · 3 页 Fn · LocalSend · 电池/弹窗解限' },
];

const HEAT_BADGES = [
  { label: '0 发热 · 极省电', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { label: '低热 · 按需激活', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  { label: '中热 · 活跃负载', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { label: '高热 · 重计算/射频', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
];

export default function ModularMatrixView({
  catalogData,
  resolved,
  onToggle,
  onApplyPreset,
  onProceedBuild,
}) {
  const { catalog, presets } = catalogData;
  const { enabled, derived, budget, mutex_pairs: mutexPairs, warnings, sd_assets: sdAssets } = resolved;
  const [activeCat, setActiveCat] = useState('all');
  const [query, setQuery] = useState('');

  const activePresetId = useMemo(() => {
    const cur = [...resolved.enabled_ids].sort().join(',');
    const match = presets.find((p) => [...p.features].sort().join(',') === cur);
    return match ? match.id : 'custom';
  }, [resolved.enabled_ids, presets]);

  const byCategory = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = {};
    for (const m of catalog) {
      if (activeCat !== 'all' && m.category !== activeCat) continue;
      if (q) {
        const hint = MODULE_MENU_HINT[m.id];
        const hay = `${m.name_zh} ${m.name_en} ${m.summary_zh} ${hint?.menu || ''} ${hint?.spec || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      if (!map[m.category]) map[m.category] = [];
      map[m.category].push(m);
    }
    return map;
  }, [catalog, activeCat, query]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Hero Header & Live Thermal/Power Telemetry Dashboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-white">模块化固件裁剪工坊</h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                勾选你真正需要的功能，未选模块将在编译阶段从 AP/CP 二进制中<strong className="text-slate-200">物理剔除</strong>——
                零钩子、零后台线程、零轮询、真正降低机身发热与待机掉电。
              </p>
            </div>
            <button
              onClick={onProceedBuild}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/25 hover:bg-[#ff7f45] transition"
            >
              <span>前往编译固件</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Preset Quick Chips */}
          <div className="mt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              一键场景方案（自动处理耦合与散热平衡）
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {presets.map((p) => {
                const isActive = activePresetId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onApplyPreset(p)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      isActive
                        ? 'border-[#ff6b2b] bg-[#ff6b2b]/12 text-white'
                        : 'border-[#232b3c] bg-[#0e121a] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="truncate">{p.name_zh}</span>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#ff6b2b]" />}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-slate-400">{p.badge_zh}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Thermal & Power Gauge Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                {budget.thermal_score <= 25
                  ? <Snowflake className="h-4 w-4 text-emerald-400" />
                  : <Flame className="h-4 w-4" style={{ color: budget.thermal_grade.color }} />}
                <span>机身发热量与功耗预估</span>
              </div>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: `${budget.thermal_grade.color}22`,
                  color: budget.thermal_grade.color,
                }}
              >
                {budget.thermal_grade.label_zh} ({budget.thermal_score}/100)
              </span>
            </div>

            {/* Segmented Thermal Bar */}
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#1b2230]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, budget.thermal_score)}%`,
                  background: `linear-gradient(90deg, #10b981 0%, ${budget.thermal_grade.color} 100%)`,
                }}
              />
            </div>

            {/* Key Telemetry Metrics */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#1f2636] bg-[#0e121a] p-2.5">
                <div className="text-[10px] text-slate-500">待机额外功耗指数</div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-white">{budget.standby_score}%</span>
                  <span className="text-[10px] text-slate-400">~{budget.idle_mw_est} mW</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#1f2636] bg-[#0e121a] p-2.5">
                <div className="text-[10px] text-slate-500">活跃拍摄/录影热负荷</div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-white">{budget.active_score}%</span>
                  <span className="text-[10px] text-slate-400">~{budget.active_mw_est} mW</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#1f2636] bg-[#0e121a] p-2.5">
                <div className="text-[10px] text-slate-500">预计 AP 代码 / CP 钩子</div>
                <div className="mt-0.5 font-semibold text-slate-200">
                  ~{budget.rx_kb_est} KB · {budget.cp_hooks} 钩子
                </div>
              </div>
              <div className="rounded-xl border border-[#1f2636] bg-[#0e121a] p-2.5">
                <div className="text-[10px] text-slate-500">后台工作线程上限</div>
                <div className="mt-0.5 font-semibold text-slate-200">
                  {budget.bg_threads_max} 线程 {derived.comp_worker_core ? '(含算力池)' : '(纯净单核)'}
                </div>
              </div>
            </div>
          </div>

          {/* Coupled Internal Subsystems Status */}
          <div className="mt-3 flex flex-wrap gap-1.5 pt-2 border-t border-[#1e2534] text-[10px]">
            <span className={`rounded-md px-2 py-0.5 ${derived.comp_worker_core ? 'bg-sky-500/15 text-sky-300' : 'bg-[#171c27] text-slate-500 line-through'}`}>
              自动耦合: 后台抓拍调度器
            </span>
            <span className={`rounded-md px-2 py-0.5 ${derived.comp_jpeg_engine ? 'bg-sky-500/15 text-sky-300' : 'bg-[#171c27] text-slate-500 line-through'}`}>
              自动耦合: 14b ARW/JPEG 引擎
            </span>
            <span className={`rounded-md px-2 py-0.5 ${derived.needs_a7cr_donor ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
              {derived.needs_a7cr_donor ? '需要 A7CR 2.01 供体' : '免 A7CR 单文件编译'}
            </span>
          </div>
        </div>
      </div>

      {/* Coupling, Synergy & Conflict Alert Strip */}
      {(warnings.length > 0 || mutexPairs.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {warnings.map((w, i) => (
            <div
              key={`w-${i}`}
              className={`flex gap-3 rounded-xl border p-3.5 text-xs ${
                w.severity === 'heat'
                  ? 'border-rose-500/30 bg-rose-500/8 text-rose-200'
                  : w.severity === 'synergy'
                    ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-200'
                    : 'border-sky-500/30 bg-sky-500/8 text-sky-200'
              }`}
            >
              {w.severity === 'heat' ? <Flame className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                : w.severity === 'synergy' ? <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  : <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />}
              <div>
                <div className="font-semibold">{w.title_zh}</div>
                <div className="mt-0.5 leading-relaxed opacity-85">{w.detail_zh}</div>
              </div>
            </div>
          ))}

          {mutexPairs.length > 0 && (
            <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="font-semibold">
                  检测到 {mutexPairs.length} 组拍摄时四向互斥组合（可安全同刷，但拍照时不能同时开）
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {mutexPairs.slice(0, 5).map((p) => (
                    <span key={`${p.a}-${p.b}`} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px]">
                      {p.title_zh.replace('拍摄互斥：', '')}
                    </span>
                  ))}
                  {mutexPairs.length > 5 && (
                    <span className="text-[10px] opacity-80">等共 {mutexPairs.length} 组</span>
                  )}
                </div>
                <div className="mt-1 text-[11px] opacity-80">
                  若你不需要某一方，取消勾选即可直接缩减代码体积、避免无用后台负担。
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Category Filter Pills & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#222938] bg-[#11151f] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveCat('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              activeCat === 'all' ? 'bg-[#ff6b2b] text-white' : 'bg-[#171d2b] text-slate-300 hover:bg-[#1f273a]'
            }`}
          >
            全部 19 项
          </button>
          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeCat === cat.id ? 'bg-[#ff6b2b] text-white' : 'bg-[#171d2b] text-slate-300 hover:bg-[#1f273a]'
              }`}
            >
              {cat.label.replace('（必选）', '').replace('（高算力）', '')}
            </button>
          ))}
        </div>
        <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索功能 / 菜单位置（如 波形、音效、2.4亿）"
            className="w-full rounded-xl border border-[#263044] bg-[#0b0f17] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:border-[#ff6b2b] focus:outline-none"
          />
        </div>
      </div>

      {/* Categorized Feature Cards */}
      <div className="space-y-6">
        {CATEGORY_ORDER.map((cat) => {
          const items = byCategory[cat.id] || [];
          if (!items.length) return null;
          return (
            <section key={cat.id}>
              <div className="mb-3 flex items-baseline justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white">{cat.label}</h2>
                  <span className="text-xs text-slate-500">{cat.desc}</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  已选 {items.filter((m) => enabled[m.id]).length} / {items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {items.map((mod) => {
                  const isOn = Boolean(enabled[mod.id]);
                  const heat = HEAT_BADGES[mod.heat_tier] || HEAT_BADGES[0];
                  const activeMutexes = (mod.conflicts_runtime || []).filter((id) => enabled[id]);
                  const hint = MODULE_MENU_HINT[mod.id];

                  return (
                    <div
                      key={mod.id}
                      onClick={() => !mod.required && onToggle(mod.id)}
                      className={`group relative rounded-2xl border p-4 transition ${
                        mod.required
                          ? 'border-emerald-500/35 bg-[#121922] cursor-default'
                          : isOn
                            ? 'border-[#ff6b2b]/50 bg-[#151a26] hover:border-[#ff6b2b] cursor-pointer'
                            : 'border-[#1f2533] bg-[#0f131b]/70 opacity-70 hover:opacity-100 hover:border-[#344058] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-bold text-white">{mod.name_zh}</span>
                            {hint?.spec && (
                              <span className="rounded bg-[#1e2638] px-1.5 py-0.5 text-[10px] font-semibold text-orange-300">
                                {hint.spec}
                              </span>
                            )}
                          </div>
                          {hint?.menu && (
                            <div className="mt-1 flex items-center gap-1 text-[11px] text-sky-300/90">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">机内位置：{hint.menu}</span>
                            </div>
                          )}
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                            {mod.summary_zh}
                          </p>
                        </div>

                        {/* Toggle Switch / Core Lock */}
                        <div className="shrink-0 pt-0.5">
                          {mod.required ? (
                            <div className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                              <Lock className="h-3 w-3" />
                              <span>必选</span>
                            </div>
                          ) : (
                            <div
                              className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                                isOn ? 'bg-[#ff6b2b] justify-end' : 'bg-[#263044] justify-start'
                              }`}
                            >
                              <div className="h-5 w-5 rounded-full bg-white shadow" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Badges Row: Heat, Power, Coupling, SD Assets, Mutex */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className={`rounded-md border px-2 py-0.5 font-medium ${heat.cls}`}>
                          {heat.label}
                        </span>
                        <span className="rounded-md bg-[#1a2130] px-2 py-0.5 text-slate-300">
                          待机 {mod.idle_mw} mW · 活跃 {mod.active_mw} mW
                        </span>
                        {mod.rx_kb > 0 && (
                          <span className="rounded-md bg-[#1a2130] px-2 py-0.5 text-slate-400">
                            ~{mod.rx_kb} KB
                          </span>
                        )}
                        {mod.sd_assets.length > 0 && (
                          <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-violet-300">
                            需卡文件: {mod.sd_assets.join(', ')}
                          </span>
                        )}
                        {isOn && activeMutexes.length > 0 && (
                          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">
                            与已选 {activeMutexes.length} 项拍摄互斥
                          </span>
                        )}
                      </div>

                      {/* Coupling & Power Detail Footnote */}
                      <div className="mt-2.5 space-y-1 border-t border-[#1e2534]/80 pt-2 text-[11px] text-slate-400">
                        <div className="flex items-start gap-1.5">
                          <Link2 className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" />
                          <span>{mod.coupled_note_zh}</span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <Zap className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                          <span>{mod.power_note_zh}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Required SD Companion Files Summary */}
      {sdAssets.length > 0 && (
        <div className="rounded-2xl border border-[#222938] bg-[#12161f] p-4 text-xs text-slate-300">
          <span className="font-semibold text-white">当前勾选方案配套 SD 卡文件：</span>
          <span className="ml-2 font-mono text-violet-300">{sdAssets.join(' · ')}</span>
          <span className="ml-2 text-slate-500">（可在「SD 卡安全刷写」页一键同步到卡根目录）</span>
        </div>
      )}
    </div>
  );
}
