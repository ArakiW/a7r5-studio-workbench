import React, { useState, useEffect, useMemo } from 'react';
import {
  Sliders, Download, Upload, RotateCcw, HardDrive, Camera, Video, Sparkles, Search,
} from 'lucide-react';

export default function FnStudioView({ resolved, drives, selectedDrive, notify }) {
  const [slotCat, setSlotCat] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [mode, setMode] = useState('still'); // 'still' | 'movie'
  const [pageIdx, setPageIdx] = useState(1); // default to Page 2 (custom page)
  const [activeSlot, setActiveSlot] = useState(0);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const c = await window.a7r5.getFn3Catalog();
      setSlotCat(c);
      const def = await window.a7r5.getFn3Default(resolved?.enabled || null);
      setCfg(def);
    })();
  }, []);

  const syncWithModules = async () => {
    const def = await window.a7r5.getFn3Default(resolved?.enabled || null);
    setCfg(def);
    notify('已按当前勾选的固件模块自动裁剪第 2 页 Fn 槽位！');
  };

  const labelMap = useMemo(() => {
    const m = {};
    if (!slotCat) return m;
    for (const it of slotCat.items) m[it.id] = it;
    return m;
  }, [slotCat]);

  const filteredCandidates = useMemo(() => {
    if (!slotCat) return [];
    const enabled = resolved?.enabled || null;
    const q = search.trim().toLowerCase();
    return slotCat.items.filter((it) => {
      if (mode === 'still' && !it.still) return false;
      if (mode === 'movie' && !it.movie) return false;
      if (it.feature && enabled && !enabled[it.feature]) return false;
      if (!q) return true;
      return (
        it.label.toLowerCase().includes(q) ||
        it.en.toLowerCase().includes(q) ||
        `0x${it.id.toString(16)}`.includes(q)
      );
    });
  }, [slotCat, mode, resolved, search]);

  const assignSlot = (id) => {
    if (!cfg) return;
    setCfg((prev) => {
      const next = {
        ...prev,
        still: prev.still.map((r) => [...r]),
        movie: prev.movie.map((r) => [...r]),
      };
      next[mode][pageIdx][activeSlot] = id;
      return next;
    });
  };

  const handleSaveFile = async () => {
    const fp = await window.a7r5.saveFile({
      title: '导出 FN3CFG.BIN',
      defaultPath: 'FN3CFG.BIN',
      filters: [{ name: 'FN3CFG Binary', extensions: ['BIN', 'bin'] }],
    });
    if (!fp) return;
    try {
      await window.a7r5.saveFn3ToFile(cfg, fp);
      notify(`已导出 320 B FN3CFG.BIN → ${fp}`);
    } catch (err) {
      notify(err?.message || String(err), 'err');
    }
  };

  const handleImportFile = async () => {
    const fp = await window.a7r5.pickFile({
      title: '导入已有 FN3CFG.BIN',
      filters: [{ name: 'FN3CFG Binary', extensions: ['BIN', 'bin'] }],
    });
    if (!fp) return;
    try {
      const loaded = await window.a7r5.loadFn3FromFile(fp);
      setCfg(loaded);
      notify('已成功解析并载入 FN3CFG.BIN！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
    }
  };

  const handleWriteSd = async (resetZero = false) => {
    if (!selectedDrive) {
      notify('请先连接相机或 SD 卡', 'err');
      return;
    }
    try {
      await window.a7r5.writeFn3ToDrive(cfg, selectedDrive, resetZero);
      notify(resetZero ? '已写入 0 字节重置档 FN3CFG.BIN 到 SD 卡！' : '已直接写入 320 B FN3CFG.BIN 到 SD 卡根目录！');
    } catch (err) {
      notify(err?.message || String(err), 'err');
    }
  };

  if (!cfg || !slotCat) return null;
  const grid = cfg[mode][pageIdx];
  const fn3Disabled = resolved && !resolved.enabled.fn_3pages;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">3 页 36 槽滑动 Fn 配置台 <span className="font-mono text-base font-normal text-orange-300">FN3CFG.BIN</span></h1>
            {fn3Disabled && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                提示: 当前裁剪方案未开启「3 页 Fn」
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            候选列表已自动与「模块裁剪工坊」联动——只显示你勾选刷入的自定义功能，绝不产生空菜单或死槽。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={syncWithModules}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/12 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>按已选模块自动排布</span>
          </button>
          <button
            onClick={handleImportFile}
            className="flex items-center gap-1.5 rounded-xl border border-[#2b364d] bg-[#161e2e] px-3 py-2 text-xs text-slate-200 hover:border-slate-400"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>导入 BIN</span>
          </button>
          <button
            onClick={handleSaveFile}
            className="flex items-center gap-1.5 rounded-xl border border-[#2b364d] bg-[#161e2e] px-3 py-2 text-xs text-slate-200 hover:border-slate-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出 BIN</span>
          </button>
          <button
            disabled={!selectedDrive}
            onClick={() => handleWriteSd(false)}
            className="flex items-center gap-1.5 rounded-xl bg-[#ff6b2b] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#ff7f45] disabled:opacity-40"
          >
            <HardDrive className="h-3.5 w-3.5" />
            <span>直写 SD 卡</span>
          </button>
        </div>
      </div>

      {/* Mode & Page Selector + 2x6 Camera Fn Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-xl bg-[#0c1018] p-1 border border-[#1f2636]">
              <button
                onClick={() => setMode('still')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'still' ? 'bg-[#ff6b2b] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>静止照片 Fn</span>
              </button>
              <button
                onClick={() => setMode('movie')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'movie' ? 'bg-[#ff6b2b] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                <span>动态视频 Fn</span>
              </button>
            </div>

            <div className="flex gap-1.5">
              {[0, 1, 2].map((p) => (
                <button
                  key={p}
                  onClick={() => setPageIdx(p)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    pageIdx === p
                      ? 'border-[#ff6b2b] bg-[#ff6b2b]/15 text-orange-200'
                      : 'border-[#252e40] bg-[#0d111a] text-slate-400 hover:text-white'
                  }`}
                >
                  Fn {p + 1}/3
                </button>
              ))}
            </div>
          </div>

          {/* 2 Rows x 6 Cols Sony Fn Preview */}
          <div className="rounded-2xl border border-[#2a3347] bg-[#090c12] p-4">
            <div className="mb-3 flex items-center justify-between text-[11px] text-slate-400">
              <span>点击下方任意格子，再从右侧候选列表点选替换</span>
              <span className="font-mono text-orange-300">Fn {pageIdx + 1}/3 · {mode === 'still' ? 'STILL' : 'MOVIE'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {grid.map((slotId, idx) => {
                const meta = labelMap[slotId];
                const isCustom = meta?.group === 'custom';
                const isActive = idx === activeSlot;
                return (
                  <button
                    key={idx}
                    onClick={() => setActiveSlot(idx)}
                    className={`flex h-20 flex-col items-center justify-between rounded-xl border p-2 text-center transition ${
                      isActive
                        ? 'border-[#ff6b2b] bg-[#ff6b2b]/18 ring-2 ring-[#ff6b2b]/40'
                        : isCustom
                          ? 'border-sky-500/35 bg-[#121a28] hover:border-sky-400'
                          : 'border-[#232b3c] bg-[#11151e] hover:border-slate-500'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-[9px] text-slate-500 font-mono">
                      <span>#{idx + 1}</span>
                      <span>0x{slotId.toString(16)}</span>
                    </div>
                    <div className={`line-clamp-2 text-[11px] font-semibold leading-tight ${isCustom ? 'text-sky-200' : 'text-slate-200'}`}>
                      {meta?.label || `0x${slotId.toString(16)}`}
                    </div>
                    <div className="text-[9px] text-slate-500">{isCustom ? '魔改功能' : '原厂'}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.page1Override}
                onChange={(e) => setCfg((p) => ({ ...p, page1Override: e.target.checked }))}
                className="accent-[#ff6b2b]"
              />
              <span>启用第 1 页自定义覆写（不修改机身原厂 NVRAM）</span>
            </label>
            <button
              disabled={!selectedDrive}
              onClick={() => handleWriteSd(true)}
              className="flex items-center gap-1 text-slate-400 hover:text-rose-300 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>写 0B 重置档到卡</span>
            </button>
          </div>
        </div>

        {/* Candidate Picker */}
        <div className="flex flex-col rounded-2xl border border-[#222938] bg-[#12161f] p-5 lg:col-span-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-bold text-white">可选功能池（赋值到槽位 #{activeSlot + 1}）</span>
            <span className="text-[11px] text-slate-500">{filteredCandidates.length} 项</span>
          </div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索功能名称或十六进制 ID (如 0x649 / HDR)..."
              className="w-full rounded-xl border border-[#273045] bg-[#0c1018] py-2 pl-8 pr-3 text-xs text-white focus:border-[#ff6b2b] focus:outline-none"
            />
          </div>
          <div className="h-80 space-y-1.5 overflow-y-auto pr-1">
            {filteredCandidates.map((it) => {
              const isSelectedHere = grid[activeSlot] === it.id;
              return (
                <button
                  key={it.id}
                  onClick={() => assignSlot(it.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    isSelectedHere
                      ? 'border-[#ff6b2b] bg-[#ff6b2b]/15 text-white'
                      : 'border-[#1f2636] bg-[#0e121a] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div>
                    <span className="font-semibold">{it.label}</span>
                    {it.group === 'custom' && (
                      <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                        魔改
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">0x{it.id.toString(16)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
