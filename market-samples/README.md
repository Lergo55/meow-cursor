# 宠物包市场示例包 / Market sample packs

**示例数据**：这里是随 v2.4 市场模块附带的两个示例包，用现有软陶精灵图
（`src/assets/sprites/`）打包，格式与现有导入完全一致
（JSON，`meow-cursor-pet-v1`，单图 `imageDataUrl`），可直接在设置里
拖入或用「添加文件」导入验证。

| 文件 | 动物 | 精灵图来源 | 大小 |
|---|---|---|---|
| `onsen-capybara.catcursor` | 温泉水豚 | `sprites/capybara/idle.png` | 85,686 B |
| `cocoa-bunny.catcursor` | 可可垂耳兔 | `sprites/bunny/idle.png` | 96,104 B |

- `index.json`：本地索引示例（`meow-market-index-v1`），
  `MeowMarket.localFolderSource('market-samples', io)` 可直接扫描本目录；
  删掉 `index.json` 则按每个 `.catcursor` 文件头合成条目。
- `build-samples.js`：重新打包脚本，仓库根目录执行
  `node market-samples/build-samples.js`（精灵图更新后重跑，
  并同步 `index.json` 与 `src/shared/market.js` 里的 `sizeBytes`）。

注意 v1 格式只支持一张图：导入后各动作由渲染器对单图做变换，
不是内置宠物的 8 帧步态。多帧精灵包需要先扩展格式与渲染器。
