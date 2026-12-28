# MeowCursor 🐾

<p align="center">
  <strong>免费、开源、100% 本地离线运行的 Windows 贴纸风动态宠物指针应用</strong><br/>
  <em>Free, open-source, 100% offline animated sticker-style desktop pet cursor for Windows</em>
</p>

<p align="center">
  <img src="docs/preview-home.png" alt="MeowCursor Home" width="760" />
</p>

---

## ✨ 特性亮点 · Features

- **16 只原创模切贴纸风动物（5 大分类）** — 全部由 Canvas 2D 矢量程序化绘制，拥有平滑双环模切白边与暖色调光影：
  - **猫咪 Cats**：短毛黑猫、大橘猫、三花猫、暹罗猫
  - **狗狗 Dogs**：小柯基、柴犬、斑点狗
  - **蜘蛛 Spiders**：小跳蛛、毛绒蜘蛛
  - **小宠 Small pets**：小仓鼠、垂耳兔、小黄鸭
  - **野生 Wild**：小熊猫、小狐狸、小螃蟹、水豚卡皮（头顶橘子）
- **免费自定义宠物导入 / 导出**：直接拖入 `.catcursor` JSON 配置文件，或拖入任意 `.png` / `.webp` / `.gif` 图片，自动套上模切白边与全套互动动作。内置示例：[presets/matcha-cat.catcursor](presets/matcha-cat.catcursor)。
- **7 种实时桌面互动动作（支持逐项开关）**：
  - 🐾 **移动**：真实四足/多足步态跟随小跑（步频与实际移动距离绑定，无抖动不滑步）
  - 🖐️ **点击**：三段式蓄力伸爪拍打 + 漫画光效
  - 🧲 **拖拽**：横向伸展紧扒指针，随拖拽速度自然摆动
  - 🌀 **滚轮**：蜷缩成圆球随滚轮方向丝滑翻滚
  - 💫 **晃动**：快速甩动鼠标时四脚朝天翻肚皮、双眼转圈、头顶冒星星
  - 💤 **休息**：静置片刻自动蜷缩打盹冒 `Zzz`
  - 🔊 **音量键**：按下键盘音量加/减/静音键时弹性起跳互动
- **精确点击热点 & 隐私与安全**：
  - 支持 **猫爪印**、**小圆点**（自定义颜色与大小）和 **保留系统原指针** 三种模式。
  - **截屏 / 录屏 / 屏幕共享默认自动隐藏**（基于 Windows `WDA_EXCLUDEFROMCAPTURE`），可按需在设置中开启显示。
  - **100% 离线零采集**：无账号、无联网、无广告、不记录任何键盘打字输入（原生钩子仅检测多媒体音量键）。
  - **三重系统指针防丢失保护**：暂停、退出或进程异常终止时，独立看门狗进程都会立即调用 Windows `SPI_SETCURSORS` 还原原生鼠标；另附 `restore-cursor.bat` 应急恢复脚本。
- **深度外观定制 & 完整桌面体验**：主色预设 / 自定义取色器、眼圈颜色、柔和光影 / 扁平风格切换、白边开关与粗细调节、宠物缩放、本地 Web Audio 合成动物音效、多显示器混合 DPI 无缝跨屏、系统托盘驻留、开机自启动、自定义全局快捷键（默认 `Alt + Shift + C`）、**中文 / English** 一键切换。

---

## 🖼️ 预览 · Gallery

<p align="center">
  <img src="docs/preview-animals.png" alt="All 16 Built-in Animals" width="760" />
</p>

<p align="center">
  <img src="docs/preview-actions.png" alt="All 7 Interactive States" width="375" />
  <img src="docs/preview-settings.png" alt="Cursor & Settings Drawer" width="375" />
</p>

---

## 🚀 快速使用 · Quick Start

### 方式一：直接下载绿色免安装 `.exe`（推荐）
前往本仓库的 **[Releases](https://github.com/Lergo55/meow-cursor/releases/latest)** 页面，下载 `MeowCursor-2.0.0-Portable.exe`，双击即可直接运行，无需安装环境。

### 方式二：从源码运行 / 自行打包 `.exe`

环境要求：Windows 10 / 11，Node.js 18+（内置使用系统自带的 `.NET Framework csc.exe` 编译原生钩子，无需安装 Visual Studio）。

```bash
git clone https://github.com/Lergo55/meow-cursor.git
cd meow-cursor
npm install

# 1. 编译原生 Windows 钩子助手
npm run build:hook

# 2. 开发模式启动
npm start

# 3. 打包单文件绿色版 .exe（输出到 dist/MeowCursor-2.0.0-Portable.exe）
npm run build:exe
```

> 应急恢复系统原生鼠标：如遇极端情况鼠标指针异常，双击根目录的 `restore-cursor.bat` 即可瞬间恢复。

---

## 📄 开源协议 · License

本项目采用 **[MIT License](LICENSE)** 开源。所有代码、原生 Win32 钩子、程序化动物矢量渲染及合成音效均为原创实现。
