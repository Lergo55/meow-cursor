# 在 Apple 芯片 Mac 上运行 MeowCursor

构建目标为 macOS 12 及以上版本。先安装 Xcode 命令行工具，再在项目根目录运行 `./scripts/build-mac.sh`。脚本下载 Electron 35.7.5 的 arm64 发行包并核对 SHA-256。已有该 ZIP 文件时，可将路径作为第一个参数传入。

打开 `dist/MeowCursor.app`，或将它拖入“应用程序”后再开启登录时启动。脚本也会生成 `dist/MeowCursor-mac-arm64.zip`。构建结果仅在本机签名，未经 Apple 公证。

## 使用与限制

- 关闭面板后，点击菜单栏的猫咪图标可重新打开或退出。默认按 Option + Shift + C 暂停或恢复。
- 默认保留系统指针。主题道具、猫爪和圆点模式通过非公开的 WindowServer 连接属性 `SetsCursorInBackground` 尝试隐藏指针。系统更新可能使该功能失效。遇到问题时可从菜单栏恢复系统指针。
- 不检测文本输入区域。音量动画取决于输出设备是否提供音量或静音状态。
- 部分截图、录屏和屏幕共享工具仍可能捕获宠物。需要隐藏时请先暂停。

## 验证

退出正在运行的 MeowCursor，使用 Node.js 22.4 或更高版本和 Python 3 执行 `./scripts/test-mac.sh`。测试使用临时配置，检查设置面板、16 种宠物、桌面绘制、暂停及恢复。游标可见性检查依赖系统提供的 `CGCursorIsVisible`。

手动切换至猫爪模式，在其他窗口连续点击、拖动并滚动，确认系统箭头没有持续出现。暂停和退出后确认箭头恢复。
