# 排版/问题整改记录（lceda-polish）

> 每次原理图/PCB 返工发现的问题、根因、整改动作与复核结果都记在这里，供后续同类板复用。坐标单位 10mil，y 向上为正。

## 2026-12-30 ｜ 吸收 EasyEDA Magpie 正向设计指南与 AI 协作方法论

### 背景
- 用户要求把 github.com/ShanQuea/easyeda-magpie（灵鹊）的 SKILL 内容（`prompt.ts` / `guides.ts` / `team.ts` / `tool-groups.ts`，MIT 协议）吸收进 lceda-polish。

### 改动
- 新增 `references/design-guides.md`：10 篇分主题设计指南中文版（layout、decoupling、switching-regulator、motor、crystal、usb、antenna、power、interfaces、routing）。
- 新增 `references/agent-playbook.md`：AI 协作与工程方法论（意图分级、工程原则、写操作确认、原理图/PCB/布线流程、检查点、多模型分工、工具分组、自查清单）。
- `SKILL.md` 更新 description 并新增「正向设计参考」一节；必读坑位、验收清单各补对应条目。未动既有返工/视频流程与脚本。

### 边界
- 只吸收内容，不安装 easyeda-magpie 程序、不接其 CLI；接口实测口径仍以 `pitfalls.md` 为准。

## 2026-12-30 ｜ 安装验证修复：board-shot.js 工程树读取

### 背景
- 从 GitHub main 安装 lceda-polish 后在 Board555 副本实测，scripts/board-shot.js 报 Cannot read properties of undefined (reading 'pcb')。

### 根因
- waitProjectLoaded() 返回的是当前工程信息对象，不保证带 .data 工程树；脚本直接 (proj.data || []).find(...) 得到 undefined。当前仓库的 _prelude.js / _lib-design.js 已提供 getProjectInfo() 与 activateDoc()。

### 修复与复核
- 改为 getProjectInfo() 取工程树（info.data，回退 proj.data），按 itemType==='Board' && pcb 查找；用 activateDoc(pcbUuid, 20000) 等文档就绪后再截图。
- 在 EDA 4.1.148 + Board555 副本复测成功：返回截图 size=305401 字节，落盘 board-shot.png 305401 字节。

## 2026-12-29 ｜ 原理图工程规范与审计门禁补强

### 背景
- Board555 副本复核发现 A4 图框/模块框补齐后，成熟工程还需覆盖信号流向、就近原则、电源/地符号、标注避让、ERC、符号-封装一致性、BOM 与版本变更记录。

### 沉淀内容
- `SKILL.md` 补：模块内就近、电源/地统一符号、标注可见性、ERC 清单、符号-封装一致性、参数可追溯、BOM 完整性、版本与变更记录。
- `sch-layout-audit.js` 补：标题栏完整性、重复/缺失位号、spec 模块归属核对、ERC 汇总与人工复核清单；几何脚本不替代 datasheet、极性、BOM 替代料和版本记录人工复核。
- `pitfalls.md` 补自动审计边界：接口失败不能写成 ERC 通过；就近距离、封装极性、参数范围不在几何门禁内自动判决。

### 复核口径
- 新增门禁只做存在性、几何归属和规则汇总；无法由图元推断的工程判断进入 `manualReview`，交付前逐条人工确认。

## 2026-12-29 ｜ 电源/地符号与同框直连门禁

### 背景
- Board555 副本回归后回读：`BAT/VIN/GND` 仍为普通 NetLabel，`netflag` 实例为 0；`PROG/CTRL/DISCH/TIMER` 四个同框内部网络仍靠短桩 + 标签连接，未达到“框内就近导线直连、跨框才用标号”的成熟原理图口径。

### 沉淀内容
- `sch-layout-audit.js` 新增 `missingPowerGroundSymbol`、`internalBlockNetLabel` 两类门禁：导轨网络缺 Power/Ground 符号按网络汇总；spec 引脚全部归属同一模块框时，按网络名汇总全部线段端点，只要贴近两个不同器件引脚即判直连（T 型网络拆段后不要求单段碰两脚），否则提示同框网络未直连。
- `build-fixture.js` / `build-fixture-v4log.js` 识别 `spec.groundNets`、`spec.powerNets` 与模块归属；导轨网络末端可挂 NetFlag，同框网络优先生成引脚到引脚导线，跨框信号保留 NetLabel。
- spec 补 `groundNets: ["GND"]`、`powerNets: ["VIN", "BAT"]`；`SKILL.md`/`pitfalls.md` 同步 Source 层 `addNetFlag` 身份字段（`branchUuid:''`）、符号 bbox 图框内复核、同框直连按网络汇总线段与误报排除口径。

### 副本复核
- 副本整改后门禁复跑：`missingPowerGroundSymbol=0`、`internalBlockNetLabel=0`；ERC 仍为 10 条历史 `NETOBJECTONGRID` 警告，未新增错误。
- 整改后原理图网表与原始 Board555 逐脚比对 `diffCount=0`；原始 Board555 与已定稿 PCB 布局、走线、铺铜和网表未改动。

## 2026-12-29 ｜ SCH↔PCB 逐脚网表比对与 PCB 几何审计门禁

### 背景
- 既有 `compare-netlist.js` 可做缺件/多件/焊盘/网络/临时网络连通性核对，但未接入定稿复核入口；PCB 拐角、层向、线宽、过孔净空、丝印朝向与铺铜统计仍散落在历史一次性探针里。

### 沉淀内容
- `_lib-design.js` 新增共享 `compareSchematicPcbNetlist(board)`；`compare-netlist.js`、`manual-pcb.js`、`build-pcb.js` 复用同一比对口径；新增 `scripts/check-netlist.ps1` 定稿复核入口，输出 `available/pass/schCompCount/pcbCompCount/schPadCount/pcbPadCount/missingInPcb/extraInPcb/diffs/tmpNetCount/tmpMismatch/error`。
- 新增 `skills/lceda-polish/scripts/pcb-geometry-audit.js` 与 `scripts/check-pcb-geometry.ps1`：回读器件/焊盘坐标、位号 `rotation/reverse/mirror`、走线层向/线宽/同层直角/非 45° 斜线、过孔坐标/网络/孔盘、铺铜边框与目标焊盘数量；不可稳定推断的 bodyBBox/fullBBox、文字压盖、铺铜孤岛进入 `manualReview`。

### 复核基线
- Board555 网表比对：19/19 器件、59/59 焊盘、0 缺件/多件/网络不一致，5 条临时网络连通全对（`out/board555-netlist-check.json`）。
- Board555 几何审计：19 器件、59 焊盘、82 走线、9 过孔、2 铺铜、2 同层直角警告、0 非 45° 斜线、错误级 0（`out/board555-pcb-geometry.json`）。
- 三项目回归复核：夹具 LDO（PCB 未导入，6 器件/14 焊盘缺件属预期）、B3 已导入布线 LDO（6/6、14/14、40 线、1 孔）、Board555（19/19、59/59、82 线、9 孔、2 铺铜）；汇总 `out/verify-three-projects-summary.json`。临时网络连通性改为原理图/PCB 双向集合比对，避免 PCB 多出临时网络时漏报。

## 2026-12-23 ｜ USB 模块逐模块重摆（清铺铜 / 电阻远离接口 / 翻转 180 / CC2 45° 布线）

### 背景
- 放弃整板自动布局，改为一模块一模块重摆供逐模块审核；先清全部走线与铺铜（板框不改），从 USB 模块 J1 + R7/R8 开始。
- 现场内存态未落盘；其余器件仍停留在上一版位置。

### 发现的问题（含自我反省）
- **走线规则没先查、凭习惯打了直角**：技能速查本就写「走线避免直角」，首轮布 CC2 仍走水平+垂直 90° 拐角，被用户指出后才改 45°。根因是动手布线前没翻技能规则，凭画线习惯直接动手。
- **电阻方向理解错**：用户要求「电阻远离 Type-C」是沿 X 向板内移、给烙铁留空间，不是上下拉开间距。
- **几何复核偏粗**：移动电阻初版用中心±半宽估算，没走 `getGeometry` 真实 body/fullBBox 四角旋转平移流程。

### 整改动作
1. 删双层铺铜（Pour 边框 + Poured 填充）；`clearRouting('all')` 已清走线/过孔。
2. J1 贴左板边 rot270（开口朝 -X 板边、焊盘朝板内），方向由封装源码几何 + 四角度焊盘方位实测映射判定，不凭 3D 渲染猜。
3. R7/R8 沿 X 右移到板内（中心 x=0），距 Type-C 焊盘约 3.58mm、距壳体 fullBBox 约 2.17mm；rot180 使 CC 下拉焊盘(pad2)靠接口侧、GND 焊盘在板内侧，回读焊盘网络确认绑定未变。
4. 器件翻 180 后位号跟随倒置：属性 Designator `rotation` 单独回 0，丝印正向可读（reverse/mirror false）。
5. CC2（`$1N336`）三段式 45° 布线：B5 焊盘正中水平出 → 45° 斜降(dx=dy=18.3mil) → 水平进入 R8 pad2 正中；10mil；CC2 飞线清零。

### 复核结果（真实 fullBBox 四角旋转平移）
- J1 rot270 fullBBox x −440.6~−143.1 / y 115.5~604.5；R7 x −57.5~57.5 / y 369.0~427.0；R8 x −57.5~57.5 / y 293.0~351.0。
- 两两 full/body 重叠均 0；R7/R8 本体 Y 间隙 18.0mil；电阻无越板框。
- 走线端点到 B5 / R8 pad2 中心距离≈0；DRC USB 区域 0 告警。
- **遗留待审**：J1 壳体左缘探出板框 30.6mil（≈0.78mm），卧贴接口凸板安装属常见，是否缩进板框由用户定。

### 可复用要点
- 走线口径已补进 `pitfalls.md`「走线出线方向与拐角」：焊盘正中沿垂直方向出线、拐角 45°/圆弧禁 90°、两端落焊盘中心、接口周边件远离焊盘留烙铁空间。
- `lib_Footprint.getGeometry` 第一参传封装 **uuid 字符串**（传 `{uuid,...}` 对象会静默返回 undefined），第二参 `'project'`。
- 0603 对称件 rot180 左右焊盘互换；翻转后必须回读 pad net 确认朝向，不按位置猜网络。
- **阶段口径（用户锁定）**：前期布局/布线阶段**不调整丝印**，位号朝向、丝印摆放留到所有模块摆完、最后统一排查调整；GND 网络前期不连线，最后靠铺铜连通。

### 本轮收尾复核（CC1 布通后）
- CC1（`$1N335`，A5→R7 pad2）三段式 45°：A5(-170.6,379.7)→(-120.6,379.7)→(-102.3,398)→R7 pad2(-29.7,398)，10mil；与 CC2 上下对称。
- DRC 0 告警、USB 区域 0；CC1/CC2 飞线均 0；走线端点到两端焊盘中心距离≈0；飞线余 42 条（其余模块未布，GND 未连）。

## 2026-12-23 ｜ U1 充电管理模块板外独立摆位（出线通道预留 / R1 方向反置纠正）

### 背景
- 按逐模块流程：待布模块先整体移出板框独立区，严格按规格书摆好，用户确认后再整体塞回板内；摆位未定稿前不走线。
- USB 三件（J1/R7/R8）保留板内原位不动；其余 13 件板外上方宽松暂存；U1 四件移到板外右侧独立区预演。

### 发现的问题（含自我反省）
- **本地去耦件封住相邻信号脚出线通道**：C2 原横贴脚5 BAT 上方，fullBBox 左缘压到脚6 STDBY_K(1625) 正上方，脚6 要去 LED2 却无竖直出线通道。根因是只想着把电容贴目标脚，没逐脚检查相邻信号脚上方/下方是否被本地器件横框封住。
- **R1 方向反置**：R1 deg0 时 pad1 PROG 在左(1520.3)、pad2 GND 在右(1579.7)，而脚2 PROG 在 x1575——离芯片最近的反而是 GND 端，PROG 端被甩到远端。接口下拉电阻翻转的经验没套用到芯片本地 RPROG，属于规则迁移不到位。
- **C1 左缘压到脚3 GND 下方**：同理右移贴脚4 外侧，给脚3 留通道。

### 整改动作（按用户提供参考图朝向定稿）
1. C2 右移到 (1730,540)，贴脚5 BAT 外侧；C1 摆脚3–脚4 下方、rot180：pad1 VIN 右贴脚4、pad2 GND 左朝脚3；R1 摆脚1–脚2 下方、rot180：pad1 PROG 右贴脚2、pad2 GND 左朝脚1。
2. 最终落地坐标：U1(1600,350,0)、R1(1515,170,180)、C1(1683,160,180)、C2(1730,540,0)。回读焊盘 net 确认 pad 归属未变。
3. 上侧脚8 VIN / 脚7 CHRG_K / 脚6 STDBY_K 上方、下侧脚3 GND 下方通道逐脚核对留空。

### 复核结果（预演 + 落地回读）
- 四件两两 fullBBox 无重叠；R1/C1 横向分离 30mil；脚6 上方留 24.7mil 通道、脚3 下方通道留空。
- R1 焊盘：pad1 PROG 1544.7(右)、pad2 GND 1485.3(左)；C1 焊盘：pad1 VIN 1722.4(右)、pad2 GND 1643.6(左)；网络归属未变。位号丝印跟随倒置，前期不调，最后统一回正。
- **封装约束**：本板 0805 宽 160.6mil + 0603 宽 115mil，ESOP-8 脚距 50mil，横放并排须横向拉开约 30mil 间隙；C1 VIN 端离脚4 约 47mil，走线 45° 弯曲斜连。
- **板内朝向重定稿（deg270 / 顺时针 90°，用户指出围绕 BAT→J2 回流最短）**：初版按芯片原始 deg0 归位（U1 300,380），复盘发现没围绕电源链最短回路优化。实测四角度脚位后定稿 deg270——左列进 VIN(脚4)/PROG(脚2)、右列出 BAT(脚5)/CHRG_K(脚7)/STDBY_K(脚6)，电源链 J1(左)→U1→BAT(右朝 J2/U2) 顺畅。最终落盘：U1(380,380,270)、R1(210.5,405,180)、C1(190.5,305,180)、C2(569.5,305,0)。落地回读 + 磁盘 NDJSON 核验焊盘 net 全部未变；板内 6 件与 USB 三件零碰撞、无越界（J1 左缘探板框 30.6mil 为已知历史遗留，已接受）；铺铜边框/填充已清空，留待最后重建；其余 12 件仍板外暂存。已 save 落盘（PCB2.epcb2 401948 字节，12:36:57），备份 `out\backup-pre-rot270\`。
- **SOP-8 物理约束**：两个 VIN 脚（脚4、脚8）对角分布，任何角度都分居对角，无法同侧朝 J1；C1 旁路脚4 即可，脚8 VIN 走线到芯片附近收窄。
- **回流路径摆位口径**：C1 跨脚3 GND–脚4 VIN、VIN 端贴脚4、GND 端朝脚3；C2 BAT 端贴脚5、GND 端外侧；EP 脚9 与脚1/脚3 GND 前期不手动连，最后铺铜。J2 电池座后续靠近右侧 C2（BAT 去耦）落位；VIN 主干 USB→脚4/脚8（1A 按 1mm，到芯片附近收窄）、BAT 主干脚5→J2/U2 待后续模块归位后统一规划。
- **配套 R/C 刚体旋转对齐（2026-12-23 复盘整改）**：初版只把 U1 转 deg270，R1/C1/C2 仍停在 deg0 方案的横放角度与平移位置，焊盘长轴与竖放芯片不匹配。以 deg0 定稿备份为基准（U1 300,380/0、R1 215,200/180、C1 383,190/180、C2 430,570/0），整组绕 U1 中心逆时针 270° 刚体旋转，落到新中心 (380,380)：R1(200,465,90)、C1(190,297,90)、C2(570,250,270)。回读核验：R1 pad1 PROG(200,435.3) 下、pad2 GND(200,494.7) 上；C1 pad1 VIN(190,257.6) 下、pad2 GND(190,336.4) 上；C2 pad1 BAT(570,289.4) 上、pad2 GND(570,210.6) 下；网络归属未变。板内 6 件碰撞 hits=0、无越界（J1 左缘探框为已知遗留）。已 save 落盘（401942 字节，12:47:36），备份 `out\backup-pre-rc-rot\`。封装局部 pad 坐标取自 efoo 源码：R0603 pad1 -29.66x/pad2 +29.66x；C0805 pad1 -39.37x/pad2 +39.37x。
- **待办**：U1 模块内 PROG/VIN去耦/BAT去耦短线待板内位置目视定稿后再布；GND 最后铺铜。

### 可复用要点
- 已补进 `pitfalls.md`：贴芯片本地 R/C 信号端贴近芯片、GND 端朝外的判定（不只接口电阻）；本地去耦件 fullBBox 不得封住相邻信号脚出线通道。
- **走线可以弯曲，器件小幅错开即可出线**：不要把 fullBBox 投影轻微侵入当成封死通道，也不要为避让把件推离芯片；就近贴脚 + 小幅错开 + 45° 弯曲走线即可。避免两个极端：横压封通道 ↔ 大距离推外侧。
- 摆位阶段就要逐信号脚留出竖直出线通道，不要等走线时再绕；被本地器件横框真正封住的脚，先移本地件，不先走线绕。

## 2026-12-23 ｜ 555 呼吸灯板 PCB 舒展性整改（第五轮，v6 分区布局）

### 背景
- 第四轮后 DRC 0、0 飞线、网表 diff 0，但目视仍拥挤：封装丝印黄框互相嵌套、焊盘落入他人丝印、J2 探出板框、板框偏小。DRC 不覆盖这类视觉拥挤，须按封装真实几何重做分区布局。
- 基线磁盘定稿：19 器件 59 引脚；备份 `out\backup-pre-layout-v6\555Breath\`（PCB2.epcb2 416547 字节，mtime 01:55:52）。

### 发现的问题（getGeometry 真实几何诊断，非手工估算）
- 基线 17 组 full 占位重叠、16 组 body 丝印重叠；越界仅 J2（fullBBox 下沿探板框约 145mil，锚点偏上、封装主体向下延伸 245mil）。
- 连接分组：LED1/2 是 U1(TP4056) 充电/待机状态指示（串 CHRG_K/STDBY_K），LED3 才是 U2(NE555) 呼吸输出；R2/R3 上拉 VIN，R4 接 OUT。

### 整改动作（v6 候选坐标，只读几何校验 body=0/full=0 后落地）
1. `clearRouting('all')` 清旧线 → 逐件 `modify(id,{x,y,rotation})` 落到 v6 分区：J1 置左板边；U1/U2 居中；去耦/定时阻容分上下带；LED1/2 夹两 IC 间；R4-LED3 支路拉到右侧；J2 置板顶独立带。
2. 板框按内件 full bbox + 25–30mil 余量外扩：polyline 源 `['R',-410,770,1682,784,0,0]`（R 矩形 top-left，y 轴向上 top-left y 取大值）。
3. 普通引擎 COMPLETION 重布线 → `rebuildAllCopperRegions()` 重建铺铜 → 复跑 DRC + 逐脚网表比对。

### 复核结果
- 落地后真实几何探针：body 冲突 0、full 冲突 0、越界 0。
- 19 器件 / 59 引脚；155 走线 / 6 过孔 / 0 飞线 / 2 铺铜；PCB DRC 0；网表逐脚 diff 0；原理图 DRC 0。
- 磁盘落盘核验：直接读 `.epcb2` NDJSON，J1(-140,300,0)、U1(300,300,0)、J2(400,715,0)、R5(667.5,110,0)、R6(802.5,110,0)、LED3(1175,300,180) 坐标/angle 与 v6 吻合；R5/R6 位号 ATTR `angle0/reverse false/mirror false` 正向无误。
- 预览：`scripts\out\pcb-v6-route.png`（整板）、`pcb-v6-layout.png`（落地未布线）。

### 遗留 / 待办
- LED1/2/3 沿用 rot180，位号丝印跟随倒置；极性/正反接以封装库为准，板子单向发光前客户端现场核对，不擅自翻转。
- 局部放大截图受 CLI 帧缓存影响可能不刷新；局部朝向以磁盘 ATTR 为准。
- 早前磁盘定点补的 DEVICE/SYMBOL `user/client`、META 3DModel 后缀无效改动是否回滚，仍未确认。

### 可复用要点
- 舒展性不能只靠 DRC：用 `lib_Footprint.getGeometry(fp.uuid,'project')` 取 bodyBBox/fullBBox，四角旋转平移算全局 bbox，分别跑 body/full 两两重叠与越界判定。
- 非对称锚点器件（J1/J2/U1/U2）不能中心±半宽估算；板框不足先加大，不要硬塞器件。
- 官方 `startAutoLayout()` 本类小板不可用（completed 但打散/旋转错乱/只在内存），分区坐标须人工/脚本给定。
- 落盘核验：save true 且无新差异时 mtime 可能不刷新，须直接读磁盘 NDJSON 比对关键器件坐标/angle/ATTR reverse/mirror。



### 背景
- 原理图已闭环；PCB 阶段：v3 紧凑布局 + 双层 GND 铺铜就位，自动布线后首轮 DRC 剩 20 个 SMD Pad-Pad 间距告警 + 18 个未连接焊盘（9 飞线）。
- 备份：`out\backup-pre-layout-tune\555Breath\`（布线后、布局调整前整工程）。

### 发现的问题（回读 19 器件 61 焊盘坐标 + 包围盒诊断）
1. **LED 串联方向反置（3 条支路）**：电阻 pad2 与 LED pad2 同侧相对贴住；根因是 LED 未翻转，串联 pad1 朝电阻一侧。
2. **外围去耦/电阻贴芯片（U1/U2 周边）**：C1/C2、R5/R6/C3 距 IC 脚焊盘过近，焊盘边缘侵入 5–8mil。
3. **下拉电阻贴 USB-C EP 固定脚**：R7/R8 与 J1 左右 EP（宽 78.7mil）包围盒临界重叠；J1 封装 EP 跨距大，把中间信号脚框住。
4. **9 条飞线**：自动布线已到极限，根因是布局拥挤 + 朝向反置，纯二次布线只多绕 2 条线、飞线仍 9 条。

### 整改动作
1. `clearRouting('all')` 清旧线 → 重排布局：C1/C2 上下外移 30mil，R5/R6/C3 下移到 y115；LED1/2/3 `rotation:180` 翻转并右移到 x990；C4 多次避让后落到 R 列与 LED 列之间 x930/y315；J1 左移到 x80 拉开与 U1 的 EP 重叠；R7/R8 下移到 EP 包围盒外。
2. `rebuildAllCopperRegions()` 重建铺铜 → 普通引擎 COMPLETION 布线 → 再重建铺铜 → 复跑 DRC。

### 复核结果
- 19 器件 / 61 焊盘；155 走线 / 7 过孔 / 2 铺铜；DRC 全绿：Pad-Pad 0、Connection Error 0、铺铜间距 0；飞线 0。
- 磁盘核验：`PCB2.epcb2` mtime/Length 刷新到 416547 字节，内存态=磁盘态。
- 预览图：`555-breath-cli\scripts\out\pcb-final.png`。

### 遗留 / 待办（移交人工或后续轮次）
- 原理图 DRC 终核 0 条（旧快照记录的 20 条 `NETOBJECTONGRID` 网格精度 warn 已不复存在，本轮 `probe-sch-drc.js` 复核 total=0）。
- LED 极性朝向以封装库定义为准，板子单向发光前需客户端现场核对正反接。
- J2 器件本体/丝印框在预览图中略探出板框下沿，需客户端核对是否越框。
- 早前磁盘定点补的 DEVICE/SYMBOL `user/client`、META 3DModel 后缀无效改动是否回滚，未确认。

### 可复用要点
- 焊盘读取方法名 `getAllPinsByPrimitiveId`；贴焊按轴对齐包围盒算 gx/gy，阈值取 Safe Spacing 矩阵实测值（SMD×SMD 0.152mm）。
- 横向 0603 翻转用 `rotation:180`；改布局前先清线；布线/铺铜变更后必须重建铺铜再 DRC；save 后查磁盘 mtime/Length 核验落盘。
- 极速引擎 ULTRA_FAST 在 DISCH 类网络 cluster 重排崩溃（minComps undefined），退回普通引擎 COMPLETION；详细坑位见 pitfalls.md「PCB 焊盘读取与布局诊断」。

### 收尾：PCB↔原理图逐脚网表比对（同轮补做）
- 踩坑：`getNetlist()` 未激活原理图图页返回空字符串；`components` 是对象不是数组；按数组遍历报 "object is not iterable"。修通 `scripts/compare-netlist.js` 后比对。
- 结果：19 器件 = 19、59 引脚 = 59，0 缺件/0 多件/0 网络不一致；5 个临时网络按引脚集合比对连通性全对。终核 DRC 0、155 走线 / 7 过孔 / 0 飞线 / 2 铺铜。
- 注意：早前探针曾统计 61 焊盘，定稿全量回读为 59；61 系中间态拉取偏差，以定稿 59 为准。



## 2026-12-22 ｜ 555 呼吸灯板（TP4056 + NE555，Type-C 充电）第三轮排版整改

### 背景
- 工程：`D:\LCEDA\555-breath-cli\555Breath\555Breath.eprj3`；17 器件 / 13 网络 / 53 网络标签，6 个功能块方框 + 标题。
- 旧版审计只查「器件/标签是否入框、bbox 是否两两重叠」，口径偏乐观；用户目视发现标题压器件、标签压方框。
- 整改前备份：`out\backup-before-title-fix\`（eprj3 + P1.esch2）。

### 发现的问题（实时桥接探针 + 离线相交审计复现）
1. **标题压器件 6 处**：6 个模块标题全部压到框内顶部器件（USB 5V 输入×J1、锂电充电管理×C1、充电状态指示×R2、电池接口×J2、555 振荡定时×R5、呼吸灯输出×R4）。
   - 根因：标题锚点放在框顶边下 14 单位、align=LEFT_TOP，文字向下压进器件区；且标题被算在框内顶部。
2. **标签压器件 2 处**：CHRG_K 标签压 LED1、STDBY_K 标签压 LED2。
   - 根因：阴极标签在 LED 左侧短桩上，文字朝右生长，伸进 LED 本体左缘约 6.7 单位。
3. **标签贴边/越框 14 处**：8 个标签压出右边界（超出 9.6～15.4），6 个右边距只剩 0.9～4.8 贴住边框。
   - 根因：框体只按器件本体 + 标签锚点外扩，没算标签文字完整 bbox；右侧短桩标签文字向右伸出去。

### 整改动作（只动装饰框/标题/标签显示位置，不改导线、引脚、网络）
1. 框体包围盒按「器件 bbox ∪ 标签文字完整 bbox」外扩：左右余量 16、底 12；不再为标题在框内预留标题带。
2. 标题移到框体**上方外侧**：锚 y = 框顶 + 间距 6 + 字高 20，文字整体在框顶之上，与器件留 ≥16 间距。
3. 指示模块间隙内标签左右排开：阳极 R 侧标签靠左（锚 644），阴极 LED 侧标签靠右（右缘 ≤ LED 左缘 −4），标签间留 ≥8 间距。
4. 整改后重跑几何审计 + 回读网表比对基线。

### 复核结果
- 几何审计 0 问题：标题×器件、标签×器件、标签×标签、标签贴/越边框、标题进邻框、框互撞、标题互碰、器件/标签入框全部通过。
- 网表零差异：17 器件 / 13 网络；悬空仅 J1.A5(CC1)、J1.B5(CC2)；BOM 位号一致。
- 预览图：`out\steps\555-schematic.png`（renderRegion 身份三段 + saveFileToFileSystem 落盘），目视复核通过。

### 遗留 / 待办（移交人工或后续轮次）
- CC1/CC2 悬空未打 No-Connect 标记，是否消 ERC 警告待定。
- J1 四个 EP 外壳焊盘接 GND 为工程判断，需在原理图/说明里显式标注确认。
- 11 个料号商城库存/可贴片性未在页面人工复核。
- 数据审计全绿不等于目视通过；正式交付前仍需客户端打开工程再看一遍。

### 可复用要点
- 标签是导线附属 Name 属性，modify x/y 只挪显示位置，导线端点与网络归属不变；可把标签移到同模块空白处，不影响电气。
- 框体自适应必须纳入标签文字 bbox；标题必须在框外上方，注意 LEFT_TOP 锚点是文字顶边。
- 审计脚本：`scripts/sch-layout-audit.js`（口径见 pitfalls.md「原理图几何审计」）。

## 2026-12-22 ｜ 第四轮：电源/地换 NetFlag 符号 + 框内就近直连

### 背景
- 19 器件 / 15 网络；6 模块方框。用户口径：电源/地网络一律用 NetFlag 符号、不用文字网络标号；同框内信号就近导线直连（优先直线、先移器件对齐、导线尽量短），跨框才保留标号；挂符号后旧线段/标号必须删净，零遮挡。
- 整改前备份：`out\backup-pre-netflag\`、`out\backup-pre-symbol-direct\`、`out\backup-pre-inner\`、`out\backup-pre-reroute\`。

### 发现的问题与整改
1. **电源/地仍用文字标签**：VIN/GND/BAT 全是 NetLabel。整改：按实测方向映射批量挂 Power/Ground NetFlag，删旧 stub；VIN/BAT 标签清零，GND 仅留下地竖线。
2. **R7/R8 下地残留有值 GND 文字标签 + 地符号越左界**：根因是批量删 stub 用了 id 短前缀，delete 返回 false，线段与文字残留；旧符号 pin 居中致 bbox minX -0.5 越界。整改：完整 16 位 id 重删；横段接到 x20 竖线，地符号重建在框内。
3. **R7/R8 地符号出 USB 框底界**：符号 bbox y500.5–510.5 低于框 minY518。整改：符号改挂竖线中段（Ground rot90），bbox 收进框内。
4. **CTRL/PROG/C4 折线直连**：C4 平移到 y320 与 CONT 脚水平对齐，删旧折线和旧符号，重建水平直线 + 新地符号；R6 竖放旋转 90 实测脚1 在上、脚2 在下。

### 复核结果
- 网表零悬空（floating 空）；GND19 / VIN7 / BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2。
- 几何审计：出框 comp 已清零；剩 1 处 labelOverlapComp——TIMER 标签 anchor(522,340) 压住 U2.1 左侧 GND 地符号 bbox 520.5–530.5/339.5–360.5。

### 遗留 / 待办
- DISCH（R5.2/R6.1/U2.7）、TIMER（C3.1/R6.2/U2.2/U2.6）仍靠标签跨接；需按标准多谐竖链（R5→R6→C3 上到下）移器件走直线，节点 A 接 U2.7、节点 B 接 U2.6/U2.2，并顺带消除标签压地符号。
- USB 框左缘 minX -6 略越图框左边界，待收回。
- spec / BOM.csv / 变更记录待同步本轮变更；PCB 布局布线铺铜 DRC/ERC 待复核。

### 可复用要点（接口坑位详见 pitfalls.md「电源/地 NetFlag 符号」「删除与导线附属属性」）
- NetFlag 不能 modify，只能删后重建；BOM 自动排除。
- delete 必须完整 16 位 id；删导线连带删附属 Name 属性。
- 导线不传 net 跟随端点网络；空 Name 属性 bbox 全 0，审计必须过滤。

## 2026-12-22 ｜ 第五轮：555 定时支路水平链 + USB 模块平移尝试

### 背景
- 19 器件 / 15 网络；基线网表 BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 备份：`out\backup-pre-chain\`（竖链前）、`out\backup-pre-usb-shift\`、`out\backup-pre-usb-move\`（USB 平移前基线，回滚用）；乱版留存 `out\backup-messed-chain\`、`out\backup-usb-messed\`。

### 555 定时支路（已完成并复核）
- R5/R6/C3 由竖链改为横放水平一排：R5.2—R6.1 水平直连（DISCH）、R6.2—C3.1 水平直连（TIMER）；R5.1 挂 BAT 符号、C3.2 挂 GND 符号；U2 的 DISCH/THRES/TRIG 跨接改用同名网络标号。
- 坑位：竖放 rotation 270 被本 build 归一化回 90，mirror 只左右翻转不改上下脚；优先横放水平布局。新导线落点命中既有引脚/导线中段会被静默并入既有组造成短接，建引线前先核对落点不踩其他引脚。

### USB 模块平移（结论：CLI 整模块平移连线不可靠，保留 4 条 warn）
- 现象：DRC 4 条 `OBJECTOUTSIDESHEET` warn——R7.1、R8.1、左侧 GND 符号 8e4a、GND 标签 52fd；USB 框左缘 minX -6.5 略越图框。几何遮挡/贴边审计全绿，不影响电气。
- 实测：`transformFunctionGroup` 只挪 3 个器件本体，符号/连线/标签/框不跟随，第一次尝试扯断连线（GND 19→13、J1 八脚悬空），已回滚。
- 第二次尝试逐条平移：器件/符号 Source update x+20 成功；但 8 根零长度桩导线（J1 引脚与重合符号引脚结点）删除后未重建成功——`wire.add` 两点同坐标被跳过，J1 再次悬空，已回滚到 `backup-pre-usb-move`。
- 结论：本 build Source/CLI 不支持整模块平移连线（桩导线不可删、无平移接口，导线/矩形/文本仅 add/remove）。USB 排版若要调，最稳是客户端 GUI 框选拖拽（自动连带连线）；4 条 warn 可保留，不影响打样电气。

### 复核结果
- 回滚后基线网表零悬空：GND19 / VIN7 / BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2。
- 遗留：USB 框左缘越界 4 条 warn 待 GUI 微调；spec / BOM.csv 待同步；PCB 布局布线铺铜 DRC/ERC 待复核。

## 2026-12-22 ｜ 第六轮：R5/R6 长料号文字压盖整改 + 导线 modify 能力探明

### 背景
- 基线 verify-sch37：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 备份：`out\backup-pre-text-fix\`、`out\backup-pre-usb-shift2\`（USB 平移前快照，回滚用）。

### 问题：R5/R6 长料号文字压盖（已整改落盘）
- 现象：R5/R6 下方两段长料号文字并排压盖，bbox 重叠 x590–599.7 / y235–243。
- 根因：这两颗电阻 Name 属性误绑 `={Manufacturer Part}`，Value 字段为空；显示长料号「贴片电阻_0603_100K_±1%_1/10W」。板上其余阻容 Name 绑 `={Value}` 显示短阻值/容值。
- 整改：Source `update` 补 `Value=100k`、`Name={Value}`（与 R4 等口径一致）。注意：canvas 先 `setState_Value` 静态改 Name 显示值会脱钩器件匹配码、触发 ATTRMATCHCODE；规范做法是补 Value 键 + 绑回 `={Value}` 表达式。
- 复核：网表与基线一致、无新增悬空；R5/R6 文字 bbox 490–505 / 590–605，中间留空不压盖。

### 新探明能力：canvas 导线 modify 可改端点
- Source Wire 仅 add/remove 无 update；但 canvas `sch_PrimitiveWire.modify(id,{line})` 支持改线段端点（读回端点顺序反转、规格化坐标）。no-op 验证通道 ok。
- 理论上 CLI 精细局部平移可：器件/netflag Source update 坐标 + 导线 modify 端点 + 标签 updateNetLabel；矩形/文本仍只能 remove 后按原 x/y/宽高/文字 add 重建。整套平移尚未实测。

### 遗留 / 待办
- USB 模块框左缘 minX -6.5 越图框左界，4 条 `OBJECTOUTSIDESHEET` warn 未解决（R7.1 / R8.1 / 左侧 GND 符号 8e4a / GND 标签 52fd）；CLI 整模块平移连线两次扯断回滚（见第五轮）。canvas modify 路径若走，须同步器件、netflag、3 条支路导线、约 10 个附属属性标签、模块矩形与标题文本，分步 verify 网表。
- `ATTRMATCHCODE`：R5/R6 器件料号/封装匹配码告警，待人工复核。
- `NETOBJECTONGRID` 8 条：部分对象未严格对齐网格（精度 warn）。
- **自动审计覆盖不足**：审计 9 类全绿，用户目视仍发现 R5/R6 文字、USB 框两处；交付前必须截图逐处目视复核，不能只信脚本。

### 可复用要点
- 电阻显示口径统一：Value 键填阻值、Name 绑 `={Value}`；不要静态改 Name 显示值（脱钩匹配码、触发 ATTRMATCHCODE）。
- 标签/器件 bbox 用 `getPrimitivesBBox([id])` 逐个取；传多 id 返回合并 bbox，不反映单个对象越界。

## 2026-12-22 ｜ 第七轮：USB 模块局部平移，OBJECTOUTSIDESHEET 清零

### 背景
- 基线 verify-sch41：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 待解决：USB 框左缘 minX -6.5 越图框左界，4 条 `OBJECTOUTSIDESHEET` warn（R7.1 / R8.1 / 左侧 GND 符号 8e4a / 竖链标签 52fd）。前两轮整模块平移两次扯断回滚（见第五轮）。
- 备份：`out\backup-pre-usb-shift3\`（平移前快照，回滚用）。

### 方案：只平移最左侧下拉簇，J1 本体与其余符号桩导线不动
- 越界对象全部集中在左侧下拉簇（R7/R8、左侧 GND 符号、竖链）；J1 本体、右侧 4 个 EP GND 符号、左侧 VIN/GND 符号桩导线都在 x≥50，不需搬。
- 平移量 δ=20（x +20，y 不变）。分步：
  1. Source `update` 平移 R7(30,590→50,590)、R8(30,540→50,540)、左侧 GND 符号(20,565→40,565，rotation 270 保留)；Name/Designator/引脚属性自动联动跟随。
  2. canvas `Wire.modify` 改三条支路导线端点：102a [70,590,80,590]、a7f8 [70,540,80,540]、竖链 [30,590,30,565,40,565,30,565,30,540]。a7f8 首次 modify 端点未生效，单独重试后到 x70。
  3. canvas `Rectangle.modify` 矩形 topLeftX -6→14；canvas `Text.modify` 标题 x4→24。
- 坑位：批量 modify 后必须逐条 get 回读端点，个别线段不随调用生效；器件属性随 Source update 自动联动，无需手动挪标签。

### 复核结果
- 网表回基线：$1N264(J1.A5,R7.2)2、$1N265(J1.B5,R8.2)2、GND19、VIN7、BAT6，floating 0。
- DRC：4 条 `OBJECTOUTSIDESHEET` **全部清零**；剩 8 条 `NETOBJECTONGRID`（网格对齐精度 warn，基线既有）、1 条 `ATTRMATCHCODE`（R5/R6 匹配码遗留，待人工复核）。
- 几何审计 9 类问题全空；USB 矩形 13.5–230.1 / 517–613，J1 89.5–150.5、R7/R8 39.5–60.5、左侧符号 20.5–30.5，全部在框内且不出图框；与相邻充电管理框（左缘 255.5）无干涉。
- 截图目视：`out\steps\555-schematic.png`（整页）、`out\steps\usb-zoom.png`（USB 局部），标题不压器件、引脚名清晰、无遮挡压盖。
- 落盘：pendingDocs 空、pendingManifest false，已写盘。

### 遗留 / 待办
- `ATTRMATCHCODE` R5/R6 匹配码告警待人工复核是否属工程库绑定预期。
- 8 条 `NETOBJECTONGRID` 未严格对齐网格（精度 warn，不影响电气）。
- 三根导线附属空 Name 标签（不可见占位）仍在旧段中点坐标，不渲染、无遮挡；如需整洁可后续挪到新段中点。
- spec / BOM.csv 待同步本轮变更；PCB 布局布线铺铜 DRC/ERC 待复核。

## 2026-12-22 ｜ 第八轮：电源/地符号叠压排查 + 电池接口整改

### 背景
- 基线 verify-sch41：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 用户目视发现「GND、BAT 符号有遮挡」。探针（flag×part、label×flag、flag×flag 相交）定位 5 处跨网络符号压盖。
- 备份：`out\backup-pre-flag-fix\`（整改前基线 P1.esch2 923753，回滚用）。

### 根因
- 器件相邻引脚竖向间距仅 10mil，而 Power/Ground 符号本体竖向高约 21mil，同侧贴放时 bbox 上下必然互相侵入；跨网络符号交替排列时，一方标签压到相邻另一方本体。
- 不叠的两种出路：竖向错开 ≥20mil（配竖直短引线），或横向分置器件两侧。窄列同侧无法竖向全拉开。

### 5 处压盖清单（探针 out/label-flag.json、out/flag-hit3.json）
1. 电池接口 J2：BAT `9ffe7ce9`@100,325 × GND `34751a65`@100,315。
2. USB 左侧：VIN `63f6c4f0`@80,550 × GND `186f8db5`@80,560。
3. USB 左侧：GND `2c6cdc9e`@80,570 × VIN `a23e246e`@80,580。
4. 充电管理左：VIN `c15fbdd1`@380,550 × GND `fc31c1a6`@380,560。
5. 充电管理右：VIN `57270785`@480,580 × GND `738d3008`@480,590。

### 已整改：电池接口 J2（第 1 处，闭环）
- GND 符号 `34751a65` 锚点 (100,315)→(100,305)，与 BAT 竖向错开 20mil；桩导线 `43dee1f4` 由零长度 [100,315,100,315] 改为竖线 [100,315,100,305]。
- 分步：canvas `Wire.modify` 先改导线端点 → Source `Component.update` 移符号到同端点 → `waitForPersistReady` + `waitForAllDocsConsistent` → 回读坐标/端点。
- 复核：网表回基线 GND19 / VIN7 / BAT6，floating 空；截图 `battery-zoom.png`、`j2-left.png` 两符号不叠、未出框。

### 未解决：其余 4 处（USB 左两对、TP4056 左右各一对）
- 卡点：USB 左排 6 引脚挤在 y540–590 窄列，同侧竖向全拉开空间不足；TP4056 左侧 4 引脚 550–580 亦被占满。
- CLI 可靠性问题：右侧 EP 桩导线 `553c4968` 首次 `Wire.modify` 端点未落地（读回仍零长度桩），符号先移到 600 后导线没跟上，EP 脚 U1.9 脱离 GND（GND 列表缺 U1.9）；已回退符号到 590 恢复连通，GND19 回位、floating 空。
- 处置：这 4 处拥挤列不冒险 CLI 强改，保持基线连通；待用户选 GUI 拖拽（自动连带连线，最稳）或确认 CLI 整组重排后再处理。

### 可复用要点
- 符号 rotation 以 canvas `getState_Rotation()` 为准；topo 快照里的 rotation 字段可能不准，勿据此判断朝向。
- 桩导线 modify 到非零长度后，必须逐条 `get` 回读端点确认落地；端点悬空不落地时，改走 remove 旧桩 + add 新导线（两点不同坐标）。
- 平移符号后立即 verify 网表，检查对应引脚是否还在原网络；出现缺脚先回退符号到原位恢复连通，再换方案。
- 叠压间距基准：相邻引脚竖向间距 10mil，符号本体竖向高约 21mil；同侧贴放必然叠，竖向错开需 ≥20mil 或横向分置两侧。窄列同侧无法竖向全拉开。

## 2026-12-22 ｜ 第九轮：审计盲区复盘补强（标签贴器件/压导线/压符号自动检出）

### 背景
- 用户目视再指出两处：R5 支路 BAT 标签贴电阻本体；USB 左列 VIN 标签贴 R7/R8 并与 GND 符号交叉压盖。旧 9 类审计全绿，未提前报出。
- 复盘：① 符号自带 Name 标签被脚本按 parent 排除，整段没进检测；② 只查 bbox 硬相交，不查同轴贴器件、不查压导线；③ USB 两对其实探针已查到但被暂缓处置。

### 审计脚本补强（sch-layout-audit.js，工程脚本与 Skill 副本已同步）
- 纳入 netflag 自带标签 `flagLabels`；新增三类 issue：`labelNearComp`（同轴贴器件本体 gap≤2）、`labelOverlapWire`（标签压导线）、`labelOverlapFlag`（标签压其他符号本体，排除自身）。
- 近距判定改为同轴贴边：x 重叠看竖向间隙、y 重叠看横向间隙，角对角不算；废弃 `min(dx,dy)` 旧写法（重叠轴返回 0 会误报海量近距）。

### 补强后自动检出 7 条（与目视两处对应）
- `labelNearComp` 3 条：VIN 贴 R7 `6fe0048e`、VIN 贴 R8 `e06da70d`、BAT 贴 R5 `338e45e3`（均横向 gap=1.5 单位）。
- `labelOverlapFlag` 4 条：VIN `a23e246e`×GND `2c6cdc9e`、VIN `63f6c4f0`×GND `186f8db5`（USB 左）；VIN `c15fbdd1`×GND `fc31c1a6`（充电左）；VIN `57270785`×GND `738d3008`（充电右）。

### 待整改 / 遗留
- 上述 7 条待逐处整改：优先 R5 BAT 贴件、USB 左列；充电管理左右两对同第八轮卡点。
- 整改后须重跑审计确认三类 issue 清零，再截图目视 + verify 网表回基线。
- 旧版工程脚本与 Skill 副本曾不一致导致跑旧逻辑；改动审计脚本后两份都要同步。

## 2026-12-22 ｜ 第十轮：R5 BAT 贴件/压线闭环（朝向选位法）

### 已闭环：R5 支路 BAT 符号 `caf825a9`
- 问题：BAT 标签贴 R5 本体（nearComp），后又压到水平导线（overWire）。
- 处置：① 符号锚点 (470,250)→(455,250)、引线加长，标签先离开电阻本体；② 遍历 rotation 0/90/180/270 实测本体/标签 bbox，选 rot0（Power 引脚朝下，符号在导线上方、标签朝上），标签不再压导线。
- 复核：网表 BAT6 回基线（R5.1 在列），floating 空；审计 nearComp/overWire 在 R5 处清零；截图 `r5-zoom.png` 符号在导线上方、标签朝上。
- 备份：`out\backup-pre-r5-fix\P1.esch2`。

### 可复用要点（朝向选位法）
- 水平支路电源符号压导线时，不要只靠横向平移；先遍历四个 rotation 记录本体 bbox、引脚、标签 bbox，再选标签落在导线上方/下方、不贴件的朝向。
- 实测 Power 映射（引脚点固定不动）：rot0 引脚朝下、本体/标签在上方；rot90 引脚朝左、本体/标签在左；rot180 引脚朝上、本体/标签在下方；rot270 引脚朝右、本体/标签在右。
- 导线 modify 端点易并入既有 WIRE 组形成回折折线（如 480→470→455→470）；再 modify 一次干净两点直线即可消除；批量后逐条 get 回读 line。

### 遗留 6 条（结构性拥挤，待确认方向）
- nearComp 2：VIN 贴 R7 `6fe0048e`、VIN 贴 R8 `e06da70d`（USB 左列）。
- overFlag 4：USB 两对（`a23e246e`×`2c6cdc9e`、`63f6c4f0`×`186f8db5`）；充电管理左右（`c15fbdd1`×`fc31c1a6`、`57270785`×`738d3008`）。
- 根因同第八轮：引脚竖向间距 10mil < 符号本体高 21mil，窄排同侧贴放必然叠压。
- 待人工复核：USB 左列 R7.2/R8.2 网络归属（探针显示脚2 导线到 x80 列，VIN 网络含 J1.A9/B9；R7.2/R8.2 未在网表引脚列表，挂接存疑）；U1 TEMP 脚(`4a54d4ca`)接 GND 是否合理。

## 2026-12-22 ｜ 第十一轮：USB 模块整组右移重排 + 冗余标签清理

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 卡点：J1 左侧引脚号（库自带 Pin Number，贴 J1 左边沿）与 VIN/GND 符号挤在同一窄列，符号标签朝 J1 方向绘制造成叠压。用户选方案 A：纯排版重排 USB 模块，不动网络；全程 CLI 动手，用户只审核。
- 备份：`out\backup-pre-usb-reflow\P1.esch2`（重排前基线 926560 字节）。

### 整改动作
1. J1 整组右移 dx=25：J1 锚点 (120,560)→(145,560)，右侧 4 个 EP 接地 GND 符号 @160→@185；左引脚 x80→105、右引脚 x160→185，引线相应拉长。
2. 左侧 4 条非零长线 modify 端点不落地，全部 `Source Wire.remove` 旧线 + `add` 带 net 新线重建；左右零长桩同法处理。右侧 EP 4 脚最初 floating，旧桩 @160 未随符号平移，remove 旧桩后 add 短线 `[185,y,186,y]` net GND 连通。
3. 重建 8 根线后，`Wire.add` 带 net 自动挂了 8 个重复独立 NetLabel（左 4：2 GND+2 VIN；右 4 GND），压引线/相邻符号；已全部 `removeNetLabel` 删除。

### 复核结果
- 网表回基线：floating 空，GND19 / VIN7 / BAT6 / OUT2 / STDBY_K2 / CHRG_K2；CC1/CC2 内部临时名 $1N335/$1N336（脚数 2，重排正常）。
- DRC：error 0；warn 27（26 条 NETOBJECTONGRID 网格精度 + 1 条 ATTRMATCHCODE 匹配码遗留，均为基线既有）。
- 几何审计剩余 5 条 USB 相关，放大截图目视判定为窄列 bbox 临界相切、未穿字：
  - labelOverlapWire 2：A12/B12 引脚号 bb 左沿 102.04，GND 引线端 105，相交约 3 单位；引线红点在数字左侧空白，未压字。
  - labelOverlapFlag 2：VIN `a23e246e` 标签与两个 GND 躺倒竖杆 bbox 相切；并排杆相邻，标签未交叉压字。
  - labelNearComp 1：VIN 贴 R8 横向 gap=1.7，临界贴边。
- 落盘：pendingDocs 空、pendingManifest false，已写盘。整页截图 `out\steps\555-schematic.png`、USB 高倍 `usb-left.png`。

### 可复用要点（坑位详见 pitfalls.md「Source 导线 add / 重建附加坑位」）
- Wire.add 带 net 会自动生成重复 NetLabel，事后必须 removeNetLabel 清理。
- canvas Wire.modify 端点本工程多次不落地且可能丢 net；可靠路径 remove+add 带 net 重建，逐条 get 回读端点与网络名。
- 整组平移顺序：先 Wire 处理端点/重建，再 Component.update 移器件/符号；符号、导线、标签、桩必须整组跟随，单独移器件必断线。
- 窄列结构性拥挤（引脚间距 10mil < 符号本体高 21mil）的 bbox 临界侵入，CLI 拉开空间有限，目视确认非真压盖后保留，交用户审核定夺。

### 遗留 / 待办
- 上述 5 条临界相切项待用户目视确认是否接受；若要求全清零，需客户端 GUI 框选拖拽（自动连带连线）或加宽 USB 框、符号横向分置两侧。
- spec `555-breath.spec.json`、`out\BOM.csv` 待同步本轮坐标变更；参赛仓库 Git commit 推送待补。
- 演示视频未录；第三方模型未实测。

## 2026-12-22 ｜ 第十二轮：按用户参考截图合并 USB 电源/地符号重制

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 用户自制一张标准参考截图（`out\steps\ref-usb.png`）要求严格按图重制并把画法学进 Skill。参考图要点：两个 VBUS（A9/B9）合并到 1 个 VIN 红点（B9 行），两个 GND（A12/B12）合并到 1 个 GND 红点（B12 行）；上层引脚用竖直短引线引下到红点；右侧 EP 一排接地符号。全程 CLI 动手，用户只审核。
- 备份：`out\backup-pre-usb-reflow\P1.esch2`（重制前快照）、`out\backup-usb-final\P1.esch2`（本轮闭环基线 931439 字节）。

### 整改动作
1. 删除冗余符号：A9 行多余 VIN `a23e246e`、A12 行多余 GND `2c6cdc9e`；保留 B9 行 VIN `63f6c4f0`(rot0)、B12 行 GND `186f8db5`(rot180)。
2. 同侧两脚并入同一条合并折线重建：VIN `881d4b23` [[105,580],[74,580],[74,550],[68,550],[105,550]]；GND `3707cf98` [[105,570],[80,570],[80,560],[105,560]]。竖线走标签外沿右侧（x74 / x80），底部水平小段回接引脚红点。
3. 每根重建线 `Wire.add` 带 net 自动挂独立重复 NetLabel，逐批 `removeNetLabel` 删净（strip2/3/4/5/6）。
4. VIN 朝向实验：rot180 三横线与标签掉到下方、标签倒置，已回退 rot0。

### 复核结果
- 网表回基线：floating 空；VIN7（含 J1.A9、J1.B9）、GND19、BAT6、DISCH3、TIMER4、CTRL2、PROG2、OUT2、CHRG_K2、STDBY_K2；CC1/CC2 内部临时名 $1N335/$1N336（脚数 2，正常）。
- DRC：error 0；warn 27（历史遗留 $1N270 SHOWFLOATING 1 + NETOBJECTONGRID 24 + ATTRMATCHCODE 1，与基线一致）。
- 几何审计：labelOverlapComp / labelNearComp / labelOverlapFlag / labelOverlapLabel / labelBorderTight / labelOutsideBox / compOutsideBox / boxOverlapBox 全部清零；剩 1 条 labelOverlapWire（A12 引脚号 bb 左沿 102.04 压 GND 引线端 105，相交约 3 单位），放大截图目视：引脚号在框内、引线在框外，未穿字，判临界误报。ownLabelOverlapComp 8、ownLabelBorderTight 9 为库默认贴边临界，目视非真遮挡。
- 截图目视：整页 `out\steps\555-schematic.png`、USB 整框 `usb-left.png`；VIN/GND 标签完整、结点显红连通、无文字遮挡。落盘 pendingDocs 空、pendingManifest false。

### 可复用要点（坑位详见 pitfalls.md「合并符号重制（第十二轮实测）」）
- 同侧两脚并入同一条合并折线才并网；拆折线 + 独立直线会让后一脚掉临时网络。
- 删旧线按 id 定位（旧线 net 常为空，按 net 过滤会漏删致新旧线并行）。
- VIN Power 用 rot0、GND Ground 用 rot180；端点对准引脚坐标才显红结点；竖线走标签外沿右侧避穿字。

### 遗留 / 待办
- spec `555-breath.spec.json`、`out\BOM.csv` 待同步本轮坐标变更；参赛仓库 Git commit 推送待补。
- U1 TEMP 脚接 GND 是否合理、ATTRMATCHCODE R5/R6 匹配码、J1 EP 接地标注、11 料号库存/可贴片性，待人工复核。
- 演示视频未录；第三方模型未实测。

## 2026-12-22 ｜ 第十三轮：U1 TP4056 充电管理模块按参考图重排

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 用户第二张标准参考截图（`out\steps\ref-u1.png`）：R1(1.2kΩ) 贴脚2 PROG、C1(10µF) 贴脚4 VCC/VIN；左列公共地竖线串脚1 TEMP、脚3 GND、R1 左、C1 左；脚4 挂 VIN；右侧 EP 接地、CE 接 VIN、CHRG#/STDBY# 出线、BAT 符号。全程 CLI 动手，用户只审核。
- 备份：`out\backup-pre-u1-fix\P1.esch2`（整改前分散布局快照 943239）、`out\backup-u1-prog-base\P1.esch2`（紧凑基线 931098）、`out\backup-u1-final\P1.esch2`（本轮闭环 935834）。

### 整改动作
1. 拉近 R1/C1 到 U1 引脚旁；合并左列多余地/电源符号；公共地竖线串脚1/脚3/R1.2/C1.2，脚4 挂 VIN 红点。
2. 导线重建两轮试错：① Source `Wire.add` 单次折线折返与分次独立段，T 型支线均未并组，GND 掉到 15 脚、4 脚掉 `$1Nxxx`；② 改 canvas `sch_PrimitiveWire.create` 分次建 6 段 GND 支线，六段返回同一宿主 WIRE 组，网表回基线（GND19）。
3. PROG 命名标签曾被删致网络掉 `$1Nxxx`，重建并把锚点落回 PROG 导线端点，parentId 非空。
4. C1 下移 y525 拉距方案实验后否决：模块内拉出空洞、R1 料号夹线问题未解，覆盖回 `backup-u1-prog-base` 紧凑基线。

### 复核结果
- 网表回基线：floating 空；GND19、VIN7、BAT6、PROG2、CHRG_K2、STDBY_K1；CC1/CC2 内部临时名 $1N335/$1N336（正常）。
- DRC：error 0；warn 28（SHOWDANDLING 2 历史悬空单点 + NETOBJECTONGRID 25 网格精度 + ATTRMATCHCODE 1 R5/R6 遗留，均基线既有）。
- 几何审计：labelOverlapComp / labelOverlapFlag / labelOverlapLabel / labelBorderTight / labelOutsideBox / compOutsideBox / boxOverlapBox 清零；labelOverlapWire 仅 B12 一条 USB 已知临界误报。ownLabelOverlapComp 10、ownLabelBorderTight 7 为库默认贴边临界，放大截图目视非真穿字。
- 截图目视：整页 `555-schematic.png`、U1 局部 `usb-left.png`（region 250–520/450–670）；R1/C1 贴近引脚、符号合并、结点显红连通、无文字遮挡。落盘 pendingDocs 空、pendingManifest false。

### 可复用要点（坑位详见 pitfalls.md「导线并组与命名网络标签（第十三轮实测）」）
- T 型并组必须 canvas create 分次建段；Source add 只写几何、不打断不并组。
- 命名网络标签不可删，锚点落导线端点 parentId 才非空。
- 紧凑行距标签贴边临界优先保留，不强拉器件；拉距方案造成空洞即回退紧凑基线。

### 遗留 / 待办
- spec `555-breath.spec.json` 坐标同步（J1 120→145、补 R7/R8、R1/C1 新坐标）；BOM.csv 从工程重新导出；参赛仓库 Git commit 推送待补。
- U1 TEMP 脚接 GND（关闭 NTC 检测、本板不带 NTC）是否合理、ATTRMATCHCODE R5/R6、J1 EP 接地标注、11 料号库存/可贴片性，待人工复核。
- 演示视频未录；第三方模型未实测。

## 2026-12-22 ｜ 第十四轮：VIN 符号遮挡修复 + 清除悬空遗留线/冗余端点

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 用户截图指出 U1 两处：① 脚4 VCC 支路 VIN 符号三横线被脚3 GND 线夹住、标签看不清；② 图上有多余端点（红点），要求全图排查去除多余端点、逐处检查符号遮挡。全程 CLI 动手，用户只审核。
- 备份：`out\backup-pre-flag-clean\P1.esch2`（符号重建前 935834）、`out\backup-pre-dangling\P1.esch2`（删遗留线前 943522）、`out\backup-flag-clean-final\P1.esch2`（本轮闭环 942728）。

### 发现与整改
1. **两个姿态异常 Power 符号重建**：左 VIN `c15fbdd1`@305,550（Symbol rot 与基准不符、Name 掉 y560 压脚3 线）、右 VIN `57270785`@480,580（本体上下反）。删旧符号后原端点重建：左 `833b2ff4` rot180（符号/标签在红点下方，标签横排正常未倒置），右 `2cac0762` rot270（引脚朝右，与同排 BAT 姿态一致）。
2. **悬空遗留空网线抢引脚**：LED2.2 与 STDBY_K 命名线 `8c09aa40` 共线叠着一条历史 `$1N270` 空网线 `3d636091c31bae1e`；verify 时 LED2.2 被遗留线绑成单引脚悬空网，STDBY_K 只剩 U1.6。删除该遗留线后 LED2.2 回 STDBY_K，`SHOWDANDLING` 2 条清零。
3. **独立网络标签逐条核对**：CHRG_K/STDBY_K/TIMER/DISCH/OUT/CTRL/PROG 均为跨框配对端点或同网络多点，无冗余 NetLabel。

### 复核结果
- 网表回基线：floating 空；GND19、VIN7、BAT6、PROG2、CHRG_K2（LED1.2/U1.7）、STDBY_K2（LED2.2/U1.6）、OUT2、DISCH3、TIMER4、CTRL2；CC1/CC2 内部临时名 $1N335/$1N336（正常）。
- DRC：error 0；warn 25（NETOBJECTONGRID 24 网格精度 + ATTRMATCHCODE 1 R5/R6 遗留，均基线既有）；SHOWDANDLING 已清零。
- 几何审计：labelOverlapComp / labelOverlapLabel / labelBorderTight / labelOutsideBox / compOutsideBox / boxOverlapBox 清零；labelOverlapWire 仅 B12 一条 USB 已知临界误报；labelOverlapFlag 1（右 VIN×脚9 GND，窄列 bbox 投影相切，放大截图目视未穿字，判临界误报）；ownLabelOverlapComp 10、ownLabelBorderTight 7 为库默认贴边临界，目视非真遮挡。
- 截图目视：整页 `555-schematic.png`；分区高倍 `u1-left.png`（左 VIN 符号/标签清晰不压线）、`u1-right.png`（右 VIN/BAT/地符号未叠）、`u1-ind2.png`（LED2 冗余红点消除，与 LED1 同为灰点+标签）、`u1-out.png`（LED3 接地结点正常）、`u1-555.png`、`u1-bat.png`、`mod-usb.png`。落盘 pendingDocs 空、pendingManifest false。

### 处置结论
- 4 条历史冗余折返合并折线（USB 左地竖线 52fd56ee、USB GND 3707cf98、USB VIN 881d4b23、U1 GND b9316a66）点串含往返重复段；共线相邻段规范化合并后端点集合不变，不增加可见 junction，verify 回基线、目视无多余结点，保留不重建（重建 T 型并组风险高、收益低）。
- LED3 阴极红点+灰点、USB EP 红点+灰点均为合法接地结点渲染，与跨网络叠压无关，保留。

### 可复用要点（坑位详见 pitfalls.md「悬空遗留线与冗余端点（第十四轮实测）」）
- 遗留空网线与命名线共线重叠会抢引脚成悬空单引脚网；按全量 getAll 筛 net 空、点串重合者删除。
- `Wire.get(数组)` 返回 undefined，判断存在性用 getAll 过滤。
- Power rot180 标签分场景：左引脚朝下场景实测可用，不凭旧记录一概否定。
- 冗余折返折线不增加可见结点，网表回基线、目视无多余结点时不必重建。

### 遗留 / 待办
- spec `555-breath.spec.json` 坐标同步；BOM.csv 从工程重新导出；参赛仓库 Git commit 推送待补。
- U1 TEMP 脚接 GND 是否合理、ATTRMATCHCODE R5/R6、J1 EP 接地标注、11 料号库存/可贴片性，待人工复核。
- 演示视频未录；第三方模型未实测。

## 2026-12-22 ｜ 第十五轮：消除 4 处多余 junction 红点（短桩归零 + 内存残留重载）

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 用户逐次点名 4 处多余端点：R1 左端（305,570）、U1-GND 引脚（380,560）、R3 左端（600,538）、LED3 右端（1040,338）；要求全图排查多余端点与符号遮挡。
- 备份：`out\backup-pre-junction2\P1.esch2`（整改前落盘基线）、`out\backup-junction-final\P1.esch2`（本轮闭环）。

### 根因分类（实测判定，勿凭内存快照删段）
1. **内存画布折返残留（2 处，重载自愈）**：R1 左、U1-GND 引脚两处红点，是历史 CLI 分次建段在内存画布留下的往返重复点串，使单引脚点形成「2 段端点」被渲染；磁盘源数据已去重。`session close --destroy` → `open --path` 重载按源数据重建后，红点自然消失，无需改线。
2. **双引脚 2 单位短桩触发（2 处，磁盘归零）**：R3 左、LED3 右为器件引脚与重合 NetFlag 引脚的双引脚点，挂 2 单位短桩（非零长度）按规则触发多余结点；R2 同类位置挂零长度锚点故豁免。CLI `Wire.add` 跳过长度 0 段、canvas `Wire.modify` 零长度目标不落地且几何不持久化，只能直接改磁盘 `.esch2` NDJSON：把桩 LINE 的 `endX/endY` 改回起点坐标，重载后按零长度锚点豁免。

### 复核结果
- 网表回基线：floating 空；GND19 / VIN7 / BAT6 / PROG2，CHRG_K2 / STDBY_K2 / OUT2 / DISCH3 / TIMER4 / CTRL2 不变。
- DRC：error 0；warn 21（19 条 NETOBJECTONGRID 网格精度 + ATTRMATCHCODE 1 R5/R6 遗留，与基线一致，无新增悬空）。
- 结点扫描：整页 `renderRegion(format:'svg')` 正则 `<circle r="2.5">` 共 10 个，逐一核对均为 T 型母线交汇或元件引脚连接的合法结点；双引脚短桩叠压点已清零。
- 遮挡审计：无新增压线/压符号/穿字；库默认贴边临界项保留。落盘 pendingDocs 空、pendingManifest false。

### 可复用要点（坑位详见 pitfalls.md「双引脚短桩触发多余 junction 红点（第十五轮实测）」）
- junction 派生：无引脚 ≥3 段端点 / 单引脚 ≥2 段端点 / 双引脚 ≥1 段端点且（引脚≥3 或无零长度线段）；零长度锚点豁免双引脚红点。
- 先重载磁盘基线再判红点是否真实冗余；内存折返残留重载即消失，不要凭内存快照删段（删桩即断网）。
- canvas modify 导线几何不落盘：save() 后磁盘 LINE 仍是旧几何；导线端点整改走 Source add/remove 或磁盘定点改。
- 磁盘改前备份、改后 `format validate` 对比备份，确认未引入新 schema 缺失。

## 2026-12-22 ｜ 第十六轮：R5/R6 匹配码（ATTRMATCHCODE）告警消除

### 背景
- 基线 verify：19 器件 / 15 网络，BAT6 / DISCH3 / TIMER4 / CTRL2 / PROG2 / OUT2 / GND19 / VIN7，floating 空。
- 遗留 1 条 `ATTRMATCHCODE` warn 挂 R5/R6（100kΩ 电阻，标准料 C25803 `0603WAF1003T5E`，厚声 0603 厚膜 ±1%）。前两轮 CLI `replace`、`remove+add` 重建实例后告警仍在；磁盘补库归属 user/client 也无效。
- 备份：`out\backup-pre-r5r6-replace\`、`out\backup-after-r5r6-replace\`、`out\backup-before-diskfix\`、`out\backup-before-symfix\`。

### 根因（用户定位）
- 告警件 R5/R6 的 `Name` 属性被写成硬编码型号 `0603WAF1003T5E`，且 `valueVisible=false`（值被隐藏）、无 x/y 坐标；正常件 R2 的 `Name="={Value}"`（公式显示阻值）、`valueVisible=true`、有坐标。匹配码校验比对 Name 属性与标准料不一致才告警，判定项**不是**库归属 user/client 字段。

### 整改动作
1. Source `update` 把 R5/R6 `Name` 改回 `={Value}`。
2. Source `updateAttribute` 打开 `valueVisible=true`、`keyVisible=false`，补坐标：R5 490,235、R6 590,235（对齐 R2 布局：Designator 在下 y255、Name 在上 y235）。

### 复核结果
- DRC：`ATTRMATCHCODE` **清零**，`match:[]`；剩 20 条全是基线既有 `NETOBJECTONGRID` 网格精度 warn。
- 网表回基线：R5 脚1=BAT/脚2=DISCH，R6 脚1=DISCH/脚2=TIMER；19 器件 / 15 网络，floating 空。
- 截图目视：R5/R6 下方正常显示 **100kΩ**，与 R2/R3 的 1kΩ 布局一致；`out\sch-after-namefix.png`。

### 已验证死路（勿重复试）
- `replace` / `remove+add`：复用工程库私有副本，不刷新标准归属，告警不消除。
- 磁盘补 DEVICE/SYMBOL 副本 `user/client`、META `3D Model` 后缀：校验不读这些字段，重载后告警依旧。
- `LIB_Device.get/modify/delete`：工程库私有副本 API 不可见，仅个人库可改；无标准化/刷新归属 API。

### 遗留 / 待办
- spec `555-breath.spec.json`、`out\BOM.csv` 待同步 R5/R6 定型后料号与 Name。
- 20 条 `NETOBJECTONGRID` 网格精度 warn 是否一并处理，待确认。
- 磁盘定点补的几处无效 user/client/3DModel 改动是否回滚保持文件干净，待确认。
- PCB 布局布线/铺铜/DRC 复核未开始；演示视频未录；第三方模型未实测。

### 可复用要点（坑位详见 pitfalls.md「ATTRMATCHCODE 匹配码告警（第十六轮实测）」）
- 匹配码告警先对比正常件 Name 属性公式、可见性、坐标，不要先怀疑库归属。
- 属性可见性/坐标在 `.esch2` 的 ATTR 记录上，组件 getState 不直接暴露，需读磁盘对照正常件。
- 修复脚本：`scripts\fix-r5-name.js`（Name 改 `={Value}`）、`fix-name-visible.js`（valueVisible + 补坐标）、`inspect-attr-visible.py`（可见性排查）。

## 2026-12-23 ｜ 第十七轮：PCB 丝印反字纠正 + J2 反转 + 重布局留电源通道 + 线宽分档

### 背景
- 原理图早已闭环（19 器件 59 脚、DRC0、去多余端点/死段/junction、CC1/CC2 双 5.1k、R5/R6 标准 100k 消匹配码）。本轮 PCB 三条返工要求：① 所有器件丝印位号正向/90° 统一，消除 LED 镜像反字；② 重新布局给 VIN/BAT 电源线留出独立通道，VIN 主干 1mm 连续、近芯片收窄；③ J2 电池座反转 180°。
- 备份：`out\backup-pre-relayout\555Breath\`（重布局前 DRC0 基线，PCB2.epcb2 421095 字节，mtime 10:23:21）；更早 `backup-pre-width\`、`backup-pre-jack-turn\`。

### 发现与整改
1. **LED1/2/3 位号反字**：探针实测三颗被摆成 `rotation=180`，连带把封装库本为正向的位号与本体丝印（阴极斜切）一起镜像。纠正前先回读焊盘网络核对极性：pad1 阳极接电阻侧临时网（`$1N267/269/271`）、pad2 阴极接 CHRG_K/STDBY_K/GND，绑定未变即不反接；随后 `modify` 三颗改 `rotation=0`。其余器件 rot0。
2. **J2 电池座反转 180°**：`modify(compId,{rotation:180})`，两脚焊盘换位；翻转后回读确认 pad1=BAT、pad2=GND 绑定未变（不按位置猜网络）。
3. **重布局**：先清线 `clearRouting('all')`，按分组批量 `modify x/y/rotation` 摆位。初版跑出 5 处 fullBBox 冲突（LED2/R3 侵入 U1 本体、C2/LED1 横挤、C4/R6 横挤、R4 贴 U2 右缘），逐轮修正坐标；中途遇 getAll 返回 null map（文档上下文瞬时丢失），单独重跑恢复；末版 C2 右移 x500 后几何冲突清零、非 J2 器件全在板内。
4. **布线**：普通引擎 COMPLETION（optimization=1）重布，164 走线 / 8 过孔 / 0 飞线；`rebuildAllCopperRegions()` 重建双层 GND 铺铜后 DRC0。
5. **线宽分档**：探针取新布局 U1 VIN（pad4 375,235.5、pad8 225,464.5）、U1 BAT（pad5 375,464.5）、U2 BAT（pad4 955,241、pad8 805,459）焊盘坐标；VIN 主干 39mil、距 VIN 焊盘 8mil 内扇出段 20mil、BAT 16mil、其余 10mil。加宽后出 59 项 Clearance（0 连接错误、网未断），违例的 VIN/BAT 段收窄 10mil，再重建铺铜 DRC 清零。

### 复核结果（audit-final / save-final / 磁盘 NDJSON 一致）
- SCH 19 件 59 脚 DRC0；PCB 19 件 59 脚 DRC0、164 走线、8 过孔、0 飞线、2 铺铜；网表逐脚 diff0。
- 线宽分组：VIN 39×8、20×3、10×19；BAT 16×9、10×13；GND 双层铺铜承载；其余 10mil。
- 磁盘落盘核验：`.epcb2` 440999 字节，mtime 10:59:26；直接读 NDJSON 分组与内存态一致。
- 2D 截图 `out\pcb-final2d.png`：J1 朝左缘、J2 探顶板顶、LED3 正向、VIN 主干加粗、铺铜完整；3D 截图 `out\pcb-final3d.png`：J1 开口朝左、J2 插舌腔朝板顶、LED1/2/3 位号正向、器件本体在各自丝印框内。

### 遗留 / 待办
- 底部 R2/LED1/R3/LED2 四件两排紧凑、C2/C3 分组偏孤立，属舒展性微调；DRC0、几何冲突 0，是否进一步就近挪位待用户审核。
- 自动布线有若干长斜线（2D 可见）；未做手工等长/绕线优化。
- 演示视频未录（PCB 未调通前不录）；第三方模型厂商未实测（仅豆包 1 家）；本轮不主动推进。

### 可复用要点（坑位详见 pitfalls.md 对应小节）
- LED 位号反字根因是器件被摆 rot180 连带镜像，不是封装库问题；回读焊盘网络确认极性不反接后再改 rot0。
- 接口端子放板边：焊盘为尾部、插线腔朝板边外缘；插口对着器件无法插线。TH 连接器焊盘投影可探顶板边。
- 电源线宽分档：先探针取最新焊盘坐标（摆位改动后不能沿用上一轮），主干按载流留宽、扇出近焊盘段收窄；加宽必出 Clearance，走「加宽→重建铺铜→DRC 取违例 id→违例段收窄 10mil→重建→DRC 清零」闭环，收窄后回读磁盘 NDJSON 核对。
- `Cannot read properties of undefined (reading 'isAsync')` 多为文档上下文瞬时丢失，原样重跑一次即恢复，不要据此判接口不可用。

## 2026-12-23 ｜ 第十八轮：整板大局重排（U1 贴下沿 / J2 右下 / U2 振荡模块归位）+ U1 模块内短线

### 背景
- 推翻上一版整板自动布局，按逐模块纪律重做：待布模块先板外独立摆位→预演几何无碰撞越界→整体塞回板内→再布线；已布好的 USB 模块（J1/R7/R8）保留原位不动。板框不改（用户明确足够大）。GND 前期不连线、最后铺铜；丝印/位号前期不调、最后统一排查。
- 备份：`out\backup-pre-relayout-v2\555Breath\`（step1 重排前 401942 字节）；`out\backup-pre-u1-route\555Breath\`（U1 模块内短线布线前 401931 字节，回滚用）。

### 摆位落地（预演 bbox 四角旋转平移，oob=[]、hits=[] 后落地）
- USB 保留：J1(-246,360,270)、R7(0,398,180)、R8(0,322,180)。
- U1 充电模块整体下移贴近下板边：U1(380,230,270)、R1(200,315,90)、C1(190,147,90)、C2(570,100,270)；J2 电池座置右下角 (1060,150,180)。
- U2 振荡模块归位：U2(760,540,0)、R5(710,700,0，BAT→DISCH)、R6(735,380,0，DISCH→TIMER)、C4(835,700,0，CTRL 旁路)、C3(610,431,90，TIMER 定时)。
- 支路六件：LED1(680,250,0)/R2(810,250,0)、LED2(680,170,0)/R3(810,170,0)、R4(890,431,0)/LED3(1020,431,180)。LED3 翻 180 使信号端(pad1 $1N271)朝 R4、GND 端(pad2)朝外，避免信号线跨过 GND 焊盘。
- 落地回读：19 件焊盘网络归属全部未变；现场焊盘外接矩形两两无碰撞、无越界（J1 左缘探框 30.6mil 为已知历史遗留，已接受）。

### U1 模块内短线（非 GND）
- PROG：U1 脚2(265.5,255)→R1.pad1(200,285.3)；VIN 去耦：脚4(265.5,155)→C1.pad1(190,107.6)；BAT 去耦：脚5(494.5,155)→C2.pad1(570,139.4)。均 10mil 顶层单段斜线，两端落焊盘中心；脚1/3/9 EP GND 前期不手动连，最后铺铜。
- 落盘核验：PCB2.epcb2 402550 字节，mtime 13:48:51；探针回读现场 9 条线（USB CC 6 条定稿 + U1 3 条），坐标/线宽/层一致。

### 遗留 / 待审（用户次日审核）
- U2 R6 放芯片下侧接脚2(TIMER)，DISCH 端绕到上排脚7 跨芯片，走线偏长；上排外侧脚7-脚6 间距仅 50mil，0603 横放放不下并排，是空间约束下的折中，布线阶段再看外侧短绕是否可接受。
- LED1/2/R2/R3 四件夹在 U1–U2 之间，丝印位号与标签偏交错；R4/LED3 贴 U2 右侧。舒展性微调待摆位审核后做。
- J2 插线腔朝向（当前 deg180 塑料壳朝 +y 板内上方）是否需改朝板边外缘，未经目视定稿；丝印反字留到最后统一回正。
- 模块间主干未布：VIN 主干 J1.B9/A9→U1 脚4/脚8（1A 1mm，近芯片收窄）；BAT 主干脚5→J2→U2 脚4/脚8；CHRG_K/STDBY_K→LED1/2。双层 GND 铺铜最后重建，再 DRC + 逐脚网表比对。

### 可复用要点
- 0603 横放宽 115mil、LED0603 宽 134.8mil，横排中心间距须 ≥125mil 才不叠压；脚距 50mil 的同排两脚外侧放不下两颗横放 0603，只能分置上下排或一侧竖放。
- 串联 LED 摆位：信号端(pad1)朝电阻侧、GND 端(pad2)朝外；否则电阻信号线要跨过 LED 本体 GND 焊盘。翻 180 前先回读焊盘网络核对极性，不按位置猜。
- 重开会话强制刷新画布：帧缓存导致局部导航/缩放不刷新时，`session close --destroy` → `open --path` 重载按磁盘源数据重建；save true 不等于磁盘已写，须查 mtime/Length + NDJSON 核验。

## 2026-12-23 ｜ 第十九轮：U2/支路模块内短线 + 主干自动布线（待审核）

### 模块内短线（手动，10mil 顶层，两端落焊盘中心）
- U2 就近贴脚 5 条：R5 BAT→脚8、R5 DISCH→脚7、R6 TIMER→脚2、C4 CTRL→脚5、C3 TIMER→脚2。R6 DISCH 绕远端、C3/C4 pad2 GND、脚1/3/9 GND 前期不连，留铺铜。
- 支路 R-LED 串联临时网 3 条：$1N267 LED1.pad1→R2.pad2、$1N269 LED2.pad1→R3.pad2、$1N271 R4.pad2→LED3.pad1。R2/R3.pad1 VIN、LED1/2.pad2 指示脚、R4.pad1 OUT 留主干。
- 备份：`backup-pre-u2-route2`（U2 短线前 402550）、`backup-pre-tail-route`（支路短线前 403577）、`backup-pre-main-route`（主干前 404204，回滚用）。

### 主干自动布线（普通引擎 COMPLETION / keep / 45° / 只顶层 / 忽略 GND）
- RoutingNets: VIN/BAT/CHRG_K/STDBY_K/OUT/DISCH；作业模型轮询到 completed，17→88 条线、0 过孔。手动 17 条短线全部保留（探针回读 id/坐标/网络一致）。
- 残留飞线 20：GND 18（预期，铺铜阶段连）；**VIN 2 段未通**——R3.pad1→R2.pad1 竖向、U1 脚8→R2.pad1，VIN 主干未跨到右侧 R2/R3，属支路区通道被封，需回摆位拉开或绕行。
- DRC 31 项：21 SMD Pad +1 TH Pad 全为 GND 悬空焊盘（铺铜消除）；6 项 Pad-Pad +3 项 Track-Pad 为 U2 周边贴焊/贴边（R6 两端贴 U2 脚1/2/3、R4.pad1 贴 U2 脚4 BAT、C4 两端贴 U2 脚6/5；三条新线贴 R2/R3.pad1 与 U2_1）。
- **线宽待分档**：普通引擎新增线按 min 布成约 5mil；VIN 主干待 39mil≈1mm、BAT 16mil、其余 10mil，走线级 modify 加宽后重建铺铜再 DRC 清零。

### 遗留 / 待审（次日）
- U2 周边贴焊需摆位微调：R4 右移远离 U2 脚4 BAT（真横向贴压）；R6/C4 与上下排焊盘竖向间距待局部放大目视复核是否 DRC 误报。
- DISCH 主干引擎绕大圈（R6.pad1→左侧绕回脚7），路径冗长，摆位定稿后考虑手动短绕。
- 铺铜重建、DRC 清零、丝印回正、PCB↔原理图逐脚网表比对、预览图交付均未做。

## 2026-12-23 ｜ 第二十轮：U2 贴焊整改 + 主干布线 + 线宽分档 + 双层 GND 铺铜（待审核）

### 背景
- 承接第十九轮：U2 周边 R6/C4 贴焊 6 条 Clearance 先整改；随后主干自动布线、线宽分档；最后重建双层 GND 铺铜。板框不改，GND 前期不连、丝印前期不调。
- 备份：`out\backup-after-main6\555Breath\`（C3 横放整改 + 94 线 + 分档前基线 437540）；`backup-after-main7`（VIN 降 10mil、Clearance 清零基线）；`backup-after-main8`（双层铺铜后 458662，15:40:27，当前最新落盘基线）。

### 整改与落地
1. **U2 周边贴焊**：R5/R6/C4 排到 U2 下方一排，C3 改横放 U2 头顶 (735,350,0)；TIMER 就近斜线避开脚1 GND 焊盘。整改后就近线 14 段全部落地。
2. **主干自动布线**：普通引擎 COMPLETION / keep / 45° / 双底层，RoutingNets=[VIN,BAT,TIMER,OUT,CHRG_K,STDBY_K]，ignoreNets=[GND]；94 段、飞线 18（全 GND）。
3. **线宽分档**：VIN 初拟 39mil(≈1mm) 主干 / 20mil 扇出、BAT 16mil、其余 10mil。实测 39/20mil 在紧凑焊盘群仍压邻焊盘（13 条 SMD Pad-Track Clearance）；几何复核（交换旋转器件宽高、减线宽半宽算铜边距）后把 **VIN 全降到 10mil**，21 段全部 modify 成功无失败，DRC Clearance 清零。
4. **双层 GND 铺铜**：顶层 layer1 + 底层 layer2 各一块 GND 实心铜箔，轮廓内缩板框 20mil（x[-390,1252] y[6,750]）；`rebuildAllCopperRegions()` 重建，2 边框 / 2 填充；飞线 19→5。

### 复核结果（当前基线 main8）
- PCB DRC：**Clearance 0**；Connection Error 5 条全 GND（见遗留）；无 Track-Track / Track-Via 干涉。
- 线宽分组：VIN 10mil×21；BAT 16mil×13 + 10mil×3（C2.1 旁被原生分割短桩，引擎锁定未加宽，含 1 零长段，未强改）；其余信号 10mil。
- 磁盘落盘核验：PCB2.epcb2 458662 字节，mtime 15:40:27；会话重载后 DRC 13 条稳定复现（非缓存快照）。
- 整板截图：`out\pcb-main8.png`（铺铜后）。

### 遗留 / 待办（次日审核）
- **5 个 GND 地脚未连铜箔**：C1.2(190,186.4)、U1.3(265.5,205)、U1.9 EP(380,230)、J2.2(1060,239.4)、C3.2(774.4,350)。规律：未连的多为芯片 EP / 内侧地脚、电容地脚，被器件本体或相邻脚围在中间，顶层铜箔到达受限；底层铜箔被非 GND 走线切成若干碎片，未覆盖这些 x 位置。处置方向（CLI 未闭环，建议编辑器 GUI 目视处理）：就近打 GND 过孔贯通底层整片铜箔，或调整铺铜避让/连接规则；过孔坐标避开器件本体、焊盘、走线、丝印。
- **VIN 载流口径偏差**：当前 VIN 全 10mil，对约 1A 充电输入偏保守（1oz 外层经验 10mil≈0.6–0.7A）。用户口径「1A 必须 1mm，到芯片附近再减少」；本板顶层焊盘群拥挤，39/20mil 都压邻焊盘。满宽方案：VIN 顶层只留扇出短线，主干走底层 + 过孔绕行（底层无焊盘群，可留 16–20mil），是否上底层主干待用户拍板。
- **丝印/位号统一回正**：前期按口径未调，现布局布线铺铜已基本就位，待最后逐件排查位号正向 0°/90° 统一。
- PCB↔原理图逐脚网表比对、最终预览图、spec/BOM 同步未做；演示视频未录。

### 可复用要点（坑位详见 pitfalls.md 本轮新增）
- 旋转 ±90/270 器件焊盘 RECT 宽高必须交换后再算板坐标；铜边距 = 中心线距 − w/2，不能只比中心线距。
- DRC errData.position 是局部标记点不可靠，以 obj primitiveId + getAll 实测全局坐标为准。
- 铺铜 PourFills source 是 L/ARC 命令式段序列，不是顶点数组，射线法判定前先按段解析。
- 排除缓存快照：close --destroy → open --path 重载后再判 DRC 是否真干涉。
- 过孔 create(net,x,y,holeDiameter,diameter,viaType?)；底层是解决顶层拥挤电源主干压邻焊盘的退路。

## 2026-12-23 ｜ 第二十一轮：J2 掉头 + U2 下移 + LED/CC 走线整改（Clearance 清零、网表全绿）

### 背景
- 承接第二十轮 main8 基线。用户 4 条针对性纠正：① J2 两脚网络互换让走线更顺畅；② LED1/2 走线走顶层并行走、不刻意绕路；③ U2 模块整体下移、器件太靠近板边；④ R7/R8 的线去掉贯穿大斜直线。
- 备份：`out\backup-pre-v3\555Breath\`（本轮开工前 main8 磁盘态）；`backup-pre-v4\`（分档加宽前）。活会话 `bc4a67f5-0a6f-431b-a6fb-67ed2100f65e`。

### 整改与落地
1. **清线清铺铜**：`clearRouting('all')` 清 69 段 → 0；删双层铺铜边框 + 填充。
2. **摆位**：J2 器件掉头 180°（deg90→270），回读核对 pad1 BAT 在上(1060,239.4)、pad2 GND 在下(1060,160.6)，未反接；U2 整组（U2/R5/R6/C4/C3）下移 60mil，几何预演无越界、无碰撞。
3. **就近短线**：14 条模块内就近线，水平对齐端点单段直走，斜向端点走 45° 折线（dx=dy），全顶层 10mil。
4. **主干自动布线**：普通引擎 COMPLETION / keep / 45° / 双层，RoutingNets=[VIN,BAT,TIMER,OUT,CHRG_K,STDBY_K]，ignoreNets=[GND]；completed 105 段，飞线 18 条全 GND（预期，铺铜前留地）。
5. **CC 贴焊整改**：初版 CC 出口 45° 斜段放在 J1 焊盘群内，切入相邻 VIN 焊盘（B9/A9），铜边距仅 1.1mil，4 条 SMD Pad-Track Clearance。改三段式：焊盘中心**先水平离开焊盘群**（越过焊盘右缘 x=-143 到 x=-130），45° 斜段放在群外通道，再水平落电阻焊盘。重建铺铜后这 4 条 Clearance 清零。
6. **线宽分档闭环**：初拟 VIN 主干 39mil、扇出 20mil、BAT 16mil、其余 10mil。实测 39/20mil 在紧凑焊盘群普遍压邻焊盘/邻线（47 项 Clearance：Track-Track 5、SMD-Track 37）；违例的 VIN/BAT 段全部收窄回 10mil，重建铺铜后 Clearance 清零。5 条短桩/零长段 modify 被引擎锁定（isAsync 异常），未强改。

### 复核结果（当前基线 v4b，已落盘）
- 19 器件 / 59 引脚；PCB↔原理图逐脚网表 **diff 0**、临时网络 0 不匹配；DRC 仅剩 4 条 GND Connection Error（孤岛），Clearance 全 0。
- 摆位回读核验：J2 掉头正确；U2(760,480,0)、U1(380,230,-90) 各脚网络归属与原理图一致；R5/R6/C4 一排 y674；LED1/2/3 横排 y700 rot0。
- 磁盘落盘：PCB2.epcb2 547813 字节，mtime 17:20:18；NDJSON 含新 CC 三段式（出口 x=-130、折点 x=-111.7）。
- 整板截图：`out\pcb-v4.png`。

### 遗留 / 待办（次日审核）
- **4 条 GND 孤岛**：U1.3(265.5,205)、U1.1(265.5,305)、C2.2(570,60.6)、C3.2(774.4,290)。本轮 U1.9 EP、J2.2、C1.2 已被新铺铜连通。底层铜箔覆盖范围无法用 poured source 可靠解析（命令式 L/ARC 段、射线法不可靠）；CLI 未闭环，建议编辑器 GUI 目视：就近打 GND 过孔贯通底层整片铜箔，或调铺铜避让/连接规则。
- **VIN 载流口径**：当前 VIN 全 10mil，对约 1A 偏保守；满宽方案（VIN 主干走底层 + 过孔绕行，顶层只留扇出短线）是否采用待用户拍板。
- **丝印/位号统一回正**：前期按口径未调，待最后逐件排查位号正向 0°/90° 统一。
- spec/BOM 同步、最终预览图、演示视频未做。

## 2026-12-23 ｜ 第二十二轮：清铺铜 + 走线规则基线复核（待拍板线宽/重走方案）

### 背景
- 用户指令：口误纠正对象是 J2；先取消铺铜；电源线宽按规则走、重新核对所有走线；线尽量并行走、给后续铺铜留足空间，铺铜面积越大越好。
- 备份：`out\backup-pre-v5\555Breath\`（本轮开工前 v4b 磁盘态，PCB2.epcb2 547813 字节）。活会话 `bc4a67f5-0a6f-431b-a6fb-67ed2100f65e`。

### 已落地（已落盘）
1. **清铺铜**：`pcb_PrimitivePour.getAll()` 取 8 个 GND 边框（顶层 4 + 底层 4），`delete(ids)` 后 `rebuildAllCopperRegions()`；回读 pour=0、poured=0。`save()` 后磁盘 PCB2.epcb2 545990 字节（−1823 字节），mtime 刷新。
2. **规则读取**：`pcb_Drc.getCurrentRuleConfiguration()`，配置名 `JLCPCB Capability(Two Layers Board)`，1oz。
   - Track：min 0.127mm(5mil) / default 0.254mm(10mil) / max 2.54mm。
   - 间距：Track-Track 0.102mm(4mil)、Track-SMD Pad 0.152mm(6mil)、Track-TH Pad/Via 0.152mm。
3. **基线复核**：97 段走线全顶层、全 10mil；非 GND 信号飞线 0（全部连通），Clearance 违例 0；19 个 GND 地脚未连（铺铜刚清，待最后重建铜箔连通）。

### 走线现状量化（脚本 `analyze-lines.ps1`，复用 lines-now/comps-now.json）
- 97 段中 **38 段斜线（39%）**，集中在 VIN(9)、TIMER(8)、BAT(4)、STDBY_K(3)、CHRG_K(3)、OUT(2)、CTRL/DISCH/PROG/CC 各 1。
- 多段折绕、长距离折返：TIMER 在 U2 周边来回折返；STDBY_K/CHRG_K 横跨上沿 y729 折回 U1；OUT 从 R4 跨到 U2。
- 端点核对注意：多段折线的**中间节点**本就不落焊盘，不要按「端点到最近焊盘距离」判悬空；连通性以 `getRatlines()` 飞线（全 GND=信号已通）为准。

### 电流与线宽口径（依据 TP4056 + NE555，1oz 外层 IPC-2221 ΔT10°C 经验）
- **VIN**：USB 5V→TP4056 VIN(脚4/8)；R1=1.2k 设定充电电流 1000mA≈1A。经验 10mil≈1A（临界）、20mil≈1.4A、1mm≈2.5A。用户口径「1A 必须 1mm，到芯片附近再减少」。
- **BAT**：TP4056 BAT(脚5)→电池 J2 + NE555(U2.4/U2.8)；NE555 静态 ≤6mA + LED3 支路 ~7mA，总 <20mA，10mil 足够。
- **信号**：TIMER/DISCH/OUT/CTRL/CHRG_K/STDBY_K/LED 支路/CC，mA 级或 µA 级，10mil。

### 待拍板（未擅自动布局/重走/加宽）
- **VIN 线宽方案**：历史实测本板顶层焊盘群拥挤，39/20/16mil 加宽必压邻焊盘出 Clearance。三条可选：① VIN 主干走底层 + 过孔绕行（底层无焊盘群，可放宽 16–20mil），顶层只留扇出短线；② 顶层布局舒展、给 VIN 留宽通道后再加宽；③ 维持 10mil（载流临界，不符用户口径）。
- **并行走线/消斜线**：现状斜线与长绕路由布局拥挤导致（器件挤在下半板、上半板大片空置可作通道）；需配合布局舒展后清线重走，属「先摆位确认再布线」环节。
- **J2 网络对调**（任务 #76）：器件不翻、原理图侧对调 BAT/GND；改前须核对插头线序，避免电池反接。
- 遗留：19 GND 地脚闭环、丝印位号统一回正、spec/BOM 同步、最终预览图、演示视频。

### 本轮坑位
- PS5.1 的 `[math]` 无 `Hypot`（PS7 才有）；距离用 `Sqrt((dx)^2+(dy)^2)`。
- `getCurrentRuleConfiguration()` 返回结构在 `cfg.config`（Physics/Spacing），`cfg` 顶层键是 config/name；`getNetRules()/getAllLayers()` 须 `await`，漏 await 序列化成 null。

## 2026-12-23 ｜ 第二十三轮：J2 转向落盘 + 清线重布 + 线宽分档 + 双层铺铜重建（剩 2 地脚孤岛遗留）

### 背景
- 承接 v4b 基线（19 件 59 脚、网表 diff0、双层铺铜、97 走线）。本轮：J2 器件本体转回正确插线朝向；清旧线重布；线宽按载流分档；重建双层 GND 铺铜。
- 备份：`out\backup-pre-v5\`（清铺铜前 v4b）、`out\backup-pre-j2rot\`（J2 转向前清铺铜态 545990 字节）、`out\backup-pre-pourclean\`（本轮重建前 569163 字节）。新会话 `cb06999f-b7d4-4c30-864b-48d86f7917b5`。

### 已落地（已落盘，PCB2.epcb2 589772 字节，18:32:06）
1. **J2 转向**：由 rot270 改 rot90，回读 pad1 BAT 换到下脚(1060,160.6)、pad2 GND 换到上脚(1060,239.4)，网络绑定跟焊盘不变；磁盘 NDJSON 核验 angle=90、无镜像。
2. **清线重布**：清 97 段旧线（J2 转向后 BAT 旧端点悬空），普通引擎 COMPLETION、45° 拐角、双层、ignoreNets=['GND'] 自动布线 → 76 段、0 过孔、18 条飞线全 GND；网表逐脚 diff0。
3. **线宽分档（两轮收窄后定稿）**：VIN 近焊盘扇出 10mil、远离段 20mil（5 段）；BAT 扇出 10mil、远离 16mil（3 段）；其余信号 10mil。首轮 39/20/16mil 出 31 项 Clearance（焊盘群脚距 50mil、焊盘宽约 30mil，剩余空间只够窄线），二轮收窄后仍 13 项 SMD Pad-Track，再把 6 条压盘主干收到 10mil，Clearance 全部清零。
4. **双层铺铜重建**：先清全部残留边框（含 v4b 旧 8 个），重建层1/层2 各一 GND solid 边框（内缩 20mil），`rebuildAllCopperRegions()`；顶层 fills=57、底层 fills=4。

### 复核结果
- DRC：Clearance 0；仅剩 2 条 `No Connection`——J2.2 GND TH Pad(1060,239.37)、C3.2 GND SMD Pad(774.37,290)。
- 网表 19 件 59 脚 diff0；走线 76 段（74 顶层 + 2 底层 STDBY_K）；VIN 主干全在顶层（内层载流减半，不宜走 VIN）。

### 遗留 / 待办（编辑器目视处理，CLI 兜底失败已回退）
- **两条地脚铺铜孤岛**：周边无走线、网络绑定正常，属被邻网络焊盘/走线围成的隔离小岛，keepIsland=false 丢弃孤岛后裸露。CLI 侧 fills path 为局部坐标、无全局包围盒接口，`getConnectedPrimitives(false)` 不返回铺铜 Fill，无法精确定位铜皮边界；盲补 GND 短线落点仍在孤岛内，违例从 Pad 变悬空 Track，已删除回退到干净基线。处理建议：编辑器目视挪开切断孤岛的邻线/邻件、放宽间距让地铜连续，或手动补地铜。
- **VIN 1mm(39mil) 主干未落地**：当前封装间距下贴脚扇出段放不下满宽线；要满足 1A 1mm 需布局给 VIN 留独立宽通道（布局改动，待拍板）。
- 走线并行化/消斜线未彻底；丝印位号统一回正未做（前期口径搁置，最后统一处理）；spec/BOM 同步、最终预览图、演示视频未做。
- J2 插舌腔 3D 朝向 CLI 无法完全还原，rot90 依据 2D 丝印 + 板边方位推断，需编辑器 3D 再确认；电池插头线序须与 pad1=BAT、pad2=GND 匹配，反接风险待最终敲定。

## 2026-12-23 ｜ 第二十四轮：VIN/BAT 线宽上限实测（铺铜暂缓，两轮试宽回退）

### 背景
- 用户指令：VIN、VBAT 走线能宽就尽量宽，铺铜先不急。承接上轮 76 走线、0 Clearance、2 NC 基线。备份 `out\backup-pre-widen-v7\555Breath\`（589772 字节，18:32:06 磁盘态）。会话 `cb06999f-b7d4-4c30-864b-48d86f7917b5`。

### 做法与结果
1. **探针分类**：`getAllPinsByPrimitiveId`（await）动态取 VIN/BAT 焊盘坐标，逐段算端点到同 net 焊盘最近距离；≤10mil 记贴盘扇出段（保持窄线），>10mil 记主干段（升档）。
2. **第一轮**：6 段夹邻盘主干段推 VIN 20mil → 19 项 Safe Spacing（SMD Pad-Track 13 + 铺铜-Track 6），邻盘间距仅 0.11–0.56mil，20mil 必压；全部回退 10mil。
3. **第二轮**：5 段已验证空旷主干段推 24mil → 6 项 Safe Spacing（1 项 Track-Track 压 CHRG_K 走线 + 5 项铺铜-Track）；回退 20mil。
4. **定稿分组**：VIN 20mil×5 / 10mil×20；BAT 16mil×3 / 10mil×10。DRC 回到 2 条既有 NC、Clearance 清零。`save()` 落盘 589772 字节，mtime 18:54:19，76 走线。

### 结论（写入 pitfalls「拥挤布局的线宽上限」）
- 当前器件布局几何下，VIN/BAT 线宽已到上限：贴盘段只能 10mil，空旷主干段上限 20mil（24mil 压邻走线）。
- 要上 1mm(39mil) VIN 主干，纯走线级加宽无解，必须改布局给 VIN 留独立宽通道——属待拍板项，本轮未擅动布局。
- 铺铜按用户要求暂缓未重建；铺铜-Track 间距违例在最终重建铺铜时重新避让。

## 2026-12-23 ｜ 第二十五轮：1mm 线宽实测复核 + 主干保宽/局部收窄 + 重建铺铜

### 背景
- 用户不认可上一轮「加宽必压盘、纯走线级无解」的结论，要求自己重新实测几何、判定 1mm 能否落地；两点明确反馈：① 局部变窄即可，主干不必整条退到最窄；② 每次改完线宽必须重新铺铜，不能留铺铜-Track 违例不管。承接 76 走线、0 Clearance、2 NC 基线；备份 `out\backup-pre-widen-v8\`、`out\backup-v8-current\`。会话 `cb06999f-b7d4-4c30-864b-48d86f7917b5`。

### 做法与结果
1. **全量推 1mm 实测**：38 条 VIN/BAT 段统一推 39.37mil（1mm），DRC 出 84 项 Safe Spacing。
2. **剥离铺铜邻件**：把 Copper Region(Filled) 邻件单独剔除，再分 Track–Pad / Track–Via / Track–Track。实测 19 条压盘/压线（15 贴盘或过孔 + 4 并行邻线），18 条两侧空旷不撞邻件。
3. **主干恢复宽档**：长主干段提回 VIN 20mil(0.508mm) / BAT 16mil(0.406mm)；重建铺铜后复核，6 条压 SMD 盘段铜边离邻盘仅 1~3.75mil、不满足 6mil 间距，局部回退 10mil(0.254mm)；f3ab22b4、25517637、2fc96b6e 三条主干档 DRC 清零保留。
4. **重建铺铜**：`rebuildAllCopperRegions()` 后铜箔自动避让宽线，Copper 类违例清零；Track–Pad/Via/Track 全部清零，仅剩 2 条既有 NC（J2.2、C3.2）。

### 定稿分组（mm 口径，落盘 589293 字节，76 段）
- VIN：1.0mm×10、0.508mm×3、0.254mm×12。
- BAT：1.0mm×8、0.406mm×2、0.254mm×3。
- 载流参照（1oz 外层 ΔT≈10°C）：1mm≈2.5A、0.508≈1.4A、0.406≈1.15A、0.254≈1.0A；充电恒流 1A（R=1.2kΩ，TP4056 950~1050mA）。

### 结论 / 教训（写入 pitfalls「电源线宽定档与铺铜重建」）
- 铺铜与宽线的避让冲突**不作为线宽回退依据**，铺铜最后重建会自动绕开；真干涉只看 Track–Pad/Via/Track。
- 改完线宽必须 `rebuildAllCopperRegions()` 重建铺铜再 DRC 复核，不能把铜箔-Track 违例搁置。
- 线宽按整条段 modify；局部收窄需拆「宽主干 + 窄扇出」两段，create 端点须精确重合，否则悬空/断网。通道紧张时主干受邻盘边缘间距硬约束，要上更宽线必须挪器件留独立宽通道，不是单纯加粗。
- BAT 主干 0.406mm×2 对 1A 余量约 15% 偏紧；这两条压 SMD 盘回退，若要 BAT 主干上 1mm 需移开邻件留通道，待拍板。

## 第二十六轮：C1–U1 VIN/BAT 分档放宽 + 探针漏算邻走线回退（2026-12-23）

### 背景
用户追问 J1、C1–U1 的 VIN 为何不加粗；先回 TP4056 datasheet 核定回路电流（恒流 1A，R1=1.2kΩ，950~1050mA；涓流 120~140mA；C/10 终止 ~100mA；线性充输入≈电池输出），再用几何探针逐条核查可放宽宽度。

### 执行
1. 备份磁盘基线到 `out\backup-pre-v9\555Breath\`（PCB2.epcb2 589293 字节，v8d 基线）。
2. 探针 `probe-vin-spacing.js`：取全部焊盘（旋转展开外接矩形）+ 全部 VIN/BAT 走线端点/线宽，逐条算到最近非本网络焊盘中心线距，按 1/0.508/0.406/0.254mm 判定铜边净距。
3. 首轮放宽 `widen-v9.js`：3 条空旷段→1mm（27fbe VIN、07e3 BAT、af84256d BAT），e88a8→0.508mm、11e39→0.406mm；5 条读回均与目标一致。
4. 重建铺铜后 DRC 出 3 条新 Track–Track Safe Spacing：27fbe(1mm)↔CHRG_K 斜线 3692fd3b；07e3(1mm)↔VIN 细线 1e30/39b8。根因：探针只算到邻焊盘距离，漏算到邻走线距离；07e3 与 VIN 39b8 并行中心线距仅 23.2mil，1mm 半宽直接压线。
5. 回退 `revert-v9.js`：07e3、27fbe 回 0.508mm（20mil）；af84256d 保持 1mm。重建铺铜 → DRC 复核 Safe Spacing 清零，仅剩既有 2 条 NC（J2.2、C3.2）。
6. 落盘 `save-v9`：PCB2.epcb2 589353 字节，76 段走线；截图 pcb-v9.png 整板核验。

### 定稿分组（mm 口径，落盘 589353 字节，76 段）
- VIN：1.0mm×10、0.508mm×6、0.406mm×1、0.254mm×8（5 条 U1 夹脚段维持 0.254 硬上限）。
- BAT：1.0mm×9、0.508mm×1、0.406mm×2、0.254mm×1。

### 教训（写入 pitfalls「探针间距必须同时纳入邻焊盘与邻走线」）
- 线宽可行性核查必须同时覆盖邻焊盘与邻走线两类邻件；只查焊盘会漏判宽线压并行走线。
- 几何探针为外接矩形近似，四档候选只做初筛，最终以 DRC 实测为准；出现 Track–Track 压线先回退一档，不硬顶。
- 放宽后链路：modify → rebuildAllCopperRegions → DRC 复核 → 分组汇总 → 截图 → save 落盘并核验 mtime/Length。

## 第二十七轮：只读全局审计（网表/DRC/走线/布局/铺铜/线宽）（2026-12-23）

### 背景
用户授权自主连续审计整改，先备份磁盘基线到 `out\backup-pre-audit\555Breath\`（589353 字节，v9 基线），只做只读探针，不先动图。

### 核查结论（全部通过项）
- **网表**：原理图 59 脚 ↔ PCB 59 焊盘逐脚比对，缺失 0、多余 0、网络不一致 0。注意焊盘编号 getter 是 `getState_PadNumber()`（非 `getState_Number()`，后者返回 null，会把每器件塌成一个 `des.null` key）。
- **DRC**：0 间距/短路违例；仅 2 条既有 No Connection——J2.2 TH Pad(1060,239.37)、C3.2 SMD Pad(774.37,290)，两条 GND 地脚。
- **走线结点**：90 个端点聚类，悬空 0、跨网混接 0、纯斜线 0；探针标 2 处直角，复核分别为 C1.1 焊盘本体两端出线、STDBY_K 跨层过孔换层，均非通道内 90° 拐弯。
- **布局**：19 器件全在板框内，最近板边 ≥2.29mm；相邻中心距充足，无本体重叠。
- **电源线宽**：VIN/BAT 主干 1mm；过渡 0.508/0.406；0.254 窄段逐条复核均为芯片脚间距几何硬上限，或 LED 上拉/U2 供电小电流支路；探针焊盘侧无放宽空间。J1 侧竖段 86b9c1fc 被 J1.B5/A5 焊盘夹住，0.406 都不可行，维持 0.254。
- **铺铜**：两层 GND 铺铜各一框，56+4 子区域满铺。

### 遗留（按历史口径不擅动）
- J2.2/C3.2 两条 GND 地脚孤岛未闭环：CLI 盲补短线此前落点仍在孤岛内变悬空 Track，已回退；需编辑器目视处理。
- R2/R3/R4/R7/R8 rot180 丝印反字：历史口径最后统一回正，前期搁置。
- J2 3D 朝向/电池插头线序：需编辑器 3D 目视最终确认。

### 教训
- 审计先备份再只读；探针结论与 DRC 实测冲突时以 DRC 为准（外接矩形近似偏保守）。
- 几何受限段不强行加宽；主干受邻盘边缘间距硬约束，要上更宽必须挪器件留独立宽通道。

## 第二十八轮：用户手绘成品复盘——信号并排走廊/长斜过渡准则沉淀（2026-12-24）

### 背景
用户在 EDA 里手绘完成成品板（555 呼吸灯板，TP4056 U1 + NE555 U2），要求把成品与画前基线逐位置对比分析、学习正确画法后自己重模拟一遍、准则写进 Skill。画前基线已备份 `out\backup-pre-user-draw\PCB2.epcb2`（729736 字节），三网坐标快照 `out\before-user.json`。

### 复核结果（成品磁盘 747947 字节）
- 回读：88 段走线、33 过孔、19 器件、0 飞线；DRC real=0 / pour=0 / rat=0。
- 拐角审计：无 X 非 1 斜线；2 个 H-V 节点均为跨层过孔换层（VIN L2 530,305、TIMER L1 755,315），同层走线无 90°；4 个 odd 为 180° 共线段原生分割，非拐角。
- 线宽分档：39.37mil(1mm)×16（BAT 9 + VIN 7 主干）、30mil×6（VIN 次主干/换层走廊）、20mil×2（过渡）、10mil×64（信号/小支路）。
- 层分布：指示/开漏信号 CHRG_K/STDBY_K/OUT/CTRL/DISCH/PROG 等全 L1；底层仅 VIN 3 段、TIMER 2 段被迫换层。

### 三网逐段 diff（画前 → 成品）
- **STDBY_K（U1.6→LED2.2）**：7→7 段；竖道上提 630→557，短折改长 45° 斜过渡，横走廊起点西移到 495。
- **CHRG_K（U1.7→LED1.2）**：9→7 段；走廊 y560→620 整体下沉避让 J1 GND 盘；删除 -135 竖向避让道 + 两段短折，改一条长斜段 (-110,620)→(-147.5,657.5)。
- **OUT（U2.3→R4.1）**：11→9 段；删掉 154 避让小折（V154,694/672 + 两侧短 D），上段改盘正中 V(785,371→415) 直落，竖道 598 上提 439.4→467、末端 656.1→570.9，长斜过渡到 y666.1 走廊。
- 三网走廊 y 向分层：CHRG_K y620 / STDBY_K y640 / OUT y666.1；竖道 x 558/578/598 错开。终点焊盘坐标与画前基线一一对应，器件未挪动。

### 成品正确画法（已写入 pitfalls「同方向信号并排走廊与长斜过渡」）
1. 同向信号 y 向分层并排，走廊/竖道分别错开，不挤一条道；
2. 长 45° 过渡替代短折 + 避让竖道，减段、消碎拐角；
3. 避让地盘靠走廊下沉 + 长斜跨越，不在盘旁留竖向避让道；
4. 出线三段式，斜段放群外；
5. 指示/开漏信号纯顶层，被迫换层拐角落在孔位；
6. DRC 全绿不是终点，还要复核并排/均匀/同向/最少段数。

### 本轮失败根因（此前判断错误）
- 把"避让地盘"理解成要在地盘旁留一条竖向避让道（x-135 竖道 + 两段短折），段多拐角碎；拉直竖道实测 Track×J1_1(GND) 干涉 0.4323mil。正确解是走廊下沉到盘 y 范围以下再斜跨。
- 一度纸面判断顶层被封死只能换层/北绕；实际靠 y 向分层 + 长斜过渡三条信号都在顶层并排走通。通道是否封死以终点盘边界、逐层坐标核对 + DRC 实测为准，不凭纸面网格断言。
- 局部放大受本机 zoom 接口限制：zoomToRegion / zoomTo 倍率不生效、zoomToSelectedPrimitives fit 全板；几何结论以探针坐标 + 拐角审计为准，视觉局部放大列入编辑器目视待办。

### 待办
- 局部放大图（U1 出口、LED 排、U2 周边）需在编辑器目视确认；CLI 截图接口不支持定点缩放。
- 其余历史遗留（J2 3D 朝向、丝印最终回正等）按既有口径搁置。
