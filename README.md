# MeowCursor 🐾

> Apple 芯片 Mac 用户请参阅 [macOS 构建和使用说明](MAC.md)。

<p align="center">
  <strong>免费、开源、100% 本地离线运行的 Windows 3D 软陶动态宠物指针应用（v2.1）</strong><br/>
  <em>Free, open-source, 100% offline 3D polymer-clay animated desktop pet cursor for Windows</em>
</p>

<p align="center">
  <img src="docs/preview-home.png" alt="MeowCursor v2.1 Studio Home" width="760" />
</p>

---

## ✨ 特性亮点 · Features

- **16 只 3D 软陶小动物（5 大分类 · 双风格一键切换）**：
  - **3D 软陶实拍模式（默认）**：内置 240 张高清 3D 软陶精灵帧（每只动物 7 种核心姿态 + 8 帧连续生物步态跑动循环），配合预烘焙模切贴纸缓存与脏矩形刷新，零撕裂、零穿帮、丝滑锁帧。
  - **自由换色模型模式**：60fps 实时双节骨骼软陶渲染，支持主色预设、自由取色与眼圈自定义配色。
  - **猫咪 Cats**：短毛黑猫、大橘猫、三花猫、暹罗猫
  - **狗狗 Dogs**：小柯基、柴犬、斑点狗
  - **蜘蛛 Spiders**：小跳蛛、毛绒蜘蛛
  - **小宠 Small pets**：小仓鼠、垂耳兔、小黄鸭
  - **野生 Wild**：小熊猫、小狐狸、小螃蟹、水豚卡皮（头顶橘子）
- **13 款专属 3D 软陶互动道具指针**：
  - 每只动物匹配专属无圆框轮廓道具（毛线球、小鱼干、金铃铛、小骨头、小飞虫、小蛛网、葵花籽、胡萝卜、小水滴、嫩竹叶、红浆果、粉贝壳、小橘子），点击或闲置时会扑玩触发音符、水花、爱心与星光特效，毛线/蛛丝牵引线仅在按住拖拽或点击瞬间优雅闪现。
  - 同时也支持 **猫爪印**、**小圆点** 与 **保留系统原指针** 模式。
- **8 种丝滑桌面互动动作（支持逐项开关）**：
  - 🐾 **移动**：临界阻尼无顿挫跟随 + 速度耦合 8 帧奔跑/跳跃/爬行循环
  - 🖐️ **点击**：三段式蓄力伸爪拍打 + 专属道具弹跳互动
  - 🧲 **拖拽**：拎颈悬空二阶阻尼摆荡，松手落地弹性回弹
  - 🌀 **滚轮**：蜷缩成软陶圆球随滚轮方向丝滑翻滚
  - 💫 **晃动**：快速甩动鼠标时翻肚皮、双眼转圈、头顶冒星星
  - 💤 **休息**：静置片刻自动趴下打盹冒 `Zzz`
  - 🔊 **音量键**：按下键盘音量加/减/静音键时三段式弹跳互动
  - 🎾 **玩道具**：闲置片刻自动轻推、拨弄专属指针道具
- **原生 Win32 置顶防遮挡 & 隐私安全**：
  - 原生 Win32 钩子实时维护层级，在 **Windows 任务栏、开始菜单与右键菜单** 上方均可正常显示不遮挡。
  - **截屏 / 录屏 / 屏幕共享默认自动隐藏**（基于 Windows `WDA_EXCLUDEFROMCAPTURE`），可按需在设置中开启显示。
  - **100% 离线零采集**：无账号、无联网、无广告、不记录任何键盘打字输入（原生钩子仅检测多媒体音量键）。
  - **三重系统指针防丢失保护**：暂停、退出或进程异常终止时，独立看门狗进程都会立即调用 Windows `SPI_SETCURSORS` 还原原生鼠标；另附 `restore-cursor.bat` 应急恢复脚本。
- **免费自定义宠物导入 / 导出 & 工作室体验**：支持拖入 `.catcursor` 或 `.png`/`.webp`/`.gif` 图片、左侧快捷切换 5 只常用宠物、本地 Web Audio 合成动物/道具音效、多显示器混合 DPI 无缝跨屏、系统托盘驻留、开机自启动、自定义全局快捷键（默认 `Alt + Shift + C`）、**中文 / English** 一键切换。

---

## 🖼️ 预览 · Gallery

<p align="center">
  <img src="docs/preview-animals.png" alt="All 16 Built-in 3D Clay Animals" width="760" />
</p>

<p align="center">
  <img src="docs/preview-actions.png" alt="All 8 Interactive States" width="375" />
  <img src="docs/preview-settings.png" alt="Animal & Cursor Customization Drawer" width="375" />
</p>

---

## 🚀 快速使用 · Quick Start

### 方式一：直接下载绿色免安装 `.exe`（推荐）
前往本仓库的 **[Releases](https://github.com/Lergo55/meow-cursor/releases/latest)** 页面，下载 `MeowCursor-2.1.0-Portable.exe`，双击即可直接运行，无需安装环境。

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

# 3. 打包单文件绿色版 .exe（输出到 dist/MeowCursor-2.1.0-Portable.exe）
npm run build:exe
```

> 应急恢复系统原生鼠标：如遇极端情况鼠标指针异常，双击根目录的 `restore-cursor.bat` 即可瞬间恢复。

---

## 📄 开源协议 · License

本项目采用 **[MIT License](LICENSE)** 开源。
