# MeowCursor 🐾

<p align="center">
  <strong><a href="README.md">简体中文</a> · <a href="README_EN.md">English</a></strong>
</p>

<p align="center">
  <strong>免费、开源、100% 本地离线运行的跨平台 3D 软陶动态宠物指针应用（v2.3 · Windows / macOS / Linux）</strong><br/>
  <em>Free, open-source, 100% offline 3D polymer-clay animated desktop pet cursor for Windows, macOS &amp; Linux</em>
</p>

<p align="center">
  <img src="docs/preview-home.png" alt="MeowCursor v2.3 Studio Atelier" width="780" />
</p>

---

## ✨ 特性亮点 · Highlights

- **全新三栏「软陶工坊」工作室界面（MeowCursor Studio）**：
  - 左侧 74px 导航轨（宠物 / 动作 / 指针 / 设置）+ 常驻 3D 陶瓷底座互动舞台 + 右侧宽敞工坊面板，切换任意页面均可实时预览宠物与专属道具反馈，彻底告别反复开关侧边抽屉。
- **22 只 3D 软陶小动物 × 54 套官方 3D 软陶配色（832 张高清精灵帧）**：
  - 每只动物内置 7 种核心姿态 + 8 帧连续生物步态跑动循环 + 1 张独立 3D 软陶专属道具，**全部 54 款官方配色**（奶牛猫、蓝猫、雪白猫、美短银、三色柯基、黑柴、白柴、北极狐、耳廓狐、棕色熊猫、白虎、薄荷蛙、雪鸮等）均为独立 3D 软陶精灵组，配合预烘焙模切贴纸缓存与脏矩形刷新（`0.018 ms/帧`），零撕裂、零穿帮、丝滑锁帧。
  - **猫咪 Cats**：短毛黑猫、大橘猫、三花猫、暹罗猫
  - **狗狗 Dogs**：小柯基、柴犬、斑点狗
  - **蜘蛛 Spiders**：小跳蛛、毛绒蜘蛛
  - **小宠 Small pets**：小仓鼠、垂耳兔、小黄鸭、小刺猬
  - **野生 Wild**：小熊猫、小狐狸、小螃蟹、水豚卡皮（头顶橘子）、大熊猫、小老虎、小企鹅、小青蛙、猫头鹰
- **22 款一宠一物实拍 3D 软陶专属道具指针**：
  - **月亮铃铛**（黑猫）、**小鱼干**（大橘）、**招财金币**（三花）、**蓝宝石**（暹罗）、**爱心面包**（柯基）、**红围巾**（柴犬）、**小骨头**（斑点狗）、**放大镜**（跳蛛）、**粉毛线球**（毛绒蜘蛛）、**葵花籽**（仓鼠）、**胡萝卜**（垂耳兔）、**游泳圈**（小黄鸭）、**小苹果**（小刺猬）、**嫩竹叶**（小熊猫）、**红枫叶**（小狐狸）、**大珍珠**（螃蟹）、**温泉毛巾**（水豚）、**竹笋**（大熊猫）、**小肉排**（小老虎）、**小雪球**（小企鹅）、**荷叶**（小青蛙）、**小星星**（猫头鹰）。
  - 点击或闲置互动触发对应专属粒子特效与 Web Audio 音效；同时保留 **猫爪印**、**小圆点** 与 **系统原指针** 模式。
- **22 套动物习性专属光标互动（总开关 + 逐只独立开关）**：
  - 按真实习性响应光标（静止靠近、快速划过、闲置主动触发，且**点击宠物本体即可立刻触发**）：黑猫扑光标、橘猫翻滚抱扑、三花伸爪勾拍、暹罗蹭铃铛、柯基扭屁股拱、柴犬飞机耳扑、斑点狗追咬摇尾、跳蛛吊丝跳扑、毛绒蛛织网拉光标、仓鼠塞颊囊、垂耳兔蹬腿后跳、小黄鸭啄水花、小刺猬蜷刺球滚、小熊猫举爪投降扑、狐狸扑雪式扎扑、螃蟹钳夹、水豚蹭光标泡澡、大熊猫抱竹笋打滚、小老虎虎扑光标、小企鹅肚皮滑行、小青蛙舌头粘光标、猫头鹰歪头盯光标。
- **9 种完整桌面互动状态**：🐾 移动 · 🖐️ 点击 · 🧲 拖拽（拎颈摆荡）· 🌀 滚轮 · 💫 晃动 · 💤 休息 · 🔊 音量键 · 🎾 玩道具 · ✨ 专属互动。
- **Windows · macOS · Linux 全平台支持 & 隐私零采集**：
  - **Windows 10 / 11**：原生 Win32 低级钩子（`win-hook.exe`），完整覆盖屏幕底边并在 **任务栏、开始菜单与右键菜单** 上方置顶不遮挡；独立看门狗进程确保系统指针永不丢失。
  - **macOS 11+（Apple Silicon & Intel）**：原生 Objective-C 通用二进制助手（`mac-hook`），支持全屏应用与多桌面（Spaces）悬浮显示、Retina `@2x` 菜单栏图标与自动隐藏 Dock；未授权辅助功能时平滑降级到 60Hz 光标跟随。
  - **Linux（X11 / XWayland + Wayland 降级）**：原生 C 助手（`linux-hook`，`XInput2` + `XFixes`），支持 XDG 开机自启；纯 Wayland 会话自动平滑降级到 60Hz 跟随。
  - **截屏 / 录屏 / 屏幕共享默认自动隐藏**，**100% 离线零采集**（无账号、无联网、无广告、不记录打字输入）。

---

## 🖼️ 预览 · Gallery

<p align="center">
  <img src="docs/preview-animals.png" alt="All 22 Built-in 3D Clay Animals & Exclusive Props" width="780" />
</p>

<p align="center">
  <img src="docs/preview-variants.png" alt="All 32 Extra Official 3D Clay Color Variants" width="780" />
</p>

<p align="center">
  <img src="docs/preview-actions.png" alt="Actions & 22 Signature Interactions View" width="385" />
  <img src="docs/preview-settings.png" alt="Cursor & Display Settings View" width="385" />
</p>

---

## 🚀 快速使用 · Quick Start

### 方式一：直接下载对应系统安装包（推荐）
前往 **[Releases](https://github.com/Lergo55/meow-cursor/releases/latest)** 下载：

| 平台 Platform | 文件 File | 说明 Notes |
| --- | --- | --- |
| **Windows (x64)** | `MeowCursor-2.3.0-Portable.exe` | 绿色单文件免安装，双击即用 / Portable single-file EXE |
| **macOS (Apple Silicon / Intel)** | `MeowCursor-2.3.0-macOS-arm64.dmg` / `x64.dmg` | 拖入 Applications 打开；未签名开源版首次打开可执行 `xattr -cr /Applications/MeowCursor.app` |
| **Linux (x64)** | `MeowCursor-2.3.0-Linux-x64.AppImage` / `.deb` | `chmod +x *.AppImage && ./MeowCursor-*.AppImage` 或 `sudo apt install ./MeowCursor-*.deb` |

> **macOS 提示**：启用点击/滚轮互动与隐藏系统原指针需在「系统设置 → 隐私与安全性 → 辅助功能」勾选 **MeowCursor**。
>
> **Linux 提示**：X11 / XWayland 环境支持完整点击、滚轮、音量键与隐藏原指针；纯 Wayland 会话自动切换为 60Hz 光标跟随。

### 方式二：从源码运行 / 自行打包

环境要求：Node.js 18+（Windows 自带 `csc.exe`；macOS 需 `xcode-select --install`；Linux 需 `sudo apt install -y build-essential libx11-dev libxi-dev libxfixes-dev`）。

```bash
git clone https://github.com/Lergo55/meow-cursor.git
cd meow-cursor
npm install

# 1. 自动编译当前系统的原生钩子助手（win-hook.exe / mac-hook / linux-hook）
npm run build:hook

# 2. 开发模式启动
npm start

# 3. 按当前系统打包安装包（输出到 dist/）
npm run build:win     # Windows Portable EXE
npm run build:mac     # macOS arm64 + x64 DMG & ZIP
npm run build:linux   # Linux x64 AppImage & DEB
```

> 应急恢复系统原生鼠标：Windows 如遇极端情况指针异常，双击根目录 `restore-cursor.bat` 即可瞬间恢复；macOS / Linux 退出应用自动恢复。

---

## 🌍 English Summary

Looking for the full English documentation? Read **[README_EN.md](README_EN.md)**!

**MeowCursor** is a free, MIT-licensed, 100% offline desktop pet cursor companion for **Windows, macOS, and Linux**:
- **22 studio 3D polymer-clay animals × 54 official 3D clay color looks** (`832` pre-baked sprites, `0.018 ms/frame` dirty-rect rendering)
- **22 bespoke die-cut 3D clay cursor props** + **22 signature cursor interactions** (pounce, roll & hug, hook swat, butt wiggle, snow dive, bamboo roll, belly slide, tongue snap & more)
- **Redesigned 3-column MeowCursor Studio UI** with a persistent live 3D ceramic pedestal stage, zero-scroll color preset bar, drag-and-drop custom pet import/export, `Alt + Shift + C` instant toggle, and automatic screenshot/screen-share hiding
- Download ready-to-run builds for **Windows (`.exe`)**, **macOS (`arm64` / `x64` `.dmg` & `.zip`)**, and **Linux (`.AppImage` & `.deb`)** on **[GitHub Releases](https://github.com/Lergo55/meow-cursor/releases/latest)**.

---

## 📄 开源协议 · License

本项目采用 **[MIT License](LICENSE)** 开源。
