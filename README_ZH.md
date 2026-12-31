# MeowCursor 🐾

<p align="center">
  <strong><a href="README.md">English</a> · <a href="README_ZH.md">简体中文</a> · <a href="https://github.com/Lergo55/meow-cursor/releases/latest">下载 Releases</a> · <a href="https://github.com/Lergo55/meow-cursor/discussions">社区讨论 Discussions</a></strong>
</p>

<p align="center">
  <strong>免费、开源、100% 本地离线运行的跨平台 3D 软陶动态宠物指针应用（v2.3.1 · Windows / macOS / Linux）</strong><br/>
  <em>Free, open-source, 100% offline 3D polymer-clay animated desktop pet cursor for Windows, macOS &amp; Linux</em>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="MeowCursor 实机互动演示 GIF" width="780" />
</p>

<p align="center">
  <img src="docs/preview-home.png" alt="MeowCursor Studio 软陶工坊界面" width="780" />
</p>

---

## ✨ 特性亮点

- **自动识别系统语言（英文默认回退 + 中文自动适配）**：
  - 自动遵循系统语言环境（`LC_ALL` / `LC_MESSAGES` / `LANG` / `LANGUAGE` 与系统区域设置）：中文系统环境默认显示**简体中文**，非中文环境默认回退显示**英文**，随时可在左下角一键切换中/英界面。
- **全新三栏「软陶工坊」工作室界面（MeowCursor Studio）**：
  - 左侧 74px 导航轨（宠物 / 动作 / 指针 / 设置）+ 常驻 3D 陶瓷底座互动舞台 + 右侧宽敞工坊面板，切换任意页面均可实时预览宠物与专属道具反馈，彻底告别反复开关侧边抽屉。
- **22 只 3D 软陶小动物 × 54 套官方 3D 软陶配色（832 张高清精灵帧）**：
  - 每只动物内置 7 种核心姿态 + 8 帧连续生物步态跑动循环 + 1 张独立 3D 软陶专属道具，**全部 54 款官方配色**（奶牛猫、蓝猫、雪白猫、美短银、三色柯基、黑柴、白柴、北极狐、耳廓狐、棕色熊猫、白虎、薄荷蛙、雪鸮等）均为独立 3D 软陶精灵组，配合预烘焙模切贴纸缓存与脏矩形刷新（`0.018 ms/帧`），零撕裂、零穿帮、丝滑锁帧。
  - **猫咪**：短毛黑猫、大橘猫、三花猫、暹罗猫
  - **狗狗**：小柯基、柴犬、斑点狗
  - **蜘蛛**：小跳蛛、毛绒蜘蛛
  - **小宠**：小仓鼠、垂耳兔、小黄鸭、小刺猬
  - **野生**：小熊猫、小狐狸、小螃蟹、水豚卡皮（头顶橘子）、大熊猫、小老虎、小企鹅、小青蛙、猫头鹰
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

## 🖼️ 界面与宠物预览

<p align="center">
  <img src="docs/preview-animals.png" alt="22 只 3D 软陶小动物与专属道具" width="780" />
</p>

<p align="center">
  <img src="docs/preview-variants.png" alt="32 款官方 3D 软陶变体配色" width="780" />
</p>

<p align="center">
  <img src="docs/preview-actions.png" alt="动作与 22 套专属互动面板" width="385" />
  <img src="docs/preview-settings.png" alt="指针与显示设置面板" width="385" />
</p>

---

## 🚀 快速使用

### 方式一：直接下载对应系统安装包（推荐）
前往 **[Releases](https://github.com/Lergo55/meow-cursor/releases/latest)** 下载：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| **Windows (x64)** | `MeowCursor-2.3.1-Portable.exe` | 绿色单文件免安装，双击即用 |
| **macOS (Apple Silicon / Intel)** | `MeowCursor-2.3.1-macOS-arm64.dmg` / `x64.dmg` | 拖入 Applications 打开；未签名开源版首次打开可执行 `xattr -cr /Applications/MeowCursor.app` |
| **Linux (x86_64 / amd64)** | `MeowCursor-2.3.1-Linux-x86_64.AppImage` / `MeowCursor-2.3.1-Linux-amd64.deb` | `chmod +x *.AppImage && ./MeowCursor-*.AppImage` 或 `sudo apt install ./MeowCursor-*.deb` |

### 🛡️ 首次打开系统拦截放行指引（开源未签名版）

<p align="center">
  <img src="docs/install-guide.png" alt="Windows SmartScreen、macOS Gatekeeper 与 Linux AppImage 首次运行放行指引" width="780" />
</p>

- **Windows 10 / 11（SmartScreen 蓝框提示）**：点击 **「更多信息 (More info)」** → **「仍要运行 (Run anyway)」** 即可（绿色单文件免安装，无需管理员权限）。
- **macOS（未签名提示 & 辅助功能权限）**：将 `MeowCursor.app` 拖入「应用程序 (Applications)」后，如遇无法验证或提示已损坏，在终端运行一次 `xattr -cr /Applications/MeowCursor.app` 即可打开；随后在「系统设置 → 隐私与安全性 → 辅助功能」勾选 **MeowCursor** 解锁点击/滚轮互动与隐藏原指针。
- **Linux（AppImage 执行权限 & FUSE2）**：执行 `chmod +x MeowCursor-*.AppImage && ./MeowCursor-*.AppImage`；Ubuntu 22.04/24.04+ 如双击无反应可执行 `sudo apt install libfuse2t64`（或 `libfuse2`），或直接安装 `.deb` 包。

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

## 🗺️ 下一版路线图（v2.4 规划中）

- [ ] **应用内自动更新**：基于 GitHub Releases 一键检查与平滑升级
- [ ] **开源代码签名**：接入开源免费代码签名证书，消除系统首次打开拦截弹窗
- [ ] **社区宠物包市场**：内置 `.catcursor` 社区创意工坊，一键预览、下载与分享玩家自制萌宠
- [ ] **多宠物跟班队列**：支持召唤多只软陶小动物排成小队跟在指针后面一起跑
- [ ] **节日限定皮肤**：春节、圣诞、万圣节等限定小帽子、围巾与主题道具

欢迎前往 **[GitHub Discussions 社区讨论区](https://github.com/Lergo55/meow-cursor/discussions)** 分享你导入的自定义宠物包或许愿新动物！

---

## 📄 开源协议

本项目采用 **[MIT License](LICENSE)** 开源。
