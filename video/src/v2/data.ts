// v2 时间轴与字幕（单一数据源；154.0s = 4620 帧 @30fps）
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
  "接入",
  "改版单",
  "读工程",
  "判脚位",
  "网表比对",
  "写回复核",
  "PCB 闭环",
  "布局布线",
  "DRC",
  "出板",
  "成品交付",
];

export const SCENES: SceneMeta[] = [
  {
    id: "hook",
    dur: 210,
    step: -1,
    chrome: false,
    title: "",
    captions: [],
    footnote: "",
  },
  {
    id: "cli",
    dur: 390,
    step: 1,
    chrome: true,
    title: "CLI 怎么用：会话 · 调用 · 文档 · 落盘",
    sub: "每条命令都返回同一种 JSON：AI 先看 ok，就知道成没成",
    captions: [
      { at: 16, text: "对着终端，一条命令一条命令地来" },
      { at: 150, text: "每一条命令，都回[[b:同一种 JSON]]" },
      { at: 272, text: "先看 [[g:ok]]，再看 [[g:value]]" },
    ],
    footnote: "画面 · CLI 真实回包节选（缩排换行）+ 555 原理图工程渲染",
  },
  {
    id: "request",
    dur: 270,
    step: 2,
    chrome: true,
    title: "客户一句话，先落成一张[[b:改版单]]。",
    sub: "目标位号 · 候选料号 · 约束，三项写清楚，后面每一步才有依据",
    captions: [
      { at: 18, text: "一句话进来，先落成一张[[b:改版单]]" },
      { at: 132, text: "哪颗料、换哪颗、什么不能动 —— 三项写清楚" },
    ],
    footnote: "画面 · 改版单字段取自 out/REV-20261220-01-plan.json 与 order 运行证据",
  },
  {
    id: "sch",
    dur: 390,
    step: 3,
    chrome: true,
    title: "读工程：一张原理图，先拆成 [[b:6 个分区]]",
    sub: "19 个器件、15 条网络，逐脚跟着网表走 —— 不靠截图猜",
    captions: [
      { at: 24, text: "原理图不是截图：器件、网络都能读出来" },
      { at: 212, text: "读一遍：[[b:6]] 个分区 · [[b:19]] 个器件 · [[b:15]] 条网络" },
    ],
    footnote: "画面 · 555 呼吸灯板原理图（嘉立创EDA 专业版 工程渲染）",
  },
  {
    id: "candidate",
    dur: 360,
    step: 4,
    chrome: true,
    title: "换料先判脚位：[[b:逐脚]]比，不靠封装名",
    sub: "目标 U1 · AMS1117-3.3（SOT-223 · 4 脚）· 三颗候选，结论各不相同",
    captions: [
      { at: 14, text: "换料先判脚位：逐个脚比，不靠封装名" },
      { at: 118, text: "同封装、同脚数，也可能 1 脚定义不同" },
      { at: 228, text: "三颗候选：[[g:1 兼容]] · [[a:1 待审]] · [[r:1 不兼容]]" },
    ],
    footnote: "画面 · out/plan-u1*.json · REV-20261220-03-plan.json 真实判定",
  },
  {
    id: "cases",
    dur: 390,
    step: 5,
    chrome: true,
    title: "脚位对上了，还要过[[b:网表]]这一关",
    sub: "sch_Netlist.getNetlist 比拓扑：三种结论各跑一遍，三个都和预期一致",
    captions: [
      { at: 24, text: "脚位全对，也可能被拒 —— 原因写进报告" },
      { at: 236, text: "三个案例，三个都和预期一致：[[g:3 / 3]]" },
    ],
    footnote: "画面 · out/cases-summary.json · docs/reports 三份改版复核报告",
  },
  {
    id: "writeback",
    dur: 300,
    step: 6,
    chrome: true,
    title: "写完不算完：[[b:关掉重开]]，再核一遍",
    sub: "waitForPersistReady 等落盘 → session close → 重新打开逐项核对",
    captions: [
      { at: 18, text: "写完先等落盘：[[b:waitForPersistReady]]" },
      { at: 150, text: "关掉重开，网表还对得上 —— 才算真的写进去" },
    ],
    footnote: "画面 · out/case1-compatible-apply.json · out/cases-summary.json",
  },
  {
    id: "pcb-b3",
    dur: 240,
    step: 7,
    chrome: true,
    title: "同一套动作，接到 [[b:PCB 侧]]",
    sub: "importChanges 导变更 → startAutoRouting 作业 → 回读走线 → DRC",
    captions: [
      { at: 16, text: "PCB 侧：先把原理图的变更导进来" },
      { at: 122, text: "自动布线跑作业，回来逐段回读" },
    ],
    footnote: "画面 · B3 最小闭环板 PCB 画布实拍（真实工程）",
  },
  {
    id: "pcb-555",
    dur: 540,
    step: 8,
    chrome: true,
    title: [
      {
        at: 0,
        title: "先把器件[[b:摆对位置]]",
        sub: "按模块分区：USB 输入 / 充电管理 / 充电指示 / 电池接口 / 555 振荡 / 呼吸灯输出",
      },
      {
        at: 126,
        title: "走线只走 [[b:45°]]，顶层优先",
        sub: "电源干线加宽、信号并排走走廊，GND 留到最后统一铺铜",
      },
      {
        at: 276,
        title: "[[b:铺铜]]连片，缝合地孔一遍打通",
        sub: "双层 GND 铺铜 + 9 个缝合地孔，上下铜皮真正连通",
      },
      {
        at: 422,
        title: "最后把丝印一颗颗[[b:回正]]",
        sub: "位号统一正向、丝印不压焊盘，DRC 复核 0 违规",
      },
    ],
    captions: [
      { at: 18, text: "先摆位：按模块分区，飞线只作参考" },
      { at: 130, text: "顶层优先、45° 走线、电源线加宽" },
      { at: 280, text: "铺铜：双层 GND 连片，9 个缝合地孔" },
      { at: 426, text: "丝印统一回正，DRC 复核 0 违规" },
    ],
    footnote: "画面 · 555 呼吸灯板 PCB 画布阶段实拍（摆位 → 布线 → 铺铜 → 成品）",
  },
  {
    id: "drc",
    dur: 240,
    step: 9,
    chrome: true,
    title: "DRC 跑全套规则：[[g:0 违规]]，0 飞线",
    sub: "PCB_Drc.checkDetailed → state: passed · 8 组规则逐项清零",
    captions: [
      { at: 16, text: "8 组规则逐项过：clearance · connection · netlist …" },
      { at: 126, text: "DRC：[[g:passed]] · [[g:0 违规]] · B3 与 555 都过" },
    ],
    footnote: "画面 · video/work/b3-audit.json · board555-audit.json（真实 DRC 结果）",
  },
  {
    id: "mfg",
    dur: 240,
    step: 10,
    chrome: true,
    title: "出板：一套制造资料，[[b:5 样]]一次落盘",
    sub: "Gerber · BOM · PnP 坐标 · IPC-D-356A · PDF；555 与 B3 都是 5 / 5",
    captions: [
      { at: 18, text: "Gerber、BOM、坐标、356A、PDF —— 5 / 5 落盘" },
      { at: 130, text: "制造资料齐了，才谈得上出板" },
    ],
    footnote: "画面 · tests/practice/Board555/manufacturing · B3 manufacturing 实际文件",
  },
  {
    id: "finale-3d",
    dur: 270,
    step: 11,
    chrome: true,
    title: "从一张改版单，到一块[[b:能出的板]]。",
    sub: "555 呼吸灯板 · 19 器件 · 15 网络 · 82 段走线 · 9 孔 · DRC 0",
    captions: [
      { at: 22, text: "555 呼吸灯板：从工程读取到出板，一步步落盘" },
      { at: 150, text: "[[b:19]] 器件 · [[b:15]] 网络 · [[b:82]] 段走线 · [[b:0]] DRC 违规" },
    ],
    footnote: "画面 · 555 呼吸灯板 3D 预览实拍（嘉立创EDA 专业版）",
  },
  {
    id: "boundary",
    dur: 210,
    step: 0,
    chrome: true,
    title: "哪些做到了，哪些[[a:还做不到]]？",
    sub: "能力边界写进 README 与验收表：不夸大，也不藏着",
    captions: [
      { at: 14, text: "做到的 8 项写清楚" },
      { at: 104, text: "做不到的 4 条，也照实标" },
    ],
    footnote: "口径来源 · README · docs/验收表 · 技术笔记 35 条",
  },
  {
    id: "replay",
    dur: 240,
    step: 0,
    chrome: true,
    title: "一条命令，把三个案例[[b:重跑一遍]]",
    sub: "不是演示用的假数据：run-cases.ps1 现场跑 CLI，回包落盘再汇总",
    captions: [
      { at: 20, text: "一条命令，把三个案例重跑一遍" },
      { at: 150, text: "复跑结果：[[g:3 / 3]] 与预期一致" },
    ],
    footnote: "画面 · scripts/run-cases.ps1 真实回包 · out/cases-summary.json",
  },
  {
    id: "deliver",
    dur: 150,
    step: 0,
    chrome: true,
    title: "工程、报告、证据，都在[[b:仓库]]里",
    sub: "换一个 Agent、换一台机器，照着 README 就能复跑",
    captions: [{ at: 16, text: "可复跑、可复核、可搬走" }],
    footnote: "口径 · README · docs/技术笔记.md · out/",
  },
  {
    id: "outro",
    dur: 180,
    step: -1,
    chrome: false,
    title: "",
    captions: [],
    footnote: "",
  },
];

let acc = 0;
export const SCENE_START: Record<string, number> = {};
for (const s of SCENES) {
  SCENE_START[s.id] = acc;
  acc += s.dur;
}
export const TOTAL_FRAMES = acc; // 4620