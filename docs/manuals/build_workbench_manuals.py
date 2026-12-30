#!/usr/bin/env python3
"""Generate official Sony-Alpha-style 12-page A4 PDF manuals (ZH + EN)
for A7R5 Studio Workbench Ver. 4.47 (Base R5 4.85 · macOS & Windows).
"""
from __future__ import annotations
import html
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
WB_ROOT = HERE.parent.parent
ASSETS = HERE / 'assets'
CAT_JSON = WB_ROOT / 'electron' / 'catalog-snapshot.json'

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

CSS = r"""
@page {
  size: A4 portrait;
  margin: 0;
}
* {
  box-sizing: border-box;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  margin: 0;
  padding: 0;
  background: #e5e7eb;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
  color: #181a1f;
  font-size: 8.9pt;
  line-height: 1.46;
}
.page {
  position: relative;
  width: 210mm;
  height: 297mm;
  background: #ffffff;
  margin: 0 auto;
  overflow: hidden;
  page-break-after: always;
  break-after: page;
}
.page:last-child {
  page-break-after: auto;
  break-after: auto;
}

/* ===== COVER ===== */
.page.cover {
  background: #0b0d12;
  color: #f8fafc;
}
.cover-hero {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 35% 65%;
  opacity: 0.72;
}
.cover-grad-top {
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 138mm;
  background: linear-gradient(180deg, rgba(8,10,15,0.97) 0%, rgba(8,10,15,0.86) 60%, rgba(8,10,15,0) 100%);
}
.cover-grad-bot {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 105mm;
  background: linear-gradient(0deg, rgba(8,10,15,0.98) 0%, rgba(8,10,15,0.90) 60%, rgba(8,10,15,0) 100%);
}
.cover-stripe {
  position: absolute;
  top: 0; left: 0;
  width: 4.5mm;
  height: 100%;
  background: linear-gradient(180deg, #ff6b2b 0%, #f48c06 45%, #c2410c 100%);
}
.cover-inner {
  position: relative;
  z-index: 2;
  height: 100%;
  padding: 17mm 17mm 14mm 19mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cover-top-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 0.6pt solid rgba(255,255,255,0.18);
  padding-bottom: 4.5mm;
}
.cover-brand {
  font-size: 9.5pt;
  letter-spacing: 2px;
  font-weight: 700;
  color: #e2e8f0;
}
.cover-brand span { color: #ff6b2b; }
.cover-doc-id {
  text-align: right;
  font-family: "SF Mono", Menlo, Consolas, monospace;
  font-size: 7.4pt;
  color: #94a3b8;
  line-height: 1.45;
}
.cover-title-block { margin-top: 6mm; }
.cover-kicker {
  display: inline-block;
  background: #ff6b2b;
  color: #ffffff;
  font-size: 8.2pt;
  font-weight: 700;
  letter-spacing: 1.4px;
  padding: 1.5mm 3.8mm;
  border-radius: 1.5mm;
  margin-bottom: 4mm;
}
.cover-model {
  font-size: 32pt;
  font-weight: 800;
  letter-spacing: -0.5px;
  line-height: 1.08;
  color: #ffffff;
  margin: 0 0 2.5mm 0;
}
.cover-model .alpha { color: #ff6b2b; }
.cover-subtitle {
  font-size: 15.5pt;
  font-weight: 600;
  color: #e2e8f0;
  margin: 0 0 3.5mm 0;
}
.cover-desc {
  font-size: 9.2pt;
  color: #cbd5e1;
  max-width: 152mm;
  line-height: 1.55;
  margin: 0;
}
.cover-shot-frame {
  margin: 6mm 0 2mm 0;
  border-radius: 3mm;
  overflow: hidden;
  border: 0.9pt solid rgba(255, 107, 43, 0.45);
  box-shadow: 0 10mm 22mm rgba(0, 0, 0, 0.75);
  background: #0b0d11;
}
.cover-shot-frame img {
  display: block;
  width: 100%;
  height: 92mm;
  object-fit: cover;
  object-position: top center;
}
.cover-bottom {
  border-top: 0.6pt solid rgba(255,255,255,0.2);
  padding-top: 4.5mm;
}
.cover-pills {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2.5mm;
  margin-bottom: 4.5mm;
}
.cover-pill {
  background: rgba(255,255,255,0.07);
  border: 0.6pt solid rgba(255,255,255,0.16);
  border-left: 2.2pt solid #ff6b2b;
  padding: 2.2mm 2.6mm;
  border-radius: 1.2mm;
}
.cover-pill strong {
  display: block;
  font-size: 8pt;
  color: #ffffff;
  margin-bottom: 0.5mm;
}
.cover-pill span {
  display: block;
  font-size: 6.8pt;
  color: #94a3b8;
  line-height: 1.3;
}
.cover-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  font-size: 7.2pt;
  color: #94a3b8;
}
.cover-meta-row strong { color: #e2e8f0; }

/* ===== INTERIOR CHROME ===== */
.page-pad {
  position: relative;
  height: 100%;
  padding: 12.5mm 14mm 12mm 14mm;
  display: flex;
  flex-direction: column;
}
.thumb-tab {
  position: absolute;
  top: 22mm;
  right: 0;
  width: 5.8mm;
  padding: 4mm 0.6mm;
  background: #181a1f;
  color: #ffffff;
  font-size: 6.6pt;
  font-weight: 700;
  letter-spacing: 0.8px;
  writing-mode: vertical-rl;
  text-orientation: mixed;
  text-align: center;
  border-radius: 1.6mm 0 0 1.6mm;
}
.thumb-tab.orange { background: #e85d04; }
.running-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 1.1pt solid #181a1f;
  padding-bottom: 1.8mm;
  margin-bottom: 4mm;
  font-size: 7.4pt;
  color: #4b5563;
}
.running-head .rh-left { font-weight: 700; color: #181a1f; }
.running-head .rh-left span { color: #e85d04; }
.running-head .rh-right { font-weight: 600; color: #374151; }
.page-body { flex: 1; overflow: hidden; }
.running-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 0.6pt solid #d1d5db;
  padding-top: 1.8mm;
  margin-top: 2.5mm;
  font-size: 7pt;
  color: #6b7280;
}
.page-num {
  font-family: "SF Mono", Menlo, monospace;
  font-weight: 700;
  font-size: 8.2pt;
  color: #181a1f;
  background: #f3f4f6;
  padding: 0.5mm 2.3mm;
  border-radius: 1mm;
}

/* ===== TYPOGRAPHY & BLOCKS ===== */
.chap-banner {
  display: flex;
  align-items: center;
  gap: 3.2mm;
  margin-bottom: 3.2mm;
  padding-bottom: 2mm;
  border-bottom: 0.8pt solid #e5e7eb;
}
.chap-num {
  background: #181a1f;
  color: #ffffff;
  font-family: "SF Mono", Menlo, monospace;
  font-size: 10.5pt;
  font-weight: 800;
  padding: 1.4mm 3mm;
  border-radius: 1.2mm;
  border-left: 2.5pt solid #e85d04;
  white-space: nowrap;
}
.chap-title-wrap h1 {
  font-size: 13pt;
  font-weight: 800;
  margin: 0;
  line-height: 1.18;
  color: #111827;
}
.chap-title-wrap .chap-sub {
  font-size: 7.6pt;
  color: #6b7280;
  margin-top: 0.5mm;
}
h2 {
  font-size: 10pt;
  font-weight: 700;
  color: #111827;
  margin: 3mm 0 1.6mm 0;
  padding-left: 2.4mm;
  border-left: 2.5pt solid #e85d04;
  line-height: 1.25;
}
h3 {
  font-size: 8.9pt;
  font-weight: 700;
  color: #1f2937;
  margin: 2mm 0 1mm 0;
}
p { margin: 0 0 1.8mm 0; }
ul, ol { margin: 0 0 2mm 0; padding-left: 4.5mm; }
li { margin-bottom: 0.9mm; }
code {
  font-family: "SF Mono", Menlo, Consolas, monospace;
  font-size: 7.7pt;
  background: #f1f5f9;
  color: #0f172a;
  padding: 0.25mm 1.1mm;
  border-radius: 0.8mm;
  border: 0.4pt solid #e2e8f0;
}
.page.cover code {
  background: rgba(255,255,255,0.12);
  color: #fdba74;
  border: 0.4pt solid rgba(255,255,255,0.22);
}
pre {
  font-family: "SF Mono", Menlo, Consolas, monospace;
  font-size: 7.1pt;
  line-height: 1.4;
  background: #0f131b;
  color: #e2e8f0;
  padding: 2.6mm 3mm;
  border-radius: 1.6mm;
  margin: 1.5mm 0 2.2mm 0;
  white-space: pre-wrap;
  word-break: break-word;
}

/* Screenshots */
.shot-box {
  border-radius: 2.2mm;
  overflow: hidden;
  border: 0.8pt solid #cbd5e1;
  background: #0b0d11;
  margin: 1.8mm 0 2.4mm 0;
  box-shadow: 0 2mm 6mm rgba(15, 23, 42, 0.12);
}
.shot-box img {
  display: block;
  width: 100%;
  height: auto;
}
.shot-box.med img {
  width: auto;
  max-width: 100%;
  max-height: 74mm;
  margin: 0 auto;
}
.shot-box.tall img {
  width: auto;
  max-width: 100%;
  max-height: 92mm;
  margin: 0 auto;
}
.shot-cap {
  background: #f8fafc;
  border-top: 0.6pt solid #e2e8f0;
  padding: 1.4mm 2.8mm;
  font-size: 7.3pt;
  color: #475569;
  display: flex;
  justify-content: space-between;
}
.shot-cap strong { color: #0f172a; }

/* Callouts */
.callout {
  border-radius: 1.6mm;
  padding: 2.3mm 3mm;
  margin: 2mm 0 2.4mm 0;
  font-size: 8.2pt;
  line-height: 1.44;
  border-left: 2.8pt solid #0284c7;
  background: #f0f9ff;
  color: #0c4a6e;
}
.callout.warn {
  border-left-color: #d97706;
  background: #fffbeb;
  color: #78350f;
}
.callout.danger {
  border-left-color: #dc2626;
  background: #fef2f2;
  color: #7f1d1d;
}
.callout.ok {
  border-left-color: #059669;
  background: #ecfdf5;
  color: #064e3b;
}
.callout strong.ctitle {
  display: block;
  margin-bottom: 0.6mm;
  font-size: 8.4pt;
}

/* Tables */
table {
  width: 100%;
  border-collapse: collapse;
  margin: 1.5mm 0 2.5mm 0;
  font-size: 7.8pt;
}
th {
  background: #181a1f;
  color: #ffffff;
  font-weight: 700;
  text-align: left;
  padding: 1.5mm 2mm;
  border: 0.5pt solid #181a1f;
}
td {
  padding: 1.35mm 2mm;
  border: 0.5pt solid #d1d5db;
  vertical-align: top;
}
tr:nth-child(even) td { background: #f9fafb; }
table.compact { font-size: 7.1pt; line-height: 1.32; }
table.compact th, table.compact td { padding: 1.05mm 1.5mm; }
table.ultra { font-size: 6.75pt; line-height: 1.25; }
table.ultra th, table.ultra td { padding: 0.82mm 1.35mm; }

/* Grids & Cards */
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 3.2mm; }
.grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.8mm; }
.grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.4mm; }
.card {
  border: 0.6pt solid #d1d5db;
  border-radius: 1.8mm;
  padding: 2.6mm 3mm;
  background: #ffffff;
}
.card.tint { background: #f8fafc; }
.card-title {
  font-size: 8.6pt;
  font-weight: 700;
  color: #111827;
  margin-bottom: 1mm;
}

/* Badges */
.badge {
  display: inline-block;
  font-size: 6.7pt;
  font-weight: 700;
  padding: 0.35mm 1.6mm;
  border-radius: 0.9mm;
  white-space: nowrap;
}
.b-ice { background: #d1fae5; color: #065f46; }
.b-cool { background: #e0f2fe; color: #075985; }
.b-warm { background: #fef3c7; color: #92400e; }
.b-hot { background: #fee2e2; color: #991b1b; }
.b-dark { background: #1e293b; color: #f8fafc; }
.b-orange { background: #ffedd5; color: #9a3412; }

/* Flowchart Strip */
.flow-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 2mm;
  margin: 2.2mm 0 3mm 0;
}
.flow-step {
  border: 0.7pt solid #cbd5e1;
  border-top: 2.2pt solid #e85d04;
  border-radius: 1.5mm;
  padding: 2mm 2.2mm;
  background: #f8fafc;
}
.flow-step .fs-num {
  font-family: "SF Mono", Menlo, monospace;
  font-size: 7pt;
  font-weight: 800;
  color: #e85d04;
}
.flow-step .fs-title {
  font-size: 8.1pt;
  font-weight: 700;
  color: #111827;
  margin: 0.4mm 0;
}
.flow-step .fs-desc {
  font-size: 6.9pt;
  color: #475569;
  line-height: 1.32;
}

/* TOC */
.toc-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2.2mm 5mm;
  margin: 2mm 0 3mm 0;
}
.toc-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 0.5pt dotted #cbd5e1;
  padding-bottom: 1.1mm;
  font-size: 8.3pt;
}
.toc-row .t-ch {
  font-family: "SF Mono", Menlo, monospace;
  font-weight: 700;
  color: #e85d04;
  margin-right: 1.8mm;
}
.toc-row .t-pg {
  font-family: "SF Mono", Menlo, monospace;
  font-weight: 700;
  color: #181a1f;
  margin-left: 2mm;
}
"""


def img_uri(name: str) -> str:
    return f"file://{(ASSETS / name).resolve()}"


def page_wrap(num: int, total: int, rh_left: str, rh_right: str, tab_text: str, body: str, orange_tab: bool = False, foot_left: str = '') -> str:
    tab_cls = 'thumb-tab orange' if orange_tab else 'thumb-tab'
    return f"""
<section class="page">
  <div class="{tab_cls}">{html.escape(tab_text)}</div>
  <div class="page-pad">
    <div class="running-head">
      <div class="rh-left">{rh_left}</div>
      <div class="rh-right">{html.escape(rh_right)}</div>
    </div>
    <div class="page-body">
      {body}
    </div>
    <div class="running-foot">
      <span>{html.escape(foot_left)}</span>
      <span class="page-num">{num:02d} / {total:02d}</span>
    </div>
  </div>
</section>
"""


def chap_banner(num_str: str, title: str, sub: str) -> str:
    return f"""
<div class="chap-banner">
  <div class="chap-num">{html.escape(num_str)}</div>
  <div class="chap-title-wrap">
    <h1>{html.escape(title)}</h1>
    <div class="chap-sub">{html.escape(sub)}</div>
  </div>
</div>
"""


def heat_badge_zh(tier: int) -> str:
    labels = [
        ('<span class="badge b-ice">0 · 零发热</span>'),
        ('<span class="badge b-cool">1 · 低热</span>'),
        ('<span class="badge b-warm">2 · 中热</span>'),
        ('<span class="badge b-hot">3 · 高热</span>'),
    ]
    return labels[min(3, max(0, tier))]


def heat_badge_en(tier: int) -> str:
    labels = [
        ('<span class="badge b-ice">0 · Ice</span>'),
        ('<span class="badge b-cool">1 · Low</span>'),
        ('<span class="badge b-warm">2 · Med</span>'),
        ('<span class="badge b-hot">3 · High</span>'),
    ]
    return labels[min(3, max(0, tier))]


def build_zh(cat_data: dict) -> str:
    catalog = cat_data['catalog']
    rh_left = '<span>α7R V</span> Studio Workbench · Ver. 4.47 (Base 4.85) 使用说明书'
    foot = 'A7R5 Studio Workbench (macOS & Windows) · 社区开源文档（非索尼官方出品）'
    total = 12
    pages = []

    # P.01 COVER
    pages.append(f"""
<section class="page cover">
  <img class="cover-hero" src="{img_uri('hero_cover.jpg')}" alt="A7R V" />
  <div class="cover-grad-top"></div>
  <div class="cover-grad-bot"></div>
  <div class="cover-stripe"></div>
  <div class="cover-inner">
    <div>
      <div class="cover-top-row">
        <div class="cover-brand">SONY <span>α7R V</span> (ILCE-7RM5) · DESKTOP WORKBENCH</div>
        <div class="cover-doc-id">DOC-ID: R5-WB-447-ZH<br/>EDITION: VER. 4.47 (R5 4.85) · 12 PAGES A4</div>
      </div>
      <div class="cover-title-block">
        <div class="cover-kicker">跨平台桌面刷写台官方风使用说明书</div>
        <h1 class="cover-model"><span class="alpha">α</span>7R5 Studio Workbench</h1>
        <div class="cover-subtitle">模块化固件裁剪 · 耦合冲突仲裁 · 功耗降温 · 安全刷写台</div>
        <p class="cover-desc">
          专为 Sony ILCE-7RM5 魔改增强固件（Ver. 4.47 · 基于上游 R5 4.85 + DCL3 v3）打造的 macOS &amp; Windows 跨平台桌面工作台。
          按需挑选功能进行编译期物理裁剪、自动校验模块依赖与拍摄互斥、实时预估机身发热量与耗电，并完成本地 RSA-2048 签名、零 <code>._*</code> 污染 SD 卡刷写、3 页 Fn 编排与机内日志诊断。
        </p>
      </div>
      <div class="cover-shot-frame">
        <img src="{img_uri('matrix.png')}" alt="A7R5 Studio Workbench" />
      </div>
    </div>
    <div class="cover-bottom">
      <div class="cover-pills">
        <div class="cover-pill"><strong>macOS &amp; Windows</strong><span>一套 Electron + Python 引擎，支持 DMG / EXE 双端打包</span></div>
        <div class="cover-pill"><strong>19 项编译期裁剪</strong><span>精简版 AP 体积直降 79.4%，物理剔除无用线程与钩子</span></div>
        <div class="cover-pill"><strong>耦合与热功耗预估</strong><span>强制安全耦合 + 拍摄互斥提示 + 实时待机/活跃热力条</span></div>
        <div class="cover-pill"><strong>全链路安全校验</strong><span>私钥绝不出机 · 自动去 ._ · 全量 SHA-256 回读核验</span></div>
      </div>
      <div class="cover-meta-row">
        <div><strong>适用机身：</strong>Sony α7R V (ILCE-7RM5 · 原厂 4.00 基线) &nbsp;|&nbsp; <strong>系统支持：</strong>macOS 13+ (ARM64/x64) · Windows 10/11 x64</div>
        <div><strong>开源仓库：</strong>ArakiW / sony-a7r5-custom-firmware</div>
      </div>
    </div>
  </div>
</section>
""")

    # P.02 TOC + WORKFLOW + SAFETY
    p2 = f"""
{chap_banner('00', '目录、核心架构与安全底线', 'Table of Contents, Modular Philosophy & Hardware Safety Boundaries')}
<h2>说明书目录（共 12 页）</h2>
<div class="toc-grid">
  <div class="toc-row"><span><span class="t-ch">CH.01</span>安装部署与 macOS / Windows 环境体检</span><span class="t-pg">P.03</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.06</span>跨平台 SD 卡安全刷写、资源包与日志直读</span><span class="t-pg">P.08</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.02</span>模块裁剪工坊与六大场景预设实测对比</span><span class="t-pg">P.04</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.07</span>模块联动 3 页 36 槽 Fn 配置台 (FN3CFG)</span><span class="t-pg">P.09</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.03</span>19 项功能模块完整参数与功耗速查表</span><span class="t-pg">P.05</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.08</span>首次信任环境写入、原机备份与救砖指南</span><span class="t-pg">P.10</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.04</span>依赖耦合、拍摄互斥矩阵与机身降温指南</span><span class="t-pg">P.06</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.09</span>CLI 进阶用法、自动化校验与双端发版</span><span class="t-pg">P.11</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.05</span>模块化编译与本地 RSA-2048 签名验签</span><span class="t-pg">P.07</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.10</span>常见故障排错矩阵与 10 问 FAQ</span><span class="t-pg">P.12</span></div>
</div>

<h2>为什么必须做「编译期模块化裁剪」？</h2>
<p>随着魔改固件功能不断增多（Ultra HDR、景深合成、2.4 亿像素、多重曝光、波形图、3D-LUT、4 通道自定义音效、LocalSend 无线快传等），如果把所有模块一锅端塞进机身，即使平时不用其中部分功能，也会占用大量 AP 可执行段（高达 <code>393 KB</code>）与静态内存（<code>122 KB</code>），同时引入额外的 CP 协处理器钩子与后台监听线程，导致部分用户体感发热量与待机耗电上升，且部分功能之间存在拍摄互斥。</p>
<p><strong>A7R5 Studio Workbench</strong> 将整个编译链升级为真正的<strong>源码级模块化装配系统</strong>：你取消勾选的模块会被 <code>clang</code> 与补丁装配器<strong>物理剔除</strong>，连菜单描述符、动态重定位、后台线程与 CP 拦截钩子都不再编入最终的 <code>BODYDATA.DAT</code>——真正做到「用什么刷什么，不用就零代码、零钩子、零耗电」。</p>

<h2>五步端到端工作流</h2>
<div class="flow-strip">
  <div class="flow-step"><div class="fs-num">STEP 01</div><div class="fs-title">首次信任准备</div><div class="fs-desc">原厂 4.00 机身仅需执行一次备份与研究公钥写入；已破解机身直接跳过。</div></div>
  <div class="flow-step"><div class="fs-num">STEP 02</div><div class="fs-title">裁剪所需模块</div><div class="fs-desc">在裁剪工坊选择预设或手选模块，查看耦合、互斥与热功耗评分。</div></div>
  <div class="flow-step"><div class="fs-num">STEP 03</div><div class="fs-title">离线编译验签</div><div class="fs-desc">本机 clang + Python 编译、ext2 校验、RSA 签名并独立明文回读验签。</div></div>
  <div class="flow-step"><div class="fs-num">STEP 04</div><div class="fs-title">安全写入 SD 卡</div><div class="fs-desc">零 ._ 污染写入 Slot 1 根目录 + 全量 SHA-256 回读 + 一键同步配套卡文件。</div></div>
  <div class="flow-step"><div class="fs-num">STEP 05</div><div class="fs-title">相机升级与诊断</div><div class="fs-desc">插卡执行索尼官方菜单更新，拍完连回工作台直读机内运行日志。</div></div>
</div>

<h2>不可突破的四大硬件安全底线（工作台与固件双层锁定）</h2>
<div class="grid-2">
  <div class="card tint">
    <div class="card-title">1. 视频引擎 AVCAM 100% 逐字节原厂</div>
    <p style="margin:0;font-size:8pt;color:#475569;">任何裁剪方案都不修改 <code>av-cam.bin</code>（SHA-256 永久锁定 <code>98eabb39...</code>），彻底杜绝录影死机或 USB 存取卡死。</p>
  </div>
  <div class="card tint">
    <div class="card-title">2. 机械快门与前帘硬锁物理上限</div>
    <p style="margin:0;font-size:8pt;color:#475569;">机械快门与电子前帘永久硬锁 <code>≤ 1/8000 s</code> 与 <code>≤ 10 fps</code>；电子 <code>1/25600 s</code> 强制与 <code>RAW 12-bit</code> 耦合防过曝。</p>
  </div>
  <div class="card tint">
    <div class="card-title">3. 电池充电 / 温控 / 低电关机原厂保护</div>
    <p style="margin:0;font-size:8pt;color:#475569;">日常解限三件套仅恢复副厂电池百分比与屏蔽提示弹窗，绝不触碰充放电电流限制、过温保护与低电关机阈值。</p>
  </div>
  <div class="card tint">
    <div class="card-title">4. 私钥绝对离线 · 不含原厂受版权二进制</div>
    <p style="margin:0;font-size:8pt;color:#475569;">工作台不联网上传任何密钥或机身备份；所有原厂 4.00 / A7CR 2.01 固件均须由用户合法自备并仅在本地处理。</p>
  </div>
</div>

<div class="callout warn" style="margin-top:3mm;">
  <strong class="ctitle">风险提示与免责声明</strong>
  本软件与固件项目为开源社区研究工程，与索尼公司（Sony Corporation）无任何隶属或授权关系。固件编译、签名与刷写存在设备无法启动的风险，请务必在电池满电、已完整留存原机 <code>cnflasha1.img</code> 备份的前提下操作并自行承担风险。
</div>
"""
    pages.append(page_wrap(2, total, rh_left, '目录与安全底线', '目录总览', p2, True, foot))

    # P.03 CH.01 INSTALL & ENV
    p3 = f"""
{chap_banner('CH.01', '安装部署与 macOS / Windows 环境体检', 'Cross-Platform Setup, Toolchain Doctor & Dual-OS Packaging')}
<p><strong>A7R5 Studio Workbench</strong> 采用 Electron + React 桌面外壳与跨平台 Python/Clang 固件编译内核，macOS 与 Windows 界面、功能与检验标准完全一致。启动默认进入<strong>「0. 新手向导与全景」</strong>，把<strong>「第 1 步：首次信任写入、原机备份与救砖引导」</strong>置顶在最前方，随后一屏直观呈现本机工具链、密钥与原厂 4.00 底包的就绪状态，缺哪一项可直接点击官网下载或一键自动完成。</p>

<div class="shot-box med">
  <img src="{img_uri('guide.png')}" alt="Guided 5-Step Wizard" />
  <div class="shot-cap"><strong>图 1-1：0. 新手向导与全景（Ver. 4.47 实机截图）</strong><span>5 步进度条 · 首次写入/备份/救砖置顶 · 一键 pip / 密钥 / 原厂 4.00 DAT 解包</span></div>
</div>

<h2>双平台依赖安装对照表</h2>
<table>
  <thead>
    <tr><th style="width:18%;">运行平台</th><th style="width:28%;">桌面端启动方式</th><th style="width:54%;">本地编译工具链准备命令</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS 13+</strong><br/><span style="color:#64748b;">Apple Silicon &amp; Intel</span></td>
      <td>双击运行 <code>A7R5 Studio Workbench.app</code> 或打开 <code>.dmg</code> 拖入「应用程序」；源码模式执行 <code>npm run dev</code></td>
      <td><code>xcode-select --install</code><br/><code>brew install llvm e2fsprogs python</code><br/><code>pip3 install pyelftools capstone pycryptodome cryptography numpy</code></td>
    </tr>
    <tr>
      <td><strong>Windows 10 / 11</strong><br/><span style="color:#64748b;">64 位 (x64)</span></td>
      <td>运行 <code>Setup.exe</code> 安装版，或直接双击免安装 <code>Portable.exe</code> 便携版；源码模式执行 <code>npm run dev</code></td>
      <td><code>winget install OpenJS.NodeJS.LTS Python.Python.3.12 LLVM.LLVM</code><br/><code>pip install pyelftools capstone pycryptodome cryptography numpy</code><br/><span style="color:#047857;">* Windows 无需安装 e2fsck 或 openssl.exe，引擎自动切换纯 Python 逐字节 ext2 回读校验与 cryptography 独立验签！</span></td>
    </tr>
  </tbody>
</table>

<h2>五项自动体检指标说明</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">自动识别与零配置优先</div>
    <ul style="margin:0;font-size:8pt;">
      <li><strong>Python 构建环境</strong>：自动优先定位 <code>a7r5-rea/.venv</code> 或系统 Python，同时验证 5 个核心二进制/密码学库是否齐备。</li>
      <li><strong>Clang 交叉编译器</strong>：同时用于编译 AArch64 (AP) 与 ARMv7 Thumb (CP) 裸机目标文件，macOS / Windows 通用。</li>
      <li><strong>ext2 分区校验器</strong>：macOS 运行只读 <code>e2fsck -fn</code> + 纯 Python 读回双保险；Windows 自动使用内置纯 Python ext2 读回校验。</li>
    </ul>
  </div>
  <div class="card">
    <div class="card-title">源码与原厂输入路径</div>
    <ul style="margin:0;font-size:8pt;">
      <li><strong>firmware/r5 目录</strong>：包含 <code>build.py</code> 与 <code>features.py</code> 的固件源码根目录，若未自动找到可在编译台手动点选。</li>
      <li><strong>原厂 4.00 inputs.json（免命令行）</strong>：在首页或编译台直接点击<strong>「选择原厂 4.00 DAT 一键解包」</strong>，内置纯 Python 引擎（<code>electron/stock_prep.py</code>）自动完成解密、9 项 SHA-256 验签并生成 <code>inputs.json</code>。</li>
      <li><strong>仅使用 SD 刷写或 Fn 配置台</strong>：即使电脑尚未装 Clang，仍可直接离线使用 SD 卡刷写、日志阅读与 3 页 Fn 编辑器！</li>
    </ul>
  </div>
</div>
"""
    pages.append(page_wrap(3, total, rh_left, 'CH.01 安装部署与环境体检', 'CH.01 安装体检', p3, False, foot))

    # P.04 CH.02 MODULAR MATRIX & 6 PRESETS
    p4 = f"""
{chap_banner('CH.02', '模块裁剪工坊与六大场景预设', 'Modular Feature Matrix, Thermal Gauge & Real Compiled Benchmarks')}
<p>启动软件后默认进入<strong>「模块裁剪工坊」</strong>。页面顶部左侧为 6 套一键场景预设，右侧为<strong>实时机身发热量与功耗预估仪</strong>；下方将 19 项功能清晰划分为 6 大类别，点击任意非必选模块卡片即可实时开关并重算耦合、冲突与热功耗评分。</p>

<div class="shot-box med">
  <img src="{img_uri('matrix.png')}" alt="Modular Feature Matrix" />
  <div class="shot-cap"><strong>图 2-1：模块裁剪工坊主界面（顶部实时热负荷条 + 耦合子系统状态 + 分类开关卡片）</strong><span>热负荷 41/100 · 清凉均衡</span></div>
</div>

<h2>六大一键场景预设与真实编译实测数据对照</h2>
<p>下表结合真实 <code>clang</code> 链接器与 <code>build.py</code> 编译输出数据，帮助你根据主要拍摄题材一步选定最冷静省电的固件组合：</p>
<table class="compact">
  <thead>
    <tr>
      <th style="width:17%;">预设名称</th>
      <th style="width:8%;">模块数</th>
      <th style="width:13%;">热负荷评级</th>
      <th style="width:13%;">AP 代码 / 内存</th>
      <th style="width:10%;">需 A7CR？</th>
      <th style="width:39%;">核心内容与推荐人群</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>冰凉省电纯净版</strong></td>
      <td><code>5/19</code></td>
      <td><span class="badge b-ice">6/100 冰凉</span></td>
      <td><code>81 KB</code> / <code>39 KB</code><br/><span style="color:#059669;">体积 -79.4%</span></td>
      <td><strong>否</strong>（单文件）</td>
      <td>仅保留滤镜/画幅基座 + 副厂头放行 + 半按高清 HD60 + 3 页 Fn + 日常解限三件套。零计算后台线程、零音频轮询、续航最强。</td>
    </tr>
    <tr>
      <td><strong>体育生态极速连拍版</strong></td>
      <td><code>8/19</code></td>
      <td><span class="badge b-ice">19/100 冰凉</span></td>
      <td><code>~140 KB</code></td>
      <td>是</td>
      <td>AI Auto + 副厂放行/矫正 + HD60 + 智能电子快门(1/25600) + RAW 12b + 电子 Hi++ 加速；彻底裁掉互斥计算摄影，追焦连拍最冷静。</td>
    </tr>
    <tr>
      <td><strong>日常街拍轻享版</strong></td>
      <td><code>10/19</code></td>
      <td><span class="badge b-cool">41/100 清凉</span></td>
      <td><code>~257 KB</code></td>
      <td>是</td>
      <td>滤镜 + AI Auto + HD60 + 屏幕校色 + 旁轴亮线 + 4 通道音效 + 3 页 Fn + LocalSend 快传 + 解限三件套，日常扫街极顺手。</td>
    </tr>
    <tr>
      <td><strong>电影机视频创作者版</strong></td>
      <td><code>11/19</code></td>
      <td><span class="badge b-warm">51/100 中高</span></td>
      <td><code>378 KB</code> / <code>114 KB</code></td>
      <td>是</td>
      <td>Big 6 + 硬件 17³ 3D-LUT + 波形图 V2 + 全界面水平仪 + 像素测光色温 + 录像启停音 + LocalSend，专为视频监看与稳定录影裁剪。</td>
    </tr>
    <tr>
      <td><strong>风光计算摄影满血版</strong></td>
      <td><code>14/19</code></td>
      <td><span class="badge b-warm">73/100 中高</span></td>
      <td><code>~387 KB</code></td>
      <td>是</td>
      <td>全套机内计算摄影（Ultra HDR / 夜景 HDR / 景深合成 / 2.4 亿高像素 / 重曝 / 旁轴裁切）+ 校色 + LocalSend，裁掉互斥连拍模块。</td>
    </tr>
    <tr>
      <td><strong>Ver. 4.47 全功能旗舰版（基线 R5 4.85）</strong></td>
      <td><code>19/19</code></td>
      <td><span class="badge b-hot">100/100 满血</span></td>
      <td><code>395 KB</code> / <code>120 KB</code></td>
      <td>是</td>
      <td>全部 19 项功能全开，同步上游 R5 4.85（DCL3 v3 12 路校色 + ADAM KP14/15 + Plan-B 960 槽波形图），通过全链路离线与 Unicorn 71/71 验证。</td>
    </tr>
  </tbody>
</table>

<div class="callout ok">
  <strong class="ctitle">阅读右上角「机身发热量与功耗预估仪」</strong>
  预估仪将总负荷拆分为<strong>待机额外功耗指数（占 35%）</strong>与<strong>活跃拍摄/录影热负荷（占 65%）</strong>，并对互斥模块按真实峰值包络计算而非机械相加。底部的三个胶囊标签还会实时显示「后台抓拍调度器」「14b ARW/JPEG 引擎」与「A7CR 2.01 供体」是否被自动引入或已彻底剥离。
</div>
"""
    pages.append(page_wrap(4, total, rh_left, 'CH.02 模块裁剪工坊与场景预设', 'CH.02 模块裁剪', p4, False, foot))

    # P.05 CH.03 19-MODULE REFERENCE TABLE
    rows_html = []
    for idx, m in enumerate(catalog, 1):
        mids = '0x636–63a, 0x645–648' if m['id'] == 'custom_audio_4ch' else (', '.join(m['mids']) if m['mids'] else '—')
        assets = ', '.join(m['sd_assets']) if m['sd_assets'] else '—'
        req_tag = ' <span class="badge b-dark">必选</span>' if m['required'] else ''
        rows_html.append(
            f"<tr>"
            f"<td style='font-family:monospace;'>{idx:02d}</td>"
            f"<td><strong>{html.escape(m['short_zh'])}</strong>{req_tag} <span style='color:#64748b;font-size:6.3pt;'>({html.escape(m['id'])})</span></td>"
            f"<td>{html.escape(m['category_zh'])}</td>"
            f"<td style='font-family:monospace;'>{html.escape(mids)}</td>"
            f"<td>{heat_badge_zh(m['heat_tier'])}</td>"
            f"<td style='font-family:monospace;'>{m['idle_mw']} / {m['active_mw']}</td>"
            f"<td style='font-family:monospace;'>{m['cp_hooks']} / {m['rx_kb']}K</td>"
            f"<td style='font-family:monospace;font-size:6.4pt;'>{html.escape(assets)}</td>"
            f"</tr>"
        )
    p5 = f"""
{chap_banner('CH.03', '19 项功能模块完整参数与功耗速查表', 'Complete 19-Module Technical Specification, Power, Hooks & SD Asset Matrix')}
<p>本表直接由工作台与固件编译器共享的权威清单 <code>firmware/r5/features.py</code> 自动生成，列出每一项模块的菜单 MID、热力等级、待机/活跃估算功耗（mW）、CP 协处理器钩子数、AP 代码体积（KB）及配套 SD 卡文件要求。</p>

<table class="ultra">
  <thead>
    <tr>
      <th style="width:4%;">#</th>
      <th style="width:22%;">模块名称 / ID</th>
      <th style="width:13%;">所属分类</th>
      <th style="width:14%;">菜单 MID</th>
      <th style="width:11%;">热力等级</th>
      <th style="width:11%;">待机/活跃 mW</th>
      <th style="width:11%;">CP钩子 / RX</th>
      <th style="width:14%;">配套卡文件</th>
    </tr>
  </thead>
  <tbody>
    {''.join(rows_html)}
  </tbody>
</table>

<div class="grid-2" style="margin-top:2.5mm;">
  <div class="callout" style="margin:0;">
    <strong class="ctitle">零发热「纯静态补丁」推荐常开清单</strong>
    <code>third_party_lens_unlock</code>（副厂头放行，4 字节）与 <code>qol_unlocks</code>（副厂电池百分比 + 去弹窗 + 解卡速）属于纯静态常量/分支修改，<strong>0 mW 耗电、0 后台线程、0 KB 额外运行代码</strong>，几乎所有用户都推荐保持勾选。
  </div>
  <div class="callout warn" style="margin:0;">
    <strong class="ctitle">高算力 / 射频模块按需开启建议</strong>
    标注为 <span class="badge b-hot">3 · 高热</span> 的 4 项模块（<code>ultra_hdr</code>、<code>focus_stack</code>、<code>pixel_shift_240m</code>、<code>localsend_wifi</code>）在关闭档位时均已通过 Futex 深度休眠控制待机耗电，但<strong>启用拍摄/合成/Wi-Fi 传输时</strong>会显著推高机身温度。不常用某项时直接从固件中裁掉最省心。
  </div>
</div>
"""
    pages.append(page_wrap(5, total, rh_left, 'CH.03 19 项模块完整速查表', 'CH.03 模块清单', p5, False, foot))

    # P.06 CH.04 COUPLING, CONFLICTS & THERMAL PLAYBOOK
    p6 = f"""
{chap_banner('CH.04', '依赖耦合、拍摄互斥矩阵与机身降温指南', 'Coupling Engine, Runtime Conflict Matrix & Camera Thermal Optimization Playbook')}
<p>工作台内置与 Python 编译核心逐项对齐的<strong>依赖/耦合/互斥规则引擎</strong>（每次版本打包均经自动化一致性测试验证），在刷机前就把潜在冲突与发热风险可视化呈现给你。</p>

<h2>1. 六条底层自动耦合规则（工作台自动维护，绝不误配）</h2>
<table>
  <thead>
    <tr><th style="width:26%;">耦合模块组</th><th style="width:16%;">耦合类型</th><th style="width:58%;">工程原因与自动处理机制</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>核心基座 <code>core_base</code></strong></td>
      <td><span class="badge b-dark">永久必选</span></td>
      <td>承载 AP 扩展段、1 Hz Futex 休眠循环、30 槽滤镜、FL2/FL3 内存自愈与 8 档画幅基础设施，不可取消勾选。</td>
    </tr>
    <tr>
      <td><strong>智能电子快门 + RAW 14/12b + Hi++</strong><br/><code>eshutter_burst_raw</code></td>
      <td><span class="badge b-orange">原子安全绑定</span></td>
      <td>IMX451E 传感器 12-bit 4H 行曝光下限为 <code>36.75 µs</code>（支持精准 <code>1/25600 s</code>），而 14-bit 下限为 <code>68.61 µs</code>（封顶 <code>1/16000 s</code>）。强绑定在一起彻底防止未选 12-bit 误超速过曝。</td>
    </tr>
    <tr>
      <td><strong>计算摄影后台核心 &amp; 14b 引擎</strong><br/><code>comp_worker_core</code> / <code>comp_jpeg_engine</code></td>
      <td><span class="badge b-cool">按需自动挂接</span></td>
      <td>只要勾选 <code>ultra_hdr</code> / <code>focus_stack</code> / <code>pixel_shift_240m</code> / <code>rangefinder_crop</code> / <code>multi_exposure</code> / <code>spot_meter</code> / <code>localsend_wifi</code> 任一项即自动编入；<strong>全部取消时彻底剥离</strong>，直省 85+ KB 代码与整个后台抓拍线程！</td>
    </tr>
    <tr>
      <td><strong>Cinema Line Big 6 + 17³ 3D-LUT</strong><br/><code>cinema_mlut</code></td>
      <td><span class="badge b-cool">功能强耦合</span></td>
      <td>同步启用 Big 6 电影机主屏、AP 11 项 LUT 菜单/自定义键、CP Task 171 DMAC-5 硬件管线与冷启动自动建目录 <code>/usr/data/lut/AAA</code>。</td>
    </tr>
    <tr>
      <td><strong>波形图 V2 + 全界面水平仪</strong><br/><code>waveform_v2</code></td>
      <td><span class="badge b-cool">共享渲染段</span></td>
      <td>共用 <code>wfm2_ap</code> / <code>wfm2_cp</code> 渲染与测光管线；取消勾选后彻底移除 CP 侧 3 路 VSYNC/VDF/Notify 高频钩子，大幅降低取景负载。</td>
    </tr>
    <tr>
      <td><strong>AI Auto 对焦 <code>ai_auto_af</code></strong></td>
      <td><span class="badge b-warm">外部供体约束</span></td>
      <td>勾选时强制检查原厂 <code>A7CR 2.01 BODYDATA.DAT</code>；取消勾选时自动跳过 <code>02c-af-port</code>、<code>default.nab</code> 与 <code>DmmCfg</code> 补丁，<strong>单份 R5 4.00 即可编译</strong>。</td>
    </tr>
  </tbody>
</table>

<h2>2. 拍摄互斥冲突矩阵与协同增益</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">拍摄时四向互斥（可同刷，但不能同时开）</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li><strong><code>电子 Hi++ 加速</code> ↔ 五大计算写入器</strong>（<code>Ultra HDR</code> / <code>景深合成</code> / <code>2.4亿像素</code> / <code>多重曝光</code> / <code>旁轴无损裁切</code>）：高速连拍期间禁止机内后台争抢 SD 总线与 CPU，机内开启一方会自动关闭冲突项。</li>
      <li><strong>四大堆栈合成之间两两互斥</strong>：<code>Ultra HDR</code>、<code>景深合成</code>、<code>2.4亿高像素</code>、<code>多重曝光</code> 各自占用专属拍摄流程与文件格式约束（如 RAW+JPG / 对焦包围 / 像素转换），机内提供「锁死原因直出提示」。</li>
      <li><strong>工作台建议</strong>：若你专注打鸟/体育连拍，直接不勾选计算摄影；反之若专注风光，直接裁掉 <code>Hi++</code>。</li>
    </ul>
  </div>
  <div class="card">
    <div class="card-title">智能协同与高热组合预警</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li><strong>联动增益：<code>Ultra HDR</code> + <code>LocalSend</code></strong> — 同时勾选时，LocalSend 的「边拍边传 (JPG)」会自动监听并直推机内刚合成完毕的 Ultra HDR 成片，手机相册秒点亮 HDR。</li>
      <li><strong>联动增益：<code>3 页 Fn</code> + 已选模块</strong> — 仅将你勾选的模块写入 Fn 候选池与 <code>FN3CFG.BIN</code>，绝不出现点了没反应的死图标。</li>
      <li><strong>高热预警：<code>3D-LUT</code> + <code>波形图 V2</code> + <code>LocalSend</code></strong> — 视频录影叠加波形图与 Wi-Fi 射频持续发热明显；工作台自动弹红色预警，建议长录时关闭 LocalSend。</li>
    </ul>
  </div>
</div>

<h2>3. 实战降温与续航优化策略（立竿见影降热 50%–85%）</h2>
<div class="grid-3">
  <div class="card tint">
    <div class="card-title">策略 A：去掉不用却常驻轮询的模块</div>
    <p style="margin:0;font-size:7.8pt;">如果你不常使用自定义快门/录像音，取消 <code>custom_audio_4ch</code> 可移除全部 4 路 CP 音频钩子与 250ms 连拍状态监听，待机唤醒直接回落至 1 Hz 深度睡眠。</p>
  </div>
  <div class="card tint">
    <div class="card-title">策略 B：视频用户剥离静态重算力</div>
    <p style="margin:0;font-size:7.8pt;">纯视频干活直接选「电影机视频创作者版」，裁掉 Ultra HDR / 景深 / 2.4 亿 / 重曝 / Hi++，彻底消除后台计算引擎占用并让长录更稳定冷静。</p>
  </div>
  <div class="card tint">
    <div class="card-title">策略 C：夏日扫街用精简版</div>
    <p style="margin:0;font-size:7.8pt;">高温户外长时间握持推荐「冰凉省电纯净版」或「日常街拍轻享版」；无线快传仅在需要传图时打开，用完选「关闭」即刻恢复 0 线程 0 射频耗电。</p>
  </div>
</div>
"""
    pages.append(page_wrap(6, total, rh_left, 'CH.04 耦合、互斥与降温指南', 'CH.04 耦合降温', p6, False, foot))

    # P.07 CH.05 FIRMWARE BUILDER
    p7 = f"""
{chap_banner('CH.05', '模块化编译与本地 RSA-2048 签名台', 'Offline Modular Compilation, 7-Stage Pipeline & Cryptographic Verification')}
<p>在裁剪工坊确定模块后，点击右上角<strong>「前往编译固件」</strong>进入编译台。所有编译、链接、分区校验、加密与签名均在你的本机离线完成，无需联网，私钥文件仅在签发阶段由本机 Python 只读加载。</p>

<div class="shot-box med">
  <img src="{img_uri('builder.png')}" alt="Firmware Builder" />
  <div class="shot-cap"><strong>图 5-1：编译与签名台（自动填充已识别路径 + 右侧 7 阶段流水线实时进度 + 底部控制台日志）</strong><span>支持一键中止与直接跳转刷写</span></div>
</div>

<h2>四步完成自定义固件打包</h2>
<ol style="font-size:8.3pt;">
  <li><strong>核对原厂输入配置（<code>inputs.json</code>）</strong>：在首页或本页点<strong>「选择原厂 4.00 DAT 一键解包」</strong>自动生成并完成 9 项 SHA-256 验签；密钥支持一键从 <code>gamelab.phd</code> 按需拉取校验（仓库与安装包零内置私钥）。</li>
  <li><strong>确认供体状态</strong>：若启用了 <code>AI Auto</code>，需选择原厂 A7CR 2.01 <code>BODYDATA.DAT</code> 与缓存目录（首次提取后自动复用缓存，后续编译只需不到 1 秒）；若未勾选 AI Auto，此栏自动隐藏。</li>
  <li><strong>填写目标版本号</strong>：支持自由自定义 <code>4.01–9.99</code>（强制严格高于官方 <code>4.00</code>，升级时请高于机身当前版本号，如 <code>4.46 → 4.47</code>）。</li>
  <li><strong>选择构建阶段并启动</strong>：日常刷机选择<strong>「完整打包并签名 (生成 BODYDATA.DAT)」</strong>；开发者仅测代码时可选「仅编译校验组件」。点击橙色按钮后，右侧流水线会实时亮起绿勾并显示各阶段耗时。</li>
</ol>

<h2>七大构建与自检阶段说明</h2>
<table class="compact">
  <thead>
    <tr><th style="width:20%;">阶段标识</th><th style="width:12%;">耗时参考</th><th style="width:68%;">执行的构建与安全断言</th></tr>
  </thead>
  <tbody>
    <tr><td><code>01-ap</code></td><td>3–7 秒</td><td>按勾选清单生成 <code>r5_feature_config.h</code>，仅编译已选模块与零开销桩，动态计算菜单/RELA/Fn，严格校验「反向补丁逐字节还原原厂基线」。</td></tr>
    <tr><td><code>02-cp</code></td><td>~1.3 秒</td><td>编译 CP 常驻区 + 滤镜/画幅/可选音频页，计算 CRC32；关闭音效时跳过全部 4 路 CP 音频拦截钩子。</td></tr>
    <tr><td><code>02b-waveform-v2</code></td><td>0.2–0.9 秒</td><td>按勾选状态精准挂载 Plan-B 960 槽波形图、DCL3 v3 12 路校色、17³ 3D-LUT、HD60、智能电子快门与副厂头解锁钩子；全关时整阶段跳过。</td></tr>
    <tr><td><code>02c-af-port</code></td><td>~0.3 秒</td><td>仅在勾选 AI Auto 时运行，基于内嵌自包含配方 <code>af_recipes.json.xz</code> 移植 A7CR 2.01 主体识别（免外部 A7R5-Toolbox）；未勾选时自动跳过。</td></tr>
    <tr><td><code>03-retained</code></td><td>~2.3 秒</td><td>保持 <code>AVCAM</code> 100% 原厂、按 <code>qol_unlocks</code> 开关编译 <code>libmpr.so</code>，并重建 70 个图标资源文件。</td></tr>
    <tr><td><code>04-partitions</code></td><td>3–5 秒</td><td>将组件无损写入 <code>nflasha3/5/8/15</code>，macOS 执行 <code>e2fsck -fn</code> + Python 回读双检，Windows 执行纯 Python 全量 inode 回读校验。</td></tr>
    <tr><td><code>05-package</code></td><td>~18 秒</td><td>流式组装 TAR 覆盖层、加密 FDAT、使用本机私钥 RSA-2048 签名，随后<strong>独立完整解密明文并用公钥双库验签</strong>，输出 <code>BODYDATA.DAT</code> 与 <code>verification.json</code>。</td></tr>
  </tbody>
</table>
"""
    pages.append(page_wrap(7, total, rh_left, 'CH.05 编译与本地签名台', 'CH.05 编译签名', p7, False, foot))

    # P.08 CH.06 SD FLASHER & LOG DIAGNOSTICS
    p8 = f"""
{chap_banner('CH.06', '跨平台 SD 卡安全刷写、资源包与日志直读', 'Zero-Metadata BODYDATA.DAT Writer, Modular Asset Sync & Live Camera Log Viewer')}
<p>编译完成后点击回执中的<strong>「直接刷入 SD 卡」</strong>（或直接切换左侧「SD 卡安全刷写」），工作台每 6 秒自动扫描 macOS <code>/Volumes/*</code> 与 Windows 可移动存储设备，自动标出带 <code>DCIM / PRIVATE</code> 目录的 <strong>Sony 相机卡</strong>，并一览卡上现有固件、滤镜包、音效数量与诊断日志。</p>

<div class="shot-box">
  <img src="{img_uri('flasher.png')}" alt="SD Flasher" />
  <div class="shot-cap"><strong>图 6-1：SD 卡安全刷写与诊断台（双卡槽自动识别 + 安全写入验签 + 配套文件一键同步 + 机内日志直读）</strong><span>已接入 2 张 Sony 卡</span></div>
</div>

<h2>三大核心防坑与提效功能</h2>
<div class="grid-3">
  <div class="card">
    <div class="card-title">1. 零 ._ 污染安全写入 + 全量回读</div>
    <p style="margin:0;font-size:7.8pt;">macOS 直接用 Finder 拖入 <code>BODYDATA.DAT</code> 会产生隐藏文件 <code>._BODYDATA.DAT</code>，导致索尼相机直接报错<strong>「文件版本不正确」</strong>。工作台在写入前自动核验 UFU 魔数，写入时强制清除 <code>._*</code> 与 xattr、执行 <code>fsync</code> 落盘，随后<strong>全量回读 SD 卡 720 MB 文件计算 SHA-256 逐字节比对</strong>，完全一致后才提示成功，并支持一键安全弹出。</p>
  </div>
  <div class="card">
    <div class="card-title">2. 按已选模块同步配套 SD 卡文件</div>
    <p style="margin:0;font-size:7.8pt;">点击右侧紫色按钮<strong>「同步配套文件到已选 SD 卡」</strong>，工作台会自动读取你当前的裁剪方案，只拷贝真正需要的文件到卡根目录：30 槽滤镜包 <code>R5NATIVE.BIN</code>、按模块定制好的 <code>FN3CFG.BIN</code>、新版 <strong>864 B DCL3 v3</strong> 校色档 <code>DCAL.BIN</code>（自动拦截旧 800 B DCL2）、白平衡 <code>LENSWB.BIN</code>、音效 <code>*.R5S</code> 以及伪色 3D-LUT（自动放入 <code>/PRIVATE/SONY/PRO/LUT/</code>）。</p>
  </div>
  <div class="card">
    <div class="card-title">3. 相机机内运行日志一键直读</div>
    <p style="margin:0;font-size:7.8pt;">测试完新固件后将卡或相机连回电脑，底部日志区会自动列举卡根目录下的全部诊断日志——点一下即可在窗口内清晰查看，无需翻找隐藏路径：
    <br/>• <code>R5SOUND.LOG</code>：4 通道音效与连拍切换日志
    <br/>• <code>R5HDR.LOG</code>：Ultra HDR / 堆栈 / 测光诊断
    <br/>• <code>R5LSEND.LOG</code>：LocalSend 发现与传输状态
    <br/>• <code>R5AIRDROP.LOG</code>：QCA6174 NAN/BLE 探针</p>
  </div>
</div>

<div class="callout ok" style="margin-top:2.5mm;">
  <strong class="ctitle">相机端安全升级四步操作</strong>
  ① 点击工作台「安全弹出」后拔线 → ② 确认该卡插入相机 <strong>SLOT 1（1 号卡槽）</strong>、电量 ≥ 50%、卸下竖拍手柄 → ③ 相机进入 <code>MENU → 设置 → 设置选项 → 版本 → 软件更新</code> 按提示确认 → ④ 升级期间屏幕黑屏约 3–5 分钟、红灯闪烁属正常现象，<strong>切勿拔电池</strong>，等待自动重启完成即可！
</div>
"""
    pages.append(page_wrap(8, total, rh_left, 'CH.06 SD 卡安全刷写与日志诊断', 'CH.06 SD 刷写', p8, False, foot))

    # P.09 CH.07 SMART 3-PAGE FN STUDIO
    p9 = f"""
{chap_banner('CH.07', '模块联动 3 页 36 槽 Fn 配置台 (FN3CFG.BIN)', 'Module-Aware 3-Page (36-Slot) Still & Movie Fn Menu Studio')}
<p>当你的裁剪方案开启了<strong>「3 页 36 槽触控滑动 Fn 菜单」</strong>后，可以直接在工作台内可视化编排全部 3 页 × 12 槽 = 36 个快捷键（静止照片与动态视频两套完全独立），无需再打开网页或手动修改二进制文件。</p>

<div class="shot-box">
  <img src="{img_uri('fn3.png')}" alt="FN3 Studio" />
  <div class="shot-cap"><strong>图 7-1：3 页 Fn 配置台（左侧 2×6 相机真机网格预览，右侧 80+ 项模块联动实时搜索功能池）</strong><span>仅显示已勾选的魔改模块</span></div>
</div>

<h2>核心操作指南</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">可视化编排与自动防死槽</div>
    <ol style="font-size:8pt;margin:0;">
      <li>顶部切换<strong>「静止照片 Fn」</strong>或<strong>「动态视频 Fn」</strong>，并在右侧切换 <code>Fn 1/3</code>、<code>Fn 2/3</code>、<code>Fn 3/3</code> 三页。</li>
      <li>在 2×6 网格中点选任意待修改格子（橙色高亮框），再于右侧功能池搜索中文名或十六进制 ID（如 <code>0x649</code> LocalSend、<code>0x63b</code> HDR）单击即可完成替换。</li>
      <li><strong>模块强联动</strong>：若你在裁剪工坊取消了某项魔改功能（如未选景深合成或 LocalSend），右侧功能池会自动将其过滤隐藏；点击右上角<strong>「按已选模块自动排布」</strong>即可一键重排第 2 页，彻底杜绝空槽或无效图标。</li>
    </ol>
  </div>
  <div class="card">
    <div class="card-title">导出、导入、覆写第 1 页与重置</div>
    <ul style="font-size:8pt;margin:0;">
      <li><strong>直写 SD 卡</strong>：直接生成带完整 IEEE CRC32 校验的 <code>320 B</code> <code>FN3CFG.BIN</code> v3 文件并写入当前选中的 SD 卡根目录；相机下次冷启动（拔电池或彻底关机重开）自动导入至机内 eMMC 永久生效。</li>
      <li><strong>启用第 1 页自定义覆写</strong>：默认勾选。它在内存中接管第 1 页显示，<strong>绝不篡改索尼机身原厂 NVRAM</strong>；取消勾选则第 1 页继续沿用你在相机菜单里设置的原厂布局。</li>
      <li><strong>写 0B 重置档到卡</strong>：若想一键恢复固件默认 3 页排布，点击右下角「写 0B 重置档到卡」，冷启动相机即刻复原。</li>
    </ul>
  </div>
</div>

<div class="callout" style="margin-top:2.5mm;">
  <strong class="ctitle">相机端切页手势小贴士</strong>
  按相机 <code>Fn</code> 键呼出快捷菜单后，用手指在 LCD 屏幕上<strong>左右滑动</strong>，或按机身 <strong><code>Trash / C4</code>（垃圾桶）物理键</strong>，即可在 <code>Fn 1/3 → Fn 2/3 → Fn 3/3</code> 之间流畅循环切换，底栏原生字体会同步显示当前页码（录影时自动保留 <code>REC</code> 指示不被遮挡）。
</div>
"""
    pages.append(page_wrap(9, total, rh_left, 'CH.07 3 页 Fn 配置台', 'CH.07 Fn 配置', p9, False, foot))

    # P.10 CH.08 TRUST SETUP & RESCUE
    p10 = f"""
{chap_banner('CH.08', '首次信任环境写入、原机备份与救砖指南', 'First-Time Trust Setup (macOS & Windows), Mandatory Backup & RP2040 MODE5 Rescue')}
<p>全新原厂 4.00 机身在首次安装自定义固件前，必须完成一次<strong>「首次原机备份 + 社区研究公钥写入」</strong>。如果你的机身之前已经刷过 <code>a7r5-rea</code>、<code>A7R5 Toolbox</code> 或本系列固件，则<strong>无需重复本页步骤</strong>，直接从第 2 章开始裁剪编译并插卡升级即可。</p>

<div class="shot-box med">
  <img src="{img_uri('trust.png')}" alt="First-Time Trust Setup" />
  <div class="shot-cap"><strong>图 8-1：首次信任环境与救砖引导页（支持 macOS / Windows 切换与一键复制命令）</strong><span>含四条刷机铁律与 MODE5 参考</span></div>
</div>

<h2>双平台首次准备流程对比</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">macOS 首次准备（ArakiW/a7r5-rea · 含 Issue #4 修复）</div>
    <ol style="font-size:7.9pt;margin:0;">
      <li>安装依赖：<code>brew install uv llvm lld e2fsprogs libusb</code>。</li>
      <li>拉取 <code>ArakiW/a7r5-rea</code> 并运行 <code>sh scripts/bootstrap.sh</code> 初始化环境。</li>
      <li>锁紧私钥权限：<code>chmod 600 a7r5-dat-tool/keys/research-signing-private.pem</code>。</li>
      <li>相机设 <code>USB 连接模式 = 大容量存储 (MSC)</code>、电池满电、直连 Mac 主板 USB 口，执行：<br/><code>.venv/bin/python -B scripts/trust_update/update_trust.py --engine kit</code></li>
      <li><strong>立即异地保存</strong>生成的 <code>.local/trust-update-*/cnflasha1.img</code> 原机备份！</li>
    </ol>
  </div>
  <div class="card">
    <div class="card-title">Windows 10/11 x64 首次准备流程</div>
    <ol style="font-size:7.9pt;margin:0;">
      <li>确认相机为原厂 4.00、满电 ≥ 80%、卸下竖拍手柄与无关存储卡、直连机箱主板后置 USB 口。</li>
      <li>使用 Zadig 或社区驱动助手，为相机普通身份（<code>VID 054C / PID 0E0A</code>）与服务身份（<code>VID 054C / PID 0336</code>）绑定 <code>WinUSB</code> 驱动。</li>
      <li>先执行完整原机只读备份并离线留存本机 <code>cnflasha1.img</code>。</li>
      <li>写入社区研究公钥（<code>research-public.pem</code>，SHA-256 <code>7f65b296...858a</code>）并确认全分区回读校验一致。</li>
      <li>完成后恢复普通存储模式，此后全部模块化升级均直接走本工作台的 SD 卡刷写流程。</li>
    </ol>
  </div>
</div>

<h2>RP2040-Zero MODE5 降级与异常救砖</h2>
<div class="callout danger" style="margin-bottom:0;">
  <strong class="ctitle">什么时候需要 MODE5？</strong>
  ① 你之前刷过更高版本号（例如 <code>4.80</code>），现在想刷回 <code>4.40</code> 精简版或降级回<strong>原厂 4.00</strong>；② 测试极端组合遇到开机异常。<br/>
  <strong>操作要点：</strong>通过成本仅十余元的 RP2040-Zero 串口线（详见 <code>ArakiW/a7r5-rea/a7r5-fastboot</code>）触发索尼维护模式 <strong>MODE5</strong>，相机将跳过版本号比较，直接从 <strong>SLOT 1 根目录</strong>强制刷入任意有效签名固件或索尼原厂 4.00 <code>BODYDATA.DAT</code>。切记：<strong>绝对不要把 A7CR 2.01 供体文件放进 A7R V 卡里刷写！</strong>
</div>
"""
    pages.append(page_wrap(10, total, rh_left, 'CH.08 首次解锁与救砖指南', 'CH.08 首次救砖', p10, False, foot))

    # P.11 CH.09 CLI, TESTS & CROSS-PLATFORM DISTRIBUTION
    p11 = f"""
{chap_banner('CH.09', '命令行进阶、自动化自测与双端发版', 'CLI Modular Builds, Parity Testing & Automated macOS / Windows Distribution')}
<p>除了图形化桌面界面，整套模块化构建引擎与工作台也完全支持终端脚本自动化与 CI 流水线，方便高级玩家批量产出不同精简版本或自行打包发布。</p>

<h2>1. 终端直接生成模块化固件（macOS / Linux / Windows 通用）</h2>
<pre># ① 查看全部 19 项模块、依赖耦合图与 6 大预设（JSON 输出）
python3 -B firmware/r5/features.py --dump-catalog

# ② 导出指定预设或自定义 JSON 清单（示例：冰凉省电纯净版，免 A7CR 供体！）
python3 -B firmware/r5/features.py --preset ice_cool_pure &gt; ice_cool.json

# ③ 一行完成编译、ext2 校验、RSA-2048 签名与明文回读验签
python3 -B firmware/r5/build.py \\
  --inputs /path/to/inputs.json \\
  --features ice_cool.json \\
  --version 4.47 \\
  --stage all \\
  --output /path/to/build-ice-cool-out</pre>
<p style="font-size:8pt;color:#475569;">若需启用 <code>ai_auto_af</code>（例如 <code>cinema_video</code> 或 <code>flagship_all</code> 预设），追加 <code>--a7cr-dat /path/to/A7CR_2.01.DAT --donor-cache /path/to/donor-cache</code> 并设置 <code>A7R5_TOOLBOX_CORE</code> 即可。</p>

<h2>2. 工作台内置核心一致性测试（<code>npm run test:core</code>）</h2>
<p>在 <code>a7r5-studio-workbench</code> 目录下执行 <code>npm run test:core</code>，会自动运行四项严格断言：</p>
<div class="grid-2">
  <div class="card tint">
    <div class="card-title">前后端引擎 100% 一致性验证</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li>逐一比对 JS <code>resolver.cjs</code> 与 Python <code>features.py</code> 在全部 6 套预设下的 <code>enabled_ids</code>、自动耦合子系统、热负荷分数与互斥对数量，确保所见即所编。</li>
      <li>断言取消所有模块时仍强制锁定 <code>core_base</code> 且完全关闭后台算力线程。</li>
    </ul>
  </div>
  <div class="card tint">
    <div class="card-title">二进制协议与硬件扫描验证</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li>验证 <code>FN3CFG.BIN</code> v3（320 B）包含 <code>0x649 LocalSend</code> 的编码/CRC32/解码回环一致。</li>
      <li>验证裁剪方案自动过滤已禁用的自定义槽位，并实测跨平台存储卡扫描器输出。</li>
    </ul>
  </div>
</div>

<h2>3. 打包 macOS (.dmg/.app) 与 Windows (.exe 安装/便携版)</h2>
<div class="grid-2">
  <div>
    <h3>本地直接打包</h3>
    <pre># 在 macOS 上生成 .app、.dmg 与 .zip（支持 arm64 + x64）
cd a7r5-studio-workbench
npm install
npm run pack:mac   # 快速生成免安装 .app
npm run dist:mac   # 生成正式 .dmg 与 .zip

# Windows 10/11 PowerShell 打包安装版与便携版
npm install
npm run dist:win  # NSIS Setup + Portable .exe</pre>
  </div>
  <div>
    <h3>GitHub Actions 云端自动双端构建</h3>
    <pre># 内置 .github/workflows/build-workbench.yml
# 推送 workbench-v* 标签或手动触发 Actions：
git tag workbench-v4.47.0
git push origin workbench-v4.47.0

# 云端并行在 macos-15 与 windows-latest 打包：
# - a7r5-studio-workbench-mac (.dmg / .zip)
# - a7r5-studio-workbench-win (Setup / Portable)</pre>
  </div>
</div>

<div class="callout" style="margin-top:1.5mm;">
  <strong class="ctitle">macOS 首次打开未公证 App 提示处理</strong>
  若分发给其他 Mac 用户下载后系统提示「已损坏」或「无法验证开发者」，这是因为社区开源构建未购买苹果付费开发者证书。在终端执行一行 <code>xattr -cr "/Applications/A7R5 Studio Workbench.app"</code> 后即可正常双击打开。
</div>
"""
    pages.append(page_wrap(11, total, rh_left, 'CH.09 CLI 进阶与双端打包', 'CH.09 进阶打包', p11, False, foot))

    # P.12 CH.10 TROUBLESHOOTING & FAQ
    p12 = f"""
{chap_banner('CH.10', '常见故障排错矩阵与 10 问 FAQ', 'Troubleshooting Matrix, Real-World Pitfalls & Frequently Asked Questions')}
<h2>常见报错与一键排错表</h2>
<table class="compact">
  <thead>
    <tr><th style="width:27%;">异常现象 / 报错信息</th><th style="width:29%;">根本原因</th><th style="width:44%;">标准解决办法</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>相机升级提示<strong>「文件版本不正确」</strong>或找不到更新文件</td>
      <td>① 用 Finder 拷贝生成了 <code>._BODYDATA.DAT</code>；② 放进了 Slot 2；③ 固件版本号不高于机身当前版本。</td>
      <td>改用本工作台「SD 卡安全刷写」重写（自动清除 <code>._*</code> 并 SHA-256 核验），确保插在 <strong>SLOT 1</strong>，且编译版本号高于相机当前版本。</td>
    </tr>
    <tr>
      <td>编译报错 <code>--a7cr-dat is required</code></td>
      <td>勾选了 <code>AI Auto 主体识别</code> 但未指定原厂 A7CR 2.01 <code>BODYDATA.DAT</code>。</td>
      <td>在编译台选择你的 A7CR 2.01 原厂文件；若不需要 AI Auto，回裁剪工坊取消勾选它即可单文件编译。</td>
    </tr>
    <tr>
      <td>Windows 提示找不到 <code>clang</code> 或 Python 模块缺失</td>
      <td>系统未安装 LLVM 或未将 <code>clang.exe</code> 加入 PATH。</td>
      <td>在 PowerShell 执行 <code>winget install LLVM.LLVM</code>，重开工作台并点击「重新体检」确认变绿。</td>
    </tr>
    <tr>
      <td>编译通过但 <code>validation.lock.json</code> 校验跳过</td>
      <td>正常现象！仅「19/19 全功能旗舰版」绑定固定锁文件散列。</td>
      <td>自定义精简方案每次模块组合不同，散列自然唯一；但仍保留 100% 反向补丁审计、ext2 校验与独立解密 RSA 验签。</td>
    </tr>
    <tr>
      <td>3 页 Fn 里某个魔改图标点了无反应</td>
      <td>卡里残留旧版全功能 <code>FN3CFG.BIN</code>，但新刷了精简裁剪固件。</td>
      <td>打开「3 页 Fn 配置台」→ 点<strong>「按已选模块自动排布」</strong>→ 点<strong>「直写 SD 卡」</strong>→ 彻底关机重开相机导入。</td>
    </tr>
    <tr>
      <td>SD 卡扫描不到相机</td>
      <td>相机 USB 模式设为了「遥控拍摄」或「MTP」，而非大容量存储。</td>
      <td>相机菜单设为 <code>设置 → USB → USB 连接模式 → 大容量存储 (MSC)</code>，或直接拔卡用高速读卡器连接。</td>
    </tr>
  </tbody>
</table>

<h2>高频 10 问 FAQ</h2>
<div class="grid-2" style="font-size:7.8pt;line-height:1.42;">
  <div class="space">
    <p><strong>Q1：精简版真的比全功能版更凉快省电吗？</strong><br/>是的。未勾选模块不会进入最终二进制：例如裁掉 <code>custom_audio_4ch</code> 会去掉 4 路 CP 音频钩子和 250ms 连拍轮询；裁掉计算摄影会移除整个后台抓拍线程与 85+ KB 引擎；裁掉 <code>waveform_v2</code> 会剥离 3 路 CP VSYNC/VDF 钩子，实测 AP 体积可直降 79.4%。</p>
    <p><strong>Q2：升级到 R5 4.85 基线后，旧卡上的 DCAL.BIN 还能直接用吗？</strong><br/>不能。R5 4.85 的 DCL3 v3 校色（12 路 VPH，ΔE₀₀=0.40）严格拒收旧 800 字节 DCL2 文件。刷写台会自动标记旧版 <code>DCAL.BIN</code>，点击「同步配套文件」即可一键替换为新版 864 字节 DCL3 v3 文件。</p>
    <p><strong>Q3：以后想把裁掉的功能加回来怎么办？</strong><br/>在裁剪工坊重新勾选所需模块、点一下版本号 <code>+0.01</code>（如 <code>4.47 → 4.48</code>）重新编译并刷入 SD 卡升级即可，全程不到 1 分钟，原有滤镜与相机设置全部保留。</p>
    <p><strong>Q4：为什么工作台强制把 1/25600 快门和 RAW 12-bit 绑定在一起？</strong><br/>IMX451E 传感器在 14-bit 下物理最短曝光时间约 1/14575 s，只有切到 12-bit 才支持精准 1/25600 s。原子耦合确保绝对不会出现 14-bit 误超速过曝。</p>
    <p><strong>Q5：为什么工作台里不提供原厂 4.00 固件下载？</strong><br/>为严格遵守版权合规，项目只发布开源补丁与桌面工具源码，原厂 4.00 与 A7CR 2.01 升级包须由用户自行从官方渠道合法获取。</p>
  </div>
  <div>
    <p><strong>Q6：Windows 上没有 e2fsck 和 openssl.exe，编译出来的固件安全吗？</strong><br/>完全安全。我们在 Windows 端内置了纯 Python 逐字节 ext2 inode 全量回读核验，并使用独立于 PyCryptodome 的 <code>cryptography</code> 密码学后端做双库 RSA-2048 验签与全量明文解密校验。</p>
    <p><strong>Q7：换电脑后怎么迁移我的签名私钥？</strong><br/>请离线拷贝你原先的 <code>research-public.pem</code>、<code>research-signing-private.pem</code> 与原机备份 <code>cnflasha1.img</code> 到新电脑私有目录，macOS 记得 <code>chmod 600</code> 保护私钥。</p>
    <p><strong>Q8：如果刷了精简版想回到原厂 4.00 怎么还原？</strong><br/>使用 RP2040-Zero 进入 MODE5 刷入原厂 4.00 <code>BODYDATA.DAT</code> 即可还原软件系统；若要彻底清除社区研究公钥，再使用你保存的本机 <code>cnflasha1.img</code> 恢复。</p>
    <p><strong>Q9：LocalSend 无线快传需要额外装驱动或开电脑软件吗？</strong><br/>不需要额外驱动。手机或电脑装免费开源的 LocalSend App，让相机 Wi-Fi 连手机个人热点或同一路由器即可直接收图；不用时设为「关闭」零线程零耗电。</p>
    <p><strong>Q10：遇到相机内异常怎么把有效证据发给社区排查？</strong><br/>连上工作台「SD 卡安全刷写」页，在底部点击 <code>R5SOUND.LOG</code> / <code>R5HDR.LOG</code> / <code>R5LSEND.LOG</code> / <code>R5AIRDROP.LOG</code> 复制日志，连同你的裁剪方案截图一并反馈即可。</p>
  </div>
</div>

<div class="callout ok" style="margin-top:2.2mm;margin-bottom:0;">
  <strong class="ctitle">开源许可与致谢</strong>
  A7R5 Studio Workbench 与自定义固件补丁基于 <code>GPL-3.0-only</code> 开源发布。特别致谢 Hearts-Ace、Liwenru88 (a7r5-rea)、Aestate (A7R5-Toolbox)、DaCongJiang、Erlla、ArcaneLantern、xcsilent 以及所有参与实机测试的 Sony α7R V 机友！
</div>
"""
    pages.append(page_wrap(12, total, rh_left, 'CH.10 排错矩阵与 10 问 FAQ', 'CH.10 FAQ', p12, True, foot))

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>A7R5 Studio Workbench Ver. 4.47 使用说明书</title>
<style>{CSS}</style>
</head>
<body>
{''.join(pages)}
</body>
</html>
"""


def build_en(cat_data: dict) -> str:
    catalog = cat_data['catalog']
    rh_left = '<span>α7R V</span> Studio Workbench · Ver. 4.47 (Base 4.85) User Manual'
    foot = 'A7R5 Studio Workbench (macOS & Windows) · Open-Source Community Manual (Unaffiliated with Sony)'
    total = 12
    pages = []

    # P.01 COVER
    pages.append(f"""
<section class="page cover">
  <img class="cover-hero" src="{img_uri('hero_cover.jpg')}" alt="A7R V" />
  <div class="cover-grad-top"></div>
  <div class="cover-grad-bot"></div>
  <div class="cover-stripe"></div>
  <div class="cover-inner">
    <div>
      <div class="cover-top-row">
        <div class="cover-brand">SONY <span>α7R V</span> (ILCE-7RM5) · DESKTOP WORKBENCH</div>
        <div class="cover-doc-id">DOC-ID: R5-WB-447-EN<br/>EDITION: VER. 4.47 (R5 4.85) · 12 PAGES A4</div>
      </div>
      <div class="cover-title-block">
        <div class="cover-kicker">CROSS-PLATFORM DESKTOP WORKBENCH USER MANUAL</div>
        <h1 class="cover-model"><span class="alpha">α</span>7R5 Studio Workbench</h1>
        <div class="cover-subtitle">Modular Firmware Pruner · Thermal Optimizer · Safe SD Flasher</div>
        <p class="cover-desc">
          The unified macOS &amp; Windows desktop studio for Sony ILCE-7RM5 Custom Firmware (Ver. 4.47 · Base R5 4.85 + DCL3 v3).
          Select only the features you truly need with compile-time physical pruning, automatic dependency &amp; conflict enforcement, real-time heat/battery estimation, offline RSA-2048 signing, AppleDouble-free SD flashing with full SHA-256 readback, 3-page Fn editing, and live camera log diagnostics.
        </p>
      </div>
      <div class="cover-shot-frame">
        <img src="{img_uri('matrix.png')}" alt="A7R5 Studio Workbench" />
      </div>
    </div>
    <div class="cover-bottom">
      <div class="cover-pills">
        <div class="cover-pill"><strong>macOS &amp; Windows</strong><span>Single Electron + Python engine with native DMG &amp; EXE builds</span></div>
        <div class="cover-pill"><strong>19-Module Pruning</strong><span>Ice-Cool profile cuts AP code by 79.4% &amp; strips idle workers</span></div>
        <div class="cover-pill"><strong>Coupling &amp; Heat Meter</strong><span>Safety locks + runtime mutex alerts + live mW thermal gauge</span></div>
        <div class="cover-pill"><strong>End-to-End Integrity</strong><span>Offline keys · zero ._ junk · byte-exact SHA-256 readback</span></div>
      </div>
      <div class="cover-meta-row">
        <div><strong>Target Camera:</strong> Sony α7R V (ILCE-7RM5 · Stock 4.00 Base) &nbsp;|&nbsp; <strong>OS:</strong> macOS 13+ (ARM64/x64) · Windows 10/11 x64</div>
        <div><strong>GitHub:</strong> ArakiW / sony-a7r5-custom-firmware</div>
      </div>
    </div>
  </div>
</section>
""")

    # P.02 TOC & SAFETY
    p2 = f"""
{chap_banner('00', 'Contents, Modular Philosophy & Safety Boundaries', 'Why Compile-Time Pruning Matters & Four Non-Negotiable Hardware Locks')}
<h2>Table of Contents (12 Pages)</h2>
<div class="toc-grid">
  <div class="toc-row"><span><span class="t-ch">CH.01</span>Installation &amp; macOS / Windows Toolchain Doctor</span><span class="t-pg">P.03</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.06</span>Cross-Platform Safe SD Flasher, Assets &amp; Logs</span><span class="t-pg">P.08</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.02</span>Modular Feature Matrix &amp; 6 Smart Presets</span><span class="t-pg">P.04</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.07</span>Module-Aware 3-Page (36-Slot) Fn Studio</span><span class="t-pg">P.09</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.03</span>Complete 19-Module Technical &amp; Power Reference</span><span class="t-pg">P.05</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.08</span>First-Time Trust Setup, Backup &amp; MODE5 Rescue</span><span class="t-pg">P.10</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.04</span>Coupling Rules, Runtime Mutex &amp; Thermal Guide</span><span class="t-pg">P.06</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.09</span>CLI Automation, Parity Tests &amp; Packaging</span><span class="t-pg">P.11</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.05</span>Offline Modular Compiler &amp; RSA-2048 Signing</span><span class="t-pg">P.07</span></div>
  <div class="toc-row"><span><span class="t-ch">CH.10</span>Troubleshooting Matrix &amp; 10-Point FAQ</span><span class="t-pg">P.12</span></div>
</div>

<h2>Why Real Compile-Time Modular Pruning?</h2>
<p>Flashing every experimental capability (Ultra HDR, Focus Stacking, 240MP Pixel Shift, Multi-Exposure, Waveform V2, 17³ 3D-LUT, 4-channel Custom Audio, LocalSend Wi-Fi) into a single monolithic image injects up to <code>393 KB</code> of AP code, <code>122 KB</code> of static BSS RAM, and 53 CP hooks—raising standby wakeups, grip heat, and runtime feature conflicts for photographers who only use a focused subset.</p>
<p><strong>A7R5 Studio Workbench</strong> drives true source-level modular compilation via <code>build.py --features</code>. Unchecked modules are <strong>physically omitted</strong> by <code>clang</code> and the patcher—no menu descriptors, no dynamic relocations, no background threads, and no CP intercept hooks enter your final <code>BODYDATA.DAT</code>.</p>

<h2>Five-Stage End-to-End Workflow</h2>
<div class="flow-strip">
  <div class="flow-step"><div class="fs-num">STEP 01</div><div class="fs-title">One-Time Trust</div><div class="fs-desc">Stock 4.00 bodies perform backup + public key trust once; already unlocked cameras skip.</div></div>
  <div class="flow-step"><div class="fs-num">STEP 02</div><div class="fs-title">Prune Modules</div><div class="fs-desc">Pick a preset or toggle modules while inspecting couplings, mutexes &amp; thermal score.</div></div>
  <div class="flow-step"><div class="fs-num">STEP 03</div><div class="fs-title">Compile &amp; Sign</div><div class="fs-desc">Local clang + Python build, ext2 check, RSA-2048 signing &amp; full plaintext verification.</div></div>
  <div class="flow-step"><div class="fs-num">STEP 04</div><div class="fs-title">Safe SD Flash</div><div class="fs-desc">AppleDouble-free copy to Slot 1 + full SHA-256 readback + matched SD asset sync.</div></div>
  <div class="flow-step"><div class="fs-num">STEP 05</div><div class="fs-title">Update &amp; Inspect</div><div class="fs-desc">Run Sony's Software Update menu, then reconnect to inspect live R5*.LOG telemetry.</div></div>
</div>

<h2>Four Unbreakable Hardware Safety Locks</h2>
<div class="grid-2">
  <div class="card tint">
    <div class="card-title">1. AVCAM Remains 100% Byte-Identical Stock</div>
    <p style="margin:0;font-size:8pt;color:#475569;">No preset modifies <code>av-cam.bin</code> (locked to <code>98eabb39...</code>), guaranteeing stock video recording and USB stability.</p>
  </div>
  <div class="card tint">
    <div class="card-title">2. Mechanical Shutter &amp; EFCS Hard-Locked</div>
    <p style="margin:0;font-size:8pt;color:#475569;">Mechanical/EFCS stay strictly capped at <code>≤ 1/8000 s</code> and <code>≤ 10 fps</code>; electronic <code>1/25600 s</code> is atomically coupled to <code>RAW 12-bit</code>.</p>
  </div>
  <div class="card tint">
    <div class="card-title">3. Stock Battery Thermal &amp; Charging Protection</div>
    <p style="margin:0;font-size:8pt;color:#475569;">The QOL Unlock Trio restores 3rd-party battery percentage and suppresses popups without touching charge current, thermal, or low-voltage cutoff guards.</p>
  </div>
  <div class="card tint">
    <div class="card-title">4. Strictly Offline Keys · Zero Copyrighted Binaries</div>
    <p style="margin:0;font-size:8pt;color:#475569;">Private signing keys never leave your machine. Stock A7R V 4.00 and optional A7CR 2.01 DAT files must be legally supplied locally by the user.</p>
  </div>
</div>

<div class="callout warn" style="margin-top:3mm;">
  <strong class="ctitle">Disclaimer &amp; Hardware Risk Notice</strong>
  This community project is unaffiliated with Sony Corporation. Compiling and flashing custom firmware carries inherent hardware risk. Always use a fully charged battery, preserve your unique <code>cnflasha1.img</code> backup offline, and proceed at your own risk.
</div>
"""
    pages.append(page_wrap(2, total, rh_left, 'Contents & Safety', 'Contents', p2, True, foot))

    # P.03 CH.01 INSTALL & ENV
    p3 = f"""
{chap_banner('CH.01', 'Installation & macOS / Windows Toolchain Doctor', 'Cross-Platform Launch, Native Dependencies & Environment Preflight')}
<p><strong>A7R5 Studio Workbench</strong> runs natively on both <strong>macOS 13+ (Apple Silicon &amp; Intel)</strong> and <strong>Windows 10/11 (x64)</strong>. On launch, it opens directly to the <strong>0. Guided 5-Step Wizard</strong> with <strong>Step 1 (First-Time Trust Setup, Unique Backup &amp; Rescue)</strong> pinned first, followed by one-click buttons for pip dependencies, zero-storage signing keys (<code>gamelab.phd</code>), and pure-Python stock A7R V 4.00 <code>BODYDATA.DAT</code> unpacking (zero CLI required).</p>

<div class="shot-box">
  <img src="{img_uri('guide.png')}" alt="Guided 5-Step Wizard" />
  <div class="shot-cap"><strong>Fig 1-1: 0. Guided 5-Step Wizard &amp; Live Readiness Dashboard (Ver. 4.47)</strong><span>Mandatory Step 1 trust/backup first · 1-click pip, keys &amp; stock 4.00 DAT unpacker</span></div>
</div>

<h2>macOS vs. Windows Setup Matrix</h2>
<table>
  <thead>
    <tr><th style="width:18%;">Platform</th><th style="width:28%;">Desktop App Launch</th><th style="width:54%;">Local Firmware Compiler Prerequisites</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS 13+</strong><br/><span style="color:#64748b;">ARM64 &amp; x64</span></td>
      <td>Double-click <code>A7R5 Studio Workbench.app</code> or drag from <code>.dmg</code> to Applications; or run <code>npm run dev</code> from source</td>
      <td><code>xcode-select --install</code><br/><code>brew install llvm e2fsprogs python</code><br/><code>pip3 install pyelftools capstone pycryptodome cryptography numpy</code></td>
    </tr>
    <tr>
      <td><strong>Windows 10 / 11</strong><br/><span style="color:#64748b;">x64</span></td>
      <td>Run the NSIS installer <code>Setup.exe</code> or double-click <code>Portable.exe</code> (no installation needed); or <code>npm run dev</code></td>
      <td><code>winget install OpenJS.NodeJS.LTS Python.Python.3.12 LLVM.LLVM</code><br/><code>pip install pyelftools capstone pycryptodome cryptography numpy</code><br/><span style="color:#047857;">* Neither e2fsck nor openssl.exe is needed on Windows—the build engine automatically runs pure-Python byte-exact ext2 readback and dual-library cryptography RSA verification!</span></td>
    </tr>
  </tbody>
</table>

<h2>Offline Companion Mode (No Compiler Needed)</h2>
<div class="callout">
  <strong class="ctitle">Already have a signed BODYDATA.DAT?</strong>
  Even on a laptop without Clang or Python installed, the Workbench's <strong>Safe SD Flasher</strong>, <strong>Camera Log Diagnostics</strong>, and <strong>3-Page Fn Studio (<code>FN3CFG.BIN</code>)</strong> work 100% standalone right out of the box!
</div>
"""
    pages.append(page_wrap(3, total, rh_left, 'CH.01 Setup & Toolchain', 'CH.01 Setup', p3, False, foot))

    # P.04 CH.02 MODULAR MATRIX
    p4 = f"""
{chap_banner('CH.02', 'Modular Feature Matrix & 6 Smart Presets', 'Real-Time Pruning, Thermal Budget Meter & Verified Compiled Footprints')}
<p>The <strong>Modular Feature Matrix</strong> is the heart of the Workbench. Pick one of 6 curated presets or toggle individual cards across 6 categories. Every click instantly recomputes hard couplings, runtime mutexes, required SD assets, and the live heat/power meter.</p>

<div class="shot-box med">
  <img src="{img_uri('matrix.png')}" alt="Modular Matrix" />
  <div class="shot-cap"><strong>Fig 2-1: Modular Feature Matrix with Live Thermal &amp; Power Telemetry</strong><span>Thermal 41/100 · Cool &amp; Balanced</span></div>
</div>

<h2>Six Curated Presets &amp; Measured Binary Footprints</h2>
<table class="compact">
  <thead>
    <tr>
      <th style="width:19%;">Preset</th>
      <th style="width:8%;">Mods</th>
      <th style="width:13%;">Thermal Score</th>
      <th style="width:14%;">AP RX / BSS</th>
      <th style="width:10%;">A7CR Req?</th>
      <th style="width:36%;">Included Highlights &amp; Best Use Case</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Ice-Cool Minimal</strong></td>
      <td><code>5/19</code></td>
      <td><span class="badge b-ice">6/100 Ice</span></td>
      <td><code>81 KB</code> / <code>39 KB</code><br/><span style="color:#059669;">-79.4% RX</span></td>
      <td><strong>No</strong> (1 file)</td>
      <td>Core filters/aspects + 3rd-party lens unlock + HD60 + 3-page Fn + QOL unlocks. Zero background compute workers, lowest heat &amp; max battery.</td>
    </tr>
    <tr>
      <td><strong>Sports &amp; Wildlife Speed</strong></td>
      <td><code>8/19</code></td>
      <td><span class="badge b-ice">19/100 Ice</span></td>
      <td><code>~140 KB</code></td>
      <td>Yes</td>
      <td>AI Auto + 3rd-party lens/WB + HD60 + Smart E-Shutter (1/25600) + RAW 12b + E-Hi++ boost; strips all mutually exclusive stacking modules.</td>
    </tr>
    <tr>
      <td><strong>Street &amp; Daily Light</strong></td>
      <td><code>10/19</code></td>
      <td><span class="badge b-cool">41/100 Cool</span></td>
      <td><code>~257 KB</code></td>
      <td>Yes</td>
      <td>Filters + AI Auto + HD60 + LCD cal + Rangefinder + 4ch Audio + 3-page Fn + LocalSend + QOL unlocks. Nimble everyday carry.</td>
    </tr>
    <tr>
      <td><strong>Cinema Video Creator</strong></td>
      <td><code>11/19</code></td>
      <td><span class="badge b-warm">51/100 Warm</span></td>
      <td><code>378 KB</code> / <code>114 KB</code></td>
      <td>Yes</td>
      <td>Big 6 + 17³ 3D-LUT + Waveform V2 + All-DISP Level + Spot IRE/Kelvin + REC Start/Stop Audio + LocalSend. Built for long video shoots.</td>
    </tr>
    <tr>
      <td><strong>Computational Pro</strong></td>
      <td><code>14/19</code></td>
      <td><span class="badge b-warm">73/100 Warm</span></td>
      <td><code>~387 KB</code></td>
      <td>Yes</td>
      <td>Full computational photography suite (Ultra HDR, Night HDR, Focus Stack, 240MP Pixel Shift, MEXP, Rangefinder Crop) + LCD cal + LocalSend.</td>
    </tr>
    <tr>
      <td><strong>Ver. 4.47 Full Flagship (Base R5 4.85)</strong></td>
      <td><code>19/19</code></td>
      <td><span class="badge b-hot">100/100 Max</span></td>
      <td><code>395 KB</code> / <code>120 KB</code></td>
      <td>Yes</td>
      <td>All 19 modules enabled on the synced R5 4.85 baseline (12-hook DCL3 v3 LCD cal, ADAM KP14/15 + affine fix, Plan-B 960-slot Waveform); verified end-to-end offline + ARM64 Unicorn 71/71.</td>
    </tr>
  </tbody>
</table>

<div class="callout ok">
  <strong class="ctitle">Understanding the Live Thermal Meter</strong>
  Standby impact accounts for 35% of the score and active shooting/recording envelope accounts for 65% (mutually exclusive computational modules take the worst-case peak rather than naively summing). The bottom pills show whether the hidden <code>comp_worker_core</code>, <code>comp_jpeg_engine</code>, and A7CR donor are linked or completely stripped.
</div>
"""
    pages.append(page_wrap(4, total, rh_left, 'CH.02 Modular Matrix & Presets', 'CH.02 Matrix', p4, False, foot))

    # P.05 CH.03 19-MODULE TABLE
    rows_en = []
    for idx, m in enumerate(catalog, 1):
        mids = '0x636–63a, 0x645–648' if m['id'] == 'custom_audio_4ch' else (', '.join(m['mids']) if m['mids'] else '—')
        assets = ', '.join(m['sd_assets']) if m['sd_assets'] else '—'
        req_tag = ' <span class="badge b-dark">REQ</span>' if m['required'] else ''
        short_en = m['name_en'].split('(')[0].strip()
        rows_en.append(
            f"<tr>"
            f"<td style='font-family:monospace;'>{idx:02d}</td>"
            f"<td><strong>{html.escape(short_en)}</strong>{req_tag} <span style='color:#64748b;font-size:6.2pt;'>({html.escape(m['id'])})</span></td>"
            f"<td>{html.escape(m['category_en'])}</td>"
            f"<td style='font-family:monospace;'>{html.escape(mids)}</td>"
            f"<td>{heat_badge_en(m['heat_tier'])}</td>"
            f"<td style='font-family:monospace;'>{m['idle_mw']} / {m['active_mw']}</td>"
            f"<td style='font-family:monospace;'>{m['cp_hooks']} / {m['rx_kb']}K</td>"
            f"<td style='font-family:monospace;font-size:6.3pt;'>{html.escape(assets)}</td>"
            f"</tr>"
        )
    p5 = f"""
{chap_banner('CH.03', 'Complete 19-Module Technical & Power Reference', 'Auto-Generated From Canonical firmware/r5/features.py Catalog')}
<p>Every module's menu IDs, heat tier, estimated idle/active power delta (mW), CP hook count, AP RX code footprint (KB), and required SD companion files are synchronized directly between the desktop UI and the compiler.</p>

<table class="ultra">
  <thead>
    <tr>
      <th style="width:4%;">#</th>
      <th style="width:25%;">Module / ID</th>
      <th style="width:14%;">Category</th>
      <th style="width:13%;">Menu MIDs</th>
      <th style="width:10%;">Heat Tier</th>
      <th style="width:10%;">Idle/Act mW</th>
      <th style="width:10%;">CP / RX</th>
      <th style="width:14%;">SD Assets</th>
    </tr>
  </thead>
  <tbody>
    {''.join(rows_en)}
  </tbody>
</table>

<div class="grid-2" style="margin-top:2.5mm;">
  <div class="callout" style="margin:0;">
    <strong class="ctitle">Zero-Heat Static Patches (Recommended Always ON)</strong>
    <code>third_party_lens_unlock</code> (4 bytes) and <code>qol_unlocks</code> (battery %, popup removal, SD speed unlock) are pure static patches: <strong>0 mW overhead, 0 background threads, 0 KB runtime code</strong>.
  </div>
  <div class="callout warn" style="margin:0;">
    <strong class="ctitle">High-Load Compute &amp; RF Modules</strong>
    The four <span class="badge b-hot">3 · High</span> modules (<code>ultra_hdr</code>, <code>focus_stack</code>, <code>pixel_shift_240m</code>, <code>localsend_wifi</code>) sleep cleanly when switched OFF in-camera, but draw significant CPU/Wi-Fi power when active. Prune any you don't use for cooler operation.
  </div>
</div>
"""
    pages.append(page_wrap(5, total, rh_left, 'CH.03 19-Module Reference', 'CH.03 Catalog', p5, False, foot))

    # P.06 CH.04 COUPLING & THERMAL
    p6 = f"""
{chap_banner('CH.04', 'Coupling Rules, Runtime Mutex & Thermal Playbook', 'Exact Dependency Enforcement, Shooting Exclusions & Cooling Strategies')}
<p>Both the Electron UI (<code>resolver.cjs</code>) and the Python compiler (<code>features.py</code>) execute identical dependency, coupling, and conflict resolution rules—verified across all 6 presets by automated parity tests.</p>

<h2>1. Six Enforced Coupling &amp; Subsystem Rules</h2>
<table>
  <thead>
    <tr><th style="width:26%;">Coupled Group</th><th style="width:16%;">Rule Type</th><th style="width:58%;">Engineering Rationale &amp; Automatic Behavior</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong><code>core_base</code></strong></td>
      <td><span class="badge b-dark">Required Base</span></td>
      <td>Provides AP RX/RW segments, 1 Hz Futex sleep framework, 30-slot Custom Filters, FL2/FL3 RAM auto-heal, and 8 custom aspect ratios.</td>
    </tr>
    <tr>
      <td><strong>Smart E-Shutter + RAW 14/12b + Hi++</strong><br/><code>eshutter_burst_raw</code></td>
      <td><span class="badge b-orange">Atomic Safety</span></td>
      <td>IMX451E's 4H minimum exposure is <code>36.75 µs</code> in 12-bit (accurate <code>1/25600 s</code>) vs <code>68.61 µs</code> in 14-bit (<code>≤ 1/16000 s</code>). Bundling them prevents accidental 14-bit over-exposure.</td>
    </tr>
    <tr>
      <td><strong>Shared Compute Core &amp; 14b Engine</strong><br/><code>comp_worker_core</code> / <code>comp_jpeg_engine</code></td>
      <td><span class="badge b-cool">Auto-Attached</span></td>
      <td>Automatically linked if any computational, spot-meter, or LocalSend module is ON; <strong>completely stripped</strong> (saving 85+ KB &amp; eliminating the worker thread) when all are OFF.</td>
    </tr>
    <tr>
      <td><strong>Cinema Big 6 + 17³ 3D-LUT</strong><br/><code>cinema_mlut</code></td>
      <td><span class="badge b-cool">Tightly Coupled</span></td>
      <td>Jointly unlocks Big 6 home screen, 11 AP LUT menus/Custom Keys, CP Task 171 DMAC-5 LUT engine, and cold-boot <code>/usr/data/lut/AAA</code> creation.</td>
    </tr>
    <tr>
      <td><strong>Waveform V2 + All-DISP Level</strong><br/><code>waveform_v2</code></td>
      <td><span class="badge b-cool">Shared Overlay</span></td>
      <td>Shares <code>wfm2_ap</code>/<code>wfm2_cp</code> rendering. Disabling removes all 3 CP VSYNC/VDF/Notify hooks for cooler live view.</td>
    </tr>
    <tr>
      <td><strong>AI Auto AF <code>ai_auto_af</code></strong></td>
      <td><span class="badge b-warm">External Donor</span></td>
      <td>Requires stock A7CR 2.01 <code>BODYDATA.DAT</code> when enabled. Unchecking skips stage <code>02c-af-port</code> and compiles cleanly from stock R5 4.00 alone.</td>
    </tr>
  </tbody>
</table>

<h2>2. Runtime Conflict Matrix &amp; Synergies</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">Shooting-Time 4-Way Mutual Exclusion</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li><strong><code>E-Hi++ Burst</code> ↔ Computational Writers</strong> (<code>Ultra HDR</code>, <code>Focus Stack</code>, <code>240MP</code>, <code>MEXP</code>, <code>Rangefinder Crop</code>): Cannot run simultaneously during capture; the camera's 4-way mutex auto-locks conflicting writers to protect the SD bus.</li>
      <li><strong>Stacking Modes</strong>: Ultra HDR, Focus Stack, Pixel Shift, and Multi-Exposure each enforce distinct native camera modes (RAW+JPG / Focus Bracket / Pixel Shift) and display exact lock reasons on-screen.</li>
      <li><strong>Pruning Tip</strong>: If you shoot sports exclusively, uncheck computational writers; if you shoot landscapes, uncheck <code>eshutter_burst_raw</code>.</li>
    </ul>
  </div>
  <div class="card">
    <div class="card-title">Smart Synergies &amp; Thermal Warnings</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li><strong>Synergy: <code>Ultra HDR</code> + <code>LocalSend</code></strong> — Auto-Send JPG automatically uploads finished in-camera Ultra HDR files straight to your phone/Mac.</li>
      <li><strong>Synergy: <code>3-Page Fn</code> + Selection</strong> — Dynamically hides unselected custom modules from Fn Settings and <code>FN3CFG.BIN</code>.</li>
      <li><strong>High-Heat Alert: <code>3D-LUT</code> + <code>Waveform V2</code> + <code>LocalSend</code></strong> — Running video monitoring alongside active Wi-Fi RF increases heat significantly; keep LocalSend OFF during long takes.</li>
    </ul>
  </div>
</div>

<h2>3. Practical Cooling Playbook</h2>
<div class="grid-3">
  <div class="card tint">
    <div class="card-title">Cut Idle Audio Polling</div>
    <p style="margin:0;font-size:7.8pt;">Unchecking <code>custom_audio_4ch</code> removes all 4 CP sound hooks and 250ms burst polling, restoring 100% stock Sony audio and pure 1 Hz Futex deep sleep.</p>
  </div>
  <div class="card tint">
    <div class="card-title">Dedicated Video Build</div>
    <p style="margin:0;font-size:7.8pt;">Choose <strong>Cinema Video Creator</strong> to strip all still computational stacks while retaining Big 6, 3D-LUT, Waveform V2, Spot Meter, and REC audio.</p>
  </div>
  <div class="card tint">
    <div class="card-title">Summer Travel Build</div>
    <p style="margin:0;font-size:7.8pt;">Use <strong>Ice-Cool Minimal</strong> (6/100 heat) or <strong>Street &amp; Daily Light</strong> for all-day battery life and a noticeably cooler grip.</p>
  </div>
</div>
"""
    pages.append(page_wrap(6, total, rh_left, 'CH.04 Coupling & Thermal Guide', 'CH.04 Thermal', p6, False, foot))

    # P.07 CH.05 BUILDER
    p7 = f"""
{chap_banner('CH.05', 'Offline Modular Compiler & RSA-2048 Signing', 'Building, Auditing & Independently Decrypt-Verifying Your Custom BODYDATA.DAT')}
<p>Click <strong>Proceed to Build</strong> from the Modular Matrix to open the Compiler &amp; Signing Bench. Every compilation, link, ext2 check, encryption, and RSA-2048 signature runs 100% locally offline.</p>

<div class="shot-box med">
  <img src="{img_uri('builder.png')}" alt="Firmware Builder" />
  <div class="shot-cap"><strong>Fig 5-1: Modular Firmware Build &amp; Signing Workbench</strong><span>Live 7-stage progress tracker, streaming build console &amp; cryptographic receipt</span></div>
</div>

<h2>Four Steps to a Signed Custom BODYDATA.DAT</h2>
<ol style="font-size:8.3pt;">
  <li><strong>Verify Inputs (<code>inputs.json</code>)</strong>: Points to your locally unpacked stock A7R V 4.00 components and RSA-2048 keys (generated once via <code>prepare_stock_inputs.py</code>).</li>
  <li><strong>Optional A7CR 2.01 Donor</strong>: Shown only when <code>ai_auto_af</code> is enabled; caches extracted donor parts after the first build so repeat builds finish in seconds.</li>
  <li><strong>Set Target Version</strong>: Supports any custom version <code>4.01–9.99</code> (strictly higher than stock <code>4.00</code> and your camera's currently installed version, e.g., <code>4.46 → 4.47</code>).</li>
  <li><strong>Start Build &amp; Inspect Receipt</strong>: Watch all stages complete with per-stage timing, verify <code>all_plaintext_verified: true</code> and the final SHA-256, then click <strong>Flash Directly to SD Card</strong>.</li>
</ol>

<h2>Seven-Stage Build &amp; Verification Pipeline</h2>
<table class="compact">
  <thead>
    <tr><th style="width:20%;">Stage</th><th style="width:12%;">Typical Time</th><th style="width:68%;">Build Action &amp; Hard Integrity Assertions</th></tr>
  </thead>
  <tbody>
    <tr><td><code>01-ap</code></td><td>3–7 s</td><td>Emits <code>r5_feature_config.h</code>, compiles only selected C modules + zero-overhead stubs, dynamically patches menus/RELAs/Fn, asserts byte-exact reverse patch to stock baseline.</td></tr>
    <tr><td><code>02-cp</code></td><td>~1.3 s</td><td>Compiles CP resident + optional page with CRC32; omits all 4 CP audio hooks when <code>custom_audio_4ch=0</code>.</td></tr>
    <tr><td><code>02b-waveform-v2</code></td><td>0.2–0.9 s</td><td>Selectively applies Plan-B 960-slot Waveform, 12-hook DCL3 v3 LCD cal, 17³ MLUT, HD60, Smart E-Shutter, and 3rd-party lens hooks; skipped completely when all are OFF.</td></tr>
    <tr><td><code>02c-af-port</code></td><td>~0.3 s</td><td>Runs only when <code>ai_auto_af=1</code> using embedded self-contained <code>af_recipes.json.xz</code> (no external A7R5-Toolbox needed); cleanly skipped for single-file builds.</td></tr>
    <tr><td><code>03-retained</code></td><td>~2.3 s</td><td>Keeps <code>AVCAM</code> 100% stock, compiles <code>libmpr.so</code> (toggling SD speed unlock per <code>qol_unlocks</code>), builds 70 UI icons.</td></tr>
    <tr><td><code>04-partitions</code></td><td>3–5 s</td><td>Patches <code>nflasha3/5/8/15</code>; runs <code>e2fsck -fn</code> + Python inode readback on macOS/Linux, pure-Python full readback on Windows.</td></tr>
    <tr><td><code>05-package</code></td><td>~18 s</td><td>Streams TAR overlay, encrypts FDAT, signs with local RSA-2048 private key, then <strong>decrypts the entire output and dual-verifies the signature</strong> before emitting <code>BODYDATA.DAT</code>.</td></tr>
  </tbody>
</table>
"""
    pages.append(page_wrap(7, total, rh_left, 'CH.05 Compiler & Signing', 'CH.05 Build', p7, False, foot))

    # P.08 CH.06 SD FLASHER
    p8 = f"""
{chap_banner('CH.06', 'Cross-Platform Safe SD Flasher, Asset Sync & Logs', 'Zero-AppleDouble Writing, Full SHA-256 Readback & Live Camera Log Viewer')}
<p>The SD Flasher automatically polls macOS <code>/Volumes/*</code> and Windows removable drives every 6 seconds, identifying Sony cards (<code>DCIM</code> / <code>PRIVATE</code>) and reporting existing <code>BODYDATA.DAT</code>, filter bundles, sound counts, AppleDouble hazards, and diagnostic logs.</p>

<div class="shot-box">
  <img src="{img_uri('flasher.png')}" alt="SD Flasher" />
  <div class="shot-cap"><strong>Fig 6-1: Safe SD Card Flasher, Companion Asset Sync &amp; Live Log Reader</strong><span>Both Sony card slots detected cleanly</span></div>
</div>

<h2>Three Safeguards Built Into Every Flash</h2>
<div class="grid-3">
  <div class="card">
    <div class="card-title">1. Zero ._ Junk + SHA-256 Readback</div>
    <p style="margin:0;font-size:7.8pt;">Dragging <code>BODYDATA.DAT</code> with macOS Finder creates hidden <code>._BODYDATA.DAT</code> AppleDouble files that cause Sony's updater to abort with "Incorrect file version". The Workbench validates the UFU header, streams raw bytes with zero xattrs, deletes any <code>._*</code> file, calls <code>fsync</code>, and <strong>re-reads all 720 MB from the SD card to confirm a byte-exact SHA-256 match</strong>.</p>
  </div>
  <div class="card">
    <div class="card-title">2. Module-Matched SD Companion Sync</div>
    <p style="margin:0;font-size:7.8pt;">One click syncs only the companion files required by your selected modules: <code>R5NATIVE.BIN</code> (30-slot filter pack), a freshly tailored <code>FN3CFG.BIN</code>, <code>DCAL.BIN</code>, <code>LENSWB.BIN</code>, <code>*.R5S</code> sounds, and false-color <code>.cube</code> LUTs (placed automatically under <code>/PRIVATE/SONY/PRO/LUT/</code>).</p>
  </div>
  <div class="card">
    <div class="card-title">3. Built-In Camera Log Reader</div>
    <p style="margin:0;font-size:7.8pt;">Reconnect your card after field testing to read camera telemetry directly inside the app:
    <br/>• <code>R5SOUND.LOG</code> — 4ch audio &amp; burst fallback
    <br/>• <code>R5HDR.LOG</code> — Ultra HDR / stack / meter diag
    <br/>• <code>R5LSEND.LOG</code> — LocalSend discovery &amp; transfer
    <br/>• <code>R5AIRDROP.LOG</code> — QCA6174 NAN/BLE probe</p>
  </div>
</div>

<div class="callout ok" style="margin-top:2.5mm;">
  <strong class="ctitle">In-Camera Update Checklist</strong>
  1. Click <strong>Safe Eject</strong> in the Workbench → 2. Insert the card into <strong>SLOT 1</strong> with battery ≥ 50% and vertical grip removed → 3. Navigate to <code>MENU → Setup → Setup Option → Version → Software Update</code> → 4. Allow 3–5 minutes with the red access LED blinking; <strong>never remove the battery</strong> until the camera reboots cleanly.
</div>
"""
    pages.append(page_wrap(8, total, rh_left, 'CH.06 Safe SD Flasher & Logs', 'CH.06 Flasher', p8, False, foot))

    # P.09 CH.07 FN3 STUDIO
    p9 = f"""
{chap_banner('CH.07', 'Module-Aware 3-Page (36-Slot) Fn Studio', 'Visual Still & Movie Fn Grid Editor with Automatic Pruned-Module Filtering')}
<p>When <strong>3-Page Swipeable Fn Menu (<code>fn_3pages</code>)</strong> is included in your build, use the built-in Fn Studio to customize all 3 pages × 12 slots = 36 shortcuts independently for Still and Movie shooting and export camera-ready 320-byte <code>FN3CFG.BIN</code> v3 files.</p>

<div class="shot-box">
  <img src="{img_uri('fn3.png')}" alt="FN3 Studio" />
  <div class="shot-cap"><strong>Fig 7-1: Smart 3-Page Fn Studio (2×6 Live Camera Grid + 80+ Searchable Native &amp; Enabled Custom Functions)</strong><span>Zero dead tiles</span></div>
</div>

<h2>Workflow Highlights</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">Zero Dead Slots via Matrix Sync</div>
    <ol style="font-size:8pt;margin:0;">
      <li>Toggle <strong>Still Fn</strong> vs. <strong>Movie Fn</strong> and select <code>Fn 1/3</code>, <code>Fn 2/3</code>, or <code>Fn 3/3</code>.</li>
      <li>Click any tile in the 2×6 grid (highlighted in Sony Orange), then search by name or hex ID (e.g., <code>0x649</code> LocalSend, <code>0x63b</code> Ultra HDR) in the right-hand pool and click to assign.</li>
      <li>Custom modules unchecked in the Modular Matrix are automatically hidden from the pool. Click <strong>Auto-Arrange for Enabled Modules</strong> to rebuild Page 2 cleanly in one click.</li>
    </ol>
  </div>
  <div class="card">
    <div class="card-title">Safe Non-Destructive Import &amp; Reset</div>
    <ul style="font-size:8pt;margin:0;">
      <li><strong>Direct SD Write</strong>: Encodes IEEE CRC32-verified 320 B <code>FN3CFG.BIN</code> straight to your mounted SD root; imported automatically to camera eMMC on next cold boot.</li>
      <li><strong>Page 1 Override (Zero NVRAM Mutation)</strong>: Overrides Page 1 cleanly in RAM without modifying Sony factory NVRAM; uncheck to keep your camera's stock Page 1 layout.</li>
      <li><strong>0-Byte Reset File</strong>: Click <strong>Write 0B Reset to SD</strong> to restore factory 3-page defaults on next cold boot.</li>
    </ul>
  </div>
</div>

<div class="callout" style="margin-top:2.5mm;">
  <strong class="ctitle">In-Camera Page Switching</strong>
  Inside the <code>Fn</code> menu, swipe left/right on the LCD touchscreen or press the physical <strong><code>Trash / C4</code></strong> button to cycle smoothly through <code>Fn 1/3 → Fn 2/3 → Fn 3/3</code>.
</div>
"""
    pages.append(page_wrap(9, total, rh_left, 'CH.07 3-Page Fn Studio', 'CH.07 Fn3', p9, False, foot))

    # P.10 CH.08 TRUST & RESCUE
    p10 = f"""
{chap_banner('CH.08', 'First-Time Trust Setup, Backup & MODE5 Rescue', 'One-Time Key Installation on macOS / Windows & RP2040 Unbrick Reference')}
<p>A factory-stock 4.00 camera needs a <strong>one-time</strong> original partition backup and community public-key trust installation. If your camera was already unlocked previously (via <code>a7r5-rea</code> or <code>A7R5 Toolbox</code>), skip this chapter completely and go straight to modular building and SD flashing.</p>

<div class="shot-box med">
  <img src="{img_uri('trust.png')}" alt="Trust Setup" />
  <div class="shot-cap"><strong>Fig 8-1: Platform-Aware First-Time Trust &amp; Rescue Reference View</strong><span>Includes OS switcher, copyable commands &amp; safety checklist</span></div>
</div>

<h2>Platform-Specific One-Time Trust Setup</h2>
<div class="grid-2">
  <div class="card">
    <div class="card-title">macOS (ArakiW/a7r5-rea with Issue #4 Fix)</div>
    <ol style="font-size:7.9pt;margin:0;">
      <li>Install prerequisites: <code>brew install uv llvm lld e2fsprogs libusb</code>.</li>
      <li>Clone <code>ArakiW/a7r5-rea</code> and run <code>sh scripts/bootstrap.sh</code>.</li>
      <li>Restrict key permissions: <code>chmod 600 a7r5-dat-tool/keys/research-signing-private.pem</code>.</li>
      <li>Connect camera in <code>USB = Mass Storage (MSC)</code> directly to a Mac USB port and run:<br/><code>.venv/bin/python -B scripts/trust_update/update_trust.py --engine kit</code></li>
      <li><strong>Archive <code>.local/trust-update-*/cnflasha1.img</code> offline</strong> in at least two safe locations.</li>
    </ol>
  </div>
  <div class="card">
    <div class="card-title">Windows 10 / 11 x64</div>
    <ol style="font-size:7.9pt;margin:0;">
      <li>Confirm stock 4.00 firmware, battery ≥ 80%, vertical grip detached, direct motherboard USB port.</li>
      <li>Bind <code>WinUSB</code> drivers for normal mode (<code>054C:0E0A</code>) and service mode (<code>054C:0336</code>) using Zadig or the community driver helper.</li>
      <li>Capture and safely store your unique camera backup <code>cnflasha1.img</code> before any write.</li>
      <li>Install the community public key (<code>research-public.pem</code>, SHA-256 <code>7f65b296...858a</code>) and confirm full readback verification.</li>
      <li>Return to normal USB mode—every future update uses this Workbench's SD Flasher.</li>
    </ol>
  </div>
</div>

<h2>RP2040-Zero MODE5 Downgrade &amp; Unbrick</h2>
<div class="callout danger" style="margin-bottom:0;">
  <strong class="ctitle">When to Use MODE5</strong>
  Use MODE5 whenever downgrading from a higher custom version number (e.g., <code>4.80 → 4.40</code> or back to stock <code>4.00</code>), or recovering from an experimental boot issue. An inexpensive RP2040-Zero UART adapter (see <code>ArakiW/a7r5-rea/a7r5-fastboot</code>) boots Sony's maintenance MODE5, bypassing version checks to flash any valid <code>BODYDATA.DAT</code> from <strong>SLOT 1</strong>. <strong>Never copy an A7CR 2.01 DAT onto an A7R V SD card!</strong>
</div>
"""
    pages.append(page_wrap(10, total, rh_left, 'CH.08 Trust & MODE5 Rescue', 'CH.08 Rescue', p10, False, foot))

    # P.11 CH.09 CLI & PACKAGING
    p11 = f"""
{chap_banner('CH.09', 'CLI Automation, Parity Tests & Dual-OS Releases', 'Scriptable Modular Builds, Automated Test Suite & GitHub Actions CI')}
<p>Every Workbench capability is backed by clean, scriptable CLI entry points so power users and maintainers can automate builds, run regression checks, and ship native macOS &amp; Windows binaries.</p>

<h2>1. Scriptable Modular Firmware Builds (macOS / Linux / Windows)</h2>
<pre># 1. Inspect the canonical 19-module catalog, coupling graph &amp; 6 presets
python3 -B firmware/r5/features.py --dump-catalog

# 2. Export a preset profile (e.g., Ice-Cool Minimal — no A7CR donor needed!)
python3 -B firmware/r5/features.py --preset ice_cool_pure &gt; ice_cool.json

# 3. Compile, verify ext2, sign with RSA-2048 &amp; decrypt-verify in one command
python3 -B firmware/r5/build.py \\
  --inputs /path/to/inputs.json \\
  --features ice_cool.json \\
  --version 4.47 \\
  --stage all \\
  --output /path/to/build-ice-cool-out</pre>
<p style="font-size:8pt;color:#475569;">For profiles with <code>ai_auto_af</code> enabled, add <code>--a7cr-dat /path/to/A7CR_2.01.DAT --donor-cache /path/to/donor-cache</code> and set <code>A7R5_TOOLBOX_CORE</code>.</p>

<h2>2. Automated Parity &amp; Codec Test Suite (<code>npm run test:core</code>)</h2>
<div class="grid-2">
  <div class="card tint">
    <div class="card-title">JS ↔ Python Engine Parity</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li>Asserts 100% equality between Electron's <code>resolver.cjs</code> and <code>firmware/r5/features.py</code> across all 6 presets (enabled IDs, derived subsystems, thermal scores, and mutex counts).</li>
      <li>Verifies <code>core_base</code> lock enforcement and zero-worker stripping on empty selections.</li>
    </ul>
  </div>
  <div class="card tint">
    <div class="card-title">FN3 Binary &amp; Drive Scanner Checks</div>
    <ul style="font-size:7.9pt;margin:0;">
      <li>Round-trips 320-byte <code>FN3CFG.BIN</code> v3 including <code>0x649 LocalSend</code> and verifies IEEE CRC32.</li>
      <li>Confirms disabled modules are filtered out of <code>FN3CFG.BIN</code> and tests live removable-drive discovery.</li>
    </ul>
  </div>
</div>

<h2>3. Building macOS (.dmg / .app) &amp; Windows (.exe Installer / Portable)</h2>
<div class="grid-2">
  <div>
    <h3>Local Packaging Commands</h3>
    <pre># On macOS (builds arm64 + x64 .app / .dmg / .zip)
cd a7r5-studio-workbench
npm install
npm run pack:mac   # Unpacked .app bundle
npm run dist:mac   # Distributable .dmg + .zip

# On Windows 10/11 PowerShell (x64 Setup + Portable)
npm install
npm run dist:win   # NSIS Setup + Portable .exe</pre>
  </div>
  <div>
    <h3>GitHub Actions Dual-OS CI</h3>
    <pre># Included at .github/workflows/build-workbench.yml
# Push a workbench-v* tag or run manually in Actions:
git tag workbench-v4.47.0
git push origin workbench-v4.47.0

# Runs on macos-15 &amp; windows-latest runners:
# - a7r5-studio-workbench-mac (.dmg / .zip)
# - a7r5-studio-workbench-win (Setup / Portable)</pre>
  </div>
</div>

<div class="callout" style="margin-top:1.5mm;">
  <strong class="ctitle">macOS Unsigned Community Build Note</strong>
  If macOS Gatekeeper warns about an unidentified developer on another Mac, clear the quarantine attribute once with <code>xattr -cr "/Applications/A7R5 Studio Workbench.app"</code> and launch normally.
</div>
"""
    pages.append(page_wrap(11, total, rh_left, 'CH.09 CLI, Tests & Packaging', 'CH.09 CLI/CI', p11, False, foot))

    # P.12 CH.10 FAQ
    p12 = f"""
{chap_banner('CH.10', 'Troubleshooting Matrix & 10-Point FAQ', 'Common Pitfalls, Cross-Platform Solutions & Community Answers')}
<h2>Quick Troubleshooting Matrix</h2>
<table class="compact">
  <thead>
    <tr><th style="width:27%;">Symptom / Error</th><th style="width:29%;">Root Cause</th><th style="width:44%;">Verified Fix</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>Camera reports <strong>"Incorrect file version"</strong> or ignores update</td>
      <td>(1) macOS Finder left <code>._BODYDATA.DAT</code>; (2) card in Slot 2; (3) target version ≤ current camera version.</td>
      <td>Write via Workbench's <strong>Safe SD Flasher</strong> (strips <code>._*</code> + verifies SHA-256), insert into <strong>SLOT 1</strong>, and ensure version &gt; current body version.</td>
    </tr>
    <tr>
      <td>Build fails with <code>--a7cr-dat is required</code></td>
      <td><code>ai_auto_af</code> is checked without an A7CR 2.01 DAT path.</td>
      <td>Select your A7CR 2.01 DAT in the Builder, or uncheck <code>ai_auto_af</code> to switch to single-file R5 4.00 compilation.</td>
    </tr>
    <tr>
      <td>Windows reports missing <code>clang</code> or Python modules</td>
      <td>LLVM not installed or <code>clang.exe</code> not yet on PATH.</td>
      <td>Run <code>winget install LLVM.LLVM</code> and install the 5 pip packages, restart Workbench, and click <strong>Re-Check</strong>.</td>
    </tr>
    <tr>
      <td>Custom build skips <code>validation.lock.json</code></td>
      <td>Expected—lock hashes apply only to the full 19/19 release.</td>
      <td>Every custom build still enforces 100% reverse-patch audits, ext2 readback checks, and full plaintext decryption + RSA signature verification.</td>
    </tr>
    <tr>
      <td>A custom Fn tile does nothing after flashing a trimmed build</td>
      <td>Old <code>FN3CFG.BIN</code> still references a pruned module.</td>
      <td>Open <strong>3-Page Fn Studio</strong> → click <strong>Auto-Arrange for Enabled Modules</strong> → <strong>Write to SD</strong> → cold-boot camera.</td>
    </tr>
    <tr>
      <td>SD Flasher shows no camera drives</td>
      <td>Camera USB mode set to PC Remote / MTP instead of MSC.</td>
      <td>Set camera to <code>Setup → USB → USB Connection Mode → Mass Storage (MSC)</code>, or use an external SD card reader.</td>
    </tr>
  </tbody>
</table>

<h2>Top 10 Frequently Asked Questions</h2>
<div class="grid-2" style="font-size:7.8pt;line-height:1.42;">
  <div>
    <p><strong>Q1: Does pruning genuinely reduce camera heat and battery drain?</strong><br/>Yes. Disabled modules are excluded from the compiled binary: removing <code>custom_audio_4ch</code> strips 4 CP audio hooks and 250ms burst polling; removing compute modules eliminates the background worker thread and 85+ KB of code; removing <code>waveform_v2</code> drops 3 CP VSYNC/VDF hooks. The Ice-Cool build cuts injected AP code by 79.4%.</p>
    <p><strong>Q2: Can I keep my legacy 800-byte DCL2 DCAL.BIN after updating to R5 4.85?</strong><br/>No. R5 4.85 upgrades LCD calibration to 12-hook DCL3 v3 (ΔE₀₀ = 0.40) and strictly rejects legacy 800-byte DCL2 files. The SD Flasher flags old DCL2 cards and syncs the new 864-byte DCL3 v3 <code>DCAL.BIN</code> automatically.</p>
    <p><strong>Q3: How do I add back a feature I pruned earlier?</strong><br/>Check the module again in the Matrix, click <code>+0.01</code> on the version (e.g., <code>4.47 → 4.48</code>), rebuild, and flash via SD in under a minute—your camera settings and filters stay intact.</p>
    <p><strong>Q4: Why are 1/25600 s E-Shutter and RAW 12-bit locked together?</strong><br/>IMX451E's physical 4H floor is ~1/14575 s in 14-bit and ~1/27211 s in 12-bit. Atomic coupling guarantees zero accidental over-exposure in 14-bit mode.</p>
    <p><strong>Q5: Why aren't stock Sony 4.00 DAT files bundled?</strong><br/>For strict copyright compliance, only open-source patches and tooling are distributed; users supply their own legally obtained stock Sony update files locally.</p>
  </div>
  <div>
    <p><strong>Q6: Are Windows builds without e2fsck or openssl.exe equally verified?</strong><br/>Yes. Windows builds run a built-in pure-Python byte-exact ext2 inode readback check and dual-library RSA-2048 verification via Python's independent <code>cryptography</code> backend.</p>
    <p><strong>Q7: How do I move my signing identity to another computer?</strong><br/>Copy your <code>research-public.pem</code>, <code>research-signing-private.pem</code>, and unique <code>cnflasha1.img</code> backup offline; on macOS keep <code>chmod 600</code> on the private key.</p>
    <p><strong>Q8: Can I revert completely back to stock Sony 4.00?</strong><br/>Yes—boot MODE5 with an RP2040-Zero adapter to flash stock 4.00 <code>BODYDATA.DAT</code>, and optionally restore your original <code>cnflasha1.img</code> backup.</p>
    <p><strong>Q9: Does LocalSend require special camera drivers?</strong><br/>No. Connect camera Wi-Fi to your phone hotspot or home router and open the free LocalSend app; when switched OFF in-camera it uses 0 threads and 0 Wi-Fi power.</p>
    <p><strong>Q10: How do I report an issue with proper diagnostics?</strong><br/>Open the Workbench's SD Flasher log viewer, copy <code>R5SOUND.LOG</code> / <code>R5HDR.LOG</code> / <code>R5LSEND.LOG</code> / <code>R5AIRDROP.LOG</code>, and share them along with your enabled module list.</p>
  </div>
</div>

<div class="callout ok" style="margin-top:2.2mm;margin-bottom:0;">
  <strong class="ctitle">License &amp; Community Acknowledgements</strong>
  Released under <code>GPL-3.0-only</code>. Deep gratitude to Hearts-Ace, Liwenru88 (a7r5-rea), Aestate (A7R5-Toolbox), DaCongJiang, Erlla, ArcaneLantern, xcsilent, and every Sony α7R V photographer contributing real-world tests!
</div>
"""
    pages.append(page_wrap(12, total, rh_left, 'CH.10 Troubleshooting & FAQ', 'CH.10 FAQ', p12, True, foot))

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>A7R5 Studio Workbench Ver. 4.47 User Manual</title>
<style>{CSS}</style>
</head>
<body>
{''.join(pages)}
</body>
</html>
"""


def render_pdf(html_path: Path, pdf_path: Path):
    cmd = [
        CHROME,
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--allow-file-access-from-files',
        '--print-to-pdf-no-header',
        f'--print-to-pdf={pdf_path}',
        f'file://{html_path.resolve()}',
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not pdf_path.is_file():
        raise RuntimeError(f'Chrome PDF render failed: {res.stderr}')


def main():
    cat_data = json.loads(CAT_JSON.read_text(encoding='utf-8'))
    zh_html = HERE / 'A7R5_Studio_Workbench_Manual_ZH.html'
    en_html = HERE / 'A7R5_Studio_Workbench_Manual_EN.html'
    zh_pdf = HERE / 'A7R5_Studio_Workbench_Manual_ZH.pdf'
    en_pdf = HERE / 'A7R5_Studio_Workbench_Manual_EN.pdf'

    zh_html.write_text(build_zh(cat_data), encoding='utf-8')
    en_html.write_text(build_en(cat_data), encoding='utf-8')
    render_pdf(zh_html, zh_pdf)
    render_pdf(en_html, en_pdf)
    print(json.dumps({
        'passed': True,
        'zh_pdf': str(zh_pdf),
        'zh_bytes': zh_pdf.stat().st_size,
        'en_pdf': str(en_pdf),
        'en_bytes': en_pdf.stat().st_size,
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
