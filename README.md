# MeowCursor 🐾

<p align="center">
  <strong><a href="README.md">English</a> · <a href="README_ZH.md">简体中文</a> · <a href="https://github.com/Lergo55/meow-cursor/releases/latest">Releases</a> · <a href="https://github.com/Lergo55/meow-cursor/discussions">Discussions</a></strong>
</p>

<p align="center">
  <strong>Free, open-source, 100% offline 3D polymer-clay animated desktop pet cursor for Windows, macOS &amp; Linux (v2.4.0)</strong>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="MeowCursor Live Demo — 3D Polymer-Clay Desktop Pet Cursor" width="780" />
</p>

<p align="center">
  <img src="docs/preview-home-en.png" alt="MeowCursor Studio — 3D Polymer-Clay Desktop Pet Cursor" width="780" />
</p>

---

## ✨ Features

- **66 3D Clay Festival Outfits &amp; 66 Matching Holiday Props (`v2.4` New)**:
  - Every one of the 22 animals now includes full 16-frame sculpted 3D polymer-clay costumes + matching 3D clay cursor props for **🧧 Spring Festival** (lion-dance hats, Tang suits &amp; red lanterns/gold ingots), **🎄 Christmas** (Santa hats, knit sweaters &amp; gift boxes), and **🎃 Halloween** (pumpkin hats, wizard capes &amp; glowing jack-o'-lanterns) — triggered automatically by calendar date or worn anytime in one click (`120` total 3D clay looks · `1,888` sprites!).
- **Multi-Pet Follower Parade (`v2.4` New)**:
  - Summon **1 to 5 extra clay companions** (pick any species per slot!) to queue up and trot behind your main pet along an arc-length breadcrumb trail with centrifugal corner sway, anti-overlap physics, staggered `Zzz` naps, and synchronized festival outfits.
- **Community Pet Pack Market &amp; Privacy-First Update Checker (`v2.4` New)**:
  - Browse, search, and one-click install `.catcursor` pet packs in the new **Market** tab (supports bundled packs and custom `https://` community index feeds), plus check for new GitHub Releases in **System** settings (**100% offline / zero network calls by default** unless requested).
- **Automatic System Language Detection (English Default + Chinese)**:
  - Automatically follows your OS locale (`LC_ALL`, `LC_MESSAGES`, `LANG`, `LANGUAGE`, and system locale): **defaults to English** worldwide and displays **Chinese** automatically on `zh_*` systems — with an instant one-click language toggle in the sidebar and System settings.
- **Redesigned 3-Column Studio UI (MeowCursor Studio)**:
  - Sleek left navigation rail (*Pets / Actions / Cursor / System*), a **persistent live 3D ceramic pedestal stage** so every click previews immediately, and a spacious right-hand atelier panel with a zero-scroll official color preset bar.
- **22 Studio 3D Polymer-Clay Animals × 54 Official 3D Clay Looks (`832` Sprites)**:
  - Every animal ships with 7 core poses + an 8-frame biological running gait + 1 isolated 3D clay cursor prop, plus **32 extra full 3D clay color variant sets** (Tuxedo Cat, Russian Blue, Snow Cat, Silver Tabby, Tricolor Corgi, Black & Tan / Cream Shiba, Arctic & Fennec Fox, Brown Panda, White Tiger, Ocean & Gold Crab, Mint Frog, Snowy Owl, and more).
  - Pre-baked die-cut vinyl sticker caching and dirty-rectangle canvas compositing (`~0.018 ms/frame`) keep motion silky-smooth at 60–144Hz with minimal CPU usage.
  - **Cats**: Shorthair, Orange Tabby, Calico, Siamese
  - **Dogs**: Corgi, Shiba Inu, Dalmatian
  - **Spiders**: Jumping Spider, Fuzzy Spider
  - **Small pets**: Hamster, Bunny, Duckling, Hedgehog
  - **Wild**: Red Panda, Fox, Crab, Capybara, Giant Panda, Tiger Cub, Penguin, Frog, Owl
- **22 Bespoke Die-Cut 3D Clay Cursor Props**:
  - Every animal pairs with its own silhouette-matched 3D clay charm and tailored physics/VFX/audio: Moon Bell, Fish Treat, Gold Coin, Sapphire, Heart Bread, Red Scarf, Dog Bone, Magnifier, Yarn Ball, Sunflower Seed, Carrot, Swim Ring, Apple, Bamboo Leaf, Maple Leaf, Pearl, Onsen Towel, Bamboo Shoot, Meat, Snowball, Lotus Leaf, and Star.
  - Also supports **Paw Print**, **Minimal Dot**, and **Keep System Pointer** modes.
- **22 Signature Per-Pet Cursor Interactions (Master + Individual Toggles)**:
  - Each species reacts to your cursor in character (when resting nearby, sweeping past quickly, proactively while idle, or **instantly when clicking the pet's body**): Cursor Pounce, Roll & Hug, Hook Swat, Bell Nuzzle, Butt Wiggle, Airplane-Ear Pounce, Chase & Nip, Jump Pounce, Web Pull, Cheek Stuffing, Kick & Hop Back, Peck, Stand & Wave, Snow Pounce, Claw Snap, Soak & Nuzzle, Curl & Roll, Bamboo Roll, Tiger Pounce, Belly Slide, Tongue Snap, and Head Tilt Stare.
- **9 Interactive Desktop States**:
  - 🐾 **Move** · 🖐️ **Click** · 🧲 **Drag** (scruff dangle with spring swing) · 🌀 **Scroll** (curls into a rolling clay ball) · 💫 **Shake** (belly-up dizzy stars) · 💤 **Rest** (naps with `Zzz`) · 🔊 **Volume Keys** · 🎾 **Toy Play** · ✨ **Signature Move**.
- **True Cross-Platform Architecture (Windows · macOS · Linux)**:
  - **Linux (AppImage & DEB — X11 / XWayland + Wayland fallback)**: Native C helper (`linux-hook`, `XInput2` + `XFixesHideCursor` with automatic cursor restoration on exit), XDG autostart (`~/.config/autostart/meowcursor.desktop`), and automatic 60Hz cursor-following fallback on pure Wayland.
  - **Windows 10 / 11**: Native Win32 low-level hook (`win-hook.exe`) with full-monitor bounds & active `Shell_TrayWnd` Z-order protection so pets stay cleanly visible **above the Windows Taskbar, Start Menu, and right-click context menus**; watchdog guarantees instant OS cursor restoration on exit or crash.
  - **macOS 11+ (Apple Silicon & Intel)**: Native universal Objective-C helper (`mac-hook`, `CGEventTap` + `CGDisplayHideCursor`), floating cleanly over full-screen apps & Spaces with a Retina `@2x` menu bar icon and auto-hiding Dock icon; smoothly falls back to 60Hz cursor tracking if Accessibility hasn't been granted yet.
- **Privacy-First & 100% Offline**:
  - **Hidden in screenshots, screen recordings, and screen shares by default** (`WDA_EXCLUDEFROMCAPTURE` on Windows / `NSWindowSharingNone` on macOS — toggleable in Cursor settings).
  - Zero telemetry, zero network calls, zero ads, and never logs typed keys (only detects media volume keys).
- **Custom Pets & Studio Extras**: Drag-and-drop `.catcursor`, `.png`, `.webp`, or `.gif` custom pets, synthesized offline Web Audio animal voices, multi-monitor mixed-DPI support, and global hotkey (`Alt + Shift + C`).

---

## 🖼️ Gallery

<p align="center">
  <img src="docs/preview-animals.png" alt="All 22 Built-in 3D Clay Animals & Exclusive Props" width="780" />
</p>

<p align="center">
  <img src="docs/preview-variants.png" alt="All 32 Extra Official 3D Clay Color Variants" width="780" />
</p>

<p align="center">
  <img src="docs/preview-festival.png" alt="66 3D Clay Festival Outfits & Matching Holiday Props" width="780" />
</p>

<p align="center">
  <img src="docs/preview-market-en.png" alt="Community Pet Pack Market View" width="385" />
  <img src="docs/preview-system-en.png" alt="Multi-Pet Follower Parade & System Settings View" width="385" />
</p>

<p align="center">
  <img src="docs/preview-actions-en.png" alt="Actions & 22 Signature Interactions View" width="385" />
  <img src="docs/preview-settings-en.png" alt="Cursor & Display Settings View" width="385" />
</p>

---

## 🚀 Quick Start

### Option 1: Download Prebuilt Releases (Recommended)
Grab the latest package for your OS from **[GitHub Releases](https://github.com/Lergo55/meow-cursor/releases/latest)**:

| Platform | Package | How to Run |
| --- | --- | --- |
| **Linux (x86_64 / amd64)** | `MeowCursor-2.4.0-Linux-x86_64.AppImage` / `MeowCursor-2.4.0-Linux-amd64.deb` | `chmod +x MeowCursor-*.AppImage && ./MeowCursor-*.AppImage` or `sudo apt install ./MeowCursor-*.deb` |
| **Windows (x64)** | `MeowCursor-2.4.0-Portable.exe` | Double-click directly — portable single-file executable, no install needed |
| **macOS (Apple Silicon / Intel)** | `MeowCursor-2.4.0-macOS-arm64.dmg` / `x64.dmg` | Drag to **Applications**. For unsigned open-source builds, run `xattr -cr /Applications/MeowCursor.app` if Gatekeeper warns |

### 🛡️ First-Time Launch Guide (Unsigned Open-Source Builds)

<p align="center">
  <img src="docs/install-guide.png" alt="First-Time Launch Guide for Windows SmartScreen, macOS Gatekeeper & Linux AppImage" width="780" />
</p>

- **Windows SmartScreen**: Click **More info** → **Run anyway** (portable single-file `.exe`, no installer or admin rights required).
- **macOS Gatekeeper & Accessibility**: After dragging `MeowCursor.app` to `Applications`, run `xattr -cr /Applications/MeowCursor.app` once if macOS shows an unverified/damaged prompt, then enable **MeowCursor** in *System Settings → Privacy & Security → Accessibility* for click/scroll reactions and native pointer hiding.
- **Linux AppImage**: Run `chmod +x MeowCursor-*.AppImage && ./MeowCursor-*.AppImage` (on Ubuntu 22.04/24.04+, install `libfuse2` / `libfuse2t64` if AppImage FUSE is missing, or install the `.deb` package directly).

### Option 2: Run or Build From Source

Prerequisites: **Node.js 18+**
- **Linux**: X11 dev headers (`sudo apt install -y build-essential libx11-dev libxi-dev libxfixes-dev`).
- **Windows**: Uses built-in `.NET Framework csc.exe` (no Visual Studio needed).
- **macOS**: Xcode Command Line Tools (`xcode-select --install`).

```bash
git clone https://github.com/Lergo55/meow-cursor.git
cd meow-cursor
npm install

# 1. Compile the native input/cursor helper for your current OS
npm run build:hook

# 2. Launch in development mode
npm start

# 3. Package distributables for your OS (output in dist/)
npm run build:linux   # Linux x64 AppImage & DEB
npm run build:win     # Windows Portable EXE
npm run build:mac     # macOS arm64 + x64 DMG & ZIP
```

> **Emergency OS Cursor Recovery**: On Windows, if your native pointer is ever stuck hidden after an unexpected interruption, double-click `restore-cursor.bat` in the repo root (or click **Restore OS cursor now** in System settings). On macOS and Linux, quitting the app automatically restores the pointer.

---

## 🗺️ Roadmap

- [x] **Seasonal &amp; Holiday Skins (`v2.4`)**: 66 sculpted 3D clay Spring Festival, Christmas &amp; Halloween outfits + 66 matching 3D holiday props
- [x] **Multi-Pet Squad / Parade (`v2.4`)**: 1–5 customizable follower pets with breadcrumb-trail physics &amp; staggered naps
- [x] **Community Pet Pack Marketplace (`v2.4`)**: Built-in `.catcursor` Market tab with HTTPS community feed support
- [x] **In-App Update Checker &amp; CI Signing Pipeline (`v2.4`)**: Privacy-first GitHub Releases update checker &amp; automated CI signing secret support
- [ ] **Multi-Frame Community `.catcursor` v2 Format**: Custom 8-frame walk cycles for community-authored pet packs
- [ ] **Official Open-Source Code Signing Certificate**: Zero-prompt SmartScreen &amp; Gatekeeper launches

Have an idea, custom `.catcursor` pet to share, or species request? Join **[GitHub Discussions](https://github.com/Lergo55/meow-cursor/discussions)**!

---

## 🇨🇳 简体中文说明

查看完整中文文档请前往 **[README_ZH.md](README_ZH.md)**。软件在中文系统环境下依然会自动默认显示简体中文界面，在非中文系统环境下自动回退为英文界面，并支持随时在界面左下角一键切换语言。

---

## 📄 License

Released under the **[MIT License](LICENSE)**.
