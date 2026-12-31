# A7R5 Studio Workbench (Cross-Platform macOS & Windows Firmware Studio)

[![English User Manual PDF](https://img.shields.io/badge/%F0%9F%93%98%20Workbench%20Manual-English%20PDF%20(12%20Pages)-1E293B?style=for-the-badge)](docs/manuals/A7R5_Studio_Workbench_Manual_EN.pdf)
[![简体中文使用说明书 PDF](https://img.shields.io/badge/%F0%9F%93%96%20%E4%B8%AD%E6%96%87%E8%AF%B4%E6%98%8E%E4%B9%A6-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87%20PDF%20(12%E9%A1%B5)-E85D04?style=for-the-badge)](docs/manuals/A7R5_Studio_Workbench_Manual_ZH.pdf)
[![Download Mac & Windows Release](https://img.shields.io/badge/%F0%9F%92%BE%20v4.47.2%20Release-macOS%20%26%20Windows%20FullKit-2563EB?style=for-the-badge)](https://github.com/ArakiW/a7r5-studio-workbench/releases/latest)
[![Firmware Source Repo](https://img.shields.io/badge/%F0%9F%93%B7%20Firmware%20Source-sony--a7r5--custom--firmware-7C3AED?style=for-the-badge)](https://github.com/ArakiW/sony-a7r5-custom-firmware)
[![AI Agent Manual](https://img.shields.io/badge/%F0%9F%A4%96%20AI%20Agent%20Manual%20%26%20Prompt-AI_AGENT_MANUAL-0D9488?style=for-the-badge)](docs/AI_AGENT_MANUAL.md)

[简体中文](README.md) | **English** | [📷 Firmware Repo & 20-Page Manuals (`sony-a7r5-custom-firmware`)](https://github.com/ArakiW/sony-a7r5-custom-firmware) | [🔐 Step 1 Trust Setup & Rescue (`a7r5-rea`)](https://github.com/ArakiW/a7r5-rea) | [🤖 AI Agent Manual](docs/AI_AGENT_MANUAL.md)

## Linked Ecosystem (In Recommended Order)
1. **🔐 [ArakiW/a7r5-rea](https://github.com/ArakiW/a7r5-rea)** — Mandatory one-time trust key install for pure stock `4.00` bodies (PR #1 merged: defaults to `libjit`), unique `cnflasha1.img` backup, and RP2040 MODE5 unbrick tools.
2. **🖥️ [ArakiW/a7r5-studio-workbench](https://github.com/ArakiW/a7r5-studio-workbench) (This Repo)** — Guided 5-step **macOS & Windows** desktop builder, thermal optimizer, zero-CLI stock 4.00 unpacker, hardened Slot 1 SD flasher, full 67-sound/30-filter asset sync, and 3-page Fn configurator.
3. **📷 [ArakiW/sony-a7r5-custom-firmware](https://github.com/ArakiW/sony-a7r5-custom-firmware)** — Full **Ver. `4.47`** firmware source (R5 `4.85` + `DCL3 v3` + 7 real-hardware-verified data-safety fixes + lock-free OSAL Inbound IPC deadlock fix) and 20-page bilingual PDF manuals.

## Prebuilt Downloads (macOS & Windows)
Grab the audited FullKit packages from [**Releases**](https://github.com/ArakiW/a7r5-studio-workbench/releases/latest) (zero `.pem` keys and zero Sony `BODYDATA.DAT` bundled):
- **macOS Apple Silicon (`arm64`)**: `A7R5-Studio-Workbench-4.47.2-macOS-arm64-FullKit.zip` — unzip, run `xattr -cr "A7R5 Studio Workbench.app"` once if Gatekeeper prompts, then launch.
- **Windows 10/11 (`x64`)**: `A7R5-Studio-Workbench-4.47.2-Windows-x64-FullKit.zip` — extract to an ASCII path (e.g. `D:\A7R5-Workbench\`) and launch `A7R5 Studio Workbench.exe`.

## Highlights (Ver. 4.47.2)
- **Step 1-First Safety Flow**: Puts first-time trust installation (mandatory for stock 4.00), unique `cnflasha1.img` backup (strongly recommended), and RP2040 MODE5 rescue upfront before any build/flash step.
- **Zero-CLI Onboarding**: Built-in official download links, one-click `pip` installer, one-click SHA-256-verified key fetch from `https://gamelab.phd/api/a7r5-keys`, and pure-Python stock Sony A7R V 4.00 `BODYDATA.DAT` unpacker (`electron/stock_prep.py`).
- **19-Module Showcase & Real Binary Pruning**: 6 presets, category filters, search, live thermal/power estimator, exact in-camera menu paths, and 100% self-contained A7CR 2.01 AI Auto AF (no external `A7R5-Toolbox`).
- **Hardened Dual-OS SD Flasher & Full Companion Pack**: Dynamic Slot 1 detection, macOS zero-AppleDouble unmount/remount cold-cache SHA-256 verification + multi-LUN `diskutil eject`, Windows `Write-VolumeCache`, 864 B `DCL3 v3` `DCAL.BIN` enforcement, 30/15 filter bundles, full 67-sound `.R5S` library (auto-capped to 60 camera slots), `LENSWB.BIN`, ARRI False Color LUT, and `FN3CFG.BIN` (`0x64a` shutter sound / `0x649` LocalSend).
