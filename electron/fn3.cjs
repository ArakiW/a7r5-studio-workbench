'use strict';

const fs = require('fs');
const path = require('path');

const FN3_MAGIC = 0x50334E46; // "FN3P"
const FN3_VER = 3;
const FN3_SIZE = 320;
const FN3_FLAG_PAGE1_OVERRIDE = 1;
const FN3_EMPTY_SLOT = 0x575;
const FN3_PAGES = 3;
const FN3_SLOTS = 12;

// Standard IEEE CRC32 table matching camera r5_fn_pages.c
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const CUSTOM_SLOT_META = [
  { id: 0x635, label: '自定义滤镜', en: 'Custom Filter', feature: 'core_base', still: true, movie: true },
  { id: 0x63b, label: '机内 Ultra HDR', en: 'In-Camera Ultra HDR', feature: 'ultra_hdr', still: true, movie: false },
  { id: 0x63e, label: '多重曝光(叠图)', en: 'Multi-Exposure', feature: 'multi_exposure', still: true, movie: false },
  { id: 0x63c, label: '旁轴亮线模式', en: 'Rangefinder Lines', feature: 'rangefinder_crop', still: true, movie: true },
  { id: 0x63f, label: '智能景深合成', en: 'Focus Stacking', feature: 'focus_stack', still: true, movie: false },
  { id: 0x640, label: '2.4亿高像素合成', en: 'Pixel Shift 240MP', feature: 'pixel_shift_240m', still: true, movie: false },
  { id: 0x643, label: 'RAW 色深模式', en: 'RAW 14/12-bit', feature: 'eshutter_burst_raw', still: true, movie: false },
  { id: 0x644, label: '电子连拍加速', en: 'E-Hi++ Burst', feature: 'eshutter_burst_raw', still: true, movie: false },
  { id: 0x63d, label: '像素测光/色温表', en: 'Spot IRE/Kelvin', feature: 'spot_meter', still: true, movie: true },
  { id: 0x430, label: '波形图显示', en: 'Waveform V2', feature: 'waveform_v2', still: true, movie: true },
  { id: 0x641, label: '屏幕校色', en: 'LCD Calibration', feature: 'dcal_lcd', still: true, movie: true },
  { id: 0x642, label: '半按高清取景', en: 'HD60 LiveView', feature: 's1_hires_hd60', still: true, movie: true },
  { id: 0x638, label: '副厂矫正', en: 'Lens WB Cal', feature: 'lens_wb_cal', still: true, movie: true },
  { id: 0x64a, label: '自定义快门音', en: 'Custom Shutter Snd', feature: 'custom_audio_4ch', still: true, movie: false },
  { id: 0x639, label: '自定义对焦音', en: 'Custom Focus Snd', feature: 'custom_audio_4ch', still: true, movie: false },
  { id: 0x645, label: '开始录像音', en: 'REC Start Snd', feature: 'custom_audio_4ch', still: false, movie: true },
  { id: 0x647, label: '停止录像音', en: 'REC Stop Snd', feature: 'custom_audio_4ch', still: false, movie: true },
  { id: 0x649, label: 'LocalSend 快传', en: 'LocalSend Wi-Fi', feature: 'localsend_wifi', still: true, movie: true },
  { id: 0x429, label: '显示 LUT (电影机)', en: 'Display 3D-LUT', feature: 'cinema_mlut', still: false, movie: true },
  { id: 0x1e9, label: '选择 LUT (电影机)', en: 'Select 3D-LUT', feature: 'cinema_mlut', still: false, movie: true },
];

let nativeCatalogCache = null;

function loadFnCatalog() {
  if (!nativeCatalogCache) {
    const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'fn-catalog.json'), 'utf8'));
    nativeCatalogCache = raw;
  }
  return nativeCatalogCache;
}

function getAllowedSets() {
  const cat = loadFnCatalog();
  const still = new Set([...cat.stillAllowed, ...CUSTOM_SLOT_META.filter((c) => c.still).map((c) => c.id)]);
  const movie = new Set([...cat.movieAllowed, ...CUSTOM_SLOT_META.filter((c) => c.movie).map((c) => c.id)]);
  return { still, movie };
}

function buildModuleAwareDefaultConfig(enabledFeaturesMap) {
  const has = (f) => (!enabledFeaturesMap ? true : Boolean(enabledFeaturesMap[f]));
  const stillCustomPool = [
    [0x635, 'core_base'],
    [0x63b, 'ultra_hdr'],
    [0x63e, 'multi_exposure'],
    [0x63c, 'rangefinder_crop'],
    [0x63f, 'focus_stack'],
    [0x640, 'pixel_shift_240m'],
    [0x643, 'eshutter_burst_raw'],
    [0x644, 'eshutter_burst_raw'],
    [0x63d, 'spot_meter'],
    [0x430, 'waveform_v2'],
    [0x641, 'dcal_lcd'],
    [0x642, 's1_hires_hd60'],
    [0x638, 'lens_wb_cal'],
    [0x64a, 'custom_audio_4ch'],
    [0x639, 'custom_audio_4ch'],
    [0x649, 'localsend_wifi'],
  ].filter(([, f]) => has(f)).map(([id]) => id);

  const stillFillers = [0x021, 0x0ae, 0x146, 0x155, 0x13b, 0x132, 0x188, 0x1ee, 0x220, 0x1b7, 0x1e1, 0x18c];
  const stillPage2 = [...stillCustomPool.slice(0, 12)];
  for (const fb of stillFillers) {
    if (stillPage2.length >= 12) break;
    if (!stillPage2.includes(fb)) stillPage2.push(fb);
  }

  const movieCustomPool = [
    [0x635, 'core_base'],
    [0x645, 'custom_audio_4ch'],
    [0x647, 'custom_audio_4ch'],
    [0x429, 'cinema_mlut'],
    [0x1e9, 'cinema_mlut'],
    [0x1e8, 'core_base'],
    [0x430, 'waveform_v2'],
    [0x63d, 'spot_meter'],
    [0x641, 'dcal_lcd'],
    [0x63c, 'rangefinder_crop'],
    [0x638, 'lens_wb_cal'],
    [0x649, 'localsend_wifi'],
  ].filter(([, f]) => has(f)).map(([id]) => id);

  const movieFillers = [0x146, 0x022, 0x0ae, 0x0ba, 0x156, 0x159, 0x15b, 0x16e, 0x188, 0x197, 0x1ee, 0x218];
  const moviePage2 = [...movieCustomPool.slice(0, 12)];
  for (const fb of movieFillers) {
    if (moviePage2.length >= 12) break;
    if (!moviePage2.includes(fb)) moviePage2.push(fb);
  }

  return {
    page: 0,
    page1Override: true,
    still: [
      [0x4fb, 0x1f0, 0x200, 0x20c, 0x20d, 0x1b4, 0x1cc, 0x1d0, 0x1d1, 0x1e0, 0x1e5, 0x1e6],
      stillPage2,
      [0x021, 0x0ae, 0x146, 0x155, 0x13b, 0x132, 0x188, 0x1ee, 0x220, 0x1b7, 0x1e1, 0x18c],
    ],
    movie: [
      [0x1f0, 0x200, 0x20c, 0x20d, 0x1fc, 0x1fd, 0x1b4, 0x1cc, 0x1e0, 0x1e6, 0x16d, 0x159],
      moviePage2,
      [0x022, 0x0ae, 0x0ba, 0x156, 0x159, 0x15b, 0x16e, 0x188, 0x197, 0x1ee, 0x218, 0x427],
    ],
  };
}

function encodeFn3(cfg) {
  const { still, movie } = getAllowedSets();
  const out = Buffer.alloc(FN3_SIZE);
  out.writeUInt32LE(FN3_MAGIC >>> 0, 0);
  out.writeUInt32LE(FN3_VER, 4);
  out.writeUInt32LE(FN3_SIZE, 8);
  out.writeUInt32LE((cfg.page >= 0 && cfg.page < FN3_PAGES) ? cfg.page : 0, 16);
  out.writeUInt32LE(cfg.page1Override ? FN3_FLAG_PAGE1_OVERRIDE : 0, 20);
  let off = 32;
  for (let p = 0; p < FN3_PAGES; p++) {
    for (let i = 0; i < FN3_SLOTS; i++) {
      const v = (cfg.still[p][i] >>> 0);
      if (!still.has(v)) throw new Error(`照片第 ${p + 1} 页槽位 ${i + 1} 含不支持 ID: 0x${v.toString(16)}`);
      out.writeUInt32LE(v, off);
      off += 4;
    }
  }
  for (let p = 0; p < FN3_PAGES; p++) {
    for (let i = 0; i < FN3_SLOTS; i++) {
      const v = (cfg.movie[p][i] >>> 0);
      if (!movie.has(v)) throw new Error(`视频第 ${p + 1} 页槽位 ${i + 1} 含不支持 ID: 0x${v.toString(16)}`);
      out.writeUInt32LE(v, off);
      off += 4;
    }
  }
  out.writeUInt32LE(crc32(out.subarray(16)), 12);
  return out;
}

function decodeFn3(buf) {
  if (buf.length === 0) {
    const def = buildModuleAwareDefaultConfig(null);
    def.page1Override = false;
    return def;
  }
  if (buf.length !== FN3_SIZE) throw new Error(`FN3CFG.BIN 大小应为 320 B（当前 ${buf.length} B）`);
  if (buf.readUInt32LE(0) !== FN3_MAGIC || buf.readUInt32LE(4) !== FN3_VER) {
    throw new Error('不是有效的 FN3P v3 配置文件');
  }
  if (buf.readUInt32LE(12) !== crc32(buf.subarray(16))) {
    throw new Error('FN3CFG.BIN CRC32 校验失败');
  }
  const cfg = {
    page: buf.readUInt32LE(16),
    page1Override: (buf.readUInt32LE(20) & FN3_FLAG_PAGE1_OVERRIDE) !== 0,
    still: [],
    movie: [],
  };
  let off = 32;
  for (let p = 0; p < FN3_PAGES; p++) {
    const row = [];
    for (let i = 0; i < FN3_SLOTS; i++) { row.push(buf.readUInt32LE(off)); off += 4; }
    cfg.still.push(row);
  }
  for (let p = 0; p < FN3_PAGES; p++) {
    const row = [];
    for (let i = 0; i < FN3_SLOTS; i++) { row.push(buf.readUInt32LE(off)); off += 4; }
    cfg.movie.push(row);
  }
  return cfg;
}

function getSlotCatalogForUi() {
  const cat = loadFnCatalog();
  const customMap = Object.fromEntries(CUSTOM_SLOT_META.map((c) => [c.id, c]));
  const items = [];
  for (const c of CUSTOM_SLOT_META) {
    items.push({ id: c.id, label: c.label, en: c.en, group: 'custom', feature: c.feature, still: c.still, movie: c.movie });
  }
  const rawItems = Array.isArray(cat.items) ? cat.items : [];
  for (const it of rawItems) {
    const id = Number(it.slot ?? it.id);
    if (!Number.isFinite(id) || customMap[id]) continue;
    items.push({
      id,
      label: it.zh || it.label || it.en || `0x${id.toString(16)}`,
      en: it.en || '',
      group: it.custom ? 'custom' : 'native',
      category: it.group || '',
      feature: null,
      still: Boolean(it.still || cat.stillAllowed.includes(id)),
      movie: Boolean(it.movie || cat.movieAllowed.includes(id)),
    });
  }
  return { items, emptySlot: FN3_EMPTY_SLOT };
}

module.exports = {
  CUSTOM_SLOT_META,
  buildModuleAwareDefaultConfig,
  encodeFn3,
  decodeFn3,
  getSlotCatalogForUi,
};
