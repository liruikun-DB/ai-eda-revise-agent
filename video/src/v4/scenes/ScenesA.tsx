import React from "react";
import { Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK, MONO } from "../theme";
import { Badge, Card, Dot, easeInOut, easeOut, hexA, lerp, ramp, RichText } from "../ui";
import { ShotTag, StatPill } from "../Chrome";
import { Term } from "../ui";

// ---------------- S1 钩子：3D 转盘录屏 + 大标题 ----------------
export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const bgIn = easeOut(ramp(f, 0, 14));
  const t1 = easeOut(ramp(f, 10, 14));
  const t2 = easeOut(ramp(f, 26, 14));
  const sub = easeOut(ramp(f, 48, 14));
  return (
    <>
      <OffthreadVideo
        src={staticFile("video/3d-turntable.mp4")}
        startFrom={4}
        playbackRate={0.8}
        muted
        style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, objectFit: "cover", opacity: 0.62 * bgIn }}
      />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,7,12,0.96) 0%, rgba(5,7,12,0.82) 46%, rgba(5,7,12,0.35) 100%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 80% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)" }} />
      <div style={{ position: "absolute", left: 96, top: 228, opacity: easeOut(ramp(f, 2, 10)) }}>
        <Badge color={C.cyan} style={{ fontSize: 19, padding: "7px 16px" }}>
          555 呼吸灯板 · AI 当场从零画板
        </Badge>
      </div>
      <div style={{ position: "absolute", left: 92, top: 302, fontFamily: FONT_STACK, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.14 }}>
        <div
          style={{
            fontSize: 104,
            letterSpacing: 2,
            opacity: t1,
            transform: `translateX(${(1 - t1) * -36}px)`,
            textShadow: "0 8px 46px rgba(0,0,0,0.75)",
          }}
        >
          从一张空白工程，
        </div>
        <div
          style={{
            fontSize: 104,
            letterSpacing: 2,
            opacity: t2,
            transform: `translateX(${(1 - t2) * -36}px)`,
            textShadow: "0 8px 46px rgba(0,0,0,0.75), 0 0 60px rgba(62,134,255,0.35)",
          }}
        >
          画到<span style={{ color: "#6FB2FF" }}>能出板</span>。
        </div>
      </div>
      <div style={{ position: "absolute", left: 96, top: 588, fontSize: 30, fontWeight: 500, color: "#B4C4DA", letterSpacing: 1.5, opacity: sub, transform: `translateY(${(1 - sub) * 12}px)` }}>
        只给 AI 一句话和一份 spec，剩下交给嘉立创EDA CLI。
      </div>
      <div style={{ position: "absolute", right: 60, bottom: 44, display: "flex", alignItems: "center", gap: 10, opacity: sub }}>
        <Dot color={C.cyan} size={9} />
        <span style={{ fontFamily: MONO, fontSize: 17, color: "#A9BBD4", letterSpacing: 0.4 }}>
          嘉立创EDA 专业版 3D 预览 · 真实工程录屏
        </span>
      </div>
    </>
  );
};

// ---------------- S2 安装 ----------------
const INSTALL_STEPS = [
  { n: "01", t: "官网下载", d: "lceda.cn → 客户端下载 → 嘉立创EDA专业版（Windows x64）" },
  { n: "02", t: "安装并登录", d: "按安装向导完成；首次打开登录账号" },
  { n: "03", t: "终端确认 CLI", d: "终端里敲 lceda-pro --help，能打印版本号即就绪" },
];

export const Install: React.FC = () => {
  const f = useCurrentFrame();
  const shotIn = easeOut(ramp(f, 4, 14));
  const ring = easeOut(ramp(f, 34, 12));
  const cardIn = easeOut(ramp(f, 20, 14));
  const termIn = easeOut(ramp(f, 112, 14));
  return (
    <>
      {/* 左：官网下载页实拍 */}
      <div style={{ position: "absolute", left: 80, top: 196, width: 960, opacity: shotIn, transform: `translateY(${(1 - shotIn) * 16}px)` }}>
        <div style={{ position: "absolute", left: 14, top: -14, zIndex: 3 }}>
          <Badge color={C.cyan} style={{ fontSize: 16, background: "rgba(7,11,19,0.92)" }}>
            官网实拍 · lceda.cn/page/download
          </Badge>
        </div>
        <div style={{ width: 960, height: 540, borderRadius: 14, overflow: "hidden", border: "1px solid rgba(90,120,170,0.45)", boxShadow: "0 24px 70px rgba(0,0,0,0.55)", position: "relative" }}>
          <Img src={staticFile("images/v3-download.png")} style={{ width: 960, height: 540, display: "block" }} />
          {/* 专业版列高亮 */}
          <div
            style={{
              position: "absolute",
              left: 300,
              top: 126,
              width: 244,
              height: 150,
              borderRadius: 10,
              border: `3px solid ${hexA(C.amber, 0.95)}`,
              boxShadow: `0 0 0 3px ${hexA(C.amber, 0.25)}, 0 0 30px ${hexA(C.amber, 0.45)}`,
              opacity: ring,
            }}
          />
          <div style={{ position: "absolute", left: 306, top: 98, opacity: ring }}>
            <Badge color={C.amber} style={{ fontSize: 15, background: "rgba(7,11,19,0.9)" }}>
              选「嘉立创EDA专业版」· Windows 10 及以上 (x64)
            </Badge>
          </div>
        </div>
      </div>

      {/* 右：示意安装卡 */}
      <Card active accent={C.amber} style={{ left: 1080, top: 196, width: 760, height: 540, padding: "24px 30px", opacity: cardIn, transform: `translateY(${(1 - cardIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 27, fontWeight: 800, color: C.text }}>安装三步</span>
          <Badge color={C.amber} style={{ fontSize: 16, fontWeight: 700 }}>
            示意 · 以官网说明为准
          </Badge>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 26 }}>
          {INSTALL_STEPS.map((s, i) => {
            const p = easeOut(ramp(f, 36 + i * 22, 12));
            return (
              <div key={s.n} style={{ display: "flex", gap: 18, alignItems: "flex-start", opacity: p, transform: `translateX(${(1 - p) * 14}px)` }}>
                <div style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 12, background: hexA(C.amber, 0.14), border: `1px solid ${hexA(C.amber, 0.5)}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONO, fontSize: 22, fontWeight: 700, color: C.amber }}>
                  {s.n}
                </div>
                <div>
                  <div style={{ fontSize: 26, fontWeight: 700, color: "#EAF2FF" }}>{s.t}</div>
                  <div style={{ fontSize: 20, color: "#9DB0C9", marginTop: 5, lineHeight: 1.45 }}>{s.d}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 右下：真实 --help 输出 */}
      <div style={{ opacity: termIn, transform: `translateY(${(1 - termIn) * 14}px)` }}>
        <Term
          frame={f}
          title="pwsh — lceda-pro --help（真实输出）"
          fontSize={21}
          lineHeight={1.6}
          style={{ left: 1080, top: 760, width: 760, height: 150 }}
          lines={[
            { at: 120, text: "lceda-pro --help", kind: "cmd", cps: 2.4 },
            { at: 140, text: "JLCEDA Pro 4.1.140.8cc86230", kind: "ok", cps: 2.2 },
          ]}
        />
      </div>
    </>
  );
};

// ---------------- S3 把文档交给 AI ----------------
export const Handoff: React.FC = () => {
  const f = useCurrentFrame();
  const docIn = easeOut(ramp(f, 2, 14));
  const termIn = easeOut(ramp(f, 40, 14));
  const chip1 = easeOut(ramp(f, 70, 12));
  return (
    <>
      <Card style={{ left: 80, top: 200, width: 760, height: 590, padding: 20, opacity: docIn, transform: `translateY(${(1 - docIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <Dot color={C.cyan} size={9} />
          <span style={{ fontFamily: MONO, fontSize: 17, color: "#A9BBD4", letterSpacing: 0.4 }}>CLI 文档 · 公开页实拍（无登录、公开可读）</span>
        </div>
        <div style={{ width: 718, height: 510, borderRadius: 10, overflow: "hidden", border: "1px solid rgba(70,96,138,0.55)", background: "#0B1220" }}>
          <Img src={staticFile("images/cli-doc-public.png")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "left top" }} />
        </div>
      </Card>

      <div style={{ opacity: termIn, transform: `translateY(${(1 - termIn) * 14}px)` }}>
        <Term
          frame={f}
          title="pwsh — detect-easyeda-cli.ps1 --doctor"
          status={f >= 96 ? "connected" : undefined}
          fontSize={21}
          lineHeight={1.66}
          style={{ left: 890, top: 200, width: 950, height: 420 }}
          lines={[
            { at: 46, text: "pwsh -File detect-easyeda-cli.ps1 --doctor", kind: "cmd", cps: 2.6 },
            { at: 66, text: '{"ok":true,"value":{', kind: "json", cps: 3 },
            { at: 72, text: '  "endpoint":"JLCEDAPro62be42ab","connected":true,', kind: "json", cps: 3 },
            { at: 80, text: '  "bridgeVersion":"4.1.140.8cc86230","versionMatch":true},', kind: "json", cps: 3 },
            { at: 88, text: ' "logs":[],"durationMs":4}', kind: "json", cps: 3 },
            { at: 104, text: "lceda-pro mode", kind: "cmd", cps: 2.6 },
            { at: 120, text: '{"ok":true,"value":{"mode":"HALF_OFFLINE"},"durationMs":0}', kind: "json", cps: 3 },
          ]}
        />
      </div>

      <div style={{ position: "absolute", left: 890, top: 650, display: "flex", gap: 16, opacity: chip1, transform: `translateY(${(1 - chip1) * 10}px)` }}>
        <StatPill value="connected" unit="true" color={C.green} style={{ fontFamily: MONO }} />
        <StatPill value="versionMatch" unit="true" color={C.green} style={{ fontFamily: MONO }} />
        <StatPill value="4.1.140" unit="本机 CLI" color={C.blueSoft} />
      </div>
      <div style={{ position: "absolute", left: 890, top: 760, width: 950, fontSize: 22, color: "#9DB0C9", lineHeight: 1.6, opacity: easeOut(ramp(f, 96, 12)) }}>
        文档告诉 AI「有哪些方法、参数、返回值」；<span style={{ color: "#EAF2FF", fontWeight: 700 }}>doctor</span> 告诉 AI「本机装没装、版本对不对」。
        <br />
        两边都对上，才往下走。
      </div>
    </>
  );
};

// ---------------- S4 CLI 用法 ----------------
const CLI_CARDS = [
  { tag: "会话", cmd: "lceda-pro open", t: "后台开工程", d: "无头会话，headless: true；回 renderId / sessionId", color: C.blue },
  { tag: "调用", cmd: "lceda-pro invoke", t: "送脚本、调接口", d: "把 JS 脚本送进会话跑，返回统一 JSON", color: C.cyan },
  { tag: "文档", cmd: "lceda-pro doc api", t: "查方法签名", d: "公开文档 + doc api，不靠记忆猜接口", color: C.blueSoft },
  { tag: "落盘", cmd: "Document.save()", t: "改动写回工程", d: "保存即落盘 .eprj3，可重开复核", color: C.green },
];

export const CliCards: React.FC = () => {
  const f = useCurrentFrame();
  const tIn = easeOut(ramp(f, 2, 14));
  return (
    <>
      <div style={{ opacity: tIn, transform: `translateY(${(1 - tIn) * 14}px)` }}>
        <Term
          frame={f}
          title="pwsh — lceda-pro（真实回包）"
          status={f >= 150 ? "ok" : undefined}
          fontSize={20}
          lineHeight={1.64}
          style={{ left: 80, top: 204, width: 1050, height: 600 }}
          lines={[
            { at: 8, text: "lceda-pro open --headless true `", kind: "cmd", cps: 3.2 },
            { at: 18, text: "    --path video/work/v3/rebuild/V3Rebuild555/V3Rebuild555.eprj3", kind: "plain", cps: 3.2 },
            { at: 32, text: '{"ok":true,"value":{"sessionId":"7d67908c-ac66-440e-a0a1-599c05b7ba52",', kind: "json", cps: 4 },
            { at: 40, text: ' "renderId":202,"headless":true,"mode":"HALF_OFFLINE"},', kind: "json", cps: 4 },
            { at: 46, text: ' "logs":[],"durationMs":1478}', kind: "json", cps: 4 },
            { at: 72, text: "lceda-pro invoke --session 7d67908c-… --code-file read-design.js", kind: "cmd", cps: 3.2 },
            { at: 98, text: '{"ok":true,"value":{"pages":1,"components":19,', kind: "json", cps: 4 },
            { at: 106, text: ' "nets":15,"bomLines":12}}', kind: "json", cps: 4 },
            { at: 130, text: "lceda-pro doctor", kind: "cmd", cps: 3.2 },
            { at: 144, text: '{"ok":true,"value":{"connected":true,"versionMatch":true,"durationMs":4}}', kind: "json", cps: 4 },
          ]}
        />
      </div>

      {CLI_CARDS.map((c, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const p = easeOut(ramp(f, 40 + i * 16, 12));
        return (
          <Card
            key={c.tag}
            accent={c.color}
            style={{
              left: 1180 + col * 340,
              top: 204 + row * 308,
              width: 320,
              height: 288,
              padding: "22px 24px",
              opacity: p,
              transform: `translateY(${(1 - p) * 18}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: "#EAF2FF" }}>{c.tag}</span>
              <span style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: c.color }}>{String(i + 1).padStart(2, "0")}</span>
            </div>
            <div style={{ marginTop: 14 }}>
              <Badge color={c.color} style={{ fontSize: 16 }}>{c.cmd}</Badge>
            </div>
            <div style={{ marginTop: 16, fontSize: 24, fontWeight: 700, color: "#DCE8F8" }}>{c.t}</div>
            <div style={{ marginTop: 8, fontSize: 19, color: "#93A7C1", lineHeight: 1.52 }}>{c.d}</div>
          </Card>
        );
      })}
    </>
  );
};

// ---------------- S5 一句话需求 → spec ----------------
const BLOCKS = [
  { n: "01", t: "USB 5V 输入", d: "J1 Type-C · R7/R8 CC 下拉" },
  { n: "02", t: "锂电充电管理", d: "U1 TP4056 · C1 · R1 PROG" },
  { n: "03", t: "充电状态指示", d: "R2/LED1 充电 · R3/LED2 充满" },
  { n: "04", t: "电池接口", d: "J2 PH2.0 · C2" },
  { n: "05", t: "555 振荡定时", d: "U2 · R5/R6 100k · C3 10µF · C4 100nF" },
  { n: "06", t: "呼吸灯输出", d: "R4 220Ω · LED3" },
];

export const Request: React.FC = () => {
  const f = useCurrentFrame();
  const qIn = easeOut(ramp(f, 4, 14));
  const sIn = easeOut(ramp(f, 26, 14));
  return (
    <>
      <Card accent={C.blue} style={{ left: 80, top: 204, width: 760, height: 470, padding: "30px 34px", opacity: qIn, transform: `translateY(${(1 - qIn) * 18}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Dot color={C.blue} size={9} />
          <span style={{ fontFamily: MONO, fontSize: 17, color: "#8FA6C4", letterSpacing: 0.6 }}>需求原话 · 客户 / 用户</span>
        </div>
        <div style={{ marginTop: 26, fontSize: 38, fontWeight: 700, lineHeight: 1.56, color: "#F2F7FF", letterSpacing: 0.4 }}>
          「做一块 <span style={{ color: "#7FB6FF" }}>555 呼吸灯板</span>：Type-C 供电 + 锂电池充电，充电 / 充满双灯指示，一路 555 呼吸灯，双层板，能打样。」
        </div>
        <div style={{ marginTop: 26, fontSize: 21, color: "#8FA4BF" }}>没有改版单、没有现成工程 —— 只有这句话，和一份 spec。</div>
      </Card>

      <Card style={{ left: 880, top: 204, width: 960, height: 660, padding: "24px 28px", opacity: sIn, transform: `translateY(${(1 - sIn) * 18}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 17, color: "#A9BBD4", letterSpacing: 0.4 }}>tests/fixtures/555-breath.spec.json</span>
          <Badge color={C.green}>真实 spec 文件 · 6 分区</Badge>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 20 }}>
          {BLOCKS.map((b, i) => {
            const p = easeOut(ramp(f, 40 + i * 11, 10));
            return (
              <div
                key={b.n}
                style={{
                  height: 92,
                  borderRadius: 12,
                  background: "rgba(8,14,24,0.72)",
                  border: "1px solid rgba(62,88,126,0.5)",
                  padding: "12px 16px",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 12}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontFamily: MONO, fontSize: 16, color: "#5E779B", fontWeight: 700 }}>{b.n}</span>
                  <span style={{ fontSize: 23, fontWeight: 700, color: "#E7F0FF" }}>{b.t}</span>
                </div>
                <div style={{ marginTop: 6, fontSize: 17.5, color: "#93A7C1", whiteSpace: "nowrap" }}>{b.d}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, bottom: 22, display: "flex", gap: 14, alignItems: "center" }}>
          <StatPill value="19" unit="器件" color={C.blueSoft} style={{ padding: "8px 20px" }} />
          <StatPill value="15" unit="网络" color={C.cyan} style={{ padding: "8px 20px" }} />
          <StatPill value="59" unit="引脚" color={C.blueSoft} style={{ padding: "8px 20px" }} />
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 20, color: "#7F93AF" }}>
            <RichText text={"一份文件，[[b:整块板]]都在这。"} />
          </span>
        </div>
      </Card>
    </>
  );
};