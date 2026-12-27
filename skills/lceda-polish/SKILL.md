---
name: lceda-polish
description: 嘉立创EDA专业版（.eprj3 工程）原理图与 PCB 的返工优化流程，以及每块板完成后按同一套真实流程生成中文宣发视频。从已有散乱工程读回器件/焊盘/网表基线，按信号流重排原理图、紧凑聚拢 PCB、清旧线重布、建双层铺铜边框、跑 DRC/ERC 并逐脚核对网表、出预览图；板子定稿后另建副本采集真实放置日志/摆位/自动布线与作业日志，用 Remotion 合成约 140 s 中文宣发片并出封面与首帧封面版。适用于：AI 画板结果质量差、器件散点或落在图框外、铺铜只有边框、需要在已有工程上优化；也用于 PCB 布局布线复核、原理图整理、EDA 工程交付前检查、板子完成后出宣传/演示视频。不处理库器件封装生成、3D 结构设计与打样投产。
---

# 嘉立创 EDA 工程返工优化

## 适用与边界

- **适用**：已有 eprj3 工程，原理图/PCB 散乱、布局松散、标签在图框外、布线或铺铜需要复核。
- **不适用**：从零建工程的器件选型与库绑定（走 easyeda-eprj3 流程）；结构/3D/装配；投产 DFM。
- 无头/桥接环境有固定限制，见 `references/pitfalls.md`；凡接口做不到的事，如实写进交付说明，不要假装完成。

## 标准流程（按顺序，不要跳步）

### 前置：先通读官方详细文档，再动手
- 动任何 CLI/API 之前，必须先读完官方 `easyeda-api` 里**对应类的完整 Remarks / Constraints / 方法说明**，以及 `guide/cli.md` 的异步写入与落盘等待章节；规则常藏在类备注长文里，不能只看 CLI 主指南或接口签名。
- 重点核对：junction/端点派生规则、零长度与吸附/打断/并组行为、Source 与 canvas 两条链的持久化边界、`net` 语义、异步等待 API。读完先把口径写进本轮排查清单，再开始改图。
- 禁止凭主指南、接口签名或历史记忆直接调用；文档没写的行为，先小范围探针验证并回读磁盘，不假设它落盘。

### 0. 备份
先把整个工程目录复制一份到同级 `backup-pre-<动作>/`，再动任何图元。返工可回滚。

### 1. 打开工程并读回基线
- 用 CLI 打开 `.eprj3`，等待工程树就绪；先激活 PCB 图页，再按需激活原理图图页。
- 读回并落盘：器件位号/坐标/旋转/层、焊盘号与所属网络、网络归组、BOM、当前走线/过孔/铺铜/板框数量。
- 基线先存 `out/read-design.json`、`out/pcb-check.json`，后续每步结果与之比对。

### 2. 原理图按信号流重排
- 分组方向：**输入接口（Type-C/电池）在左 → 电源/振荡 IC 居中 → 指示/输出 LED 在右**；去耦电容贴近对应 IC。
- 每个引脚挂短线桩并打网络标签；所有器件与标签必须落在图框内（消除 OBJECTOUTSIDESHEET）。
- **几何审计必跑**：重排后执行 `scripts/sch-layout-audit.js`（EDA 进程内），回读器件/框/标题/标签的绝对包围盒，检查标题×器件、标签×器件、标签×标签、标签贴/越边框、标题进邻框、框互撞、器件/标签入框；任一非空先改布局再继续。口径与坑位见 `references/pitfalls.md`「原理图几何审计」。
- 重排后跑原理图 DRC/ERC，记录警告规则与条数；NC 悬空脚属预期，其余要逐条处理或说明。
- **`ATTRMATCHCODE` 匹配码告警**：先取同类型正常件对比告警件的 Name 属性公式/可见性/坐标（标准件 `Name="={Value}"`、`valueVisible=true`、有坐标），不要先怀疑库归属 user/client；修复口径与已验证死路见 `references/pitfalls.md`「ATTRMATCHCODE 匹配码告警」。
- 核对原理图网表与 PCB 逐脚一致。
- **结点与多余端点检查**：整页 `renderRegion(format:'svg')` 扫 `<circle r="2.5">` 结点圆点，区分合法 T 型交汇/引脚连接点与双引脚短桩叠压的多余结点。判定规则与短桩归零处置见 `references/pitfalls.md`「双引脚短桩触发多余 junction 红点」。注意：先 `close --destroy` 重载磁盘基线再判红点，内存画布折返残留重载后自愈，不要凭内存快照删桩（删桩即断网）。

### 3. PCB 紧凑布局
- 前置：`openDocument(pcbUuid)` 后必须 `waitForDocumentReady` 并确认 PCB 处于激活状态；未激活时自动布线会停在 fan-out 阶段或抛 `DOCUMENT_NOT_ACTIVE`。
- 清空旧走线、过孔、旧板框、旧铺铜（保留器件）。
- 按第 2 步的分组把器件聚拢摆放，组内留可贴片间距，组间留走线通道；用器件焊盘包围盒做两两重叠检查，有重叠先挪位再继续。摆器件坐标由调用方自算；canvas `PCB_PrimitiveComponent.create/modify` 为 beta，Source 侧 `PCB_SourcePrimitiveComponent` 按 ID 寻址、不依赖打开的编辑器，优先用 Source 写。
- **舒展性几何校验（DRC 不覆盖）**：用 `lib_Footprint.getGeometry(fp.uuid,'project')` 取 `bodyBBox`（丝印框）/`fullBBox`（占位框），四角旋转平移算全局 bbox，分别跑 body/full 两两重叠与越界；body 冲突=丝印嵌套，full 冲突=占位贴压。非对称锚点器件不能用中心±半宽估算。板框按内件 full bbox + 25–30mil 余量外扩，不足先加大板框。详细坑位见 `references/pitfalls.md`「PCB 布局舒展性几何校验」。
- 按焊盘包围盒 + 固定余量（建议 80mil）重画板框（板框层 `BOARD_OUTLINE=11`，用 `PCB_PrimitivePolyline` 显式顶点最稳妥）。

### 4. 自动布线
- 导入原理图变更：`importChanges(undefined, true)`，`force=true` 跳过弹窗、自动全量导入并等待完成。
- 自动布线走作业模型 `startAutoRouting(props)`：立即返回 jobId，用 `getAutoJobStatus` 轮询 `queued/running/completed/canceled/failed`。**几何只在 `completed` 提交**；超时、失败、取消（`cancelAutoJob`）都会丢弃已算几何，不会落盘；要保结果必须轮询到 completed，或按 `RoutingNets` 分批布。
- 极速引擎 `optimization:2`（ULTRA_FAST）最快；该引擎忽略 `RoutingNets/cornerStyle/layers/ignoreNets`，线宽/层向/差分对由 `engineConfig` 提供。常规引擎有 900 秒硬上限，CLI `--timeout` 覆盖不了。
- 记录布通/总数、未布网络、耗时；未布通单独说明原因。

### 5. 铺铜
- 双层 GND 铺铜，板框内缩固定余量（建议 30mil）。`PCB_PrimitivePour.create(net, layer, polygon, fillMethod, preserveSilos, name, priority, lineWidth, lock)` 建边框；实心填充 `solid`，不保留孤岛。
- 填充重建：`rebuildCopperRegions(ids?)` / `rebuildAllCopperRegions()` / `rebuildCopperRegionsByLayer(layer)`（beta，需文档激活+权限）；返回填充图元数组，重建不出填充的边框不在数组里。**先实测无头会话 rebuild 能否出填充，再下「重建不出」的结论；不要用 `convertToFill` 强行转填充（会溢出板框）。** 重建结果要回读 `getState_PourFills()` 子区域数量核对，不能只看调用 ok。

### 6. 复核与预览
- PCB DRC：布尔门禁 `check(strict, false, false)`；详细模式 `check(true, false, true)` 返回分组树，顶层长度是违规类别数而非违例总数，逐条读子项。原理图 DRC/ERC 结果落盘。
- 网表逐脚比对：PCB 焊盘归组与原理图一致，无缺失/多余焊盘；NC 脚单独列出。
- 出 PCB 预览图；原理图能导出则一并出预览（过大先等比缩到长边 ≤6000px）。

### 7. 更新交付文档
- 交付说明里写清：器件/焊盘/网络数、板框尺寸（mil 与 mm）、走线/过孔数、DRC/ERC 结果、铺铜状态、未验证项与客户端待办。
- 已知限制逐条列明，不隐瞒。

### 8. 每块板子出宣发视频（板子定稿后必做）
整条链路、可复制命令、踩坑与验收口径见 `references/video-pipeline.md`，动工前先完整读完。要点：
- **独立副本采集，不碰正式工程、不覆盖旧版**：在 `video/work/v{n}/rebuild/` 下新建 `V{n}Rebuild<板名>`（原理图埋点日志）、`V{n}Shots<板名>`（importChanges→modify 摆位 before/after + 纯顶层截图）、`V{n}Route<板名>`（真跑 startAutoRouting，落盘 jobId/耗时/段/孔/飞线/435 条日志/快照 + 纯顶层截图）。
- **三段过程必须按真实事件"长出来"**：S6 用 143 条真实放置日志驱动逐器件矩形遮罩 → 逐导线/标签生长 → save 淡入（`renderRegion` 返回 `{ok,value}` 要解包 `.value`，日志面板 `slice(-17)` + `overflow:hidden`）；S8 按 `placed` 顺序羽化圆形遮罩逐器件揭图 + 飞入位号芯片 + 实时 before→after 坐标日志；S9 按真实 segment 逐段生长 + 真实 `getAutoJobLog` 日志滚动 + 回包指标。
- **口径如实**：自动布线是 beta，不同轮次段/孔数会变，片内/封面/交付说明都写本轮真实回包数字，标"段/孔数每轮略有差异，终态经人工整改"；不伪造导入态截图，不编数据。
- **视频工程**：复制上一版 `video/src/v{n-1}` → `src/v{n}`，保持 140 s / 4200 帧 / 1920×1080 / 30 fps / 中文无旁白 / OFL 字体（Noto Sans SC + Cascadia Code）；其余 14 段不翻工，只改板名等板相关文案；配乐沿用旧轨只按新 S6/S8/S9 节拍重排这三段音效，`node pipeline/audio-v{n}.js` 后跑 `tools/qa-audio.js` 核对。
- **封面四件套**：新写 `Cover.tsx`（真实布线图卡 + 大标题 + 4 枚标签，右下不叠小卡），导出 `out/cover-v{n}.png`（1920×1080）与 `out/cover-v{n}-1280.png`（1280×720）；再做**首帧封面版** `out/wishlist-video-v{n}-coverhead.mp4`（封面停 1 s/30 帧 + 正片，补 1 s 静音，4230 帧/141 s；Remotion 自带 ffmpeg 无 `fps`/`setsar` 滤镜，用 `.cmd` 批处理跑 concat，原成片保留）。
- **交付**：成片、首帧封面版、两张封面、`docs/视频交付说明-v{n}.md` 一次给全；渲染后抽帧 + ffprobe 质检再交付。

## 布局规则速查

### 原理图
- 同一网络的标签就近放置，避免文字压叠；跨组连接用网络标签，不拉长飞线。
- 功能块标题放在框体**上方外侧**，不进器件区；框体包围盒必须按器件本体 **+ 标签文字完整包围盒**外扩（不能只按标签锚点），右侧短桩标签文字朝右伸，只按锚点外扩会越框。
- 间隙内两个标签左右排开，留 ≥8 单位间距；标签文字右缘不得越过相邻器件本体。
- IC 引脚顺序与符号方向一致，去耦电容电源/地引脚就近对应。

### PCB
- 信号尽量走顶层，底层主要作 GND；难走线可下底层再过孔回顶层。
- 走线从焊盘正中沿垂直方向出线，拐角走 45° 或圆弧、禁 90° 直角；输入/输出接口靠近板边，晶振/去耦贴近 IC。
- **同向多条信号并排分层**：横走廊 y 向错开、竖道 x 向错开，并排平行同步拐弯；竖道末端用长 45° 斜段直接落到横走廊，不用「短折 + 避让竖道」；避让邻近地盘靠走廊下沉到盘 y 范围以下 + 长斜跨越，不在盘旁留竖向避让道。详见 pitfalls「同方向信号并排走廊与长斜过渡」。
- DRC 全绿不是终点，还要复核布线实践：并排平行、间距均匀、拐弯一致、段数最少、无多余碎折。
- 前期布局/布线不纠结丝印位号朝向，留到所有模块摆完最后统一排查；GND 前期不连线，最后铺铜连通。
- 铺铜内缩保证焊盘间距；GND 焊盘要真正连通铺铜，复核孤岛。

## 必读坑位

调用任何 CLI/API 前先读 `references/pitfalls.md`，里面是本机实测过的接口形状、返回结构、报错原因与规避方式（焊盘 getter、空网络名 JSON、会话丢失重开、铺铜填充限制、标签切换挂起、原理图几何审计口径、截图落盘链路等）。

历次返工发现的问题、根因与整改结果记在 `references/change-log.md`，同类板先翻记录再动手。

## 验收清单

- [ ] 工程已备份，返工可回滚
- [ ] 器件数 / 焊盘数 / 网络数与基线一致，网表逐脚匹配
- [ ] 原理图器件与标签在图框内，几何审计 0 问题（标题/标签不压器件、不贴/越边框、框不互撞）
- [ ] 无叠压多余结点/端点：合法 T 型交汇保留，双引脚短桩叠压点已归零或消除；重载后复核无多余红点
- [ ] 原理图 DRC/ERC 结果已落盘；ATTRMATCHCODE 匹配码告警已对照正常件 Name 属性公式/可见性/坐标排查清零
- [ ] PCB 无 DRC 违例，板框贴合器件包围盒，分组聚拢无重叠
- [ ] 自动布线布通率记录在案，未布网络已说明
- [ ] 双层铺铜边框已保存，填充状态与客户端待办写进交付说明
- [ ] 预览图与 BOM 为最新版本
- [ ] 已知限制与未验证项逐条列明
- [ ] 已按 `references/video-pipeline.md` 生成 v{n} 宣发片：独立副本真实采集（原理图日志/摆位/自动布线）→ 三段逐事件生长 → 封面两尺寸 + 首帧封面版（封面停 1 s）→ 抽帧/ffprobe 质检 → 交付说明；旧版未覆盖
