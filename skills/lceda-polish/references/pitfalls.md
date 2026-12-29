# 本机实测坑位与接口要点（lceda-polish）

> 环境：Windows，嘉立创EDA专业版 lceda-pro.exe V4.1.128，半离线 HALF_OFFLINE。以下为实测结论，换版本后需复核。

## 会话与打开

- CLI 裸会话 `invoke --code-file` **不含**公共前置；执行业务脚本前，需把 `_prelude.js` + `_lib-design.js`（若用到）+ 业务体拼成临时 JS 再发送。
- 会话在两次调用间可能消失（`SESSION_NOT_FOUND`）；丢失后用 `open --headless false --path <eprj3>` 重新可见打开，拿新 sessionId。
- 工程树装载需要时间，用 `waitProjectLoaded(30000)` 轮询，不要一次性判断。
- **`Cannot read properties of undefined (reading 'isAsync')` 多为上下文瞬时丢失**：同环境 audit/route/place 脚本正常、仅某条脚本偶发该错时，先原样重跑一次恢复；`isAsync` 是 CLI 包装层判断函数异步性时读的字段，底层对象随文档上下文瞬时为 undefined。不要据此判断 modify/getAll 接口不可用；重跑后仍报错再排查 getAll 文档激活与 modify 入参。
- 激活图页：`dmt_EditorControl.openDocument(uuid)` → `waitForDocumentReady(tabId, 20000)`；原理图标签偶发挂起，重试一次可恢复。

## 文档与树定位

- `getProjectInfo()` 返回对象的工程树在 `info.data`，回退 `proj.data`；条目 `itemType === 'Board'`，PCB uuid 在 `board.pcb.uuid`，原理图 uuid 在 `board.schematic.uuid`。
- 图页列表：`dmt_Schematic.getAllSchematicPagesInfo()`，每项 `uuid / name / parentSchematicUuid`。
- 原理图器件 API 必须先激活对应图页，否则报「请先调用 openDocument 激活目标图页」。

## 器件与焊盘读取

- 器件 getter：`getState_Designator / X / Y / Rotation / Layer / Pads / PrimitiveId`。
- **焊盘上没有位号 getter**；早期用「最近器件中心归组」会误判（如 BAT 的 U1.5 被错配成 R3.5）。优先用器件 `getState_Pads`，每项 `padNumber / net`。
- `getState_Pads` 可能返回 null，遍历前 `|| []`。
- 焊盘坐标在 `pcb_PrimitivePad.getAll()` 上，getter `getState_X / Y / PadNumber / Net`；焊盘对象不带所属器件 id，只能按最近中心归组（仅用于包围盒估算，不用于网络归属）。
- 修改器件位置：`pcb_PrimitiveComponent.modify(compId, { x, y, rotation })`；返回对象不反映合并结果，需重新 `get()` 读取。

## 删除图元

- 静态删除：`pcb_PrimitiveLine.delete(ids)`、`pcb_PrimitiveVia.delete(ids)`、`pcb_PrimitivePolyline.delete(ids)`、`pcb_PrimitivePour.delete(ids)`，入参可传 id 数组或对象数组；返回 boolean。
- 走线/过孔实例上没有 delete 方法，必须走类静态方法。

## 板框与铺铜

- 层 id：11 = Board Outline；铜层 1 = 顶层，2 = 底层。
- 板框：`pcb_PrimitivePolyline.create('', 11, polygon, 10, false)`；多边形用 `eda.pcb_MathPolygon.createPolygon(['R', x, y, w, h, 0, 0])` 或折线点串。
- 铺铜：`pcb_PrimitivePour.create(net, layer, polygon, 'solid', false, name, priority, lineWidth, lock)`。
- 重建接口（beta，需文档激活 + 编辑权限）：实例 `rebuildCopperRegions(ids?)`（不含内电层）、`rebuildAllCopperRegions()`（含内电层）、`rebuildCopperRegionsByLayer(layer)`；返回填充图元数组，重建不出填充的边框不在数组里，核对要回读 `getState_PourFills().length`。
- **待复测（早前实测结论）**：无头桥接下 rebuild 曾返回空、填充网格 0，边框可保存；本轮复核官方文档确认接口存在且前置条件是文档激活/有权限，下次进 PCB 先实测 rebuild 并回读 PourFills 数量，再判定无头能否出填充，不预设「重建不出」。
- **不要用 `convertToFill`**：实测会把整板矩形填满并溢出板框，造成大片错误铜皮。
- **过孔**：`pcb_PrimitiveVia.create(net, x, y, holeDiameter, diameter, viaType?)`；通孔 `viaType` 省略或 `EPCB_PrimitiveViaType.VIA(0)`，`diameter > holeDiameter > 0`，非法抛 INVALID_PARAM 不留半成品。底层无器件焊盘群，电源主干若顶层拥挤压邻焊盘，可顶层扇出短线 + GND/电源过孔 + 底层主干绕行。
- **铺铜填充区域 source 是命令式路径，不是顶点数组**：`getState_PourFills()[].path.getSource()` 返回 `[[x,y,"L",x2,y2,...],[...,"ARC",r,...]]` 段序列（L 直线 / ARC 圆弧），不能当 `[[x,y],...]` 顶点直接跑射线法判定点是否在铜箔内；程序化几何覆盖判定前先按段解析 L/ARC。
- **重载工程排除缓存快照**：`session close --session <id> --destroy` → `open --path <eprj3>` 拿新 sessionId 再跑 DRC；若重载后告警消失即异步/缓存快照，重载后仍在才是真几何干涉。

## PCB 焊盘读取与布局诊断（本轮实测）

- **焊盘方法名**：本 build 是 `getAllPinsByPrimitiveId(compId)`，**没有** `getAllPins`（调后者报 is not a function）。pad 原始字段 `padNumber / net / x / y / rotation / pad / hole / holeOffsetX / holeOffsetY / padType / primitiveId / parentComponentPrimitiveId`；getter `getState_X / Y / ParentComponentPrimitiveId`。
- **包围盒几何**：pad 的 `pad` 数组形如 `[RECT, 宽, 高, 0]`（SOP/LED 为 `OVAL, 宽, 高`），宽高单位 mil。矩形/椭圆都按轴对齐包围盒估算即可。
- **间距阈值**：`Spacing.Safe Spacing` 矩阵 SMD Pad × SMD Pad / TH Pad = 0.152mm ≈ 6mil；先 `getCurrentRuleConfiguration()` 取矩阵数值，不要凭记忆写阈值。
- **旋转 ±90/270 器件的焊盘宽高要交换后再算板坐标**：pad `[RECT, 宽, 高, 0]` 的宽高是封装本地尺寸；器件 `rotation` 为 90/270 时，板坐标 x 方向半宽 = 本地高/2、y 方向半高 = 本地宽/2（与 0/180 相反）。不交换会把竖排焊盘算成横排、几何间距整体偏乐观，导致 DRC 报干涉而脚本核算「不贴」。核算前先读器件 `getState_Rotation()`，±90 交换 w/h。
- **DRC `errData.position` 是局部标记点，坐标与全局板坐标对不上，不可用于几何间距核算**；可靠凭据只有 `obj1/obj2` primitiveId + `getAll` 实测走线/焊盘全局坐标。`minDistance/clearance` 可读，但 position 不要拿来反推距离。
- **走线铜边距 ≠ 中心线距**：几何核算是中心线到焊盘边缘的距离，判定干涉要再减线宽半宽（铜边距 = 中心线距 − w/2）；只比中心线距会漏掉 20mil 线压邻焊盘的情况。
- **贴焊判定**：gx = max(0, |dx| - w1/2 - w2/2)，gy 同理；**gx=0 且 gy<阈值** 才告警，两轴都分离的角对角不算贴。只看中心距会把临界/对角误判成重叠。
- **0603 横向件翻转**：`modify` 无 mirror/flip 字段；横向焊盘件 `rotation:180` 左右焊盘互换（等效水平镜像）。翻转后必须回读焊盘 net 确认朝向正确（串联 pad1 朝电阻、指示 pad2 朝外）。
- **贴芯片本地 R/C 的方向判定（2026-12-23 补强）**：芯片引脚旁的电阻/电容，接芯片信号/电源的焊盘端必须贴近芯片，另一端（GND/对外）朝外。摆位后逐焊盘对照芯片脚坐标：若离芯片最近的焊盘是 GND 端、信号端被甩到远端，即方向反置，需 `rotation:180` 左右互换。翻转后必须回读焊盘 net 与坐标，确认信号端贴近对应芯片脚、网络归属未变（pad1/pad2 编号不变、net 跟随焊盘）。翻转连带位号丝印倒置，前期不调，最后所有模块摆完统一回正。此判定不只用于接口下拉电阻，同样适用芯片本地 RPROG/去耦电容。
- **本地去耦件不得封住相邻信号脚出线通道（2026-12-23 补强）**：贴某引脚的电容/电阻沿该引脚外侧摆，不得横压封死去往 LED/对外的信号脚出线方向；但要区分真压叠与边缘轻微投影侵入——只有焊盘/本体互相压叠才必须避让，本地件边缘落在相邻脚下方的轻微侵入，走线用 45° 斜段弯曲绕出即可。**走线可以弯曲，器件小幅错开即可出线**：本地 R/C 不必严格正对引脚，x/y 错开一点、走线斜连即可；不要 fullBBox 一见投影侵入就把件推离芯片，也不要横压引脚封死通道。避免两个极端：横压封通道 ↔ 大距离推外侧。被本地器件横框真正封住的脚（如 BAT 旁电容压住 STDBY_K），再把本地件沿目标脚外侧移开。
- **整组刚体旋转：芯片转了，配套 R/C 的角度和相对位置必须一起转（2026-12-23 补强）**：改芯片朝向时，芯片与本地 R1/C1/C2 是一个刚体组，每件 `rotation += 旋转角 (mod 360)`，位置绕芯片中心同角旋转；禁止只转芯片、配套件留在旧角度旧位置（会出现横放电容贴在竖放芯片旁、焊盘长轴与引脚列不匹配）。旋转坐标变换用标准逆时针公式 θ：局部/相对向量 `(x,y)→(x cosθ − y sinθ, x sinθ + y cosθ)`；θ=270 时 `(dx,dy)→(dy,−dx)`。旋转前先 `getDocumentSource(fpUuid,'project')` 读封装 efoo 源码拿局部 pad1/pad2 的 `centerX/centerY`（工程库 `getGeometry` 的 pads 可能返回空），按公式算候选焊盘方位，落地后必须 `getAllPinsByPrimitiveId` 回读焊盘 net 与坐标，确认信号端贴对应脚、GND 端朝外。
- **芯片本体朝向按电源链最短回路选，不要默认 deg0（2026-12-23 补强）**：摆芯片先读网表分清输入电源脚（VIN）、输出电源脚（BAT/OUT）、指示/信号脚、设定脚（PROG）、地脚，再按板内接口位置定芯片旋转角，使「输入侧朝输入接口、输出/指示侧朝负载」，电源链走最短直线。落地前把芯片依次置 0/90/180/270 逐角 `getAllPinsByPrimitiveId` 回读焊盘相对中心 dx/dy，实测各脚方位（EDA rotation 逆时针为正、y 向上），不要凭封装图记忆推角度。SOP/ESOP 双电源脚（如 TP4056 脚4/脚8 VIN）对角分布是物理限制，任何角度都分居对角，无法同侧。配套 R/C 随芯片同角度重摆，信号/电源端贴对应脚、GND 端朝外。
- **改布局前先清线**：`clearRouting('all')` 清掉旧走线/过孔，再挪器件；旧线不清除会与新布局打架、节点错乱。改完重新自动布线。
- **贴焊根因三类**：① 串联方向反置（电阻 pad2 贴 LED pad2）→ 翻转 LED；② 外围去耦/电阻贴芯片 → 沿远离芯片方向外移 20–30mil；③ 接口 EP 固定脚跨距大（USB-C 左右 EP 宽 78.7mil，会框住中间信号脚）→ 周边件避开 EP 包围盒，临界告警靠拉开 y 间隙解决，不要只挪 x。
- **布线/铺铜变更后必须重建铺铜再 DRC**：旧填充围绕旧走线避让，不 `rebuildAllCopperRegions()` 会误报大片「铺铜到走线/过孔/孔 0mil」间距；重建后再跑 DRC，铺铜相关告警应归零。
- **save 落盘核验**：`save()` 返回 true 不代表磁盘已写；查 `.epcb2` 的 LastWriteTime / Length 是否刷新、尺寸是否变化；必要时重开工程回读走线/过孔/铺铜数量，确认内存态=磁盘态。
- **极速引擎 cluster 缺陷**：ULTRA_FAST（optimization:2）在局部重排（DISCH 类网络）阶段报 `minComps undefined` 崩溃，0 走线提交、画布未污染；与板况/网表/规则无关。退回普通引擎 COMPLETION（optimization:1），不传 engineConfig，走工程默认规则。
- **飞线读取**：`getRatlines()` 返回 `{items:[...]}`，每条 `net / startId / endId / start / end`；条数读 `items.length`，不要把返回对象当数组。
- **二次布线救不回拥挤布局**：普通引擎 `existingPrimitiveMode:'keep'` 只保留既有铜；剩余飞线多为布局拥挤/朝向反置，反复纯布线无效，先回布局拉开间距或翻转器件。
- **复用几何审计口径**：`check-pcb-geometry.ps1` → `pcb-geometry-audit.js` 只回读稳定图元：器件焊盘外接框、走线端点/层向/线宽、过孔坐标/网络、铺铜边框、Designator 属性 `rotation/reverse/mirror`。同层 H+V 才判 90°，跨层换层拐角不计；`bodyBBox/fullBBox`、文字字形压盖、铺铜孤岛连通性无稳定 getter，列入 `manualReview`，不用焊盘外接框或 DRC 单一结果替代人工投产复核。

## PCB 布局舒展性几何校验（2026-12-23 实测）

> DRC 只校验电气间距/贴焊，**不覆盖丝印框（body）互相嵌套、焊盘落入他人丝印、器件整体越框这类目视拥挤问题**；这类必须用封装真实包围盒做几何两两判定，不能只跑 DRC 就判通过。

- **封装几何来源**：`lib_Footprint.getGeometry(fp.uuid, 'project')` 返回 `bodyBBox`（丝印视觉框，判文字/框是否压叠）、`fullBBox`（布局占位框，判器件间距/越界）、`pads`。**第二参必须传字符串 `'project'`**；传工程库 uuid 返回 undefined。工程库封装暂不支持取收藏/扩展库几何。
- **全局 bbox 换算（易错）**：先取局部 bbox 四角点 `(minX,minY)/(minX,maxY)/(maxX,minY)/(maxX,maxY)`，逐点做旋转（`x'=x·cosθ−y·sinθ, y'=x·sinθ+y·cosθ`）再平移到器件锚点 `(gx,gy)`；`rot90/270` 宽高互换。**非对称锚点器件（J1/J2/U1/U2 锚点偏右/偏上）禁止用「中心 ± 半宽」估算**，必须四角旋转平移。
- **两两重叠判定**：轴对齐投影 `ox=min(a.maxX,b.maxX)−max(a.minX,b.minX)`、`oy` 同理；`ox>0 且 oy>0` 才算 body/full 重叠。角对角分离（某轴 ox≤0）不算冲突。分别对 body、full 各跑一遍，body 冲突=丝印嵌套，full 冲突=占位贴压。
- **越界判定**：fullBBox 任一边超出板框 ±1mil 记越界；板框按「内件 full bbox + 固定余量（本轮 25–30mil）」外扩，不足先加大板框，不要把器件硬塞小框。
- **官方 `startAutoLayout()` 本类小板不可用**：作业可跑到 `completed/progress100`，但实测器件被打散到很大范围、J1/U1/U2/LED 旋转错乱、模块顺序打乱、蓝色飞线交叉、丝印倒置；结果只在内存、不落盘。自动布局结果不可直接采用，舒展分区须人工/脚本按分组坐标摆。
- **CLI 截图帧缓存坑**：`getCurrentRenderedAreaImage` 帧可能不刷新（新旧字节数不变、局部缩放不生效）；`zoomToRegion/zoomTo` 后整板视角可能仍是旧帧。局部放大复核不可靠时，以整板截图 + 磁盘 ATTR 属性为准；不要凭一张未刷新的局部帧下结论。
- **落盘核验不能只看 mtime**：`save()` 返回 true，且内容与磁盘无新差异时 mtime/Length 可能不刷新。须直接读磁盘 `.epcb2` NDJSON，比对关键器件的 `x/y/angle` 与 ATTR 的 `angle/reverse/mirror`，确认内存态=磁盘态；只查 mtime 会误判未落盘或落盘。
- **位号朝向判定以磁盘 ATTR 为准**：截图里旁侧网络标签（DISCH/TIMER/CHRG_K 等）的反向字形易被误读成位号倒置。器件位号朝向看磁盘 ATTR 记录：`angle / reverse / mirror` 全 0/false 即正向；`rotation:180` 器件的位号会跟随封装倒置。
- **LED 位号反字根因与纠正（2026-12-23 已落地）**：位号镜像反字不是封装库问题，而是器件被摆成 `rotation:180`，连带把封装库本为正向的位号与本体丝印（阴极斜切）一起镜像。纠正：`modify` 把 LED 改回 `rotation:0`；改前先回读焊盘网络核对极性——pad1（阳极）接串联电阻侧（临时网 `$1Nxxx`）、pad2（阴极）接指示/地（CHRG_K/STDBY_K/GND），绑定未变即不构成极性反接，可安全回正。改后 2D/3D 截图复核位号正向可读。
- **舒展分区参考（555 板）**：接口 J1 置板边一侧；主 IC（U1/U2）居中带；去耦电容/定时阻容分上下带；状态指示 LED 夹在两 IC 之间；串联 R-LED 支路拉开间距；电池座 J2 置板底/板顶独立带，不挤进主器件带。
- **接口端子朝向规则（插线方向）**：Type-C / 电池座必须放板边，**焊盘为尾部、插线腔（头部）朝板边外缘**；插口对着板内器件无法插线。J1 USB-C 开口朝左缘、J2 弯针座插舌腔朝板顶缘为正确方向。TH 连接器焊盘投影可探出板边（基线同样探出），属可接受。
- **J2 翻转 180° 核对**：`modify(compId,{rotation:180})` 两脚焊盘换位；翻转后必须回读焊盘网络确认 pad1=BAT、pad2=GND 绑定未变（不按位置猜网络），再截图复核插舌朝向。

## 布线

### 走线出线方向与拐角（2026-12-23 复盘补强）

- **焊盘正中沿垂直方向出线**：走线从焊盘中心、沿焊盘长边的垂直方向引出（竖排焊盘水平出、横排焊盘垂直出）；禁止从焊盘侧边斜插、或从焊盘顶部/端部垂直进入。连线两个端点必须分别落在两个目标焊盘中心（探针复核端点到焊盘中心距离≈0），中间转折点不要求落焊盘。
- **拐角禁 90°**：方向改变走 45° 斜线过渡或圆弧；两段换向用「主干直线 → 45° 斜段（dx=dy）→ 目标方向直线」三段式，禁止水平+垂直的直角拐角。弧线用 `pcb_PrimitiveArc.create(net,layer,sx,sy,ex,ey,arcAngle,width,...)`。
- **规则前置**：动手布线前先翻 `SKILL.md`「PCB 布局规则速查」走线条目，禁止凭画线习惯直接打直角；摆位改动后必须重跑探针取最新焊盘坐标，不能沿用上一轮端点。
- **接口焊接留空间**：下拉/外围电阻沿远离接口焊盘方向外移，给烙铁留操作空间；间距按封装真实 fullBBox 核算，不按中心距拍脑袋。
- **接口焊盘群出口先水平离群，45° 斜段放群外（2026-12-23 补强）**：Type-C 等竖排焊盘群，信号/CC 下拉走线出口段必须沿垂直焊盘排列方向（水平）先**越过焊盘群外缘**（超出焊盘右/左缘坐标）再拐弯；禁止把 45° 斜段放在焊盘群内部斜穿——斜段会切入相邻同列焊盘（VIN/GND 脚），铜边距可压到 1mil 内出 SMD Pad-Track Clearance。三段式：焊盘中心 → 水平段离群 → 群外 45° 斜段（dx=dy）→ 目标焊盘水平段。整改此类贴焊先删旧斜段，按此重布，再重建铺铜复跑 DRC。

### 同方向信号并排走廊与长斜过渡（2026-12-24 用户成品复盘）

> 背景：用户手绘定稿 555 板（TP4056 U1 + NE555 U2），三条同方向指示/开漏信号 CHRG_K(U1.7)、STDBY_K(U1.6)、OUT(U2.3) 布到板底 LED/R4 排；对照画前基线逐段 diff 得到以下口径。成品 88 段走线、33 过孔、19 器件、0 飞线，DRC real/pour/rat 全 0。

- **同方向多条信号在 y 向分层并排，不挤一条道**：N 条同向走线各占一条横走廊，走廊 y 坐标错开（成品 CHRG_K y620、STDBY_K y640、OUT y666.1，间隔约 20mil）；对应竖道 x 也错开（558/578/598），并排平行、同步拐弯。禁止两条信号共用一条横走廊或竖道贴线；间距不足先在 y 向分层，不靠换层让位。
- **长 45° 过渡替代「短折 + 避让竖道」**：竖道末端直接一条长 45° 斜段（dx=dy）落到横走廊，横走廊再一条长斜段落到目标焊盘；中间不设避让竖道 + 两段短 45° 折。成品 CHRG_K 9→7 段、OUT 11→9 段，碎拐角消失。先画整条 45° 斜线，再在端点接横/竖直线；段数越少、斜段越长越顺。
- **避让邻近地盘：走廊下沉 + 长斜跨越，不在盘旁留竖向避让道**：走线要经过邻近 GND 地盘（J1 地脚）时，把横走廊整体下沉到该盘 y 范围以下，再用长斜段斜进目标盘；不要在地盘旁留一条竖向避让道（竖道 + 两段短折）——这是上一轮失败画法：竖道偏折才压线，拉直又压盘，段数多、拐角碎。判据：走廊 y 落在地盘 y 投影之外，斜段三角形投影不与地盘相交（三角禁区算法见下一节）。
- **出线三段式（成品口径）**：盘正中水平出线 → 45° 转竖道 → 竖道并行 → 45° 长斜过渡 → 横走廊；焊盘内只留短竖道直落，斜段一律放在焊盘群外缘空地。
- **指示/开漏信号优先纯顶层**：电平指示、开漏拉 LED 支路等信号全部走顶层；只有 VIN/TIMER 等顶层被电源骨架/器件密集切碎的网络才换层，且换层拐角必须落在过孔孔位（跨层节点），同层走线不形成 90°。成品底层仅 VIN 3 段、TIMER 2 段，均为被迫换层。
- **DRC 全绿不是终点**：合规（0 spacing、0 飞线）只过几何门禁；还要复核布线实践——同组信号是否并排平行、间距是否均匀、拐弯是否一致、段数是否最少、有无多余碎折。一度以为顶层封死要换层，实际靠 y 向分层 + 长斜过渡三条信号都在顶层并排走通；通道是否封死以终点盘边界、逐层坐标核对 + DRC 实测为准，不凭纸面网格断言。
- **层选择口径**：信号优先顶层；底层主要承载 GND 铺铜与被迫换层的电源/信号主干。

- 两条路径：① `autoRouting(props)` 阻塞到结束，常规引擎内部 900s 硬上限，CLI `--timeout` 覆盖不了，超时/取消不保留已算几何；② `startAutoRouting(props)` 作业模型，立即返回 jobId，轮询 `getAutoJobStatus`，**几何只在 `completed` 提交**，超时/失败/取消丢弃。
- 极速引擎 `optimization:2`（ULTRA_FAST）忽略 `RoutingNets/cornerStyle/layers/ignoreNets`，线宽/层向/差分对走 `engineConfig`；常规引擎才认这些 props（`RoutingNets/ignoreNets/cornerStyle/optimization`）。
- 布线耗时随板复杂度变；CLI invoke 默认 60s 不够，显式传 `--timeout 300000`；作业模型按状态轮询，不要固定 sleep。

### 电源线宽分档与加宽间距违例（2026-12-23 实测）

- **读走线前先激活 PCB 画布**：`pcb_PrimitiveLine.getAll()` 前必须 `activateDoc(board.pcb.uuid)`，否则内部取当前文档 null，抛 `Cannot read properties of null (reading 'map')`。getter `getState_PrimitiveId/Net/Layer/LineWidth/StartX/StartY/EndX/EndY`，线宽单位 mil。
- **普通自动布线不能按网络定线宽**：props 无网级线宽字段；网络类 `Track` 存规则名，规则配置 `Physics.Track` 只有一组 min/default/max。线宽只能走线级 `modify(id,{lineWidth})`，改后重新 `get()` 读回。
- **10mil 密网格直接加粗电源线会压线/压焊盘**：本板 Track-Track 间距 0.102mm、Track-SMDPad 0.152mm；VIN 10→39mil(1mm) 出 41 项 Clearance（0 连接错误，网没断）。口径：板内长距离主干留宽线，连接器/芯片扇出贴焊盘段收窄 10mil；改完 `rebuildAllCopperRegions()` 再 DRC 清零。
- **DRC 违例定位**：id 在 `errData.obj1/obj2`（兜底 `objs`）；`obj1.suffix` = `(网络): e序号`；`errData.position/minDistance/clearance` 为位置/实测间距/应达间距。
- **磁盘 LINE 记录**：头 `||` 属性段（分隔符双竖线 `||`，非 `|||`）；字段 `netName/layerId/startX/startY/endX/endY/width(mil)`，线宽在 `width`。
- **载流参考（1oz 外层，经验值非工具强制）**：10mil≈1A、20mil≈1.4A、1mm≈2.5A；1A 主回路保守 1mm，扇出段收窄。线宽以实际电流+官方载流曲线为准。
- **分档口径（555 板本轮落地）**：先按探针取新布局 U1 VIN/BAT、U2 BAT 焊盘坐标；VIN 主干 39mil(≈1mm)、距 VIN 焊盘 8mil 内的扇出段 20mil(≈0.5mm)、BAT 16mil(≈0.4mm，静态 mA+LED 支路约 7–8mA)、其余 10mil。判据：线段任一端点距任一目标焊盘 <8mil 记近焊盘段。
- **加宽→违例→收窄闭环**：分档加宽后必出 Clearance（本轮 59 项：Track-Track 13、SMD Pad-Track 37、Track-Via 1、TH Pad-Track 6、Hole-Track 2；0 连接错误、网未断）。流程：加宽 → `rebuildAllCopperRegions()` → DRC 取违例走线 id → 违例的 VIN/BAT 段 `modify` 收窄 10mil → 重建铺铜 → DRC 清零。最终实测分组：VIN 39×8、20×3、10×19；BAT 16×9、10×13；GND 由双层铺铜承载。收窄后必须回读磁盘 NDJSON 分组核对内存态=磁盘态。
- **近焊盘距离阈值随布局变**：摆位改动后必须重跑探针取最新焊盘坐标，不能沿用上一轮坐标；阈值 8mil 为本板扇出密度下的折中，密集区可降到 6mil 减少被收窄的主干段。
- **普通引擎自动布线按最小线宽出铜（2026-12-23 实测）**：COMPLETION 普通引擎不传 engineConfig 时，新增走线线宽落规则 min（本板 5mil），不是 default 10mil；跑完必须按网络线宽分档（VIN 主干 39mil≈1mm、BAT 16mil、其余 10mil）走线级 `modify` 加宽，再重建铺铜复跑 DRC。加宽后必出 Clearance，违例段再收窄。
- **拥挤布局的线宽上限（2026-12-23 二轮实测）**：器件挤在下半板、邻焊盘间距仅 0.11–0.56mil 时，贴盘扇出段两侧夹邻盘只能 10mil；空旷主干段上限 20mil——推到 24mil 即出 Track-Track 压线（主干旁有 CHRG_K 等走线）。本轮两轮试宽：6 段夹盘段推 20mil 压 SMD Pad 回退 10mil，5 段主干推 24mil 压邻走线回退 20mil；最终 VIN 20×5 / 10×20、BAT 16×3 / 10×10。要上 1mm(39mil) 主干只能改布局给 VIN 留独立宽通道，纯走线级加宽在当前几何下无解。判据仍按「端点距目标焊盘 ≤10mil 记贴盘段」；线宽能否放宽以 DRC Safe Spacing 为准，不靠肉眼估。
- **自动布线残留飞线先按网络归类**：跑完 `getRatlines()` 逐条看 net；GND 飞线属预期（留铺铜），非 GND 未通段多为布局通道被器件封死，先回摆位拉开间距，不要反复纯布线。
- **包装脚本用 pwsh 7**：`ConvertFrom-Json -AsHashtable` 在 PS5.1 报参数找不到；命令行内联 `$var` 会被外层 shell 吞，复杂解析写 `.ps1` 用 `pwsh -File`。

### 电源线封信号脚 → 底层跨层绕行（2026-12-23 实测）

- **判定**：某电源主干沿芯片一列外侧竖走，封住同列信号脚的水平出线通道时，先探针量信号脚到相邻器件/EP 的可用缝宽；顶层外侧让道空间不足就改**底层跨层**：顶层焊盘扇出短线 → 通孔过孔 → 底层竖/45°斜/横三段绕行到目标脚同侧 → 第二个过孔回顶层。底层无器件焊盘群，通道比顶层宽裕；电源线允许走底层，只是优先顶层。
- **过孔定位**：过孔落在信号脚焊盘列外缘、底层既有走线外侧的空地，避免压邻焊盘/既有铜；通孔 holeDiameter>0、diameter>holeDiameter（本轮孔16/环32mil）。
- **新建段与既有段重合会被 API 原生分割合并吞掉**：先建底层三段 + 两枚过孔，再补顶层两段短接；补建时若新段端点与旧桥段重合，删除旧桥会把新段连带删掉。稳妥顺序：先确认新路径连通 → 再删旧桥 → 旧桥清空后第三次补建被吞的顶层短段，最后回读确认新路径 5 段 + 2 过孔全在、VIN 无飞线。
- **底层通道也会被既有走线占住**：另一条信号（STDBY_K）已用底层斜跨对角线 + 竖线占住避让空间时，把另一条拥挤信号（CHRG_K）也转底层会在同层相交压线、过孔压既有竖线（本轮 DRC 实测 2 条新 spacing，mind 0/0.151mm）。CLI 手工绕不开时**全部回退**（删新过孔+底层段、重建顶层段），不要硬留；该临界压线列入待办，结合器件位置在编辑器目视微调或随下次布局调整一并处理。
- **底层空旷段加宽**：跨层路径落在空地的底层段可按主干档加宽（本轮 30mil≈0.762mm），夹盘顶层短段维持 20mil；改宽后 `rebuildAllCopperRegions()` 复跑 DRC，确认无新间距违例。

### 拥挤信号网两层绕行：先画既有铜占位再定通道（2026-12-23 实测）

- **手工绕线前先把既有走线按层画成占位线**：新线要转一层，先在草稿上标出该层既有走线的竖段 x 区间、横段 y 区间、斜段方程；横段必须跨过某根竖段 x 坐标时，同层十字交叉必出 Track-Track mind 0 压线（不能只看横段中点到竖段的距离，横段端点行程会跨过竖段）。横段通道只能落在既有竖段两端端点之外，或斜段三角形投影之外。
- **斜段会封出三角禁区**：45° 斜段两端点 (x1,y1)→(x2,y2)，其中心线方程 y=y1+(y2-y1)(x-x1)/(x2-x1)；新横段 y=Y 与斜段交点 x=x1+(Y-y1)(x2-x1)/(y2-y1)，交点落在新横段 x 区间内即相交。要绕斜段，横段 Y 必须在斜段两端 y 范围之外，不能只比端点处垂直差。
- **两层都被占住即 CLI 无解**：顶层既有竖/斜段封死芯片下排脚的出口三角区、底层另一条信号斜跨对角线占住底层通道时，新网无论走顶层还是底层都会与既有同层线交叉；此时不要再换 y 坐标反复试（本轮 y520 撞竖段、y450 撞斜段两轮 mind 0），按失败处理：**全量回退**（磁盘备份覆盖 → close --destroy → open 重载 → 复核段数/飞线/spacing 回到基线），把该网列入"待布局拉开间距后再布"，交编辑器目视调整器件位置。
- **回滚必须落磁盘**：未显式 `save()` 时 CLI 后台也会自动把改动写进 `.epcb2`（本轮未 save 磁盘仍从 622020 涨到 623094）；回滚不能只关会话，必须用备份文件覆盖磁盘后再重载，重载后回读段数、飞线 net 集合、spacing 条数确认与基线一致。
- **铺铜与新走线 mind 0 多为未重建**：新建走线落在旧填充区内时，DRC 报 `Copper Region(Filled) ↔ Track mind 0 cl 1`；先 `rebuildAllCopperRegions()` 再判定，不要误当成走线干涉。


## DRC / ERC

- PCB：`check(strict, false, false)` 返回布尔门禁；详细模式 `check(true, false, true)` 返回**分组树**，顶层长度是违规类别数而非违例总数，无违例为空数组/空树，逐条读子项。
- 原理图：`sch_Drc.check(true, false, true)`。规则名常见：
  - `ONENETNAME`：同一网络重复打网络标签（标签式原理图常见告警）。
  - `OBJECTOUTSIDESHEET`：器件/标签落在默认图框裁剪范围外，需收进图框或调整页面图框。
  - `CHECKFLOATPIN`：悬空脚；接口类 NC 脚属设计预期，需在交付说明列明。
- 原理图 DRC 本环境可跑通（约 0.3s）；不要预设它超时。

### ATTRMATCHCODE 匹配码告警（第十六轮实测）

- **先查实例 Name 属性公式与可见性，不要先怀疑库归属**：取一颗同类型正常件（如 R2）与告警件（如 R5/R6）逐项对比实例属性。标准件 `Name = "={Value}"`（公式，自动显示阻值）、`valueVisible=true`、`keyVisible=false`、有 x/y 坐标；告警件常被写成硬编码型号字符串（如 `0603WAF1003T5E`）、`valueVisible=false`（值被隐藏）、无坐标。匹配码校验比对的是这个属性。
- **修复两步**：① Source `sch_SourcePrimitiveComponent.update` 把 `Name` 改回 `={Value}`；② Source `updateAttribute` 打开 `valueVisible=true`、`keyVisible=false`、补齐 x/y（坐标对齐同排正常件：Designator 在下、Name 在上，竖向差 20）。改完 `waitForPersistReady` + `waitForAllDocsConsistent`，重跑 DRC 确认 `match:[]`，再导出截图目视阻值已显示。
- **判定项不在库归属 user/client 字段**：磁盘补 DEVICE/SYMBOL 副本的 `user/client`、META `3D Model` 后缀，重载后告警依旧；`replace`、`remove+add` 会复用工程库私有副本、不刷新标准归属；`LIB_Device` 的 get/modify/delete 作用不了工程库私有副本（仅个人库可改）；本 build 无器件标准化/刷新库归属 API。这些对匹配码都无效。
- **属性可见性排查**：`.esch2` NDJSON 内 `id:"ATTR"` 记录，`parentId`=器件 primitiveId，字段 `key/value/keyVisible/valueVisible/x/y`；可见性在磁盘 ATTR 记录上，组件 `getState_*` 不直接暴露。对照正常件逐字段比对即可定位被隐藏/缺坐标的属性。
- **Name 公式取的值在 OtherProperty.Value**：部分告警件 Value ATTR 记录 `value=null`，阻值存在 OtherProperty 内；`={Value}` 公式渲染时取 OtherProperty 的值，画布显示以截图为准，不要因 ATTR value=null 误判公式失效。

## 网表读取与 PCB↔原理图逐脚比对

- **先激活原理图图页再读网表**：未激活时 `sch_Netlist.getNetlist()` 返回**空字符串**（len=0，type string），不是 JSON；直接 `JSON.parse` 报 "Unexpected end of JSON input"。先 `activateDoc(board.schematic.page[0].uuid)` 再读。工程树 `board.schematic.page[]` 每项 `uuid/name`。
- **JLCEDA JSON 结构（V4.1.128 实测）**：`components` 是**对象**（内部 uid → 器件），**不是数组**；器件 `{ props, altLibs, pinInfoMap }`。位号在 `props.Designator`；引脚在 `pinInfoMap`（键=引脚号），每项 `{ number, name, net, pinClass, props }`。早期按数组遍历会报 "object is not iterable"。
- **PCB 侧取焊盘**：`pcb_PrimitiveComponent.getAll()` → 逐件 `getAllPinsByPrimitiveId(compId)`，pad 字段 `padNumber / net`。
- **逐脚比对口径**：① 器件级：sch 有 pcb 无 = 缺件，反之多余；② 焊盘级：同名 pad 网络不一致 = 告警；③ 临时网络 `$1Nxxx` 两侧编号可能不同，**跳过字面编号比对**，改按「`位号.引脚号` 排序后 join 成集合」比对连通关系，集合相等即连通正确。
- **固化链路**：复用函数 `_lib-design.js → compareSchematicPcbNetlist(board)`；定稿复核命令 `pwsh -File scripts/check-netlist.ps1 -Project <工程.eprj3> -Out out/<板名>-netlist-check.json`，结果含 `available/pass/schCompCount/pcbCompCount/schPadCount/pcbPadCount/missingInPcb/extraInPcb/diffs/tmpNetCount/tmpMismatch`。PCB 最小闭环与手动摆位链路在导入变更后自动调用同一函数，结果写入 `schematic.netlistCheck`。
- **本次基线（555 呼吸灯板）**：19 器件 = 19 器件，59 引脚 = 59 引脚，0 缺件/0 多件/0 网络不一致，5 个临时网络连通性全对。证据 `out/board555-netlist-check.json`；比对脚本 `scripts/js/compare-netlist.js`。
- PowerShell 解析含空字符串网络名（`""`）的 JSON 会报错，必须用 `ConvertFrom-Json -AsHashtable`。

## 库器件

- 文档类名是 `LIB_Device`（写 `lib_Device` 报 DOC_QUERY_FAILED）。
- `batchSearchDevices` 在本 build 有问题；用 `getByLcscIds(id)` 取详情，封装/归档/厂商在 `otherProperty`。
- 库 uuid：`lib_LibrariesList.getSystemLibraryUuid()`。

## 截图

- PCB：`dmt_EditorControl.getCurrentRenderedAreaImage(tabId)` → `arrayBuffer()` → base64。
- **原理图（本 build 打通链路）**：`sch_Document.renderRegion(options)`，options 必须带身份三段 `projectId / schematicName / pageName`，缺任一报 `PARAM_REQUIRED：缺少 pageId 或 schematicName+pageName`；另带 `format:'png'`、`region:{minX,maxX,minY,maxY}`（单位 10mil，整页可取 0/1170/0/825）。
  - 返回信封 `{ok:true,value:File}`；**File 不能穿 JSON 边界回 Node**，必须在 EDA 进程内直接落盘：`sys_FileSystem.saveFileToFileSystem(dir, file, name)`（CLI 启动的窗口带会话 id 可跳路径白名单；目录结尾反斜杠 + fileName 定文件名）。
  - 旧链路 `sch_ManufactureData.getPngFile(name)` 在本半离线构建无头超时；`renderRegion` 早期版本取不到可跨进程 File，以本身份+落盘链路为准。
- 截图前 `zoomToBoardOutline()`（PCB）或等待图页就绪（`waitForAllDocsConsistent`），再延时取图；导出图超大先等比缩到长边 ≤6000px。

## 原理图几何审计

- 包围盒 getter：`sch_Primitive.getPrimitivesBBox([id])` → `{minX,minY,maxX,maxY}`，笛卡尔坐标、y 向上、单位 10mil；器件/矩形/文本/浮动属性都可取。
- **必须排除图框 sheet 器件**：`getState_ComponentType()==='sheet'`，锚点 (0,0)、bbox 覆盖整页；不排除会和所有标题/标签误报相交。
- **浮动网络标签**：`sch_PrimitiveAttribute.getAll()` 里 `ParentPrimitiveId` 不属于任何器件、`Key==='Name'` 的才是独立标签；跳过 `x==null` 或 bbox 缺 minX 的空属性，否则多出一条 anchor=null 越框误报。
- **文本锚点方向**：LEFT_TOP 锚点对应文字**顶边**（=bbox maxY），文字向 −y 方向延伸一个 fontSize 字高。标题放框外上方时，锚 y = 框顶 + 间距 + 字高；锚在框顶下侧会让文字伸进框内压器件。
- **框体外扩口径**：包围盒要取器件本体 **∪ 标签文字完整 bbox**，不能只取标签锚点；右侧短桩标签文字朝右生长，只按锚点外扩会贴边/越框。建议余量左右 16、底 12。
- **模块矩形 Y 坐标方向**：y 向上为正，`spec.box.y` 存框的下沿、`h` 向上增长；`sch_PrimitiveRectangle.create(x, topY, w, h, ...)` 的第二参是 TopLeftY，必须传 `box.y + box.h`。直接传 `box.y` 会把整框向下平移一个高度，审计表现为器件/标签全部 `compOutsideBox / labelOutsideBox`。
- 相交判定用轴对齐包围盒：`!(a.maxX<=b.minX || b.maxX<=a.minX || a.maxY<=b.minY || b.maxY<=a.minY)`。贴边/越框阈值 margin 取 6 单位。
- 通用脚本：`scripts/sch-layout-audit.js`，返回 `counts`、`page`、`erc`、`manualReview` 与 `issues`（missingSheetFrame / missingModuleBox / missingModuleTitle / titleBarMissing / duplicateDesignator / missingDesignator / blockRefMismatch / titleOverlapComp / labelOverlapComp / labelNearComp / labelOverlapWire / labelOverlapFlag / labelOverlapLabel / labelBorderTight / labelOutsideBox / compOutsideBox / titleInOtherBox / boxOverlapBox / titleOverlapTitle / ownLabelOverlapComp / ownLabelBorderTight / ownLabelOutsideBox）。
- **图框存在性门禁**：先数 `ComponentType==='sheet'` 图框并回读 `getSchematicPageInfo`；`showTitleBlock===false` 或 `titleBlockData` 为空，即使没有几何相交问题也要报 `missingSheetFrame`。
- **模块框存在性门禁**：有 `spec.blocks` 时按标题清单核对模块框与标题；无 spec 但器件≥4 且矩形为 0，报 `missingModuleBox`。审计不能只检查已有框体的相交/贴边，空框工程必须被拦下。
- **标题栏/位号/归属门禁**：`titleBarMissing` 检查 Company/Version/Size/Width/Height/Border 回读值；`duplicateDesignator` 查重复位号，`missingDesignator` 查普通器件缺位号；`blockRefMismatch` 按 spec.blocks.refs 核对期望位号是否落在对应框内，以及普通器件是否有模块归属。
- **自动审计边界**：脚本只能做几何、存在性、位号归属、电源/地符号缺失和同框直连提示；datasheet 参数范围、封装极性、BOM 替代料、版本变更记录无法由几何图元推断，必须进入 `manualReview` 人工复核，不能脚本空结果就判定可投产。
- **电源/地符号门禁口径**：`netflag` 实例按网络名/标签值归入符号集合；`GND/AGND/DGND/PGND/Earth` 缺 Ground 符号、`VCC/VDD/VIN/VBAT/BAT/VBUS/VPP` 缺 Power 符号时报 `missingPowerGroundSymbol`。门禁只报网络一次，不逐个重复标签刷屏。
- **同框直连门禁口径**：spec 网络全部引脚归属同一 `blocks.title` 时，判定为同框内部网络；按网络名汇总所有导线端点，只要该网络导线端点贴近两个不同器件引脚即视为直连（T 型网络会拆成多条线段，不能要求单条线段碰到两个引脚）。若只剩短桩 + NetLabel，报 `internalBlockNetLabel`。跨框信号允许标签；门禁不能把跨框网络误判为必须直连。
- 新建工程补图框：`modifySchematicPageTitleBlock(true, { Size: {showTitle:true,showValue:true,value:'A4'}, Company: {...}, Version: {...} })`；`Size` 是写入专用 key，不回读在 `titleBlockData` 中，非法尺寸会抛 TypeError。

### 标签检测盲区（2026-12-22 复盘补强）

- **符号自带标签必须纳入检测**：旧脚本按 `parent ∈ 器件集` 把挂在 netflag 上的 Name 属性整体排除，导致 BAT/VIN/GND 符号标签贴器件、压导线、压其他符号一律漏报。正确口径：parent 属于 netflag 的单独收进 `flagLabels`，与独立网络标签一起参与近距/相交/压线判定；只有 parent 属于普通器件本体的属性才跳过。
- **近距判定只认同轴贴边，禁止用 `min(dx,dy)`**：x 投影重叠才看竖向间隙，y 投影重叠才看横向间隙；两轴都分离的角对角不算贴边。旧写法 `gap=min(dx,dy)` 在某轴重叠时返回 0，会把全页标签×器件误报成海量近距。
- **新增三类 issue**：`labelNearComp`（标签贴器件本体，同轴 gap ≤2 单位约 20mil）、`labelOverlapWire`（标签 bbox 压水平/竖直导线段）、`labelOverlapFlag`（一个符号的标签压到另一个符号本体，排除自身所属符号）。
- **导线参与检测**：`sch_PrimitiveWire.getAll()`，`getState_Line()` 为扁平 `[x1,y1,x2,y2]`；线段与标签 bbox 相交用轴对齐框判定（导线只水平/竖直）。
- 脚本全绿仍不等于目视通过；贴线、贴器件这类浅间隙要逐区放大截图复核，不能只信相交审计。

## 原理图成熟工程复核边界

- **ERC/DRC 只汇总规则结果**：`sch_Drc.check(true, false, true)` 不可用或报错时，审计结果必须保留 `erc.error`；不能把接口失败写成“ERC 通过”。NC 悬空脚若属设计预期，要在交付说明逐条列出，不静默吞掉。
- **符号-封装一致性需人工对照**：几何审计能看到位号、引脚坐标和标签，但不能证明原理图引脚号与 PCB 封装焊盘一一对应；仍需走网表逐脚比对，并人工核对第一脚、极性方向。
- **参数与 BOM 不在几何门禁内**：充电电流、振荡周期、LED 限流、电容耐压、上下拉/分压阻值要按 datasheet 或公式复核；BOM 的型号、参数、封装、编号、替代料由原理图库属性和人工复核共同确认。
- **版本与变更记录独立核对**：原理图标题栏、PCB、BOM 版本号必须一致；改版记录要写清器件/网络/参数变更原因，旧版交付物不覆盖。
- **就近原则是布局规范，不是自动判决**：审计可标出器件所属模块和明显越框；某颗去耦/滤波/设定阻容是否“够近”，需结合对应引脚网络和截图复核，不能只看中心距离。

## 电源/地 NetFlag 符号

- 接口：画布层 `sch_PrimitiveComponent.createNetFlag(identification, net, x, y, rotation, mirror)`；源数据层 `sch_SourcePrimitiveComponent.addNetFlag({ branchUuid:'', projectId, schematicName, pageName, type, net, x, y, rotation, mirror })`。`x/y` 是**引脚落点坐标**（非符号中心），符号本体在引脚外侧。`identification/type` 用 `'Power'` / `'Ground'`；无分支工程源数据身份必须显式带 `branchUuid: ''`。
- **NetFlag 不能走 `modify`**（报错「仅当器件类型为元件时允许使用该函数进行修改」）；要改位置/方向只能删后重建。其 `addIntoBom:true` 但 BOM 导出会自动排除，无需关闭。
- 方向映射（实测 4 向样板，rotation 单位度）：
  - Power：rot0→引脚朝下(D)、rot90→朝左(L)、rot180→朝上(U)、rot270→朝右(R)。
  - Ground：rot0→朝上(U)、rot90→朝右(R)、rot180→朝下(D)、rot270→朝左(L)。
  - 引脚朝左（符号在左）：Power 用 rot270、Ground 用 rot90；引脚朝右（符号在右）：Power 用 rot90、Ground 用 rot270。
- **rotation 必须以 canvas `getState_Rotation()` 实测为准**；探针/快照里缓存的 rotation 字段可能不准（实测出现快照 0、实际 270）。摆符号前先读实测朝向，不要凭旧记录直接定 rotation。
- **符号摆完必须回读 bbox 复核**：左侧入框短桩若把 Ground 转到 body 朝外（rot270），本体可能落到图纸框外并触发 `OBJECTOUTSIDESHEET`；应改成 body 朝框内的方向，符号本体不得压住 stub 导线。
- 挂符号后，原来引出的短线段 stub 和文字网络标号必须一并删净，否则符号与旧线段/标签叠放形成遮挡；任何图元零遮挡。
- **叠压间距基准**：相邻引脚竖向间距 10mil，符号本体竖向高约 21mil，同侧贴放 bbox 必然上下侵入；不叠需竖向错开 ≥20mil（配竖直短引线）或横向分置器件两侧。窄列同侧无法竖向全拉开，不要硬挤。

## 删除与导线附属属性

- `delete` 必须传**完整 16 位 primitiveId**；短前缀匹配不到，返回 false 且线段 + 文字标签残留。
- 删除导线会连带删除其附属 Name 属性（Attribute 类本身无独立 delete 方法）。
- 导线 `create` 不传 net 时跟随端点网络；跨多段同网络会被 EDA 合并成一根 polyline。
- 空 Name 属性 bbox 全 0（minX=maxX=minY=maxY=0），审计与框体计算必须过滤，否则误报越框。

## Source 层整模块平移（V4.1.128 实测）

- Source `sch_SourcePrimitiveComponent.update({identity, primitiveId, x, y, rotation, mirror})` 可直接平移 netflag 与器件（canvas `modify` 对 netflag 报「仅器件类型 COMPONENT 允许」，Source update 不限类型）；写后 `waitForPersistReady` + `waitForAllDocsConsistent` 再读。
- `sch_SourceDocument.transformFunctionGroup({groupId, dx, dy})` **只平移组成员器件本体**，不连带符号/导线/标签/矩形；器件移走后连线端点不跟随，会扯断连通（实测 J1 八脚悬空、GND 19→13、VIN 7→5）。整模块平移**不可**用此接口。
- Source Wire / Rectangle / Text 仅 add/remove，**无 update**；Attribute 网络标签有 `updateNetLabel(primitiveId/x/y/rotation/net)`。注意区分 Source 层与 canvas 层：
  - **canvas 层矩形** `sch_PrimitiveRectangle.modify(id,{topLeftX,topLeftY,width,height,cornerRadius,rotation,color,fillColor,lineWidth,lineType,fillStyle})` 可直接平移/改尺寸，无需 remove 重建；改后重新 `get()` 读回。
  - **canvas 层文本** `sch_PrimitiveText.modify(id,{x,y,content,rotation,textColor,fontSize,bold,italic,underLine,alignMode})` 可直接平移/改内容，无需 remove 重建。
  - Source 层矩形/文本才是仅 add/remove。
- **零长度桩导线**（器件引脚与重合符号引脚的结点，line 两端同坐标）：删除即断连，器件引脚与符号脱离网络；`wire.add` 两点同坐标会被跳过（长度 0 线段不写入）。桩导线不可删，且 Source 层无平移接口——整模块连线平移在本 build CLI 不可靠，整体移动应在客户端 GUI 框选拖拽（自动连带连线）。
- **canvas 导线 modify 可改端点（区别于 Source Wire）**：Source `sch_SourcePrimitiveWire` 仅 add/remove；但 canvas `sch_PrimitiveWire.modify(primitiveId,{line,net,color,lineWidth,lineType})` 支持改线段端点，读回端点顺序反转、规格化坐标。
- **modify 端点偶发不落地（实测）**：零长度桩导线 modify 到非零长度，若符号已先移开、目标端点悬空，端点可能不被写入（读回仍是两端同坐标的旧桩）；符号脱离网络后对应引脚从网表消失。替代路径：`Source Wire.remove` 旧桩（完整 16 位 id）+ `Source Wire.add` 新导线（两点不同坐标，line 扁平 `[x1,y1,x2,y2]`，不传 net 跟随落点）。改完必须 verify 网表确认引脚仍在原网络。
- **顺序**：先 `Wire.modify/add` 把导线端点接到新位置，再 `Component.update` 移符号到该端点；反过来符号先悬空、导线端点容易不落地。每步后 `waitForPersistReady` + `waitForAllDocsConsistent`，逐条 `get()` 回读导线端点与符号坐标。
- **CLI 精细局部平移可行（已实测成功）**：只平移模块内一侧下拉簇时，不必整模块搬动。分步组合：① 器件/netflag 走 Source `update`（其 Name/Designator/引脚属性**自动联动**跟随平移，实测 R7/R8 +20 后属性同步到位，无需手动挪标签）；② 导线走 canvas `modify` 改端点；③ 矩形/文本走 canvas `modify` 平移。每步后 `waitForPersistReady` + `waitForAllDocsConsistent`，再 verify 网表回到基线、无悬空。
- **批量 modify 必须逐条 get 回读复核**：一次循环 modify 多条导线时，个别线段端点可能未生效（实测 a7f8 首次读回仍是旧 x50，单独重试才到 x70）；不能只看 modify 调用 ok，逐条 `get()` 比对端点坐标，未生效的单独重试。
- 整模块（含零长度桩导线）平移仍不可靠；局部簇平移按上面三步即可，桩导线保持原位不动。
- 磁盘覆盖 `.esch2` 不会让已开编辑器重载内存乱版；回滚流程：备份覆盖磁盘 → `session close --destroy` → `open --path` 重载 → verify 网表回到基线。

## Source 导线 add / 重建附加坑位（第十一轮实测）

- **`Source sch_SourcePrimitiveWire.add` 带 net 参数时，会在新导线桩上自动生成一个独立 NetLabel**（NETLABEL，parent=导线）。该标签与落点 NetFlag 自带标签重复，会压引线/相邻符号；每根重建线后必须用 `sch_SourcePrimitiveAttribute.removeNetLabel({identity, primitiveId})` 把这个自动标签删掉，导线 net 由落点符号保持。
- **canvas `Wire.modify` 端点在本工程多次不落地**：调用返回 ok，但 `getState_Line()` 读回仍是旧坐标；重复重试 modify 无效。可靠路径是 `Source Wire.remove` 旧线（完整 16 位 id）+ `Source Wire.add` 两点不同坐标新线（带 net）重建，改完逐条 get 回读端点与网络名。
- **导线 modify 后网络名可能被重置丢失**：桩导线 net 变空、引脚掉进临时网络 `$1Nxxx`；处理方式为 remove 旧线 + add 带 net 的新线重建，再 verify 对应引脚回到原网络。
- **零长度桩导线**：modify 被跳过；两点同坐标 add 被跳过（长度 0 不写入）；删除即断连。需用两点不同坐标短线（如 `[185,y,186,y]`）连通。
- **探针定位 J1 类库器件**：`getAll` 后按 Designator 匹配可能找不到（属性投影不一致），直接用固定 primitiveId 匹配；库自带 Pin Number 标签 parent 就是该组件 id。
- **临界相切 ≠ 真遮挡**：bbox 0.5 单位相切、标签左缘与引线端点相交 2–3 单位，多为库默认贴边排版；自动审计报出后必须放大截图目视，区分「文字/图形真压盖」与「bbox 相切未穿字」。窄列（引脚间距 10mil < 符号本体高 21mil）并排符号的 bbox 临界侵入属结构性拥挤，CLI 拉开空间有限，需向用户说明后保留。

### 合并符号重制（第十二轮实测）

- **同侧两个引脚必须并入同一条合并折线才并网**：把两脚拆成「一条折线 + 一条独立水平直线」时，独立水平直线即便端点落在结点上，后一脚仍会掉进临时网络 `$1Nxxx`（实测 J1.B9→`$1N345`、J1.B12→`$1N347`）。正确做法：同侧两脚的走线端点写进同一条 `Wire.add` 的折线点序列（如 `[[105,580],[74,580],[74,550],[68,550],[105,550]]`），由一根 polyline 完成合并。
- **旧导线 net 字段常为空（跟随端点网络）**：删旧线时按 `net==='VIN'` 这类网络名过滤会漏匹配（空 net 线被跳过，新旧线并行叠放）。定位旧线必须按 8 位/16 位 primitiveId 全量 `getAll` 比对 `line` 坐标，不能只靠 net 字段。
- **Power(VIN) 朝向实测**：rot0 符号三横线在引脚上方、标签正常；rot180 三横线与标签掉到引脚下方、标签倒置不可用。Ground(GND) 用 rot180 时符号在红点上方。挂符号前先遍历 rotation 读 `getState_Rotation()` 与 bbox，别凭旧记录定朝向。
- **导线端点必须与符号引脚坐标完全重合**：未对准（如竖线 x75、引脚 x68）结点显灰空心圆、不连通；端点对齐后显大红圆结点、并入网络。重建后 verify 网表确认引脚回到原网络，结点颜色以截图为准。
- **走线竖线应走在符号杆/标签外沿右侧**：竖线贴符号杆 x=引脚 x 会穿过符号标签文字（如 VIN 的 I）。把竖直引线下到标签 bbox 右沿之外（如标签右沿 73.5，竖线放 x74），底部再用水平小段回接引脚红点；避免竖线压标签笔画。

### 导线并组与命名网络标签（第十三轮实测）

- **Source `sch_SourcePrimitiveWire.add` 不自动打断既有线段、不并组 T 型**：单次折线折返、或分次 add 各独立段，即便端点坐标完全重合，T 型支线仍各自成一个 WIRE 组；结果支线引脚掉进临时网络 `$1Nxxx`（实测 GND 19→15、4 脚掉临时名）。**同组 T 型支线必须走 canvas `sch_PrimitiveWire.create` 分次建段**：落点自动打断既有线段并并入同一 WIRE 组，六段返回同一宿主组 id，网表才回基线。
- **旧导线 net 字段常为空（跟随端点）**：按 `net==='VIN'` 过滤会漏匹配；删线必须按 8/16 位 primitiveId 全量 `getAll` 定位（Source Wire 无 getAll，用 canvas `sch_PrimitiveWire.getAll()`，`getState_Line / PrimitiveId / Net`）。
- **命名网络的 NetLabel 不能删**：删后该网络掉临时名 `$1Nxxx`（实测 PROG 标签删除后 R1.1/U1.2 掉 `$1Nxxx`）。`addNetLabel` 选项仅 `net/x/y/rotation/mirror`，**无 parentId**；标签锚点必须落在导线端点上 parentId 才非空，放中段外侧会挂空 `parentId=""`，网络不被命名。
- **canvas 读标签拿不到 parentId**：`sch_PrimitiveAttribute.getAll()` 可读 `getState_Value/Key/X/Y/Rotation`，但无 parentId；归属要靠坐标比对导线端点。
- **器件 Source update 平移后部分附属标签不自动跟随**：电阻/电容的 Designator、Name 有时仍留在旧坐标；需再用 Source `updateAttribute` 改 x/y/rotation 归位（选项无 align 字段，标签锚点为 bbox 左下角）。
- **紧凑行距下标签贴边属结构性临界，不要强拉器件**：引脚行距 10mil、库符号本体高 9、标签高 8，料号/位号上下塞不下；审计报 `ownLabelOverlapComp / ownLabelBorderTight` 多为库默认贴边，放大截图目视判是否穿字。强行把器件下移拉开间距，会在模块内拉出空洞、且需重建 T 型导线并组（风险高）；非真穿字即保留紧凑基线。
- **回滚链路**：磁盘覆盖 `.esch2` 不会让已开编辑器重载内存乱版；必须备份覆盖磁盘 → `session close --destroy` → `open --path` 重载 → verify 网表回基线。

### 悬空遗留线与冗余端点（第十四轮实测）

- **遗留空网线与命名线共线重叠会抢引脚**：历史 `$1Nxxx` 悬空短段（net 为空）若与一条命名网络导线点串完全重合，verify 时该引脚会被遗留线绑成单引脚悬空网（实测 LED2.2 掉 `$1N270`，STDBY_K 只剩 U1.6）。定位：canvas `Wire.getAll()` 全量筛 `net===''`、`line` 与命名线重合者；删除后引脚回命名网络，`SHOWDANDLING` 清零。
- **`sch_PrimitiveWire.get(数组)` 返回 undefined**：get 仅支持字符串单参；传数组读 `length` 会抛 `Cannot read properties of undefined`。删除前后判断存在性必须 `getAll()` 后按 id 过滤，禁止 `get([...]).length`。
- **Power `rot180` 标签分场景**：左引脚朝下场景（符号/标签落在引脚下方）实测 rot180 标签横排正常、未倒置；旧记录「rot180 标签倒置不可用」仅适用 USB 脚9 朝右场景。挂符号前仍以 canvas `getState_Rotation()` + bbox + 放大截图为准，不凭旧记录一概否定。
- **冗余折返折线不必重建**：历史 Source add 分次建段留下的往返重复点串（同一坐标重复、来回折返），共线相邻段规范化合并后端点集合不变，不增加可见 junction；verify 回基线、放大截图无多余结点时保留即可，重建 T 型并组风险高、收益低。
- **Source get 必须完整 16 位 primitiveId**：8 位前缀返回 `PRIMITIVE_NOT_FOUND`；先 canvas `getAll` 取完整 id 再 Source get。独立 Attribute 标签 `getState_X/Y` 常返回 undefined，坐标用 `sch_Primitive.getPrimitivesBBox([id])` 反推；parent 归属靠 `getState_ParentPrimitiveId()` 与器件 id 集合比对。
- **2 单位短桩同样不是死段，不可批量删**：除零长度桩外，≤2 单位短桩（如 `[600,538,602,538]`、`[1040,338,1042,338]`）也是符号引脚与导线间的网络归属载体。本轮实测删 11 条零长度桩 + 2 条短桩后，GND19→14、VIN7→4、BAT6→1，13 脚掉出网络成 floating；回滚会话重载后才回基线。判断死段只能依据「是否真悬空/无引脚连接」，不能按几何长度或零长度判死；空 Name 标签随段保留，不单独清理。

### 双引脚短桩触发多余 junction 红点（第十五轮实测）

- **junction 派生规则（画布实测口径）**：无引脚点 ≥3 段端点、单引脚点 ≥2 段端点、双引脚点 ≥1 段端点且（引脚数≥3 或该点**没有零长度线段**）才渲染结点圆点。双引脚点（器件引脚 + 重合 NetFlag 引脚）挂**零长度锚点**豁免红点；挂 **2 单位短桩**（非零长度）就会多出一个「红点+灰点叠压」的多余结点。
- **修复只能改磁盘 NDJSON**：CLI `Wire.add` 跳过长度 0 段，canvas `Wire.modify` 端点不落地、零长度目标也被忽略；把短桩 LINE 记录的 `endX/endY` 改回与起点同坐标（对齐 R2 零长度锚点样板 `[600,630,600,630]`），保存后 `session close --destroy` → `open --path` 重载，节点按零长度锚点豁免，网表归属不变。改前备份，改后 `format validate` 对比备份确认未引入新 schema 缺失。
- **canvas modify 不持久化导线几何**：`sch_PrimitiveWire.modify` 只改内存画布，`sch_Document.save()` 后磁盘 LINE 仍是旧几何（画布由源数据重建）；导线端点/几何整改不要依赖 canvas modify 落盘，走 Source add/remove 或磁盘定点改。modify 后务必 `get()` 回读 + 核对磁盘，不能只看调用 ok。
- **内存折返残留 ≠ 磁盘冗余**：历史 CLI 建段在内存画布留下往返重复点串时可按「2 段端点」渲染出红点；磁盘源数据已去重。`close --destroy` 重载后按源数据重建，这类红点自然消失。先重载磁盘基线再判红点是否真实冗余，不要凭内存快照删段。
- **结点扫描口径**：整页 `renderRegion` `format:'svg'`，正则 `<circle>` 统计 `r="2.5"`（结点圆点）/ `r="1"`（灰空心未连接点）；T 型母线交汇、元件引脚连接点的 2.5 圆点属合法连通结点，只有双引脚短桩叠压点才是多余。

## CLI 沙箱脚本约束（第十八轮实测）

- **沙箱 JS 不支持对象展开 `...o`**：预演脚本首版用 `{...obj}` 报 `SYNTAX_ERROR: Unexpected token ')'`；改用显式字段拷贝 + `function` 写法。`function` 内若用到 `await` 必须标 `async`，否则报 await 非法。
- **工程库 `getGeometry` 私有副本返回空**：fullBBox/bodyBBox/pads 可能为 null/空数组（历史已知坑），不要据此判封装无几何；封装占位尺寸从 `getDocumentSource(fpUuid,'project')` 读 efoo 源码解析局部包围盒（丝印框 / pad centerX/centerY），再按旋转公式算全局 bbox。
- **`getDocumentSource` 是 async**：脚本内必须 `await`；漏 await 会返回 `[object Promise]` 字符串，解析出空封装几何。
- **沙箱无 `require('fs')`**：脚本内不能直接写本地文件；需要落盘的结果在 invoke 内序列化成字符串/JSON 返回，PowerShell 侧用 `[IO.File]::WriteAllText(...)` / `[Convert]::FromBase64String(...)` 写盘。
- **帧缓存强制刷新**：`zoomToBoardOutline` / `navigateToRegion` / `navigateToCoordinates` 后局部视图可能不刷新、返回旧帧；局部朝向/走线以探针 `get()` 实时模型 + 磁盘 NDJSON 为准。判断画布确实卡死时，`session close --destroy` → `open --path` 重载按磁盘源数据重建，拿新 sessionId 再继续。

## 空壳文档

- 工程内可能残留初始空壳文档（如 `PCB1_1`、`Schematic1_1`）；正式提交前在客户端删除，脚本不擅自清理用户文件。

## PCB 铺铜孤岛地脚未连（第十九轮实测）

- **现象**：Clearance 全清零，仅剩个别 GND 地脚报 `No Connection`（一 TH Pad、一 SMD Pad），周边无走线、网络绑定正常（磁盘 PAD_NET 核对为 GND）。根因是该地脚被邻网络焊盘/走线围成隔离小岛，`preserveSilos=false`（keepIsland=false）时孤岛被丢弃，焊盘裸露未连主地。
- **CLI 无法精确定位铜皮边界**：`PCB_PrimitivePoured.getState_PourFills()` 的 `path` 是子区域**局部坐标**（无全局包围盒 getter）；`getConnectedPrimitives(false)` **不返回铺铜 Fill**（已连地脚同样 allCount=0），不能用它判断铜是否覆盖焊盘。局部 `zoomToRegion/navigateToRegion` 常不刷新帧，整板截图也看不清孤岛。
- **盲补 GND 短线会变悬空 Track**：落点若仍在孤岛内，重建后违例对象从 `Pad` 变成悬空 `Track`（No Connection），不能靠延长短线碰运气。此类孤立地脚最终需在编辑器目视：挪开切断孤岛的邻线/邻件、放宽间距让地铜连续，或手动补一块地铜。
- **铺铜重建流程**：`PCB_PrimitivePour.getAll()` 取活边框 → 批量 `delete` → `create` 双层（GND/solid/keepIsland=false）→ `rebuildAllCopperRegions()` → sleep 后 DRC + 飞线复核。磁盘 NDJSON 会残留已删图元的历史 trace 行，画布 `getAll` 只认活图元，不影响计算。
- **`getAllPinsByPrimitiveId` 是 async**：必须 `await`；漏 await 报 `pads is not iterable`。返回值先 `Array.isArray` 守卫（历史 vias.map 同类坑），再按 `getState_Net()` 定位目标脚。
- **重载排除缓存**：`close --destroy` → `open --path` 按磁盘源数据重建、拿新 sessionId；重载后 DRC 复现同样两条，才判定是真实几何孤岛而非帧缓存。

## 电源线宽定档与铺铜重建（第二十五轮实测）

- **先算实际电流，再 DRC 定线宽**：TP4056 恒流 `I_BAT=(V_PROG/R_PROG)×1200`（V_PROG=1V），R=1.2kΩ → 典型 1.0A（950~1050mA）；线性充输入电流≈电池输出电流。线宽载流只作外层 1oz、ΔT≈10°C 经验参照，不能照搬旧记录的 mil 载流值；定档前必须回 datasheet 核对本板实际回路电流。
- **加宽实测闭环**：① 把目标网络走线全量推到待验宽度（如 1mm=39.37mil）；② 跑 DRC 定位压盘/压线段；③ **剥离 Copper Region 邻件**——残留/待重建铺铜与宽线的避让冲突不作为线宽回退依据，铺铜最后重建会自动绕开走线；④ 主干空旷段保留宽档，贴盘/并行邻线段局部收窄。
- **改完线宽必须重建铺铜**：`pcb_PrimitivePour.rebuildAllCopperRegions()` → sleep 后再 DRC 复核；不能把铺铜–Track 违例留到最后不管。重建后铜箔避让宽线，Copper 类违例应清零，剩 Track–Pad/Via/Track 才是真几何干涉。
- **线宽按整条段 `modify(ids,{lineWidth})`**：局部（贴盘端）收窄需要把一段拆成「宽主干段 + 窄扇出段」，CLI `create` 新段端点必须与原段精确重合，否则生成悬空 Track 或断网（参照死段/短桩坑）。通道紧张时主干受邻盘边缘间距硬约束，靠加粗压不过去；要上更宽线需挪器件、留独立宽通道。
- **DRC 返回结构**：`value.rows[]`，字段 `errorType / rule / obj1 / obj1Type / obj2 / obj2Type / clearance / minDistance / position`；`state=failed`、`total` 为总数。邻件类型含 `Track / SMD Pad / TH Pad / Via / Hole / Copper Region(Filled)`。
- **焊盘外形取宽高**：`getState_Pad()` 返回 `[shape, w, h, round?]`（RECT/OVAL/ELLIPSE/REGULAR_POLYGON），配合 `getState_Rotation()` 换算全局边缘；坐标单位 mil，对外汇报统一换算 mm（1mil=0.0254mm）。

## 探针间距必须同时纳入邻焊盘与邻走线（第二十六轮实测）

- **漏算并行走线导致 1mm 误判**：线宽可行性探针只计算了「走线中心线到最近非本网络焊盘」的距离，漏算了到邻近**其他 Track** 的距离。结果两条离焊盘很宽（≥0.95mm）的主干被误判可上 1mm，实际旁边贴着并行信号线（VIN↔BAT、VIN↔CHRG_K），加粗后半宽直接压邻线，DRC 报 3 条 Track–Track Safe Spacing。
- **定档前的几何核查必须覆盖两类邻件**：① 邻焊盘（SMD/TH Pad）；② 邻走线（Track）。并行段按中心线距 − 两条线半宽 ≥ 规则间距（Track–Track 0.102mm、Track–Pad 0.152mm）判定；斜交/交叉段取最近点。只比中心线距、或只查焊盘都会漏判宽线压邻线。
- **几何探针是外接矩形近似，最终以 DRC 实测为准**：OVAL/ELLIPSE 焊盘边界用外接矩形偏保守；四档候选可行性（1/0.508/0.406/0.254mm）只做初筛，放宽后必须 `rebuildAllCopperRegions()` → `checkDetailed` 复核，出现 Track–Track 压线就把该段回退一档（1mm→0.508mm），不要硬顶。
- **回退后复核链路**：modify 回退档 → 重建铺铜 → DRC（Safe Spacing 清零、仅剩既有 NC）→ 线宽分组汇总核验 → 截图核验 → `save()` 落盘并核验磁盘 mtime/Length。

## 双脚并联母线左移加宽 / 贴盘斜段离群重构（第二十七轮实测）

- **连接器双 VIN 脚母线原地加宽会压同列 CC/邻脚**：Type-C 两个 VIN 脚（A9/B9）并连的竖母线若在原位加宽，母线到同列 CC 下拉脚（A5/B5）焊盘左缘余量不足，半宽侵入即出 Track-Pad 压线。正确做法是把母线**整体左移到焊盘群左侧空地**（越过同列焊盘外缘），横段从焊盘中心水平离群接到母线，竖母线再加宽；横段走宽档（1mm）、母线走中宽档（0.508mm）。落地顺序：先删旧母线 5 段 → 回读 `remain:[]` 确认清空 → 再建三段式新母线（h 脚段 + 竖母线 + h 脚段），避免先建后删被原生分割合并吞掉残留。
- **贴去耦电容 GND 焊盘下缘的斜段，原地加宽必压盘，需改走法**：竖放电容 pad1(VIN)/pad2(GND) 上下排列、两盘间竖缝窄时，pad1 到目标 IC 的斜段贴在 pad2 下缘，线宽稍大铜边就侵入 pad2。重构：pad1 出线先**水平向侧面离群**（越过 pad2 侧缘 x 坐标），再 45°/斜上目标脚；斜段整体落在 pad2 侧缘以外空地，斜段与水平段可分别取宽档。先删旧斜段 + 旧横段（回读 remain 空），再建新两段；悬空的 pad1 竖短桩一并删净。
- **0805 焊盘与邻电容投影缝塞不下走线/过孔**：0805 pad `[RECT,55.5,53.1]` rot0，x 半宽 27.75、y 半宽 26.55；与相邻 0603/0805 电容焊盘中心距若仅 ~120mil，两焊盘投影缝宽可能只有 9–10mil（< 常规过孔外径 24mil、< 线宽半宽+间距余量）。此时无论顶层还是底层，走线/过孔都穿不过这两焊盘之间；底层绕行也无效（过孔会落在邻焊盘投影内）。判据：先按真实封装宽高算两焊盘边缘缝宽，缝宽 < 线宽+2×间距 或 < 过孔外径即 CLI 无解，必须先拉开两电容/器件间距（布局调整），不要换层反复试。
- **DRC 间距类规则名是 `copperThickness1oz`**：`checkDetailed` 返回的 Safe Spacing 违例 `ruleName` 常为 `copperThickness1oz`（不是字面 `Safe Spacing`）；按 `errorType==='Safe Spacing'` 过滤会漏判，两个字段都要纳入。No Connection 是未连地脚，与间距违例分开统计。
