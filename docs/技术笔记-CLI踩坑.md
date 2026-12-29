# 技术笔记：嘉立创EDA专业版 CLI 的实测行为边界

> 以下每条都是本机实测撞出来的，不是文档抄的。版本：JLCEDA Pro 4.1.128.eafc08c8，半离线模式（HALF_OFFLINE），CLI 为客户端自带 `lceda-pro.exe`。

## 1 命令行层

1. **`--version` 不是合法参数**。想看版本用 `--help`，头部会打印 `JLCEDA Pro 4.1.128.eafc08c8`。
2. **`doctor` 的 `connected:false` 不等于不可用**，只表示当前没有已打开的编辑器窗口；用 `open` 起会话即可。
3. **`--code` 有约 32KB 命令行上限**。稍长的脚本必须写文件后用 `--code-file`，参数通过 `--args` 传 JSON，脚本里用 `CLI_ARGS.xxx` 读。
4. **抛错会留下 alive 会话**。累计多个残留会话后，`open` 打开新工程会读不到当前工程（`getCurrentProjectInfo()` 返回空、`proj.data` 为 `undefined`）。可靠做法：每次运行前清空 alive 会话，收尾 `session close --destroy`。
5. **`doc api` 查询偶发 `DOC_QUERY_FAILED`**，报错里夹一条 `crashpad ... TransactNamedPipe: 有更多数据可用 (0xEA)`，重试即可；可以把签名缓存到本地（本项目缓存在 `.doc-cache/`，已加入 `.gitignore`）。

## 2 会话与工程装载

6. **`open` 之后要等装载**。`dmt_Project.waitForReady()` 可能反复返回 false，正确做法是轮询 `getCurrentProjectInfo()` 直到拿到工程 uuid（本项目封成 `waitProjectLoaded`）。
7. **裸会话里 `createProject` 之后 `getCurrentProjectInfo()` 返回 null**，新工程不会自动成为「当前工程」。所以「建工程 → 建板」必须拆成两次会话，中间按路径重开。
8. **`sch_PrimitiveComponent.getAll` 前必须先激活图页**，否则报 `DOCUMENT_NOT_ACTIVE`：先 `openDocument(pageUuid)`，再 `waitForDocumentReady(tabId)`。

## 3 数据接口

9. **连接关系以网表为准，不要看图形**。`sch_Netlist.getNetlist('JLCEDA')` 返回 JSON 字符串，`components[uid].pinInfoMap[pinNumber]` 直接给出 `{name, number, net}`；只读 `sch_PrimitiveWire` 会漏掉靠网络标签、端口、同名网络隐式相连的连接。
10. **判断引脚兼容要用符号几何**。`lib_Symbol.getGeometry(symbolUuid, libraryUuid)` 返回 `{bodyBBox, fullBBox, pins:[{pinNumber, pinName, x, y, side, ...}]}`，脚名和脚号都从这里取，比读符号图形稳。
11. **器件库检索有冷启动**。刚打开工程立刻 `lib_Device.search()` 会报「库列表尚未初始化完成，请稍后重试」，需要重试若干次（本项目重试 20 次 × 1.5s）。按 C 号取件 `lib_Device.getByLcscIds()` 不受这个影响。
12. **器件库不给价格和库存**。`otherProperty` 里能拿到型号、品牌、封装、`JLCPCB Part Class`（Basic/Extended）、Datasheet、电气参数（输出电压/电流/PSRR/压差/温度/特性），但没有实时价格与库存。所以本项目报告里不带价格，只带可比参数，价格一律要求人工核对。

## 4 替换写入

13. **替换接口是 `SCH_SourcePrimitiveComponent.replace`（JS 里 `eda.sch_SourcePrimitiveComponent.replace`）**，不是 `lib_SourcePrimitiveComponent`。入参必须齐：`projectId / schematicName / pageName / primitiveId / libraryUuid / name`，`name` 是库内唯一名（如 `AMS1117-3.3_C5205141`，不是 `C5205141`）。
14. **它自带几何容差门禁，比「脚位一致」更严**。实测两例被拒：C6186 符号外框宽 70 vs 当前 90、C5120765 宽 80 vs 90，报 `REPLACE_REJECTED: 符号外框宽度偏差超过 5%`。脚位全对也可能被拒 —— 这是本项目报告要如实写出拒绝原因的原因，不能靠 force 硬改。
15. **写入是异步的**。返回 `ok` 只代表写进了 Source 数据，网表/DRC 要等约 1 秒才刷新；写后立刻读到的旧快照不代表失败。本项目固定 `sleep(1500)` 再重读，并且额外做一次「关会话 → 重开工程 → 再读」的落盘复核。
16. **落盘数据在 `sch/` 子目录，不在 `.eprj3` 里**。`.eprj3` 只有 2~3KB，真正的内容是 `sch/Schematic1/P1.esch2`（本项目夹具 ~280KB）。所以「还原工程」必须连子目录一起还原，只拷 `.eprj3` 不动数据 —— 这个坑真踩过。
17. **`format validate` 校验的是文件结构**，不是电气正确性。夹具改前改后都是 `error:0 / warning:1 (COMPANION_MISSING) / info:1`，那个 warning 是 CLI 生成工程缺 CANVAS 段的既有状态，与本次改动无关。
18. **建桩导线不要带 net，否则短桩上会重复挂网名标签**。夹具里器件引脚到末端 NetLabel 的短桩，若 `Wire.add(..., net)` 带组级网络名，导线会与末端 NetLabel 各挂一份网名，短桩上渲染两个标签叠压；正确做法是桩导线不带 net，网络名由末端唯一 NetLabel 赋予该 WIRE 组（见 `scripts/js/build-fixture.js`）。
19. **`ATTRMATCHCODE` 匹配码告警先查实例 Name 属性，不要先怀疑库归属**。取一颗同类型正常件与告警件逐项对比实例属性：标准件 `Name="={Value}"`（公式自动显示阻值）、`valueVisible=true`、`keyVisible=false`、有 x/y 坐标；告警件常被写成硬编码型号字符串（如 `0603WAF1003T5E`）、`valueVisible=false`（值被隐藏）、无坐标。修复两步：Source `update` 把 Name 改回 `={Value}`，再 `updateAttribute` 打开 `valueVisible`、补 x/y；改完重跑 DRC 确认 `match:[]`，再截图目视阻值已显示。已验证死路：`replace` / `remove+add` 会复用工程库私有副本、不刷新标准归属；磁盘补 DEVICE/SYMBOL 副本 `user/client`、META `3D Model` 后缀重载后告警依旧（校验不读这些字段）；`LIB_Device.get/modify/delete` 作用不了工程库私有副本（仅个人库可改）；本 build 无器件标准化/刷新归属 API。属性可见性/坐标在 `.esch2` 的 ATTR 记录上，组件 `getState_*` 不直接暴露，需读磁盘对照正常件。

## 5 PCB 布局布线与 DRC

20. **焊盘读取方法名是 `getAllPinsByPrimitiveId(compId)`，没有 `getAllPins`**（调后者报 is not a function）。pad 原始字段 `padNumber / net / x / y / rotation / pad / hole / ...`，`pad` 数组形如 `[RECT|OVAL, 宽, 高, 0]`，宽高单位 mil；getter `getState_X / Y / ParentComponentPrimitiveId`。
21. **贴焊判定按轴对齐包围盒，不要只看中心距**。gx = max(0, |dx| - w1/2 - w2/2)，gy 同理；`gx=0 且 gy<间距阈值` 才告警，两轴都分离的角对角不算贴。阈值从 `getCurrentRuleConfiguration()` 的 `Spacing.Safe Spacing` 矩阵取实测值（本板 SMD×SMD / TH 均 0.152mm ≈ 6mil），不要凭记忆写。
22. **改布局前先 `clearRouting('all')` 清旧线/过孔**，否则旧走线与新布局打架。横向 0603 件翻转：`modify` 无 mirror/flip 字段，`rotation:180` 左右焊盘互换（等效水平镜像），转后回读焊盘 net 确认朝向。布线/铺铜几何变更后必须 `rebuildAllCopperRegions()` 再跑 DRC，否则旧填充围绕旧走线，会误报大片铺铜到走线/过孔 0mil 间距。
23. **极速引擎 ULTRA_FAST（optimization:2）有 cluster 缺陷**：局部重排（DISCH 类网络）阶段报 `minComps undefined` 崩溃，0 走线提交、画布未污染；与板况/网表/规则无关。退回普通引擎 COMPLETION（optimization:1），不传 engineConfig，走工程默认规则。`save()` 返回 true 不代表磁盘已写，要查 `.epcb2` 的 LastWriteTime/Length 是否刷新、尺寸是否变化，必要时重开工程回读走线/过孔/铺铜数量核对内存态=磁盘态。
24. **飞线 `getRatlines()` 返回 `{items:[...]}`**，每条 `net/startId/endId/start/end`，条数读 `items.length`，别把返回对象当数组。普通引擎二次布线 `existingPrimitiveMode:'keep'` 只保留既有铜；剩余飞线多为布局拥挤/朝向反置，反复纯布线无效，先回布局拉开间距或翻转器件。
25. **PCB↔原理图逐脚网表比对踩坑（V4.1.128 实测）**：① 未激活原理图图页时 `getNetlist()` 返回**空字符串**（len=0），不是 JSON，`JSON.parse` 报 "Unexpected end of JSON input"；先 `activateDoc(board.schematic.page[0].uuid)` 再读。② JLCEDA JSON 的 `components` 是**对象**（uid→器件），不是数组，按数组遍历报 "object is not iterable"；位号在 `props.Designator`，引脚在 `pinInfoMap[pinNumber].net`。③ 临时网络 `$1Nxxx` 两侧编号可能不同，跳过字面编号比对，按「`位号.引脚号` 排序后 join 成集合」比对连通关系，集合相等即连通正确。PCB 侧焊盘用 `getAllPinsByPrimitiveId(compId)` 取 `padNumber/net`。定稿基线：19 器件 = 19、59 引脚 = 59，0 缺/多/不一致，临时网络连通性全对；脚本 `scripts/js/compare-netlist.js`。

26. **PCB 舒展性（丝印嵌套/占位贴压/越框）不在 DRC 覆盖内，须用封装真实几何单独判**。DRC 只校验电气间距/贴焊，丝印黄框互相嵌套、焊盘落他人丝印、器件探出板框这类目视问题 DRC 不会报。口径：`lib_Footprint.getGeometry(fp.uuid,'project')` 取 `bodyBBox`（丝印视觉框）/`fullBBox`（布局占位框）/`pads`，**第二参必须传字符串 `'project'`**，传库 uuid 返回 undefined；全局 bbox 对局部 bbox 四角点做旋转（rot90/270 宽高互换）再平移到锚点，非对称锚点器件（接口/IC）不能用「中心±半宽」估算；两两重叠按轴对齐投影 `ox>0 且 oy>0` 判，body、full 各跑一遍；越界按 fullBBox 对板框 ±1mil 判。板框按内件 full bbox + 25–30mil 余量外扩，不足先加大板框，不要硬塞器件。
    - **官方 `startAutoLayout()` 本类小板不可用**：作业可跑到 `completed/progress100`，但实测器件被打散到很大范围、J1/IC/LED 旋转错乱、模块顺序打乱、飞线交叉、丝印倒置；结果只在内存、不落盘，不可直接采用，分区坐标须人工/脚本按分组给定。
    - **CLI 截图帧可能不刷新**：`getCurrentRenderedAreaImage` 新旧字节数不变、`zoomToRegion/zoomTo` 局部缩放可能不生效；局部放大复核不可靠时，以整板截图 + 磁盘 ATTR 属性为准，不要凭未刷新的局部帧下结论。
    - **落盘核验细化**：`save()` 返回 true 且内容与磁盘无新差异时，mtime/Length 可能不刷新；不能只查 mtime，须直接读磁盘 `.epcb2` NDJSON，比对关键器件 `x/y/angle` 与 ATTR 的 `angle/reverse/mirror` 确认内存态=磁盘态。位号朝向看 ATTR 的 `angle/reverse/mirror`（全 0/false 即正向），截图里旁侧网络标签的反向字形易被误读成位号倒置。

27. **PCB 走线读取、线宽分档与加宽间距违例（2026-12-23 实测）**：
    - **读走线前必须激活 PCB 画布**：`pcb_PrimitiveLine.getAll()` 前要先 `activateDoc(board.pcb.uuid)`，否则内部取当前文档 null，抛 `Cannot read properties of null (reading 'map')`（与原理图未激活读空串同类）。getter 全名 `getState_PrimitiveId/Net/Layer/LineWidth/StartX/StartY/EndX/EndY`；线宽单位 mil。
    - **磁盘 NDJSON 走线是 LINE 记录**：头 `||` 属性段，**分隔符是双竖线 `||`，不是 `|||`**（按 `|||` 拆会取空）。属性字段 `netName/layerId/startX/startY/endX/endY/width(mil)/locked/zIndex`；线宽在 `width`，不是 `lineWidth`。
    - **普通自动布线不接受线宽参数**：`autoRouting/startAutoRouting` props 无网级线宽字段；网络类 `Track` 规则存的是规则名（`default`/规则名），规则配置 `Physics.Track` 只有一组 min/default/max，无法给单个网络单独定宽。线宽只能走线级 `modify(id,{lineWidth})` 落地，改后须重新 `get()` 读回。
    - **10mil 密网格里直接加粗电源线会侵入相邻走线/焊盘**：本板规则 Track-Track 0.102mm、Track-SMDPad 0.152mm；VIN 从 10→39mil(1mm) 后出 41 项 Clearance（Track-Track 18、Pad-Track 23），0 连接错误（网没断）。合规做法：板内长距离主干保留宽线，连接器/芯片扇出贴焊盘段收窄到 10mil；收窄后必须 `rebuildAllCopperRegions()` 再跑 DRC，违例清零。
    - **DRC 违例对象定位**：primitiveId 在 `errData.obj1/obj2`（兜底 `objs` 数组）；`obj1.suffix` 形如 `(VIN): e303` = 网络+序号；`errData.position` 是违例位置坐标；`errData.minDistance/clearance` 是实测间距/应达间距。
    - **载流参考（1oz 外层，IPC-2221 经验，非工具强制）**：10mil≈1A、20mil≈1.4A、1mm≈2.5A；1A 充电主回路保守取 1mm，进芯片/连接器扇出段收窄。具体线宽以实际电流与官方载流曲线为准，不要照抄本板数值。
    - **包装脚本必须用 pwsh 7**：`run-alive.ps1` 用 `ConvertFrom-Json -AsHashtable`，Windows PowerShell 5.1 报「找不到参数 AsHashtable」；本机 pwsh 7.6.4 可跑。命令行内联 `$var` 会被外层 shell 吞掉，复杂解析写 `.ps1` 用 `pwsh -File` 执行。

28. **PCB 丝印反字纠正、端子朝向与线宽分档闭环（2026-12-23 实测）**：
    - **LED 位号反字根因是器件被摆 `rotation:180`，不是封装库问题**：rot180 会把封装库本为正向的位号与本体丝印（阴极斜切）一起镜像。纠正前必须回读焊盘网络核极性：pad1 阳极接串联电阻侧（临时网 `$1Nxxx`）、pad2 阴极接指示/地（CHRG_K/STDBY_K/GND），绑定未变即不构成极性反接，再 `modify` 改回 `rotation:0`；改后 2D/3D 截图复核位号正向可读。
    - **接口端子朝向规则（插线方向）**：Type-C / 电池座必须放板边，焊盘为尾部、插线腔（头部）朝板边外缘；插口对着板内器件无法插线。TH 连接器焊盘投影可探顶板边（基线同样探出），属可接受。
    - **器件翻转 180° 后必须回读焊盘网络**：`modify(compId,{rotation:180})` 两脚换位，翻转后回读确认 pad1/pad2 网络绑定未变（不按位置猜网络），再截图复核插舌朝向。
    - **`Cannot read properties of undefined (reading 'isAsync')` 多为文档上下文瞬时丢失**：同环境 audit/route/place 脚本正常、仅某条脚本偶发该错时，先原样重跑一次恢复；`isAsync` 是 CLI 包装层判断函数异步性时读的字段，底层对象随文档上下文瞬时为 undefined。不要据此判 modify/getAll 接口不可用；重跑仍报错再排查文档激活与入参。
    - **电源线宽分档闭环**：先探针取新布局目标焊盘坐标（摆位改动后不能沿用上一轮）；按「主干按载流留宽、距焊盘 8mil 内扇出段收窄、小电流网络一档、其余默认」分档走线级 `modify`。加宽必出 Clearance（0 连接错误、网未断），流程：加宽 → `rebuildAllCopperRegions()` → DRC 取违例走线 id → 违例的电源段收窄默认线宽 → 重建铺铜 → DRC 清零；收窄后直接读磁盘 NDJSON 分组核对内存态=磁盘态。本板落地：VIN 主干 39mil(≈1mm)、近焊盘 20mil、BAT 16mil(≈0.4mm)、其余 10mil。

29. **旋转器件焊盘几何、DRC 凭据与铺铜填充解析（2026-12-23 实测）**：
    - **旋转 ±90/270 器件的焊盘宽高必须交换**：pad `[RECT,宽,高,0]` 是封装本地尺寸；器件 rotation 为 90/270 时，板坐标 x 半宽=本地高/2、y 半高=本地宽/2。不交换会把竖排焊盘算成横排，几何间距整体偏乐观，出现「DRC 报干涉、脚本核算不贴」的矛盾。核算前先读 `getState_Rotation()`，±90 交换 w/h。
    - **DRC `errData.position` 是局部标记点，与全局板坐标对不上，不可用于反推距离**；可靠凭据只有 `obj1/obj2` primitiveId + `getAll` 实测走线/焊盘全局坐标。
    - **铜边距 ≠ 中心线距**：脚本核算是中心线到焊盘边缘距离，判定干涉要再减线宽半宽（铜边距 = 中心线距 − w/2）；只比中心线距会漏掉 20mil 线压邻焊盘。
    - **铺铜填充区域 source 是命令式路径**：`getState_PourFills()[].path.getSource()` 返回 `[[x,y,"L",x2,y2,...],[...,"ARC",r,...]]` 段序列（L 直线 / ARC 圆弧），不是 `[[x,y],...]` 顶点数组；跑射线法判点在铜箔内前先按段解析。
    - **排除缓存快照**：`session close --session <id> --destroy` → `open --path <eprj3>` 重载拿新 sessionId 再跑 DRC；重载后告警消失即异步/缓存快照，仍在才是真几何干涉。
    - **过孔**：`pcb_PrimitiveVia.create(net,x,y,holeDiameter,diameter,viaType?)`；通孔 viaType 省略或 `VIA(0)`，`diameter>holeDiameter>0`，非法抛 INVALID_PARAM 不留半成品。底层无器件焊盘群，顶层拥挤压邻焊盘时，可顶层扇出短线 + 过孔 + 底层主干绕行。
    - **GND 地脚未连铜箔规律**：未连的多为芯片 EP / 内侧地脚、电容地脚，被器件本体或相邻脚围在中间，顶层铜箔到达受限；preserveSilos=false 时底层被走线切成的孤岛可能被丢弃。这类在 CLI 下手动重构两层铜箔拓扑风险高，优先编辑器 GUI 目视打过孔贯通底层整片。

30. **PCB DRC 结构化采集（V4.1.128 实测，`runPcbDrc()`）**：先 `activateDoc(board.pcb.uuid, 20000)` 激活 PCB（工程树取法同 `compare-netlist.js` 的 `board.pcb.uuid`），再调 `eda.pcb_Drc.checkDetailed({ includeGroups: true })`。返回 `IPCB_DrcResult`：`state`（`notChecked/checking/passed/failed/incomplete`）、`totalCount`、`failedItems`（**>0 表示规则没跑完、结果不完整，不能视为通过**）、`groups[]`{name,count}、`violations[]`{ruleName,errorType,layerIds,position,obj1,obj1Type,obj2,obj2Type,explanation,minDistance,clearance}。旧 `check(strict,ui,verbose)` 布尔模式只给 boolean，要违规明细必须用 `checkDetailed`。口径：CLI 生成的夹具板未执行「导入变更」，基线恒有 1 条 `Netlist Error`（Import Changes，原理图网表与 PCB 不匹配）；改版前后与未改动基线（`out/pcb-drc-baseline.json`）逐条比对，违规数/类型不变才算未新增；`state=failed` 的既有基线**不得写成「DRC 通过」**。采集函数 `scripts/js/_lib-design.js → runPcbDrc()`，结果落 `out/<case>-apply.json → pcbDrc`。

31. **制造资料导出与 DFM 的构建限定（V4.1.128 实测，`exportManufactureFiles()` / `runDfm()`）**：
    - **DFM 仅私有化构建可用**：`eda.pcb_Dfm.getDfmAvailability()` 所有构建都能调，返回 `{available, reason, buildType}`；本机普通桌面构建返回 `available=false / reason=NOT_PRIVATE / buildType=unknown`，`getDfmRules()` / `checkDfm()` 抛「DFM 仅在私有化构建可用」。封装时先探可用性，不可用如实落原因，不调用 `checkDfm`、不编造问题项。
    - **制造文件分两类**：`pcb_ManufactureData` 单文件接口在普通构建可用——`getGerberFile`(zip)、`getBomFile(name,'xlsx')`、`getPickAndPlaceFile(name,'xlsx')`、`getIpcD356AFile`、`getPdfFile` 均返回 File；`getManufactureData()`（一键打包）**仅私有化部署有效**，其它版本调用始终 throw Error。
    - **落盘走 `saveFileToFileSystem`**：CLI 会话不受路径白名单限制（写根含 `D:\LCEDA`）；`saveFile(file, name)` 会弹保存对话框、CLI 无法交互，禁用。目录用 `createDirectoryInFileSystem(path)` 递归预建；`saveFileToFileSystem(uri, file, fileName)` 返回 boolean，目录形式 uri 末尾要带 `/` 且第三参给文件名。
    - **File.name 常缺后缀**：gerber/pnp 返回名不带扩展名，落盘前按 kind 补 `.zip`/`.xlsx`；BOM/PnP 选 `xlsx` 规避 csv 的 UTF-16LE 制表符分隔坑。`getNetlistFile(name, ESYS_NetlistType.JLCEDA_PRO)` 第二参必须传枚举常量，传字符串 `'JLCEDA_PRO'` 返回 null。
    - 清单落 `out/<case>-manufacturing.json → manufacturing.files[]`（kind/fileName/size/type/saved/error）与 `dfm`；文件本体在 `tests/cases/<case>/manufacturing/`。

32. **B3 PCB 最小闭环实测（V4.1.140 半离线，LDO 6 器件 4 网络，`scripts/js/build-pcb.js`）**：
    - **导入变更 `importChanges(uuid?, force?)`**：无头会话必须 `force=true` 跳过确认并等待导入完成；本板约 5.9s 返回 `true`。导入后**必须回读 PCB 器件/焊盘网络**核对位号与原理图网表一致（`pcb_PrimitiveComponent.getAll` + `getAllPinsByPrimitiveId`），`true` 不代表变更已落到 PCB。未 save 就关会话，内存态不持久化、磁盘 `.epcb2` 回退空板。
    - **极速引擎布线前置：板框层必须有闭合轮廓**。空新建板默认无板框，`startAutoRouting` 直接抛 `AUTO_ROUTE_FAILED：未读到板框（BOARD_OUTLINE 层无闭合轮廓）`，已尝试 Polyline/直线/圆弧三种方式。补板框：`pcb_MathPolygon.createPolygon(['R', x, y, w, h, 0, 0])`（x/y 为左上角、Y 向上为正、旋转角与圆角半径即使为 0 也要给）→ `pcb_PrimitivePolyline.create('', 11, polygon, 10, false)`，层 `11 = EPCB_LayerId.BOARD_OUTLINE`。画板框前先读器件包围盒留足边距。
    - **作业模型轮询，不要用阻塞版**：`startAutoRouting(props)` 立即返回 `{jobId}`，`getAutoJobStatus(jobId)` 轮询到 `completed/failed/canceled`；`state/progress/partial/error`。几何**仅作业正常结束（completed）才提交**，取消或外部超时后已算走线/过孔被丢弃。阻塞版 `autoRouting()` 有 900s 硬上限、`--timeout` 压不住，长任务一律走作业模型。
    - **极速引擎入参**：`optimization:2`（ULTRA_FAST）；`engineConfig.layers` 必须是数组、元素 `{id}`（先 `pcb_Layer.getAllLayers()` 筛 `type==='SIGNAL' && layerStatus===1`，停用内层排除）。极速引擎下 `RoutingNets/layers/ignoreNets` 不参与，网络范围由 `engineConfig.classes/skipNets` 控制；`cornerStyle` 已废弃、固定 45°。
    - **业务脚本前置：先 `waitProjectLoaded(30000)`**。直接调 `runPcbDrc()` 等公共函数时，若工程树未就绪，`getProjectInfo()` 抛「当前没有打开的工程」，被 catch 成 `DRC_COLLECT_FAILED`；探针/独立脚本开头必须先等工程就绪。
    - **本板实测**：导入 6 器件位号全对齐、Top/Bottom 两层信号层；极速引擎布线 `completed/progress100`，40 条走线、1 个过孔；DRC `passed`、8 类违规全 0；制造资料 5/5 导出。自动布局 `startAutoLayout()` 本轮**未启用**（小板不可用见第 26 条），元件为导入后默认位置；DRC 0 违规不等于可投产（未人工审布局/线宽/载流）。
    - **截图取当前视口**：`dmt_EditorControl.getCurrentRenderedAreaImage(tabId)` 返回 Blob，`saveFileToFileSystem(outDir+'/', img, name.png)` 落盘；导入后元件可能在视口边缘/未居中，帧不自动缩放，视口构图需另走 zoomTo 类接口。

33. **练习板1–4 自动布局/布线补充实测（V4.1.140 半离线，`practice-pcb.js` 系列）**：
    - **新建工程自带一块游离空板**：工程树里除关联原理图+PCB 的板外，还会有一块 `schematic=null`、0 器件/0 走线/0 板框的空板；按 `itemType==='Board'` 取板会误取它，导致 `importChanges` 返回 false。取板必须 `b.schematic && b.pcb` 都非空；游离板用 `dmt_Board.deleteBoard(板名)` 删除，`create-board.js` 已固化建板后自动清理。
    - **布线档位以 COMPLETION 为默认**：`EPCB_AutoRoutingOptimization` FASTER=0 / COMPLETION=1（优先布通）/ ULTRA_FAST=2（极速）。极速档在小电路上同板两次结果不可复现：一轮 13 线全通，下一轮 27 线、3 处 No Connection、出现孤立红线段；COMPLETION 档 6 线全通更稳。重跑布线前先 `clearRouting('all')` 清上一轮残留，避免新旧走线叠加。
    - **`startAutoLayout()` 可 completed 并落盘**（与第 26 条"只在内存"在本批工程上表现不同：save 后 `.epcb2` 回读到新位置），但质量只到"聚拢到能连线"：不按回路就近、并联支路被压叠、去耦电容不贴电源端子；布局后逐件回读 `getState_Rotation()`，丝印多为 180/270/90 倒置，列入人工回正。
    - **拐角审计口径**：层值 `Number()` 归一；跨层（顶层/底层）交汇算换层不算直角；只统计同层 H+V 配对为 90°；45° 与任意斜跨由 |dx|≈|dy| 区分。DRC 不判拐角角度，板4 出现 1 处 VIN 同层直角，DRC 仍 0 违规，须靠脚本几何审计单独抓。
    - **纯顶层截图**：`setLayerVisible(1/3)`、`setLayerInvisible(2/4)`，`triggerCanvasUpdateCalculation` 后 sleep 800 再 `zoomToBoardOutline`、sleep 1000 取图；回读 layerStatus 确认底层铜/丝印已隐藏，避免两层叠加被误判为背面。
    - **四板横向数据**：板1 LDO 6器件 50线/4孔/顶47底3；板2 LED 3器件 6线/0孔/全顶；板3 双LED 5器件 16线/1孔/顶14底2；板4 去耦 4器件 14线/0孔/全顶。自动布线在 COMPLETION 档基本全顶层、少换层；布局分组/就近/丝印/板框留白仍需人工。

34. **手动 `modify` 摆位后必须刷新飞线再布线（V4.1.140 半离线，`manual-pcb.js` / 练习板5）**：
    - **手动摆位 0 线完工屏障**：`pcb_PrimitiveComponent.modify(id,{x,y,rotation})` 只改器件位置，不重算 PCB 网表/飞线缓存；直接接 `startAutoRouting` 会返回 `completed/progress100` 但走线 0 条、DRC 仍 0 违规（布线器读到待连网络为空，直接判完工）。自动布局由布局器内部维护网表一致，不走这个坑。处置：摆位后依次 `importChanges(undefined,true)` → `startCalculatingRatline()` → sleep 后 `getRatlines({limit:200})` 回读待连条数；布线前、布线后各存一次飞线计数做闭环凭据（本板 3 → 0）。
    - **板框矩形坐标语义**：`pcb_MathPolygon.createPolygon(['R', x, y, w, h, 0, 0])` 的 `(x,y)` 是**左上角**，Y 向上为正，下边 = `y - h`（不是 y 向下延伸 h）；把 y 当下边会把板框盖到器件上方、器件落框外。建框前先按器件 fullBBox 四角 + 25–30mil 余量定 x/y/w/h。
    - **新建工程默认无板框**：`createBoard` 模板不带板框，折线 `getAll()` 为空；脚本必须自建层 11（BOARD_OUTLINE）闭合轮廓，否则布线器抛「未读到板框」。
    - **封装 bbox 非对称**：接口/连接器类本地 bbox 左右伸量不同（J1 端子 minX=-228.6 / maxX=206，锚点不在框中心）；摆位坐标与板框边距按 `lib_Footprint.getGeometry(fp.uuid,'project')` 的 fullBBox 推算，不能「中心 ± 半宽」。第二参必须传字符串 `'project'`。
    - **手动 vs 自动布局对照（同 LED 3 器件电路）**：板2 自动布局 6 线/0孔/全顶/0直角，但 D1=90、J1=180、R1=180 丝印倒置、器件压叠右半；板5 手动就近摆位 9 线/0孔/全顶/0直角，旋转全 0 丝印正向、J1→R1→D1 沿回路横排。间距拉开后绕行段数略多（9 vs 6），但分组/就近/丝印朝向是自动布局给不了的；段数差异来自布局间距，不代表手动走线更差。
    - **双 LED 5 器件对照（板3 自动 vs 板6 手动）**：板3 自动布局 16 线/1过孔/顶14底2/0直角，D1=270、D2=270、R2=270 丝印倒置、两支路压叠；板6 手动上下支路分层（上 R2→D2、下 R1→D1）、端子居中汇流，13 线/0过孔/全顶层/0直角、旋转全 0。手动在多支路电路上分组更清、还少换层；左右拓扑下 VIN/GND 汇流斜跨在端子右侧视觉交叉（DRC 0 未短路），属人工目视项。多支路摆位：y 向分层、同支路 x 向就近，公共端子放汇流侧居中。
    - **去耦 4 器件对照（板4 自动 vs 板7 手动）**：板4 自动布局 14 线/0孔/全顶/1直角（VIN V→H），C1=180、D1=270、J1=180、R1=90 丝印倒置、C1 甩到端子左上未贴近入口；板7 手动 J1→C1→R1→D1 横排、C1 紧贴入口右侧跨 VIN/GND，15 线/0孔/全顶/0直角、旋转全 0。去耦/旁路电容摆位准则：紧贴电源入口端子，两脚分别就近挂 VIN/GND 汇流干路、回路包围最小；自动布局不保证就近。板内残留标记、丝印框交叠属目视项，DRC 不判，须截图人工复核。
    - **手动基线四块横向（板5/6/7/8 vs 板2/3/4/1）**：LED 3件 自动6线/手动9线；双LED 5件 自动16线1孔换层/手动13线0孔全顶；去耦4件 自动14线1直角/手动15线0直角；LDO 6件 自动50线4孔底3/手动25线1孔底1。手动统一拿到丝印正向、回路/支路/电源链分组、去耦就近；器件越多，手动相对自动在段数/过孔/换层上优势越明显。CLI 手动摆位链路闭环稳定：飞线 N→0、DRC 0、制造资料 5/5。
    - **器件间距干涉（otherClearance, Device×Device）定位与处置**：违规 `obj1/obj2` 是 COMPONENT primitiveId，不是位号；在磁盘 `.epcb2` NDJSON 里按 id 找 `COMPONENT` 行，其 `attrs.DeviceName`/相邻 `ATTR Designator` 才是位号。接口/连接器 fullBBox 非对称、丝印框伸量大（WJ500V 端子本地右伸 206mil），相邻件间距按 fullBBox 四角投影判，不能按焊盘/中心距；首轮干涉先按 id 回读位号再把相邻件拉开，不盲调。
    - **板框复用坑**：`manual-pcb.js` 板框段检测到已有层 11 轮廓就复用不重建；改宽/改板框坐标后旧框仍在磁盘，脚本化须支持删旧建新，否则只能删工程重建。

35. **555 呼吸灯板复刻：地脚悬空根因、孔位照搬与脚本超时拆分（V4.1.140 半离线，`tests/practice/Board555/`）**：
    - **地脚悬空根因之二——信号网绕圈切碎铜域**（区别于第 29 条「器件本体围住」）：自动布线把某信号网（PROG）绕成大回圈，竖线 + 横线把 U1/C1 周边 GND 铺铜切成三块孤岛，相邻地脚盖不上铜、DRC 报 No Connection。此类不要在孤岛内补短线/补孤立孔；对照样板把绕圈信号改回就近短连（去掉绕圈竖/横线），让出走廊后 `rebuildAllCopperRegions()` 重建铺铜连片，地脚即被铜直盖闭环。判定根因靠探针 dump 区域焊盘/走线/孔坐标，比对样板同区域走线拓扑。
    - **照搬样板孔位到拓扑不同的板会压线**：样板缝合孔位是按样板走线几何布的；当前板自动布线拓扑不同，直接搬孔位会压到信号线/焊盘，DRC 恶化到走线压孔、悬空孔、悬空 SMD 焊盘。孤立过孔落不到同网铜（顶层/底层铺铜都被避让切到）会自己变成悬空孔。处置：冲突过滤只看坐标不够，必须按当前走线几何复核；照搬失败后按坐标清单删孔、保留原孔、重建铺铜回退干净。
    - **单脚本超时拆分落盘**：一个脚本内「open 加载 + 改线 + 重建铺铜 + save」容易撞 180s `REQUEST_TIMEOUT`；超时中断发生在 save 之前时磁盘不被改动（先核 `.epcb2` mtime/Length 确认）。稳妥拆两步：第一步改线/改宽 + `save()`，第二步单独 `rebuildAllCopperRegions()` + `save()`，每步独立落盘、可单独回退。
    - **本板实测口径**：19 器件 / 15 网络，双层 GND 铺铜连片；DRC `passed`、8 类违规全 0；82 段走线、2 个贴盘直角（与样板持平）、0 非 45° 斜线；制造资料 5/5。遗留：VIN/BAT 拓扑仍是自动布线绕路、主干未压到样板 1mm 宽；缝合地孔 9 个（样板 33）；自动布线 beta，未人工审载流/可投产。

36. **改版链路的会话稳定性与「假成功」防护（2026-12-29，DeepSeek 模型验证时实测暴露并修复）**：
    - **旧 `Close-AllEdaSessions` 会误关编辑器里的会话**：它把所有 alive 会话都 `--destroy`，包括用户正在编辑器里看的工程（或客户端启动时自动恢复的会话）；关掉可见会话会把客户端一起带走，紧接着开的 CLI 会话就在运行中途被关掉，报 `SESSION_CLOSED` / `SERVER_SHUTTING_DOWN`。已改为只清理 `tests/cases/` 沙盒里的残留会话，用户工程（如 `tests/practice/…`）一律不碰。
    - **同一台机器不能并发跑两个操作 EDA 的任务**：另一个会话的脚本会反复 `open` 同一客户端或重启客户端进程，本会话的 CLI 会话随之瞬断（`SESSION_CLOSED` / `SESSION_NOT_FOUND` / 只剩 crashpad 噪声行导致「CLI 返回非 JSON」）。这类瞬断 `eda.ps1` 的 `Invoke-EdaProject` 现自动重试 3 次（清理沙盒残留后重开）；跑长链路前先确认没有别的任务在占用 EDA。
    - **子脚本失败不能静默**：`run-order.ps1` 原来把 `plan-revision.ps1` / `apply-revision.ps1` 的输出 `| Out-Null` 且不看退出码，子脚本抛错后主流程仍读 `out/` 里上一次的 plan/apply 回包，打印出像模像样的 `Written : True`。现改为：运行前先删本单旧的 plan/apply/report，逐个检查 `$LASTEXITCODE` 和产物存在性，失败即抛错并带出子脚本原始报错。
    - **独立 worktree 的 CRLF 陷阱**：全局 `core.autocrlf=true` 时新建的 worktree 会把文本文件检出成 CRLF，夹具 `.eprj3` 的 SHA256 随之从 `DF3C406F…` 变成另一个值；要在干净基线上复跑哈希一致的验证，先在该仓库 `git config core.autocrlf false` 再检出一份 LF 工作区。

37. **SCH↔PCB 网表比对与 PCB 几何审计门禁（2026-12-29，V4.1.140 半离线）**：
    - **逐脚网表比对固化入口**：`scripts/check-netlist.ps1` → `scripts/js/compare-netlist.js` → `_lib-design.js/compareSchematicPcbNetlist(board)`。输出 `available/pass/schCompCount/pcbCompCount/schPadCount/pcbPadCount/missingInPcb/extraInPcb/diffs/tmpNetCount/tmpMismatch/error`；临时网络 `$1Nxxx` 跳过编号字面比对，按「位号.引脚号」集合双向比对连通性，PCB 多出的临时网络也会进入 `tmpMismatch`。555 成品板基线：19/19 器件、59/59 焊盘、0 缺件/多件/网络不一致、5 条临时网络连通全对（`out/board555-netlist-check.json`）。
    - **PCB 几何审计固化入口**：`scripts/check-pcb-geometry.ps1` → `skills/lceda-polish/scripts/pcb-geometry-audit.js`。稳定回读器件/焊盘坐标与位号 `rotation/reverse/mirror`、走线层向/线宽/同层 90° 拐角/非 45° 斜线、过孔坐标/网络/孔/盘、铺铜边框与目标焊盘数量。555 成品板基线：19 器件、59 焊盘、82 走线、9 过孔、2 铺铜、2 同层直角警告、0 非 45° 斜线、错误级 0（`out/board555-pcb-geometry.json`）。
    - **不可稳定推断项必须进人工复核**：封装 `bodyBBox/fullBBox`、文字字形压盖、铺铜孤岛连通性在当前 CLI 无稳定 getter，脚本放入 `manualReview`；不得用焊盘外接框、DRC 单一结果或近似中心距替代封装几何、丝印目视与投产评审。
    - **三项目回归（2026-12-29）**：夹具 LDO（PCB 未导入，6 器件/14 焊盘缺件属预期）、B3 已导入布线 LDO（6/6、14/14、40 线、1 孔）、Board555（19/19、59/59、82 线、9 孔、2 铺铜）；汇总 `out/verify-three-projects-summary.json`。

## 6 一句话总结

CLI 够用，但它不是「你想怎么改就怎么改」的通用写接口：**能改什么由它的容差判定说了算**。所以本项目的设计原则是——把「能自动做的」做干净（读、比、报告），把「不确定的」显式交回人（review 项、封装变化、被拒原因）。
