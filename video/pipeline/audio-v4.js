// v4 配乐（沿用 v3 音乐轨与其余场景音效，仅按 v4 S6/S8/S9 新节拍重排这三段音效） + 画面音效：全程序合成（44.1kHz / 16bit / 立体声 WAV），不使用任何外部音频素材。
// 规格：140.0s = 4200 帧 @30fps；100 BPM；Em9→Cmaj7→G6→Dadd9 每和弦 8 拍，片尾解决 E 大调。
// 提亮：琶音升八度 + 高次谐波 + 八分反拍 hat；母带 3kHz 高搁架 +4dB；目标 RMS ≈ -15 dBFS、真峰 ≤ -1 dBTP。
// 音效：key tick / pluck(E 大调五声音阶) / chime / ding / buzz / thump / swish / whoosh，按分镜事件帧排程并限速。
// 运行：node pipeline/audio-v3.js
const fs = require("fs");
const path = require("path");

const SR = 44100;
const FPS = 30;
const TOTAL_FRAMES = 4200;
const DURATION = TOTAL_FRAMES / FPS; // 140 s
const BPM = 100;
const BEAT = 60 / BPM; // 0.6 s
const BEATS_PER_CHORD = 8;
const CHORD_LEN = BEAT * BEATS_PER_CHORD; // 4.8 s
const FINAL_LEN = 5.0;
const OUT_WAV = path.join(__dirname, "..", "public", "audio", "soundtrack-v4.wav");
const OUT_REPORT = path.join(__dirname, "..", "work", "audio-v4-report.json");

const nSamples = Math.round(DURATION * SR);
const f = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 确定性伪随机（可复现）
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============ 音乐轨 ============
const mL = new Float32Array(nSamples);
const mR = new Float32Array(nSamples);

const CHORDS = [
  { name: "Em9", notes: [64, 67, 71, 74, 78] },
  { name: "Cmaj7", notes: [60, 64, 67, 71] },
  { name: "G6", notes: [55, 59, 62, 64] },
  { name: "Dadd9", notes: [62, 66, 69, 76] },
];
const FINAL = { name: "E", notes: [64, 68, 71, 76, 80] };

function env(t, attack, decay, sustain, release, dur) {
  if (t < 0 || t > dur) return 0;
  if (t < attack) return t / attack;
  if (t < attack + decay) return 1 - (1 - sustain) * ((t - attack) / decay);
  if (t > dur - release) return Math.max(0, (dur - t) / release) * sustain;
  return sustain;
}

function triWave(midi, t, bright = 1) {
  const f0 = f(midi);
  const w = 2 * Math.PI * f0 * t;
  return (
    Math.sin(w) +
    Math.sin(2 * w) * 0.5 * bright +
    Math.sin(3 * w) * 0.24 * bright +
    Math.sin(4 * w) * 0.12 * bright +
    Math.sin(5 * w) * 0.06 * bright
  );
}

function pluckWave(midi, t) {
  const f0 = f(midi);
  const w = 2 * Math.PI * f0 * t;
  return (
    Math.sin(w) +
    Math.sin(2 * w) * 0.46 +
    Math.sin(3 * w) * 0.3 +
    Math.sin(4 * w) * 0.2 +
    Math.sin(5 * w) * 0.14 +
    Math.sin(6 * w) * 0.1 +
    Math.sin(7 * w) * 0.06
  );
}

function addNote(bufL, bufR, midi, start, dur, gain, pan, type, bright = 1) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const s1 = Math.min(nSamples, Math.ceil((start + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SR;
    let v;
    if (type === "pad") {
      v = triWave(midi, t, bright) * env(t, 0.35, 0.5, 0.72, 0.55, dur);
    } else {
      v = pluckWave(midi, t) * env(t, 0.004, 0.2, 0, 0.22, dur);
    }
    v *= gain;
    bufL[i] += v * (1 - pan);
    bufR[i] += v * (1 + pan);
  }
}

function addKickTo(bufL, bufR, start, gain, dur = 0.17) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const s1 = Math.min(nSamples, Math.ceil((start + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SR;
    const freq = 155 * Math.pow(52 / 155, t / 0.12);
    const w = 2 * Math.PI * freq * t;
    const body = Math.sin(w);
    const h =
      Math.sin(3 * w) * Math.exp(-t / 0.011) * 0.42 +
      Math.sin(5 * w) * Math.exp(-t / 0.01) * 0.22 +
      Math.sin(9 * w) * Math.exp(-t / 0.009) * 0.12;
    const v = (body * Math.exp(-t / 0.11) + h) * gain * env(t, 0.002, 0.02, 0.9, 0.02, dur);
    bufL[i] += v;
    bufR[i] += v;
  }
}

// 八分反拍 hat：短噪声 + 高频脉冲
const randH = mulberry32(20261226);
function addHat(bufL, bufR, start, gain, pan = 0) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const dur = 0.05;
  const s1 = Math.min(nSamples, Math.ceil((start + dur) * SR));
  let prev = 0;
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SR;
    const x = randH() * 2 - 1;
    const hp = x - prev;
    prev = x;
    const v = hp * Math.exp(-t / 0.012) * gain;
    bufL[i] += v * (1 - pan);
    bufR[i] += v * (1 + pan);
  }
}

// ---- 铺底、琶音、底鼓 ----
let t = 0;
let chordIdx = 0;
const finalStart = DURATION - FINAL_LEN;
while (t < finalStart - 0.01) {
  const chord = CHORDS[chordIdx % CHORDS.length];
  const cLen = Math.min(CHORD_LEN, finalStart - t);
  chord.notes.forEach((m, i) => {
    addNote(mL, mR, m, t, cLen, 0.06, (i - (chord.notes.length - 1) / 2) * 0.08, "pad", 1.05);
    // 高八度弱铺底，增加空气感
    addNote(mL, mR, m + 12, t, cLen, 0.014, ((i % 2) - 0.5) * 0.2, "pad", 1.2);
  });
  const eighth = BEAT / 2;
  let arpStep = 0;
  for (let at = t; at < t + cLen - eighth * 0.5; at += eighth) {
    const m = chord.notes[arpStep % chord.notes.length] + 12; // 升八度
    addNote(mL, mR, m, at, eighth * 1.35, 0.05, ((arpStep % 2) - 0.5) * 0.3, "pluck");
    // 反拍 hat
    addHat(mL, mR, at + eighth / 2, 0.034 + 0.012 * ((arpStep + chordIdx) % 3), ((arpStep % 2) - 0.5) * 0.5);
    arpStep++;
  }
  for (let b = 0; b < BEATS_PER_CHORD; b++) {
    const kt = t + b * BEAT;
    if (kt < finalStart - 0.05) addKickTo(mL, mR, kt, b % 4 === 0 ? 0.34 : 0.27);
  }
  t += cLen;
  chordIdx++;
}

// 片尾 E 大调解决
FINAL.notes.forEach((m, i) => {
  addNote(mL, mR, m, finalStart, FINAL_LEN, 0.075, (i - 2) * 0.08, "pad", 1.1);
  addNote(mL, mR, m + 12, finalStart, FINAL_LEN, 0.018, (i - 2) * 0.08, "pad", 1.15);
});
for (let b = 0; b < Math.floor(FINAL_LEN / BEAT); b++) addKickTo(mL, mR, finalStart + b * BEAT, 0.24);
[64, 68, 71, 76, 80, 88].forEach((m, k) => addNote(mL, mR, m, finalStart + 0.25 + k * 0.11, 1.3, 0.075, (k - 2.5) * 0.08, "pluck"));

// ============ 音效轨 ============
const sL = new Float32Array(nSamples);
const sR = new Float32Array(nSamples);
const randS = mulberry32(555001);

const lastAt = {};
const can = (type, at, gap) => {
  const prev = lastAt[type];
  if (prev !== undefined && at - prev < gap) return false;
  lastAt[type] = at;
  return true;
};

function sfxTick(at, gain = 0.075, pan = 0) {
  if (!can("tick", at, 0.04)) return;
  const s0 = Math.max(0, Math.floor(at * SR));
  const dur = 0.026;
  const s1 = Math.min(nSamples, Math.ceil((at + dur) * SR));
  const fr = 2300 + randS() * 900;
  for (let i = s0; i < s1; i++) {
    const tt = (i - s0) / SR;
    const click = (randS() * 2 - 1) * Math.exp(-tt / 0.0016) * 0.7;
    const blip = Math.sin(2 * Math.PI * fr * tt) * Math.exp(-tt / 0.0045);
    const v = (click + blip) * gain;
    sL[i] += v * (1 - pan);
    sR[i] += v * (1 + pan);
  }
}

function sfxPluck(at, midi, gain = 0.15, pan = 0) {
  if (!can("pluck", at, 0.085)) return;
  const s0 = Math.max(0, Math.floor(at * SR));
  const dur = 0.55;
  const s1 = Math.min(nSamples, Math.ceil((at + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const tt = (i - s0) / SR;
    const v = pluckWave(midi, tt) * env(tt, 0.003, 0.09, 0, 0.3, dur) * gain;
    sL[i] += v * (1 - pan);
    sR[i] += v * (1 + pan);
  }
}

// 阶段完成 chime：E 大调五声音阶上行
const PENTA = [64, 66, 68, 71, 73, 76, 78, 80, 83, 85, 88];
function sfxChime(at, gain = 0.1, base = [76, 80, 83, 88]) {
  if (!can("chime", at, 0.16)) return;
  base.forEach((m, k) => {
    const t0 = at + k * 0.085;
    const s0 = Math.max(0, Math.floor(t0 * SR));
    const dur = 1.05;
    const s1 = Math.min(nSamples, Math.ceil((t0 + dur) * SR));
    for (let i = s0; i < s1; i++) {
      const tt = (i - s0) / SR;
      const v = pluckWave(m, tt) * Math.exp(-tt / 0.3) * gain * (1 - k * 0.1);
      const pan = (k - 1.5) * 0.18;
      sL[i] += v * (1 - pan);
      sR[i] += v * (1 + pan);
    }
  });
}

function sfxDing(at, midi = 88, gain = 0.1) {
  if (!can("ding", at, 0.1)) return;
  const s0 = Math.max(0, Math.floor(at * SR));
  const dur = 0.95;
  const s1 = Math.min(nSamples, Math.ceil((at + dur) * SR));
  const f1 = f(midi);
  const f2 = f(midi + 7);
  for (let i = s0; i < s1; i++) {
    const tt = (i - s0) / SR;
    const v =
      (Math.sin(2 * Math.PI * f1 * tt) * 0.8 + Math.sin(2 * Math.PI * f2 * tt) * 0.35 + Math.sin(2 * Math.PI * f1 * 2 * tt) * 0.15) *
      Math.exp(-tt / 0.3) *
      env(tt, 0.002, 0.02, 0.85, 0.05, dur) *
      gain;
    sL[i] += v * 0.92;
    sR[i] += v * 1.08;
  }
}

function sfxBuzz(at, gain = 0.1) {
  if (!can("buzz", at, 0.2)) return;
  const s0 = Math.max(0, Math.floor(at * SR));
  const dur = 0.3;
  const s1 = Math.min(nSamples, Math.ceil((at + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const tt = (i - s0) / SR;
    let v = 0;
    for (let k = 1; k <= 12; k++) v += Math.sin(2 * Math.PI * 98 * k * tt) / k;
    v *= Math.exp(-tt / 0.12) * env(tt, 0.004, 0.02, 0.85, 0.04, dur) * gain;
    sL[i] += v;
    sR[i] += v;
  }
}

function sfxThump(at, gain = 0.42) {
  if (!can("thump", at, 0.22)) return;
  addKickTo(sL, sR, at, gain, 0.24);
}

// 摆动噪声：sweep 上扫(swish)或下扫(whoosh)
function sfxSwish(at, gain = 0.1, dur = 0.4, up = true, pan = 0) {
  if (!can("swish", at, 0.12)) return;
  const s0 = Math.max(0, Math.floor(at * SR));
  const s1 = Math.min(nSamples, Math.ceil((at + dur) * SR));
  const r = mulberry32((at * 1000 + 17) >>> 0);
  let lpL = 0,
    lpR = 0;
  for (let i = s0; i < s1; i++) {
    const tt = (i - s0) / SR;
    const p = tt / dur;
    const a = up ? 0.025 + 0.36 * p * p : 0.38 - 0.355 * p;
    const envv = Math.sin(Math.PI * Math.min(1, p)) ** 1.3;
    lpL += a * (r() * 2 - 1 - lpL);
    lpR += a * (r() * 2 - 1 - lpR);
    sL[i] += lpL * envv * gain * (1 - pan);
    sR[i] += lpR * envv * gain * (1 + pan);
  }
}

const F = (globalFrame) => globalFrame / FPS;
const T = (sceneStart, local) => (sceneStart + local) / FPS;

// ---- v3 分镜事件表（与 src/v3/data.ts 场景起点、各场景内部节拍一致）----
const SC = {
  hook: 0,
  install: 105,
  handoff: 285,
  cli: 435,
  request: 675,
  sch: 870,
  netlist: 1245,
  place: 1425,
  route: 1635,
  pourfix: 1995,
  audit: 2355,
  mfg: 2670,
  finale: 2880,
  boundary: 3120,
  replay: 3330,
  deliver: 3660,
  outro: 4050,
};

// S1 Hook
sfxThump(T(SC.hook, 3), 0.5);
sfxSwish(T(SC.hook, 14), 0.1, 0.42, true, -0.2);
sfxChime(T(SC.hook, 10), 0.085, [64, 68, 71, 76]);
[34, 48, 57, 66].forEach((fr, i) => sfxPluck(T(SC.hook, fr), PENTA[i + 3], 0.12, -0.15));
sfxSwish(T(SC.hook, 96), 0.09, 0.5, false, 0);

// S2 Install：官网实拍落位 + 三步示意 + --help 回包
sfxThump(T(SC.install, 4), 0.3);
sfxSwish(T(SC.install, 34), 0.085, 0.4, true, -0.15);
[36, 58, 80].forEach((fr, i) => sfxPluck(T(SC.install, fr), PENTA[i + 2], 0.115, 0.2));
for (let fr = 122; fr < 142; fr += 3) if (randS() < 0.55) sfxTick(T(SC.install, fr), 0.055, 0.3);
sfxDing(T(SC.install, 142), 83, 0.085);
sfxSwish(T(SC.install, 170), 0.085, 0.44, false, 0);

// S3 Handoff：文档实拍 + doctor 回包
sfxPluck(T(SC.handoff, 4), 71, 0.11, -0.25);
for (let fr = 48; fr < 92; fr += 3) if (randS() < 0.5) sfxTick(T(SC.handoff, fr), 0.055, 0.25);
sfxDing(T(SC.handoff, 96), 83, 0.09);
sfxChime(T(SC.handoff, 100), 0.08, [76, 80, 83, 88]);
sfxSwish(T(SC.handoff, 140), 0.085, 0.44, false, 0);

// S4 CliCards：终端打字 + 2×2 卡依次亮起
sfxThump(T(SC.cli, 3), 0.28);
[8, 32, 72, 130].forEach((fr) => {
  for (let k = 0; k < 5; k++) if (randS() < 0.7) sfxTick(T(SC.cli, fr + k * 4), 0.055, -0.35);
});
[40, 56, 72, 88].forEach((fr, i) => sfxPluck(T(SC.cli, fr), PENTA[i + 2], 0.105, 0.25));
sfxDing(T(SC.cli, 148), 88, 0.075);
sfxSwish(T(SC.cli, 228), 0.085, 0.46, false, 0);

// S5 Request：需求卡 + 6 分区逐个亮 + 统计
sfxThump(T(SC.request, 5), 0.3);
for (let fr = 10; fr < 30; fr += 4) if (randS() < 0.5) sfxTick(T(SC.request, fr), 0.05, -0.3);
[40, 51, 62, 73, 84, 95].forEach((fr, i) => sfxPluck(T(SC.request, fr), PENTA[i + 1], 0.115, 0.25));
sfxChime(T(SC.request, 100), 0.085, [76, 80, 83, 88]);
sfxSwish(T(SC.request, 184), 0.085, 0.44, false, 0);

// S6 SchReveal(v4)：逐器件落位 pluck + 逐导线/标签 tick + 保存 ding
[24, 50, 76, 102, 128].forEach((fr, i) => sfxPluck(T(SC.sch, fr), PENTA[i + 1], 0.12, -0.25 + i * 0.1));
for (let fr = 160; fr < 304; fr += 4) if (randS() < 0.55) sfxTick(T(SC.sch, fr), 0.05, 0.2);
sfxChime(T(SC.sch, 306), 0.085, [76, 80, 83, 88]);
sfxDing(T(SC.sch, 322), 88, 0.075);
sfxSwish(T(SC.sch, 364), 0.085, 0.46, false, 0);

// S7 Netlist：回读四行 ding + 统计 chime
sfxThump(T(SC.netlist, 3), 0.3);
for (let fr = 44; fr < 80; fr += 4) if (randS() < 0.6) sfxTick(T(SC.netlist, fr), 0.055, -0.3);
[44, 54, 64, 74].forEach((fr, i) => sfxDing(T(SC.netlist, fr), [76, 80, 83, 88][i], 0.065));
sfxChime(T(SC.netlist, 100), 0.085, [76, 80, 83, 88]);
sfxSwish(T(SC.netlist, 170), 0.085, 0.44, false, 0);

// S8 Place(v4)：19 器件逐个落位 tick + 分段 pluck + moved 19 ding
sfxSwish(T(SC.place, 2), 0.085, 0.42, true, -0.15);
for (let fr = 27; fr < 136; fr += 5) if (randS() < 0.6) sfxTick(T(SC.place, fr), 0.05, 0.2);
[46, 78, 110, 134].forEach((fr, i) => sfxPluck(T(SC.place, fr), PENTA[i + 3], 0.115, 0.25));
sfxDing(T(SC.place, 140), 83, 0.08);
sfxSwish(T(SC.place, 200), 0.085, 0.44, false, 0);

// S9 Route(v4)：自动布线逐段生长 tick + completed chime + 整改提示
sfxThump(T(SC.route, 10), 0.36);
sfxSwish(T(SC.route, 14), 0.09, 0.55, true, 0.1);
for (let fr = 24; fr < 282; fr += 8) if (randS() < 0.65) sfxTick(T(SC.route, fr), 0.05, 0.25);
sfxChime(T(SC.route, 294), 0.09, [76, 80, 83, 88]);
sfxPluck(T(SC.route, 300), PENTA[5], 0.11, 0.1);
sfxThump(T(SC.route, 320), 0.24);
sfxSwish(T(SC.route, 350), 0.085, 0.44, false, 0);

// S10 PourFix：三段整改切换（thump + swish）+ 局部放大 chime
[2, 112, 222].forEach((fr) => sfxThump(T(SC.pourfix, fr), 0.36));
[2, 112, 222].forEach((fr, i) => sfxSwish(T(SC.pourfix, fr), 0.09, 0.5, true, -0.15 + i * 0.1));
[4, 114, 224].forEach((fr, i) => sfxPluck(T(SC.pourfix, fr), PENTA[i + 3], 0.115, 0.2));
sfxChime(T(SC.pourfix, 252), 0.085);
sfxDing(T(SC.pourfix, 262), 88, 0.075);
sfxSwish(T(SC.pourfix, 350), 0.085, 0.44, false, 0);

// S11 Audit/DRC：8 组规则逐项过 + passed 双 ding
sfxThump(T(SC.audit, 6), 0.34);
for (let i = 0; i < 8; i++) sfxTick(T(SC.audit, 20 + i * 7 + 2), 0.058, -0.3 + (i % 2) * 0.2);
sfxDing(T(SC.audit, 128), 83, 0.09);
sfxDing(T(SC.audit, 148), 88, 0.09);
sfxChime(T(SC.audit, 150), 0.085, [76, 80, 83, 88]);
sfxSwish(T(SC.audit, 300), 0.085, 0.44, false, 0);

// S12 Mfg：5 样制造资料依次落盘（上行五声）+ 5/5 chime
[40, 72, 104, 136, 168].forEach((fr, i) => {
  sfxPluck(T(SC.mfg, fr), PENTA[i + 3], 0.135, -0.3 + i * 0.15);
  sfxTick(T(SC.mfg, fr), 0.06, -0.3 + i * 0.15);
});
sfxChime(T(SC.mfg, 172), 0.1);
sfxSwish(T(SC.mfg, 200), 0.085, 0.44, false, 0);

// S13 Finale3D：转盘 + 统计计数
sfxThump(T(SC.finale, 4), 0.44);
sfxSwish(T(SC.finale, 12), 0.1, 0.6, true, 0.1);
[34, 44, 54, 64, 76].forEach((fr, i) => sfxPluck(T(SC.finale, fr), PENTA[i + 4], 0.115, -0.2 + i * 0.1));
sfxChime(T(SC.finale, 104), 0.09, [76, 80, 83, 88]);
sfxSwish(T(SC.finale, 228), 0.085, 0.44, false, 0);

// S14 Boundary
for (let i = 0; i < 8; i++) sfxTick(T(SC.boundary, 14 + i * 7 + 1), 0.05, -0.3 + (i % 2) * 0.15);
[74, 90, 106].forEach((fr, i) => sfxPluck(T(SC.boundary, fr), [71, 73, 76][i], 0.115, 0.15));
[142, 152, 162, 172].forEach((fr, i) => sfxPluck(T(SC.boundary, fr), [62, 64, 66, 68][i], 0.105, -0.2 + i * 0.1));
sfxSwish(T(SC.boundary, 198), 0.085, 0.44, false, 0);

// S15 Replay：重建终端打字 + 里程碑 pluck + 3/3 chime
for (let fr = 6; fr < 230; fr += 3) {
  if (fr % 9 < 4 && randS() < 0.7) sfxTick(T(SC.replay, fr), 0.05, -0.35);
}
[24, 80, 92, 104].forEach((fr, i) => sfxPluck(T(SC.replay, fr), PENTA[i + 3], 0.11, 0.2));
sfxThump(T(SC.replay, 238), 0.36);
sfxChime(T(SC.replay, 240), 0.115, [76, 80, 83, 88]);
[250, 262, 274].forEach((fr, i) => sfxDing(T(SC.replay, fr), [80, 83, 88][i], 0.075));
sfxSwish(T(SC.replay, 318), 0.085, 0.42, false, 0);

// S16 Deliver
for (let fr = 14; fr < 60; fr += 4) if (randS() < 0.55) sfxTick(T(SC.deliver, fr), 0.05, -0.35);
[110, 150, 190].forEach((fr, i) => sfxPluck(T(SC.deliver, fr), [76, 80, 83][i], 0.12, 0.2));
sfxChime(T(SC.deliver, 192), 0.085);
sfxSwish(T(SC.deliver, 220), 0.085, 0.42, false, 0);

// S17 Outro：LED 点亮 + 大标题 + 尾声 chime
sfxThump(T(SC.outro, 14), 0.42);
sfxSwish(T(SC.outro, 14), 0.09, 0.62, true, 0);
sfxChime(T(SC.outro, 36), 0.1, [64, 68, 71, 76]);
sfxChime(T(SC.outro, 86), 0.11, [76, 80, 83, 88]);
sfxDing(T(SC.outro, 120), 88, 0.085);
// ============ 混音 + 母带 ============
// 1) 3 kHz 一阶高通派生 + 高搁架 +4 dB（先作用在音乐轨上，提亮中高频）
const shelfA = 1 - Math.exp((-2 * Math.PI * 3000) / SR);
const shelfG = Math.pow(10, 4 / 20) - 1; // ≈ 0.585
function shelf(buf) {
  let lp = 0;
  for (let i = 0; i < nSamples; i++) {
    const x = buf[i];
    lp += shelfA * (x - lp);
    const hp = x - lp;
    buf[i] = x + shelfG * hp;
  }
}
shelf(mL);
shelf(mR);

// 2) 混音：音乐 + 音效
const mixL = new Float32Array(nSamples);
const mixR = new Float32Array(nSamples);
for (let i = 0; i < nSamples; i++) {
  mixL[i] = mL[i] * 0.9 + sL[i] * 1.0;
  mixR[i] = mR[i] * 0.9 + sR[i] * 1.0;
}

// 3) 首尾淡入淡出（0.35s 入，2.2s 出）
const fin = Math.floor(0.35 * SR);
const fout = Math.floor(2.2 * SR);
for (let i = 0; i < fin; i++) {
  const g = i / fin;
  mixL[i] *= g;
  mixR[i] *= g;
}
for (let i = 0; i < fout; i++) {
  const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fout);
  mixL[nSamples - 1 - i] *= g;
  mixR[nSamples - 1 - i] *= g;
}

// 4) 归一化 + tanh 软限幅 + 峰值限到 0.891（≤ -1 dBTP）
const preL = Float32Array.from(mixL);
const preR = Float32Array.from(mixR);
const measurePre = () => {
  let sum = 0;
  for (let i = 0; i < nSamples; i++) sum += preL[i] * preL[i] + preR[i] * preR[i];
  return Math.sqrt(sum / (2 * nSamples));
};
const targetRms = Math.pow(10, -15 / 20);
let gain = targetRms / Math.max(measurePre(), 1e-9);
let post = 0;
for (let iter = 0; iter < 8; iter++) {
  let sum = 0;
  post = 0;
  for (let i = 0; i < nSamples; i++) {
    let l = Math.tanh(preL[i] * gain);
    let r = Math.tanh(preR[i] * gain);
    l = Math.max(-0.891, Math.min(0.891, l));
    r = Math.max(-0.891, Math.min(0.891, r));
    mixL[i] = l;
    mixR[i] = r;
    sum += l * l + r * r;
    post = Math.max(post, Math.abs(l), Math.abs(r));
  }
  const got = Math.sqrt(sum / (2 * nSamples));
  const errDb = 20 * Math.log10(got) + 15;
  if (Math.abs(errDb) < 0.12) break;
  gain *= Math.pow(10, -15 / 20) / Math.max(got, 1e-9);
}

// ============ 报告（含粗估 2–6kHz 占比）============
let peak = 0;
let sumSq = 0;
for (let i = 0; i < nSamples; i++) {
  const m = Math.max(Math.abs(mixL[i]), Math.abs(mixR[i]));
  if (m > peak) peak = m;
  sumSq += mixL[i] * mixL[i] + mixR[i] * mixR[i];
}
const rms = Math.sqrt(sumSq / (2 * nSamples));

// 写 16bit 立体声 WAV
function writeWav(pathOut) {
  const dataSize = nSamples * 2 * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2 * 2, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < nSamples; i++) {
    buf.writeInt16LE(Math.round(mixL[i] * 32767), off);
    buf.writeInt16LE(Math.round(mixR[i] * 32767), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(pathOut), { recursive: true });
  fs.writeFileSync(pathOut, buf);
}
writeWav(OUT_WAV);

const report = {
  duration: DURATION,
  sampleRate: SR,
  channels: 2,
  bitDepth: 16,
  bpm: BPM,
  chords: CHORDS.map((c) => c.name).concat("E"),
  rmsDbfs: +(20 * Math.log10(rms)).toFixed(2),
  peak: +peak.toFixed(4),
  peakDbTp: +(20 * Math.log10(peak)).toFixed(2),
  shelf: "3 kHz 一阶高通派生 +4 dB（音乐轨）",
  sfx: ["tick", "pluck", "chime", "ding", "buzz", "thump", "swish/whoosh"],
  note: "全程序合成；旁白轨留空，由用户后期自录/另配。",
};
fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
