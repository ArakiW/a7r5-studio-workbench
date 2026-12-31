# A7R5 Studio Workbench（macOS & Windows 跨平台模块化固件裁剪与刷写台）

[![简体中文使用说明书 PDF](https://img.shields.io/badge/%F0%9F%93%96%20%E5%B7%A5%E4%BD%9C%E5%8F%B0%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E%E4%B9%A6-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87%20PDF%20(12%E9%A1%B5)-E85D04?style=for-the-badge)](docs/manuals/A7R5_Studio_Workbench_Manual_ZH.pdf)
[![English User Manual PDF](https://img.shields.io/badge/%F0%9F%93%98%20Workbench%20Manual-English%20PDF%20(12%20Pages)-1E293B?style=for-the-badge)](docs/manuals/A7R5_Studio_Workbench_Manual_EN.pdf)
[![Download Mac & Windows Release](https://img.shields.io/badge/%F0%9F%92%BE%20v4.47.3%20Release-macOS%20%26%20Windows%20%E5%85%A8%E9%87%8F%E5%8C%85-2563EB?style=for-the-badge)](https://github.com/ArakiW/a7r5-studio-workbench/releases/latest)
[![Firmware Source Repo](https://img.shields.io/badge/%F0%9F%93%B7%20%E9%85%8D%E5%A5%97%E5%9B%BA%E4%BB%B6%E6%BA%90%E7%A0%81%E5%BA%93-sony--a7r5--custom--firmware-7C3AED?style=for-the-badge)](https://github.com/ArakiW/sony-a7r5-custom-firmware)
[![AI Agent Manual](https://img.shields.io/badge/%F0%9F%A4%96%20AI%20%E4%B8%93%E7%94%A8%E6%89%8B%E5%86%8C%20%26%20%E5%90%AF%E5%8A%A8%E6%8C%87%E4%BB%A4-AI_AGENT_MANUAL-0D9488?style=for-the-badge)](docs/AI_AGENT_MANUAL.md)

**简体中文** | [English](README_EN.md) | [📷 固件源码与 20 页固件说明书 (`sony-a7r5-custom-firmware`)](https://github.com/ArakiW/sony-a7r5-custom-firmware) | [🔐 第 1 步首次信任与救砖 (`a7r5-rea`)](https://github.com/ArakiW/a7r5-rea) | [🤖 AI 专用手册](docs/AI_AGENT_MANUAL.md) | [🚀 AI 一键启动提示词](docs/AUTO_DEPLOY_PROMPT.md)

> [!TIP]
> ### 🔗 生态三仓库互链（按使用顺序）
> 1. **🔐 [ArakiW/a7r5-rea](https://github.com/ArakiW/a7r5-rea)** — 纯原厂 4.00 首次信任写入（已合 PR #1 默认 `libjit`）、`cnflasha1.img` 原机备份与 RP2040 MODE5 救砖；
> 2. **🖥️ [ArakiW/a7r5-studio-workbench](https://github.com/ArakiW/a7r5-studio-workbench)（本仓库）** — **macOS & Windows 傻瓜式桌面工作台**（5 步向导、19 模块裁剪控温、图形界面一键解包原厂 4.00、一键写卡与全量 67 音效同步）；
> 3. **📷 [ArakiW/sony-a7r5-custom-firmware](https://github.com/ArakiW/sony-a7r5-custom-firmware)** — **Ver. `4.47` 固件完整源码**（基线 R5 `4.85` + `DCL3 v3` + 真机验证 7 项数据安全与无锁 IPC 死锁根治）与 20 页完整固件说明书。

---

## 一、快速下载与运行（macOS & Windows 双端免配置）

前往 [**Releases 页面**](https://github.com/ArakiW/a7r5-studio-workbench/releases/latest) 直接下载对应平台的全量便携包（已内置 Ver. `4.47` 固件源码、864 B `DCL3 v3` `DCAL.BIN`、30/15 槽滤镜包、67 首完整 `.R5S` 音效库、`LENSWB.BIN`、ARRI 伪色 LUT、中英文 PDF 说明书与 AI 手册；严格 **0 个 `.pem` 私钥、0 个原厂 `BODYDATA.DAT`**）：

| 平台 | Release 压缩包 | 首次启动方法 |
|---|---|---|
| **🍎 macOS (Apple Silicon arm64)** | `A7R5-Studio-Workbench-4.47.3-macOS-arm64-FullKit.zip` | 解压后保持 `.app` 与同级目录在同一文件夹；若首次提示“无法验证开发者”，终端运行 `xattr -cr "A7R5 Studio Workbench.app"` 后双击打开 |
| **🪟 Windows 10 / 11 (x64)** | `A7R5-Studio-Workbench-4.47.3-Windows-x64-FullKit.zip` | 解压到全英文路径（如 `D:\A7R5-Workbench\`），双击 `A7R5 Studio Workbench.exe`（SmartScreen 提示点「更多信息 → 仍要运行」） |

---

## 二、傻瓜式 5 步工作流（开箱即用，全程图形界面）

软件启动默认进入 **「0. 新手向导与全景」**，按严格安全顺序走完 5 步：

1. **第 1 步 · 首次信任写入、原机备份与救砖认知**（置顶前置！）
   - 明确区分：**纯原厂 4.00 首次刷机为必做项（非可选）**，**原机 `cnflasha1.img` 离线备份与 RP2040 MODE5 救砖为强烈推荐**（一机一密唯一无痕还原底牌）；已刷过魔改的老机身可一键标记跳过。
2. **第 2 步 · 电脑环境与原厂底包一键体检补齐**（缺什么、去哪下、点哪里一屏看完）
   - 内置 Python / LLVM / 索尼官网官方下载入口；
   - 支持 **软件内一键 `pip install`**、**一键从 `https://gamelab.phd/api/a7r5-keys` 拉取并校验 3 份上游密钥（零内置）**；
   - 内置纯 Python 原厂解包器 [`electron/stock_prep.py`](electron/stock_prep.py)：选中索尼官方 A7R V `4.00 BODYDATA.DAT` **图形界面一键自动解包校验 9 项输入并生成 `inputs.json`**，彻底告别命令行！
3. **第 3 步 · 19 项固件全景展示与模块化控温裁剪**
   - 6 套一键预设（`冰凉极省电` 到 `Ver. 4.47 全功能旗舰版 19/19`）、分类筛选、关键词搜索、每项功能精确标注 **📍 机内菜单位置** 与 **核心参数**、实时热功耗仪表盘与耦合/互斥提示。
   - AI Auto 已 100% 自包含配方，**不再依赖外部 `A7R5-Toolbox`**；取消勾选 AI Auto 还可免 A7CR 2.01 供体单文件编译。
4. **第 4 步 · 自定义版本号编译与本地 RSA-2048 验签**
   - 支持任意 `4.01–9.99` 目标版本号（强制严格高于官方 `4.00`，默认 `4.47`，一键 `+0.01`），完整执行加密、签名与明文逐字节回读验签。
5. **第 5 步 · 跨平台安全刷卡、全量 67 音效同步与 3 页 Fn 配置**
   - **动态识别推荐 Slot 1**（防止 macOS 重连互换 `/Volumes/Untitled` 盘名误写卡槽 2）、自动检测新版 864 B `DCL3 v3` vs 旧版 800 B `DCL2` `DCAL.BIN`；
   - **冷缓存真回读 + 全盘弹出**：macOS 自动清除 `._BODYDATA.DAT` + 卸载重挂冷缓存回读 + 自动弹出全部索尼相机 LUN；Windows 自动调用 `Write-VolumeCache` + 全量 SHA-256 校验 + 安全弹出；
   - 一键同步 30/15 槽滤镜、**全量 67 首音效库（自动优选 60 首适配机内上限）**、864 B `DCAL.BIN`、`LENSWB.BIN`、ARRI 伪色 LUT 与模块化 `FN3CFG.BIN`（已对齐 `0x64a` 快门音与 `0x649` LocalSend），并内置相机日志直读器（`R5HDR.LOG` / `R5SOUND.LOG` / `R5LSEND.LOG` / `R5AIRDROP.LOG`）。

---

## 三、AI 助手集成 & 源码本地开发打包

- **给 AI 看的专用文档**：[`docs/AI_AGENT_MANUAL.md`](docs/AI_AGENT_MANUAL.md)（三仓库架构、安全红线、指纹表、macOS/Windows 踩坑规则）
- **一键复制 AI 启动指令**：[`docs/AUTO_DEPLOY_PROMPT.md`](docs/AUTO_DEPLOY_PROMPT.md)（支持 Antigravity / Claude Code / Cursor / Codex，中英双语）

```bash
npm install
npm run test:core    # 验证 6/6 JS↔Python 预设一致 + FN3 v3 + DCL3 v3 + 在线密钥验签 + 0 PEM 审计
npm run dev          # 本地启动桌面工作台
npm run dist:mac     # 构建 macOS (.dmg / .zip)
npm run dist:win     # 构建 Windows x64 (.exe 安装包 + 便携版)
```
