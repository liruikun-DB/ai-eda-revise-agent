# 每块板子出宣发视频的标准流程（v4 定稿）

> 目标：给任意一块做好的板子（原理图 + 布局 + 布线 + 终态板图）按同一套流程自动生成一条约 140 s、1920×1080、30 fps、中文、无旁白的 Remotion 宣发片，并自带封面与"封面入首帧"上传版。
> 参考实现：`D:\LCEDA\ai-eda-revise-agent\video\src\v4\` + `video\pipeline\audio-v4.js` + `docs\视频交付说明-v4.md`。下一块板子新建 `vN+1` 目录，绝不覆盖旧版。

## 0. 原则（不可违背）

1. **真实数据优先**：所有数字、日志、坐标、截图都来自真实 CLI 回包与当前工程，不编造、不手写假数据；每轮自动布线段/孔数可能不同，如实标注 beta 差异。
2. **过程段必须"长出来"**：原理图、布局、布线三段不能用静态图淡入或整图推近糊弄；要按真实放置日志/落点/走线段逐器件、逐导线、逐标签、逐段生长。
3. **采集用独立副本**：在 `video/work/v{n}/rebuild/` 下新建干净副本（如 `V4Rebuild555` / `V4Shots555` / `V4Route555`），不碰正式工程 `tests/practice/Board555`，不改 v1–v4 任何产物。
4. **先查官方规范再动手**：`https://raw.githubusercontent.com/easyeda/using-easyeda-cli-to-design-pcb-with-ai/main/video-prompt.md` 固定在本地 `video/work/ref/`；动工前先对齐其阶段 0–10 与画面规范。
5. **交付四件套**：成片 `out/wishlist-video-v{n}.mp4`、首帧封面版 `out/wishlist-video-v{n}-coverhead.mp4`、封面 `out/cover-v{n}.png` 与 `out/cover-v{n}-1280.png`、说明 `docs/视频交付说明-v{n}.md`。

## 1. 工程骨架

- 视频工程位于仓库 `video/`（Remotion 4，React + TS）。复制上一版 `src/v3` → `src/v{n}`，入口改名 `FilmV{n}.tsx`，`Root.tsx` 注册 `WishlistVideoV{n}`（4200 帧 / 140 s）与 `WishlistCoverV{n}`（1 帧静帧，1920×1080）。
- 字体只用 OFL 开源字：Noto Sans SC + Cascadia Code，本地 `@font-face` 注册，不拉外网资源。
- 渲染必须 `--concurrency=1`；配乐 WAV 在 `public/audio/soundtrack-v{n}.wav`。
- 时间轴沿用 17 段 / 4200 帧骨架；重做过程段时保持 S6 原理图 870、S8 布局 1425、S9 布线 1635、S10 起 1995 的起点不动，其余 14 段和字幕节奏不翻工。

## 2. S6 原理图：真实放置日志驱动（870–1245，375 帧）

1. **埋点重建**：在从零建原理图的脚本（参考 `scripts/js/build-fixture-v4log.js`，基于 `build-fixture.js` 加 `mark()`）里，每次 `sch_PrimitiveComponent.create`、位号设置、`Wire.create`、`NetLabel.create`、`save` 时追加一条日志：
   `{ seq, ms, op: "component"|"designator"|"wire"|"netlabel"|"save", ref?, net?, x, y, x1,y1,x2,y2?, ... }`，写入 manifest（如 `video/work/v{n}/rebuild/V{n}Rebuild555.manifest.json` 的 `log` 数组）。
2. **离屏渲染整图**：调用 `sch_Document.renderRegion({...})`，**返回 `{ok, value}`，必须解包 `.value`（File）再交给 `sys_FileSystem.saveFileToFileSystem`**，否则报 FileReader 非 Blob。输出透明底 PNG 到 `public/images/v{n}/v{n}-schematic.png`（参考 2400×1077，区域 `{minX:20,minY:200,maxX:1090,maxY:680}`）。
3. **坐标映射**：`sx=(x-minX)/(maxX-minX)*W`，`sy=(maxY-y)/(maxY-minY)*H`，保持线性；把 `v{n}-schematic.png` 画在浅色图纸面板上（0.594 缩放）。
4. **遮罩生长（SVG mask）**：
   - 器件：按日志顺序在真实落点用**矩形**（不是小圆，圆会切掉符号）展开遮罩，矩形尺寸按位号给：接插件 ~170×190、IC ~160×160、LED ~140×70、阻容 ~120×80 原理图单位；同步用 `designator` 事件补位号框。
   - 导线：按 `wire` 日志的起止点用 `<line>` 遮罩按顺序描出；网络标签用 `<ellipse>` / 圆角矩形在锚点出现。
   - 收尾：在 `save` 事件附近（约 f=304）叠一层整图 opacity 淡入，保证最终画面完整无残片。
   - 顶部 API 条实时显示当前真实调用（如 `eda.sch_PrimitiveComponent.create (x:500, y:250, rot:0)`）。
   - **8 色 Agent 光标**沿真实落点移动，光标位置从事件坐标线性插值。
   - 右侧"真实放置日志"面板：只显示最近 **17 行**（`slice(-17)`），容器必须 `overflow: hidden` 固定高度，底部"保存成功"提示框绝对定位在面板最下方，不能压字/溢出到字幕区。
   - 字幕与数字严格用真日志统计：19 器件 / 59 引脚 / 15 网络 / 54 导线 / 49 网络标签 / 143 条日志 / 2 次 save。

## 3. S8 布局：真实 importChanges → modify → before/after（1425–1635，210 帧）

1. **副本流程**（`scripts/js/v4-shots.js` 可作模板）：
   - 复制工程为 `V{n}Shots<板名>`，打开 PCB，`waitForDocumentReady` 并确认 PCB 激活。
   - `pcb_Document.importChanges(undefined, true)` 导入 19 器件；**必须先 importChanges 让器件出现，再读器件 id 才能 modify**，否则 `moved=0`。
   - 记录导入后真实坐标 `imported`（往往落在板框外，如 y≈-713…-1328）；然后按坐标表逐个 `PCB_PrimitiveComponent.modify(id, {x, y, rotation})`，记录目标坐标 `placed` 与 `moved` 数。
   - 坐标表不要从 spec 的 parts 猜：用建板脚本里的坐标表（参考 `scripts/build-board555.ps1` 第 30–50 行），以 mil 为单位存 `positions-mil.json`；板框 `{x:-410,y:770,w:1682,h:784}`（按实际板改）。
   - 关掉底层/底层丝印后截纯顶层图 `v{n}-placed-top.png`（记录分辨率与板框像素标定，如 1480×808 中紫色板框 x 44..1475 / y 50..718），像素换算：`px=44+(x+410)/1682*1431`、`py=50+(770-y)/784*668`。
   - **坑**：截图时隐藏底层会持久化到工程并影响后续布线 `signalLayers`，布线前必须恢复 layer 1/2/3/4 可见；截图脚本与布线脚本分开跑，不要先隐藏层再布线。
2. **画面**：摆位后截图为底，按 `placed` 顺序逐器件圆形遮罩（加 `feGaussianBlur stdDeviation=9` 羽化）揭开真实截图，器件半径按类型 60–128 px；同时飞入带位号的芯片圆点；最后一切落位后整图快速淡入（`T0+(N-1)*STEP` 起 16 帧），不要留一圈圈遮罩残影。
3. 右侧面板：`moved X / 19` 实时徽标、三张统计卡（19 器件导入 / 44 摆位后飞线 / 19 坐标修改）、滚动日志显示真实 `(before.x,before.y) → (after.x,after.y) rot`，只显示最近 9 行；底部说明压成**一行**不要换行截断，与底部 RichText 间距留够。
4. 字幕如实说明：`importChanges` 后器件仍在板框外，按坐标表 modify 逐个落位找回 `moved 19`。"刚导入未摆位"别伪造截图：`zoomToBoardOutline` 在导入后只会截到空板框，`zoomToRegion` 单位是 mm，隐藏板框近景也拿不到；用暗色板框舞台 + 按真实落点遮罩揭示摆位后截图即可。

## 4. S9 布线：真实自动布线回包 + 逐段生长 + 作业日志（1635–1995，360 帧）

1. **副本流程**（`scripts/js/v4-route.js` 模板）：
   - 新全新副本 `V{n}Route<板名>`，恢复全部层可见，读真实板框顶点（自动布线引擎**必须有板框**，否则报"作业启动失败"）。
   - 调 `pcb_Document.startAutoRouting(props)` 拿 `jobId`，轮询 `getAutoJobStatus(jobId)` 到 `completed`；每轮抓 `getAutoJobLog(jobId)` 全量日志（含 message/at/level）与状态快照。
   - 完成后回读几何：走线段 `segments`（net/layer/x1/y1/x2/y2/w）、过孔 `vias`、`lineCount`、`viaCount`、`linesByLayer`、`ratlinesBefore/After`、`durationMs`、`state`、`progress`，连同 `logs`、`snapshots` 一起落盘 `pcb-route-v{n}.json`。
   - 截纯顶层布线图 `v{n}-routed-top.png` 作底图。
   - 实测数字只认本轮：例如 555 的 v4 轮是 `autoroute-1 / completed / 20.4 s / 137 段 / 3 孔 / 1:133 · 2:4 / 飞线 44→0 / 435 条日志 / 34 个快照`，与 v3 的 143 段/8 孔不同要在片内和交付说明里标"自动布线 beta，不同轮次段/孔数略有差异"。
2. **画面**：以摆位截图为底、真实走线图按 137 条 segment 逐段遮罩生长（约 20–286 帧），当前网络名高亮、笔尖跟随当前段端点；顶部 API 条显示 `pcb_Document.startAutoRouting → getAutoJobStatus → getAutoJobLog` 与当前网络/段号；右侧终端滚动真实 `getAutoJobLog` 日志（按 snapshots 的真实 t 映射，16 行窗口），顶部 progress/耗时/log 计数，完成态给圆环与指标条 `lineCount 137 · viaCount 3 · linesByLayer 1:133 · 2:4 · ratlines 44→0`；脚注保留 beta 说明。

## 5. 数据打包与场景接入

- 写 `video/work/v{n}/build-v{n}data.mjs`：从 `V{n}Rebuild<板名>.manifest.json`、`pcb-route-v{n}.json`、`pcb-shots-v{n}.json` 自动生成 `src/v{n}/v{n}data.ts`，导出 `V{n}.sch.{region,log}`、`V{n}.place.{order,imported,placed,ratlinesImported,ratlinesPlaced}`、`V{n}.route.*` 等。
- 重写 `SchReveal.tsx`、`ScenesB.tsx` 的 Place/Route；`data.ts` 同步 S6/S8/S9 的标题、副标题、字幕、footnote，其他段只改板名等与板相关的文案，不重写布局。
- 字幕口径：每行只讲真事（日志条数、器件数、坐标、段/孔/飞线、耗时、jobId、beta 提示）。

## 6. 配乐与音效

- 复制上一版 `pipeline/audio-v{n-1}.js` → `pipeline/audio-v{n}.js`，改输出路径 `soundtrack-v{n}.wav` / `audio-v{n}-report.json`。
- 音乐轨沿用全程序合成 100 BPM 和弦进行；只按新版 S6/S8/S9 的节拍重排这三段音效：S6 器件落位 pluck（24/50/76/102/128）+ 导线 tick（160–304）+ 保存 ding（322）；S8 落位 tick 27–136 + pluck 46/78/110/134 + moved 19 ding（140）；S9 生长 tick 24–282 + completed chime（294）+ 整改提示（320）。
- 运行 `node pipeline/audio-v{n}.js`，再跑 `node tools/qa-audio.js public/audio/soundtrack-v{n}.wav` 核对 RMS ≈ -15 dBFS、真峰 ≤ -1 dBFS。

## 7. 封面与首帧封面版

1. `src/v{n}/Cover.tsx`：深色底 1920×1080，左侧真实布线终图卡（带标题栏数据：飞线 X→0 · 段/孔数），右侧两行大标题 + 副标题 + 4 枚能力标签（真实 CLI 回包 / 真实工程截图 / 原理图·布线逐条生长 / 3D 预览录屏）。**右下不要再叠原理图小卡**（会遮住第四枚标签且白底裁切难看）；顶部与底部信息不和标题重叠。
2. 导出：
   `npx remotion still WishlistCoverV{n} out/cover-v{n}.png --concurrency=1`
   再用 compositor 自带 ffmpeg `scale=1280:720:flags=lanczos` 生成 `out/cover-v{n}-1280.png`。
3. **首帧封面版（抖音上传用，必须做）**：把封面作为视频**第 1 帧**停留 1 秒（30 帧），后接正片，音频补 1 s 静音同步后移，总 4230 帧 / 141.01 s；原成片保留不覆盖。
   - 注意：Remotion 自带的 ffmpeg n7.1 **没有 `fps`、`setsar` 滤镜**，不要写进 filtergraph；PowerShell 传 `-filter_complex` 易被拆参，用 `.cmd` 批处理 + `cmd.exe /c` 执行最稳。
   - 已验证可用的滤镜串：
     `[0:v]scale=1920:1080,format=yuv420p[sil];[2:a]aresample=48000[sila];[sil][sila][1:v][1:a]concat=n=2:v=1:a=1[v][a]`
   - 命令骨架：`ffmpeg -y -loop 1 -framerate 30 -t 1 -i out\cover-v{n}.png -i out\wishlist-video-v{n}.mp4 -f lavfi -t 1 -i anullsrc=r=48000:cl=stereo -filter_complex "..." -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -c:a aac -b:a 256k -ar 48000 -movflags +faststart out\wishlist-video-v{n}-coverhead.mp4`
   - 抽第 0/30/45 帧核对：第 0 帧必须是完整封面，约 1 s 后接正片，音画不错位。

## 8. 质检与交付

- 渲染单帧抽检：原理图中期（局部 110/250）、布局中期与终态（70/140）、布线段（150 与末帧）、封面；重点看右侧日志面板是否溢出/压字、文字是否出框、遮罩是否切残符号。
- 整段渲染：`npx remotion render WishlistVideoV{n} out/wishlist-video-v{n}.mp4 --concurrency=1`（约 10 分钟，后台跑完再查）。
- ffprobe 核对：140.011 s / 1920×1080 / 30 fps / h264+aac；首帧版 141.010 s / 4230 帧。
- 写 `docs/视频交付说明-v{n}.md`：改了什么、真实数据证据路径、口径说明（beta 差异/人工整改）、音频指标、复现命令。
- 交付：成片、首帧封面版、两张封面、交付说明一次给全；旧版不覆盖。