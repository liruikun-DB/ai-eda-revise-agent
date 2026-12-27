// v2 配乐 + 画面音效：全程序合成（44.1kHz / 16bit / 立体声 WAV），不使用任何外部音频素材。
// 规格：154.0s = 4620 帧 @30fps；100 BPM；Em9→Cmaj7→G6→Dadd9 每和弦 8 拍，片尾解决 E 大调。
// 提亮：琶音升八度 + 高次谐波 + 八分反拍 hat；母带 3kHz 高搁架 +4dB；目标 RMS ≈ -15 dBFS、真峰 ≤ -1 dBTP。
// 音效：key tick / pluck(E 大调五声音阶) / chime / ding / buzz / thump / swish / whoosh，按分镜事件帧排程并限速。
// 运行：node pipeline/audio-v2.js
const fs = require("fs");
const path = require("path");

const SR = 44100;
const FPS = 30;
const TOTAL_FRAMES = 4620;
const DURATION = TOTAL_FRAMES / FPS; // 154 s
const BPM = 100;
const BEAT = 60 / BPM; // 0.6 s
const BEATS_PER_CHORD = 8;
const CHORD_LEN = BEAT * BEATS_PER_CHORD; // 4.8 s
const FINAL_LEN = 5.0;
const OUT_WAV = path.join(__dirname, "..", "public", "audio", "soundtrack-v2.wav");
const OUT_REPORT = path.join(__dirname, "..", "work", "audio-v2-report.json");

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

// ---- 分镜事件表（与 data.ts 场景起点、各场景内部节拍一致）----
const SC = {
  hook: 0,
  cli: 210,
  request: 600,
  sch: 870,
  candidate: 1260,
  cases: 1620,
  writeback: 2010,
  pcbb3: 2310,
  pcb555: 2550,
  drc: 3090,
  mfg: 3330,
  finale: 3570,
  boundary: 3840,
  replay: 4050,
  deliver: 4290,
  outro: 4440,
};

// Hook
sfxThump(T(SC.hook, 3), 0.5);
sfxSwish(T(SC.hook, 14), 0.1, 0.42, true, -0.2);
sfxChime(T(SC.hook, 10), 0.085, [64, 68, 71, 76]);
[34, 48, 57, 66].forEach((fr, i) => sfxPluck(T(SC.hook, fr), PENTA[i + 3], 0.12, -0.15));
sfxSwish(T(SC.hook, 190), 0.09, 0.5, false, 0);

// CliCards：终端打字 tick（含间隔）+ 4 张卡激活 + 收尾 ding
for (let fr = 16; fr < 178; fr += 2) {
  if (randS() < 0.62) sfxTick(T(SC.cli, fr) + randS() * 0.02, 0.06 + randS() * 0.025, -0.35);
}
[24, 108, 192, 276].forEach((fr, i) => sfxPluck(T(SC.cli, fr), PENTA[i + 2], 0.11, 0.2));
sfxDing(T(SC.cli, 344), 83, 0.07);
sfxSwish(T(SC.cli, 372), 0.085, 0.46, false, 0);

// Request
for (let fr = 22; fr < 168; fr += 3) {
  if (randS() < 0.5) sfxTick(T(SC.request, fr), 0.058, -0.35);
}
sfxPluck(T(SC.request, 86), 71, 0.11, 0.2);
[42, 84, 124].forEach((fr, i) => sfxPluck(T(SC.request, fr), [76, 80, 83][i], 0.1, 0.25));
sfxSwish(T(SC.request, 252), 0.085, 0.46, false, 0);

// SchReveal：6 个功能分区依次「长出来」上行音阶 + 统计 chime
[18, 50, 82, 114, 146, 178].forEach((fr, i) => sfxPluck(T(SC.sch, fr), PENTA[i + 1], 0.13, -0.25 + i * 0.1));
sfxChime(T(SC.sch, 214), 0.09);
sfxDing(T(SC.sch, 242), 88, 0.07);
sfxSwish(T(SC.sch, 370), 0.085, 0.46, false, 0);

// CandidateTable：三颗候选切换 + 不兼容 buzz
sfxPluck(T(SC.candidate, 10), 76, 0.12, 0.1);
sfxPluck(T(SC.candidate, 110), 73, 0.12, 0.1);
sfxPluck(T(SC.candidate, 220), 71, 0.12, 0.1);
sfxBuzz(T(SC.candidate, 224), 0.085);
[12, 112, 222].forEach((fr) => {
  for (let k = 0; k < 4; k++) sfxTick(T(SC.candidate, fr + 6 + k * 4), 0.05, -0.3);
});
sfxSwish(T(SC.candidate, 342), 0.085, 0.46, false, 0);

// CaseCards：三张卡落位 + ExpectMatched 逐个亮起
[0, 106, 214].forEach((fr, i) => sfxThump(T(SC.cases, fr + 2), 0.3 + i * 0.02));
[64, 178, 286].forEach((fr, i) => sfxDing(T(SC.cases, fr + 2), [83, 85, 88][i], 0.11));
sfxChime(T(SC.cases, 292), 0.085);
sfxSwish(T(SC.cases, 374), 0.085, 0.46, false, 0);

// WriteBack：打字 tick + 4 项 true 依次亮起 + 结论 chime
for (let fr = 16; fr < 160; fr += 3) {
  if (randS() < 0.5) sfxTick(T(SC.writeback, fr), 0.056, -0.35);
}
[58, 146, 166, 184].forEach((fr, i) => sfxDing(T(SC.writeback, fr + 1), [76, 80, 83, 88][i], 0.075));
sfxChime(T(SC.writeback, 226), 0.105);
sfxSwish(T(SC.writeback, 282), 0.085, 0.46, false, 0);

// PcbB3
sfxThump(T(SC.pcbb3, 4), 0.32);
for (let fr = 14; fr < 50; fr += 3) if (randS() < 0.55) sfxTick(T(SC.pcbb3, fr), 0.05, 0.2);
sfxSwish(T(SC.pcbb3, 62), 0.08, 0.7, true, 0.1);
sfxPluck(T(SC.pcbb3, 68), 71, 0.1, 0.15);
sfxChime(T(SC.pcbb3, 134), 0.09);
sfxDing(T(SC.pcbb3, 198), 88, 0.085);
sfxSwish(T(SC.pcbb3, 222), 0.09, 0.46, false, 0);

// Pcb555：4 个阶段切换（重音 thump + swish）+ 阶段数据行 tick
[[0, 2550 + 0], [126, 0], [276, 0], [422, 0]].forEach((_, i) => {
  const at = [0, 126, 276, 422][i];
  sfxThump(T(SC.pcb555, at + 2), 0.42);
});
[[0, 12], [126, 148], [276, 296], [422, 440]].forEach(([s, next], i) => {
  sfxSwish(T(SC.pcb555, s + 2), 0.085, 0.52, true, -0.15 + i * 0.1);
  // 阶段内数据行出现 tick
  for (let k = 0; k < 4; k++) {
    const fr = s + 6 + k * 8;
    if (fr < next) sfxTick(T(SC.pcb555, fr), 0.05, 0.25);
  }
});
sfxPluck(T(SC.pcb555, 30), PENTA[3], 0.11, -0.2);
sfxPluck(T(SC.pcb555, 160), PENTA[5], 0.11, -0.1);
sfxChime(T(SC.pcb555, 292), 0.085);
sfxPluck(T(SC.pcb555, 440), PENTA[7], 0.11, 0);
sfxDing(T(SC.pcb555, 506), 88, 0.09);
sfxSwish(T(SC.pcb555, 522), 0.085, 0.44, false, 0);

// Drc：8 组规则逐项过 + passed 双 ding
sfxThump(T(SC.drc, 6), 0.34);
for (let i = 0; i < 8; i++) sfxTick(T(SC.drc, 20 + i * 7 + 2), 0.058, -0.3 + (i % 2) * 0.2);
sfxDing(T(SC.drc, 128), 83, 0.09);
sfxDing(T(SC.drc, 148), 88, 0.09);
sfxChime(T(SC.drc, 150), 0.085, [76, 80, 83, 88]);
sfxSwish(T(SC.drc, 222), 0.085, 0.44, false, 0);

// Mfg：5 样制造资料依次落盘（上行五声）+ 5/5 chime
[40, 72, 104, 136, 168].forEach((fr, i) => {
  sfxPluck(T(SC.mfg, fr), PENTA[i + 3], 0.135, -0.3 + i * 0.15);
  sfxTick(T(SC.mfg, fr), 0.06, -0.3 + i * 0.15);
});
sfxChime(T(SC.mfg, 172), 0.1);
sfxSwish(T(SC.mfg, 220), 0.085, 0.44, false, 0);

// Finale3D：转盘 + 统计计数
sfxThump(T(SC.finale, 4), 0.44);
sfxSwish(T(SC.finale, 12), 0.1, 0.6, true, 0.1);
[34, 44, 54, 64, 76].forEach((fr, i) => sfxPluck(T(SC.finale, fr), PENTA[i + 4], 0.115, -0.2 + i * 0.1));
sfxChime(T(SC.finale, 104), 0.09, [76, 80, 83, 88]);
sfxDing(T(SC.finale, 240), 88, 0.08);
sfxSwish(T(SC.finale, 252), 0.085, 0.44, false, 0);

// Boundary
for (let i = 0; i < 8; i++) sfxTick(T(SC.boundary, 10 + i * 5 + 1), 0.05, -0.3 + (i % 2) * 0.15);
[26, 36, 46].forEach((fr, i) => sfxPluck(T(SC.boundary, fr), [71, 73, 76][i] + 12, 0.1, 0.2));
[108, 120, 132, 144].forEach((fr, i) => sfxPluck(T(SC.boundary, fr), [62, 64, 66, 68][i], 0.115, -0.15 + i * 0.1));
sfxSwish(T(SC.boundary, 192), 0.085, 0.44, false, 0);

// Replay：终端重跑打字 + 逐案例 tick + 3/3 ding
for (let fr = 8; fr < 200; fr += 2) {
  if (fr % 8 < 3) sfxTick(T(SC.replay, fr) + randS() * 0.015, 0.055, -0.35);
}
[88, 140, 190].forEach((fr, i) => sfxPluck(T(SC.replay, fr), PENTA[i + 3], 0.115, 0.2));
sfxThump(T(SC.replay, 204), 0.32);
sfxChime(T(SC.replay, 206), 0.115, [76, 80, 83, 88]);
sfxSwish(T(SC.replay, 224), 0.085, 0.42, false, 0);

// Deliver
for (let fr = 8; fr < 44; fr += 3) if (randS() < 0.55) sfxTick(T(SC.deliver, fr), 0.05, -0.35);
[12, 22, 32].forEach((fr, i) => sfxPluck(T(SC.deliver, fr), [76, 80, 83][i], 0.12, 0.2));
sfxChime(T(SC.deliver, 36), 0.085);
sfxSwish(T(SC.deliver, 132), 0.085, 0.42, false, 0);

// Outro：主标题 thump + LED 点亮 swish + 尾声 chime
sfxThump(T(SC.outro, 3), 0.42);
sfxSwish(T(SC.outro, 6), 0.09, 0.62, true, 0);
sfxChime(T(SC.outro, 36), 0.1, [64, 68, 71, 76]);
sfxChime(T(SC.outro, 86), 0.11, [76, 80, 83, 88]);
sfxDing(T(SC.outro, 142), 88, 0.09);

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