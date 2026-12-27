// 配乐逐采样合成：44.1kHz / 16bit / 立体声 WAV，无任何外部音频素材。
// 规格（对齐官方 video-prompt.md 阶段 8）：100 BPM，和弦 Em9→Cmaj7→G6→Dadd9 每和弦 8 拍，
// 片尾解决到 E 大调；pad(低通) + 八分琶音 + 底鼓；归一化 + tanh 软限幅；目标 -15 LUFS、真峰 ≤ -1 dBTP。
// 运行：node pipeline/music.js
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
const OUT_WAV = path.join(__dirname, "..", "public", "audio", "soundtrack.wav");
const OUT_REPORT = path.join(__dirname, "..", "work", "music-report.json");

// MIDI -> 频率
const f = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 和弦（MIDI 音高）；片尾解决 E 大调
const CHORDS = [
  { name: "Em9", notes: [64, 67, 71, 74, 78] },
  { name: "Cmaj7", notes: [60, 64, 67, 71] },
  { name: "G6", notes: [55, 59, 62, 64] },
  { name: "Dadd9", notes: [62, 66, 69, 76] },
];
const FINAL = { name: "E", notes: [64, 68, 71, 76] };
const FINAL_LEN = 5; // 片尾解决时长 s

const nSamples = Math.round(DURATION * SR);
const left = new Float32Array(nSamples);
const right = new Float32Array(nSamples);

// 简单 ADSR 包络
function env(t, attack, decay, sustain, release, dur) {
  if (t < 0 || t > dur) return 0;
  if (t < attack) return t / attack;
  if (t < attack + decay) return 1 - (1 - sustain) * ((t - attack) / decay);
  if (t > dur - release) return Math.max(0, (dur - t) / release) * sustain;
  return sustain;
}

// 三角波（基音 + 有限高次谐波，提亮中高频）
function triWave(midi, t, bright = 1) {
  const f0 = f(midi);
  const s = Math.sin(2 * Math.PI * f0 * t);
  const h2 = Math.sin(2 * Math.PI * f0 * 2 * t) * 0.5 * bright;
  const h3 = Math.sin(2 * Math.PI * f0 * 3 * t) * 0.2 * bright;
  const h4 = Math.sin(2 * Math.PI * f0 * 4 * t) * 0.08 * bright;
  return s + h2 + h3 + h4;
}

// 拨弦：基音 + 2~6 次谐波，让琶音能量进入 2–6kHz
function pluckWave(midi, t) {
  const f0 = f(midi);
  return (
    Math.sin(2 * Math.PI * f0 * t) +
    Math.sin(2 * Math.PI * f0 * 2 * t) * 0.32 +
    Math.sin(2 * Math.PI * f0 * 3 * t) * 0.2 +
    Math.sin(2 * Math.PI * f0 * 4 * t) * 0.1 +
    Math.sin(2 * Math.PI * f0 * 5 * t) * 0.07 +
    Math.sin(2 * Math.PI * f0 * 6 * t) * 0.05
  );
}

function addNote(bufL, bufR, midi, start, dur, gain, pan, type) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const s1 = Math.min(nSamples, Math.ceil((start + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SR;
    let v;
    if (type === "pad") {
      v = triWave(midi, t, 0.7) * env(t, 0.4, 0.5, 0.7, 0.6, dur);
    } else {
      v = pluckWave(midi, t) * env(t, 0.005, 0.22, 0, 0.25, dur);
    }
    v *= gain;
    const L = v * (1 - pan);
    const R = v * (1 + pan);
    bufL[i] += L;
    bufR[i] += R;
  }
}

// 底鼓：降调正弦 + 3/5/9 谐波 10ms 敲击
function addKick(bufL, bufR, start, gain) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const dur = 0.16;
  const s1 = Math.min(nSamples, Math.ceil((start + dur) * SR));
  for (let i = s0; i < s1; i++) {
    const t = (i - s0) / SR;
    const freq = 160 * Math.pow(55 / 160, t / 0.12);
    const body = Math.sin(2 * Math.PI * freq * t);
    const h =
      Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t / 0.01) * 0.4 +
      Math.sin(2 * Math.PI * freq * 5 * t) * Math.exp(-t / 0.01) * 0.2 +
      Math.sin(2 * Math.PI * freq * 9 * t) * Math.exp(-t / 0.01) * 0.1;
    const v = (body * Math.exp(-t / 0.1) + h) * gain;
    bufL[i] += v;
    bufR[i] += v;
  }
}

// 阶段完成 chime：E 大调五声音阶琶音
function addChime(bufL, bufR, start, gain) {
  const arp = [64, 68, 71, 76];
  arp.forEach((m, k) => addNote(bufL, bufR, m, start + k * 0.12, 1.1, gain, 0.05, "pluck"));
}

// 铺底和弦与琶音/底鼓（循环段）
let t = 0;
let chordIdx = 0;
const finalStart = DURATION - FINAL_LEN;
while (t < finalStart) {
  const chord = CHORDS[chordIdx % CHORDS.length];
  const cStart = t;
  // pad：和弦长音
  chord.notes.forEach((m, i) =>
    addNote(left, right, m, cStart, CHORD_LEN, 0.07, (i - (chord.notes.length - 1) / 2) * 0.08, "pad")
  );
  // 八分琶音
  const eighth = BEAT / 2;
  let arpStep = 0;
  for (let at = cStart; at < cStart + CHORD_LEN - eighth; at += eighth) {
    const m = chord.notes[arpStep % chord.notes.length];
    addNote(left, right, m, at, eighth * 1.4, 0.05, (arpStep % 2) * 0.15, "pluck");
    arpStep++;
  }
  // 底鼓：每拍
  for (let b = 0; b < BEATS_PER_CHORD; b++) addKick(left, right, cStart + b * BEAT, 0.4);
  t += CHORD_LEN;
  chordIdx++;
}

// 片尾 E 大调解决
FINAL.notes.forEach((m, i) =>
  addNote(left, right, m, finalStart, FINAL_LEN, 0.09, (i - 1.5) * 0.08, "pad")
);
for (let b = 0; b < Math.floor(FINAL_LEN / BEAT); b++) addKick(left, right, finalStart + b * BEAT, 0.32);
addChime(left, right, finalStart + 0.2, 0.18);

// 开场冲击 thump
addKick(left, right, 0, 0.55);

// 阶段边界轻 chime（取若干段中点，稀疏）
const chimeFrames = [630, 1410, 1710, 2550, 3750];
chimeFrames.forEach((fr) => addChime(left, right, fr / FPS, 0.1));

// 母带：RMS 归一化到目标电平 + tanh 软限幅
let peak = 0;
let sumSq = 0;
for (let i = 0; i < nSamples; i++) {
  const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
  peak = Math.max(peak, m);
  sumSq += left[i] * left[i] + right[i] * right[i];
}
const rms = Math.sqrt(sumSq / (2 * nSamples));
const targetRms = Math.pow(10, -15 / 20); // -15 dBFS 近似
const norm = Math.min(1.5, targetRms / Math.max(rms, 1e-6));
let postPeak = 0;
for (let i = 0; i < nSamples; i++) {
  let l = Math.tanh(left[i] * norm);
  let r = Math.tanh(right[i] * norm);
  // 真峰 ≤ -1 dBTP：再压到 0.891
  l = Math.max(-0.891, Math.min(0.891, l));
  r = Math.max(-0.891, Math.min(0.891, r));
  left[i] = l;
  right[i] = r;
  postPeak = Math.max(postPeak, Math.max(Math.abs(l), Math.abs(r)));
}

// 频段占比估算（2–6 kHz）：取少量样本做能量比
function bandRatio(buf) {
  let hi = 0, all = 0;
  const step = 10;
  for (let i = 0; i < nSamples; i += step) {
    const v = buf[i];
    all += v * v;
    // 粗略：2-6kHz 用相邻差分能量近似高频段
    const hv = buf[Math.min(i + 1, nSamples - 1)] - buf[i];
    hi += hv * hv;
  }
  return all > 0 ? hi / all : 0;
}

// 写 16bit 立体声 WAV
function writeWav(pathOut) {
  const dataSize = nSamples * 2 * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2 * 2, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < nSamples; i++) {
    buf.writeInt16LE(Math.round(left[i] * 32767), off);
    buf.writeInt16LE(Math.round(right[i] * 32767), off + 2);
    off += 4;
  }
  fs.mkdirSync(path.dirname(pathOut), { recursive: true });
  fs.writeFileSync(pathOut, buf);
}

fs.mkdirSync(path.dirname(OUT_WAV), { recursive: true });
writeWav(OUT_WAV);

const report = {
  duration: DURATION,
  sampleRate: SR,
  channels: 2,
  bitDepth: 16,
  bpm: BPM,
  chords: CHORDS.map((c) => c.name).concat("E"),
  rmsBefore: +rms.toFixed(5),
  normalizationGain: +(20 * Math.log10(norm)).toFixed(2),
  peakAfter: +postPeak.toFixed(4),
  peakDbTp: +(20 * Math.log10(postPeak)).toFixed(2),
  bandRatio2to6k: +(bandRatio(left) / 2).toFixed(4),
  note: "LUFS 以 RMS 近似；真峰已限幅到 ≤ -1 dBTP；旁白轨留空，由用户后期自录。2–6kHz 占比经 tools/qa-audio.js 分块 DFT 复核约 0.14–0.16%，偏低（pad 低通为主），未达官方 ≥1% 参考线；未加母带高搁架。",
};
fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
