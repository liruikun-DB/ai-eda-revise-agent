// v4 时间轴与字幕（单一数据源；140.0s = 4200 帧 @30fps = 70 拍 @100BPM；v3 基础上重做原理图/布局/布线三段过程动画）
export type Cap = { at: number; text: string };
export type TitleSeg = { at: number; title: string; sub: string };

export type SceneMeta = {
  id: string;
  dur: number;
  /** -1 隐藏步骤条；0 全部完成；1..11 当前步骤（1 起） */
  step: number;
  chrome: boolean;
  title: string | TitleSeg[];
  sub?: string;
  captions: Cap[];
  footnote: string;
};

export const STEPS = [
  "安装",
  "交给 AI",
  "CLI 用法",
  "一句话",
  "原理图",
  "网表核对",
  "布局",
  "布线",
  "铺铜整改",
  "审计 DRC",
  "出板",
];

export const SCENES: SceneMeta[] = [
  {
    id: "hook",
    dur: 105,
    step: -1,
    chrome: false,
    title: "",
    captions: [],
    footnote: "",
  },
  {
    id: "install",
    dur: 180,
    step: 1,
    chrome: true,
    title: "先装软件，再把 AI 接上终端。",
    sub: "官网下载 · 安装示意 · 终端里认出 CLI",
    captions: [
      { at: 12, text: "软件，去官网下专业版" },
      { at: 70, text: "安装步骤是[[a:示意]]，实际以官网为准" },
      { at: 122, text: "终端敲一下：[[c:lceda-pro --help]]" },
    ],
    footnote: "画面 · 嘉立创EDA官网下载页实拍 + 安装示意 + lceda-pro --help 真实输出",
  },
  {
    id: "handoff",
    dur: 150,
    step: 2,
    chrome: true,
    title: "把[[b:CLI 文档]]，交给 AI。",
    sub: "AI 先读接口文档，再看本机连没连上",
    captions: [
      { at: 8, text: "不靠猜接口：文档是公开的" },
      { at: 62, text: "先确认：[[g:connected: true]] · [[g:versionMatch: true]]" },
    ],
    footnote: "画面 · CLI 文档公开页实拍 + lceda-pro doctor 真实回包",
  },
  {
    id: "cli",
    dur: 240,
    step: 3,
    chrome: true,
    title: "CLI 怎么用：会话 · 调用 · 文档 · 落盘",
    sub: "每条命令都回同一种 JSON：先看 ok，再看 value",
    captions: [
      { at: 12, text: "开一个无头会话，工程就在后台打开" },
      { at: 84, text: "往会话里送脚本、调接口，返回值都落在 JSON 里" },
      { at: 168, text: "先看 [[g:ok]]，再看 [[g:value]]" },
    ],
    footnote: "画面 · lceda-pro open 回包 + invoke 读取结果（真实回包）",
  },
  {
    id: "request",
    dur: 195,
    step: 4,
    chrome: true,
    title: "一句话需求，先落成一份 [[b:spec]]。",
    sub: "555 呼吸灯板：Type-C 供电 + 锂电充电 + 一路呼吸灯",
    captions: [
      { at: 10, text: "需求原话，就是需求" },
      { at: 76, text: "AI 把它拆成 6 个分区、19 个器件、15 个网络" },
    ],
    footnote: "画面 · tests/fixtures/555-breath.spec.json（真实文件）",
  },
  {
    id: "sch",
    dur: 375,
    step: 5,
    chrome: true,
    title: "制作①：[[b:原理图]]，从零组网。",
    sub: "真实放置日志驱动：19 器件 · 54 条导线 · 49 个网络标签 → 15 个网络",
    captions: [
      { at: 10, text: "建工程、建板，然后一个器件一个器件往原理图里放" },
      { at: 96, text: "每个落点都调一次接口，光标跟着真实坐标走" },
      { at: 196, text: "导线打桩 + 网络标签，按真实日志顺序长出来" },
      { at: 318, text: "19 个器件 · 59 个引脚 · 15 个网络" },
    ],
    footnote: "画面 · V4Rebuild555 副本：renderRegion 离屏渲染 + 143 条真实放置日志（Component.create · Wire.create · NetLabel）",
  },
  {
    id: "netlist",
    dur: 180,
    step: 6,
    chrome: true,
    title: "验证①：[[b:网表核对]]，数对得上才算画完。",
    sub: "sch_Netlist.getNetlist 回读 → 与 spec 逐项比对",
    captions: [
      { at: 8, text: "画完不算数，回读才算" },
      { at: 66, text: "19 器件 · 59 引脚 · 15 网络：[[g:对得上]]" },
    ],
    footnote: "画面 · read-design 回读结果（V3Rebuild555 副本 · 真实数据）",
  },
  {
    id: "place",
    dur: 210,
    step: 7,
    chrome: true,
    title: "制作②：[[b:布局]]，先摆位再走线。",
    sub: "importChanges 导入 → 19 个器件按坐标表 modify 落位（回读 before→after）",
    captions: [
      { at: 8, text: "importChanges 把 19 个器件连网表一起导进 PCB" },
      { at: 82, text: "按坐标表逐器件 modify 落位：moved 19，飞线 44 根" },
    ],
    footnote: "画面 · V4Shots555 副本真实回读：import→modify 坐标 + 摆位后纯顶层截图（逐器件遮罩落位）",
  },
  {
    id: "route",
    dur: 360,
    step: 8,
    chrome: true,
    title: "制作③：[[b:布线]]，让引擎把所有飞线走完。",
    sub: "startAutoRouting → 轮询 getAutoJobStatus / getAutoJobLog → 真实日志滚动",
    captions: [
      { at: 12, text: "自动布线是异步作业：发出指令，轮询状态和真实日志" },
      { at: 108, text: "飞线 44 → [[g:0 根]]，作业回包 completed" },
      { at: 226, text: "137 段走线 · 3 个过孔；能走通只是初版，后面还要人工整改" },
    ],
    footnote: "画面 · V4Route555 副本真实回包（jobId autoroute-1 · 20.4s · 137 段/3 孔；引擎 beta 不同轮次略有差异，终态另经人工整改）",
  },
  {
    id: "pourfix",
    dur: 360,
    step: 9,
    chrome: true,
    title: "制作④：[[b:铺铜 + 整改]]，从能走变成能打样。",
    sub: "双层 GND 铺铜 · 缝合地孔 · 电源加宽 · 去直角斜线 · 丝印回正",
    captions: [
      { at: 10, text: "先铺双层 GND，再打缝合地孔" },
      { at: 112, text: "电源干线加宽，给充电电流留余量" },
      { at: 224, text: "直角、斜线、位号朝向，逐项整改到干净" },
    ],
    footnote: "画面 · 555 终态板整改过程：铺铜 → 电源加宽/丝印回正 → 去直角终态（真实截图）",
  },
  {
    id: "audit",
    dur: 315,
    step: 10,
    chrome: true,
    title: "验证②：[[b:审计 + DRC]]，两条线都过。",
    sub: "几何审计给数字，DRC 给结论",
    captions: [
      { at: 10, text: "几何审计：82 段走线，非 45° 斜线 [[g:0]]" },
      { at: 108, text: "同层直角只剩 2 处，都在焊盘内部" },
      { at: 188, text: "DRC 八组规则：[[g:0 违规，passed]]" },
    ],
    footnote: "画面 · video/work/board555-audit.json + PCB_Drc.checkDetailed 真实结果",
  },
  {
    id: "mfg",
    dur: 210,
    step: 11,
    chrome: true,
    title: "制作⑤：[[g:出板]]，5 样制造资料一次交齐。",
    sub: "BOM · 坐标 · Gerber · PDF · 贴片坐标",
    captions: [
      { at: 10, text: "能出板的标志，是制造资料齐了" },
      { at: 92, text: "5 样，一次落盘：[[g:5 / 5]]" },
    ],
    footnote: "画面 · tests/practice/Board555/manufacturing/ 真实产物",
  },
  {
    id: "finale",
    dur: 240,
    step: 0,
    chrome: true,
    title: "成品：一块能交去[[b:打样]]的 555 呼吸灯板。",
    sub: "3D 预览转一圈 · 关键数字一次看清",
    captions: [
      { at: 10, text: "19 器件 · 15 网络 · 82 段走线 · 9 过孔" },
      { at: 120, text: "DRC 违规：[[g:0]]" },
    ],
    footnote: "画面 · 嘉立创EDA 专业版 3D 预览录屏（真实工程 V3 同版图）",
  },
  {
    id: "boundary",
    dur: 210,
    step: 0,
    chrome: true,
    title: "能做什么、还不能做什么，[[a:说明白]]。",
    sub: "已跑通 · 下一阶段 · 能力边界",
    captions: [
      { at: 8, text: "已经跑通的，是这条链路" },
      { at: 74, text: "自动选型、自动画原理图、自动布局：[[a:下一阶段]]" },
      { at: 142, text: "边界写清楚，比吹能力更有用" },
    ],
    footnote: "口径 · 以仓库验收表与真实跑批记录为准",
  },
  {
    id: "replay",
    dur: 330,
    step: 0,
    chrome: true,
    title: "从 spec 重建，[[b:一样跑得通]]。",
    sub: "两条重建命令 + 三案例复跑，全部真实回包",
    captions: [
      { at: 8, text: "新建 → 组网 → 摆位 → 自动布线 → DRC" },
      { at: 122, text: "重建出的是自动布线初版：DRC 0（引擎 beta，段/孔数每轮略有差异）" },
      { at: 224, text: "三案例复跑：[[g:3 / 3，与预期一致]]" },
    ],
    footnote: "画面 · video/work/v3/new-fixture.log + build-board555.log + out/cases-summary.json（真实回包）",
  },
  {
    id: "deliver",
    dur: 390,
    step: 0,
    chrome: true,
    title: "不是一支片子，是一套[[b:能复跑的工程]]。",
    sub: "仓库 · 脚本 · 笔记 · 报告 · 制造资料",
    captions: [
      { at: 8, text: "策略、脚本、夹具、案例，全在仓库里" },
      { at: 110, text: "35 条技术笔记，踩过的坑都写下来了" },
      { at: 216, text: "模型口径也写清楚：豆包桌面端实测，第三方未测" },
    ],
    footnote: "画面 · 仓库目录与 docs/ 真实清单（截至 2026-12-26）",
  },
  {
    id: "outro",
    dur: 150,
    step: -1,
    chrome: false,
    title: "",
    captions: [],
    footnote: "",
  },
];

export const SCENE_START: Record<string, number> = {};
{
  let acc = 0;
  for (const s of SCENES) {
    SCENE_START[s.id] = acc;
    acc += s.dur;
  }
}
export const TOTAL_FRAMES = SCENES.reduce((a, s) => a + s.dur, 0);