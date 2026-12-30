import React from "react";
import { staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK, MONO } from "../theme";
import { Badge, Card, Dot, easeOut, hexA, LedText, ramp, RichText, Term } from "../ui";

// ---------------- S15 从 spec 重建 + 3/3 ----------------
const CASES = [
  { id: "case1-compatible", r: "Written / Landed / NetsIntact / ReopenOk", c: C.green },
  { id: "case2-review", r: "REPLACE_REJECTED", c: C.green },
  { id: "case3-incompatible", r: "PRECHECK_INCOMPATIBLE", c: C.green },
];

export const Replay: React.FC = () => {
  const f = useCurrentFrame();
  const tIn = easeOut(ramp(f, 2, 14));
  const big = easeOut(ramp(f, 236, 16));
  return (
    <>
      <div style={{ opacity: tIn, transform: `translateY(${(1 - tIn) * 14}px)` }}>
        <Term
          frame={f}
          title="pwsh — 重建 + 复跑（真实日志）"
          status={f >= 250 ? "3 / 3 通过" : f >= 150 ? "重建完成" : undefined}
          fontSize={17.5}
          lineHeight={1.62}
          style={{ left: 70, top: 196, width: 1090, height: 656 }}
          lines={[
            { at: 6, text: "pwsh scripts/new-fixture.ps1 -Spec tests/fixtures/555-breath.spec.json `", kind: "cmd", cps: 4.2 },
            { at: 14, text: "    -FriendlyName V4Rebuild555", kind: "plain", cps: 4.2 },
            { at: 24, text: "建工程 → 建板 → 组网：19 器件 / 10 具名网", kind: "ok", cps: 4 },
            { at: 60, text: "pwsh scripts/build-board555.ps1 `", kind: "cmd", cps: 4.2 },
            { at: 68, text: "    -ProjectDir video/work/v4/rebuild/V4Route555", kind: "plain", cps: 4.2 },
            { at: 80, text: "摆位 moved:19 · 布线 completed · 137 段 · 3 孔", kind: "ok", cps: 4 },
            { at: 92, text: "飞线 44→0 · DRC：passed · 违规 0", kind: "ok", cps: 4 },
            { at: 104, text: "DRC：passed · 违规 0", kind: "ok", cps: 4 },
            { at: 136, text: "pwsh scripts/run-cases.ps1 -Out out/cases-summary.json", kind: "cmd", cps: 4.2 },
            { at: 156, text: "case1-compatible     → Written / Landed / NetsIntact / ReopenOk", kind: "ok", cps: 4 },
            { at: 176, text: "case2-review         → REPLACE_REJECTED", kind: "ok", cps: 4 },
            { at: 196, text: "case3-incompatible   → PRECHECK_INCOMPATIBLE", kind: "ok", cps: 4 },
            { at: 220, text: "ExpectMatched true · 3 / 3", kind: "ok", cps: 4.5 },
          ]}
        />
      </div>

      <Card accent={C.green} style={{ left: 1205, top: 196, width: 645, height: 310, padding: "22px 28px", opacity: big, transform: `scale(${0.96 + 0.04 * big})` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontFamily: MONO, fontSize: 150, fontWeight: 800, lineHeight: 1, color: C.green, textShadow: `0 0 44px ${hexA(C.green, 0.5)}` }}>3/3</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Badge color={C.green} style={{ fontSize: 17 }}>ExpectMatched true</Badge>
            <span style={{ fontSize: 21, color: "#A9BBD4" }}>三案例复跑</span>
            <span style={{ fontSize: 19, color: "#8FA4BF" }}>与预期结果一致</span>
          </div>
        </div>
      </Card>

      <div style={{ position: "absolute", left: 1205, top: 522, width: 645, display: "flex", flexDirection: "column", gap: 10 }}>
        {CASES.map((c, i) => {
          const p = easeOut(ramp(f, 248 + i * 12, 12));
          return (
            <div
              key={c.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "13px 18px",
                borderRadius: 12,
                background: "rgba(10,16,29,0.82)",
                border: `1px solid ${hexA(c.c, 0.4)}`,
                opacity: p,
                transform: `translateX(${(1 - p) * 14}px)`,
              }}
            >
              <span style={{ fontFamily: MONO, fontSize: 19, fontWeight: 700, color: "#DCE8F8" }}>{c.id}</span>
              <span style={{ fontFamily: MONO, fontSize: 15.5, fontWeight: 700, color: c.c }}>{c.r}</span>
            </div>
          );
        })}
      </div>

      <Card accent={C.amber} style={{ left: 1205, top: 730, width: 645, height: 122, padding: "14px 20px", opacity: easeOut(ramp(f, 122, 14)) }}>
        <div style={{ fontSize: 18.5, fontWeight: 700, color: C.amber }}>口径说明 · 重建 ≠ 终态成品</div>
        <div style={{ fontSize: 17, color: "#A9BBD4", lineHeight: 1.5, marginTop: 5 }}>
          重建产出自动布线初版（137 段 / 3 孔，飞线 44→0）；终态板为人工整改后的 82 段 / 9 孔 / 直角 2。
        </div>
      </Card>
    </>
  );
};

// ---------------- S16 交付：能复跑的工程 ----------------
const TREE = [
  { t: "ai-eda-revise-agent/", d: "", ind: 0, c: "#EAF2FF" },
  { t: "scripts/", d: "new-fixture · build-board555 · run-cases · read-design · js/", ind: 1, c: "#8AB4FF" },
  { t: "tests/", d: "fixtures/555-breath.spec.json · practice/Board555/ · cases.json", ind: 1, c: "#8AB4FF" },
  { t: "docs/", d: "技术笔记-CLI踩坑.md · reports/ ×3 · 视频交付说明-v4.md", ind: 1, c: "#8AB4FF" },
  { t: "out/", d: "cases-summary.json · 555 回读 / 构建 / 案例回包", ind: 1, c: "#8AB4FF" },
  { t: "video/", d: "v4 Remotion 工程 · 真实素材 · 配乐 · 成片", ind: 1, c: "#8AB4FF" },
  { t: "README.md · 目标验收表.md", d: "", ind: 1, c: "#C9D8EB" },
];

export const Deliver: React.FC = () => {
  const f = useCurrentFrame();
  const lIn = easeOut(ramp(f, 2, 14));
  const noteIn = easeOut(ramp(f, 216, 14));
  return (
    <>
      <Card style={{ left: 80, top: 200, width: 1000, height: 650, padding: "24px 28px", opacity: lIn, transform: `translateY(${(1 - lIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 17, color: "#A9BBD4", letterSpacing: 0.4 }}>仓库目录 · 真实结构（节选）</span>
          <Badge color={C.blueSoft}>可复跑 · 可复核 · 可迁移</Badge>
        </div>
        <div style={{ marginTop: 22, fontFamily: MONO, display: "flex", flexDirection: "column", gap: 15 }}>
          {TREE.map((r, i) => {
            const p = easeOut(ramp(f, 14 + i * 8, 10));
            return (
              <div key={r.t} style={{ display: "flex", alignItems: "baseline", gap: 10, opacity: p, transform: `translateX(${(1 - p) * 12}px)` }}>
                <span style={{ color: "#3B5478", width: 28, flexShrink: 0 }}>{r.ind ? "├─" : ""}</span>
                <span style={{ fontSize: 25, fontWeight: r.ind ? 600 : 800, color: r.c, whiteSpace: "nowrap" }}>{r.t}</span>
                {r.d ? <span style={{ fontSize: 19.5, color: "#93A7C1", marginLeft: 10, whiteSpace: "nowrap" }}>{r.d}</span> : null}
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, bottom: 24, display: "flex", gap: 12 }}>
          <Badge color={C.cyan} style={{ fontSize: 17 }}>tests/practice/Board555/manufacturing/ · 5 样</Badge>
          <Badge color={C.green} style={{ fontSize: 17 }}>一键脚本 + 逐步骤 JS · 全部可复现</Badge>
        </div>
      </Card>

      <div style={{ position: "absolute", left: 1130, top: 200, width: 720, display: "flex", flexDirection: "column", gap: 16 }}>
        {[
          { v: "37", u: "条技术笔记", d: "CLI 踩坑、接口实测、流程口径", c: C.blueSoft, at: 110 },
          { v: "3", u: "份复核报告", d: "docs/reports/ 真实落盘", c: C.cyan, at: 150 },
          { v: "5 / 5", u: "制造资料齐全", d: "BOM · 坐标 · Gerber · PDF · 贴片坐标", c: C.green, at: 190 },
        ].map((x) => {
          const p = easeOut(ramp(f, x.at, 12));
          return (
            <Card key={x.u} style={{ position: "relative", height: 138, padding: "18px 24px", display: "flex", alignItems: "center", gap: 22, opacity: p, transform: `translateX(${(1 - p) * 18}px)` }}>
              <div style={{ fontFamily: MONO, fontSize: 58, fontWeight: 800, color: x.c, lineHeight: 1, width: 190, textAlign: "center" }}>{x.v}</div>
              <div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#EAF2FF" }}>{x.u}</div>
                <div style={{ fontSize: 19, color: "#93A7C1", marginTop: 4 }}>{x.d}</div>
              </div>
            </Card>
          );
        })}
        <Card accent={C.amber} style={{ position: "relative", height: 150, padding: "18px 24px", opacity: noteIn, transform: `translateY(${(1 - noteIn) * 14}px)` }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#FFE2B0" }}>模型口径 · 只写实测过的</div>
          <div style={{ fontSize: 19.5, color: "#B4C4DA", lineHeight: 1.58, marginTop: 8 }}>
            豆包 + DeepSeek 桌面端实测 · 3 张改版单链路通过 · <span style={{ color: C.amber }}>云端 API 未测</span>
            <br />
            不把「没测过」写成「支持」。
          </div>
        </Card>
      </div>
    </>
  );
};

// ---------------- S17 片尾 ----------------
export const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const led = easeOut(ramp(f, 0, 14));
  const t1 = easeOut(ramp(f, 14, 14));
  const cap = easeOut(ramp(f, 56, 14));
  const sig = easeOut(ramp(f, 84, 16));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 46% at 50% 34%, rgba(255,122,69,0.10) 0%, rgba(5,7,12,0) 70%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 176, display: "flex", justifyContent: "center", opacity: led }}>
        <LedText text=">_ WISHLIST" frame={f} dot={9} gap={4} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 452,
          textAlign: "center",
          fontFamily: FONT_STACK,
          fontSize: 92,
          fontWeight: 900,
          letterSpacing: 3,
          color: "#FFFFFF",
          opacity: t1,
          transform: `translateY(${(1 - t1) * 16}px)`,
          textShadow: "0 8px 44px rgba(0,0,0,0.7), 0 0 60px rgba(62,134,255,0.28)",
          whiteSpace: "nowrap",
        }}
      >
        按 spec 出板，<span style={{ color: "#6FB2FF" }}>人复核把关</span>。
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 612, display: "flex", justifyContent: "center", opacity: cap, transform: `translateY(${(1 - cap) * 12}px)` }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "16px 34px",
            borderRadius: 16,
            background: "rgba(8,13,24,0.9)",
            border: `1px solid ${hexA(C.blue, 0.55)}`,
            boxShadow: `0 16px 54px ${hexA(C.blue, 0.22)}`,
            fontFamily: MONO,
            fontSize: 34,
            fontWeight: 700,
            color: "#EAF2FF",
          }}
        >
          <span style={{ color: C.cyan }}>$</span> pwsh -File scripts/run-cases.ps1
          <span style={{ width: 14, height: 36, background: C.cyan, opacity: Math.floor(f / 9) % 2 === 0 ? 1 : 0.2, display: "inline-block", borderRadius: 2 }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 760, textAlign: "center", opacity: sig, transform: `translateY(${(1 - sig) * 10}px)` }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12, fontSize: 24, fontWeight: 700, color: "#C9D8EB", letterSpacing: 1 }}>
          <Dot color={C.cyan} size={9} />
          许愿式硬件开发 · AI Agent 赛道
          <span style={{ color: "#5E779B" }}>|</span>
          <span style={{ fontWeight: 500, color: "#8FA4BF" }}>嘉立创EDA AI 驱动硬件开发 · 工具生态热身赛</span>
        </div>
        <div style={{ marginTop: 18, fontSize: 18, color: "#66799A", fontFamily: MONO, letterSpacing: 0.4 }}>
          片中画面均为真实 CLI 回包 / 真实工程截图 / 3D 预览录屏 · 安装步骤为示意
        </div>
      </div>
    </>
  );
};