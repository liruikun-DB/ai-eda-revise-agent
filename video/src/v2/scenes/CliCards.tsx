import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, ramp, TLine, Term } from "../ui";
import { Badge } from "../Chrome";

const LINES: TLine[] = [
  { at: 18, kind: "cmd", text: "lceda-pro doctor", cps: 1.1 },
  { at: 46, kind: "json", text: '{"ok":true,"value":{"endpoint":"JLCEDAPro62be42ab",', cps: 3 },
  { at: 55, kind: "json", text: '  "connected":true,"bridgeVersion":"4.1.140.8cc86230",', cps: 3 },
  { at: 64, kind: "json", text: '  "versionMatch":true},"logs":[],"durationMs":5}', cps: 3 },
  { at: 82, kind: "cmd", text: 'lceda-pro open --headless true --path "…/Board555.eprj3"', cps: 1.5 },
  { at: 122, kind: "ok", text: 'ok:true · renderId:128 · headless:true · mode:"HALF_OFFLINE"', cps: 2.6 },
  { at: 148, kind: "cmd", text: "lceda-pro invoke --code-file read-design.js", cps: 1.5 },
  { at: 184, kind: "ok", text: "ok:true · componentCount:6 · netCount:4", cps: 2.4 },
  { at: 210, kind: "cmd", text: "lceda-pro session close --session <id> --destroy", cps: 1.7 },
  { at: 240, kind: "dim", text: "# 会话用完即关，下一次 open 还是干净的编辑器", cps: 2.2 },
];

const CARDS = [
  {
    n: "01",
    title: "会话",
    badge: "open · session",
    desc: "一个编辑器窗口 = 一个会话。open 拿到 sessionId，用完 close --destroy。",
    strip: "lceda-pro open --headless true --path …",
  },
  {
    n: "02",
    title: "调用",
    badge: "invoke",
    desc: "在会话里跑一段 JS，整层扩展 API 都能调：读器件、比网表、换料写回。",
    strip: "lceda-pro invoke --code-file revise.js",
  },
  {
    n: "03",
    title: "文档",
    badge: "doc api · doc format",
    desc: "签名、示例、格式先问本机 doc；查清楚再写，不凭记忆猜接口。",
    strip: "lceda-pro doc api --search replace",
  },
  {
    n: "04",
    title: "落盘",
    badge: "save → reopen",
    desc: "写完等落盘，再关掉重开核对 —— 不是打印一行成功就算完。",
    strip: "waitForPersistReady → reopen",
  },
];

export const CliCards: React.FC = () => {
  const f = useCurrentFrame();
  const active = f < 18 ? -1 : Math.min(3, Math.floor((f - 18) / 84));

  return (
    <>
      <Term frame={f} lines={LINES} fontSize={22.5} lineHeight={1.68} title="pwsh — lceda-pro" status="lceda-pro 4.1.140 已连接"
        style={{ left: 84, top: 206, width: 930, height: 650 }} />

      {/* 2×2 浮动卡：会话 / 调用 / 文档 / 落盘 */}
      {CARDS.map((c, i) => {
        const x = 1038 + (i % 2) * (386 + 24);
        const y = 206 + Math.floor(i / 2) * (240 + 22);
        const ap = easeOut(ramp(f, 8 + i * 6, 10));
        const isActive = active === i;
        const isPast = active > i;
        return (
          <div
            key={c.n}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 386,
              height: 240,
              opacity: ap,
              transform: `translateY(${(1 - ap) * 18}px) scale(${isActive ? 1.015 : 1})`,
              zIndex: isActive ? 3 : 1,
            }}
          >
            <Card active={isActive} style={{ left: 0, top: 0, width: 386, height: 240, padding: "20px 22px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: isActive ? C.blue : isPast ? "#6D82A0" : "#55657F" }}>
                  {c.n}
                </span>
                <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: 1, color: isActive ? "#FFFFFF" : "#D3DEEC" }}>
                  {c.title}
                </span>
                <span style={{ flex: 1 }} />
                <Badge color={isActive ? C.blueSoft : "#7C90AE"} style={{ fontSize: 14, padding: "3px 9px", opacity: isActive ? 1 : 0.75 }}>
                  {c.badge}
                </Badge>
              </div>
              <div style={{ marginTop: 13, fontSize: 20.5, lineHeight: 1.52, color: isActive ? "#B9C8DD" : "#8C9CB4", height: 64 }}>
                {c.desc}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 22,
                  right: 22,
                  bottom: 18,
                  fontFamily: MONO,
                  fontSize: 15.5,
                  color: isActive ? "#CDE0F8" : "#8FA5C2",
                  background: "rgba(5,8,14,0.88)",
                  border: `1px solid ${isActive ? "rgba(62,134,255,0.45)" : "rgba(50,72,105,0.5)"}`,
                  borderRadius: 8,
                  padding: "9px 12px",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {c.strip}
              </div>
            </Card>
          </div>
        );
      })}

      {/* 编辑器小窗：真实 3D 预览缩略 + 会话状态 */}
      <Card style={{ left: 1038, top: 728, width: 798, height: 212, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 330, height: 212, overflow: "hidden", borderRadius: "16px 0 0 16px", background: "#03050A" }}>
          <Img src={staticFile("images/pcb-3d.png")} style={{ position: "absolute", width: 660, left: -150, top: -80 }} />
        </div>
        <div style={{ position: "absolute", left: 352, top: 26, right: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.green, boxShadow: `0 0 10px ${C.green}` }} />
            <span style={{ fontSize: 25, fontWeight: 700, color: "#E6EEFA" }}>嘉立创EDA 专业版</span>
            <span style={{ fontSize: 17, color: C.green }}>已连接</span>
          </div>
          <div style={{ marginTop: 16, fontFamily: MONO, fontSize: 17.5, color: "#8FA3BF", lineHeight: 1.85 }}>
            <div>无头会话 · CLI 4.1.140 · HALF_OFFLINE</div>
            <div>renderId 128 · 当前工程 Board555</div>
            <div style={{ color: "#6F819C" }}>桥接：lceda-pro ⇄ editor</div>
          </div>
        </div>
      </Card>
    </>
  );
};