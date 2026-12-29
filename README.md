# MeowCursor 🐾

<p align="center">
  <strong>免费、开源、100% 本地离线运行的 Windows 3D 软陶动态宠物指针应用（v2.2）</strong><br/>
  <em>Free, open-source, 100% offline 3D polymer-clay animated desktop pet cursor for Windows</em>
</p>

<p align="center">
  <img src="docs/preview-home.png" alt="MeowCursor v2.2 Studio Home" width="760" />
</p>

---

## ✨ 特性亮点 · Features

- **16 只 3D 软陶小动物（5 大分类 · 双风格一键切换）**：
  - **3D 软陶实拍模式（默认）**：内置 256 张高清 3D 软陶精灵帧（每只动物 7 种核心姿态 + 8 帧连续生物步态跑动循环 + 1 张实拍 3D 专属道具），配合预烘焙模切贴纸缓存与脏矩形刷新（`0.018 ms/帧`），零撕裂、零穿帮、丝滑锁帧。
  - **自由换色模型模式**：60fps 实时双节骨骼软陶渲染，支持主色预设、自由取色与眼圈自定义配色，同样完整支持全部 16 套专属动作。
  - **猫咪 Cats**：短毛黑猫、大橘猫、三花猫、暹罗猫
  - **狗狗 Dogs**：小柯基、柴犬、斑点狗
  - **蜘蛛 Spiders**：小跳蛛、毛绒蜘蛛
  - **小宠 Small pets**：小仓鼠、垂耳兔、小黄鸭
  - **野生 Wild**：小熊猫、小狐狸、小螃蟹、水豚卡皮（头顶橘子）
- **16 款一宠一物实拍 3D 软陶专属道具指针**：
  - 每只动物拥有独立 3D 软陶无圆框模切道具与专属动态物理：**月亮铃铛**（黑猫）、**小鱼干**（大橘）、**招财金币**（三花）、**蓝宝石**（暹罗）、**爱心面包**（柯基）、**红围巾**（柴犬）、**小骨头**（斑点狗）、**放大镜**（跳蛛）、**粉毛线球**（毛绒蜘蛛）、**葵花籽**（仓鼠）、**胡萝卜**（垂耳兔）、**游泳圈**（小黄鸭）、**竹子**（小熊猫）、**红枫叶**（小狐狸）、**大珍珠**（螃蟹）、**温泉毛巾**（水豚）。
  - 点击或闲置互动触发对应专属特效与 Web Audio 音效；毛线/蛛丝牵引线仅在按住拖拽或点击瞬间优雅闪现。同时保留 **猫爪印**、**小圆点** 与 **系统原指针** 模式。
- **16 套动物习性专属光标互动（支持总开关 + 逐只独立开关）**：
  - 每只动物按真实习性响应光标（静止靠近、快速划过、闲置主动触发，且**点击宠物本体即可立刻触发**）：黑猫扑光标、橘猫翻滚抱扑、三花伸爪勾拍、暹罗蹭铃铛、柯基扭屁股拱、柴犬飞机耳扑、斑点狗追咬摇尾、跳蛛吊丝跳扑、毛绒蛛织网拉光标、仓鼠塞颊囊、垂耳兔蹬腿后跳、小黄鸭啄水花、小熊猫举爪投降扑、狐狸扑雪式扎扑、螃蟹钳夹、水豚蹭光标泡澡。
- **9 种完整桌面互动状态（3×3 实时预览弹窗）**：
  - 🐾 **移动** · 🖐️ **点击** · 🧲 **拖拽**（拎颈二阶阻尼摆荡）· 🌀 **滚轮** · 💫 **晃动** · 💤 **休息** · 🔊 **音量键** · 🎾 **玩道具** · ✨ **专属互动**
- **原生 Win32 置顶防遮挡 & 隐私安全**：
  - 原生 Win32 钩子实时维护层级，在 **Windows 任务栏、开始菜单与右键菜单** 上方均可正常显示不遮挡。
  - **截屏 / 录屏 / 屏幕共享默认自动隐藏**（基于 Windows `WDA_EXCLUDEFROMCAPTURE`），可按需在设置中开启显示。
  - **100% 离线零采集**：无账号、无联网、无广告、不记录任何键盘打字输入（原生钩子仅检测多媒体音量键）。
  - **三重系统指针防丢失保护**：暂停、退出或进程异常终止时，独立看门狗进程都会立即调用 Windows `SPI_SETCURSORS` 还原原生鼠标；另附 `restore-cursor.bat` 应急恢复脚本。
- **免费自定义宠物导入 / 导出 & 工作室体验**：支持拖入 `.catcursor` 或 `.png`/`.webp`/`.gif` 图片、左侧快捷切换 5 只常用宠物、多显示器混合 DPI 无缝跨屏、系统托盘驻留、开机自启动、自定义全局快捷键（默认 `Alt + Shift + C`）、**中文 / English** 一键切换。

---

## 🖼️ 预览 · Gallery

<p align="center">
  <img src="docs/preview-animals.png" alt="All 16 Built-in 3D Clay Animals & Exclusive Props" width="760" />
</p>

<p align="center">
  <img src="docs/preview-actions.png" alt="All 9 Interactive States" width="375" />
  <img src="docs/preview-settings.png" alt="Animal & Style Customization Drawer" width="375" />
</p>

---

## 🚀 快速使用 · Quick Start

### 方式一：直接下载绿色免安装 `.exe`（推荐）
前往本仓库的 **[Releases](https://github.com/Lergo55/meow-cursor/releases/latest)** 页面，下载 `MeowCursor-2.2.0-Portable.exe`，双击即可直接运行，无需安装环境。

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

# 3. 打包单文件绿色版 .exe（输出到 dist/MeowCursor-2.2.0-Portable.exe）
npm run build:exe
```

> 应急恢复系统原生鼠标：如遇极端情况鼠标指针异常，双击根目录的 `restore-cursor.bat` 即可瞬间恢复。

---

## 📄 开源协议 · License

本项目采用 **[MIT License](LICENSE)** 开源。
