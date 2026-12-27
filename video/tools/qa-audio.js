// 只读质检：测算成片音轨 RMS / 真峰 / 2-6kHz 能量占比（降采样 DFT 估计）
const fs = require("fs");
const path = require("path");

const wav = process.argv[2];
const buf = fs.readFileSync(wav);
// 解析 WAV header
const riff = buf.toString("ascii", 0, 4);
if (riff !== "RIFF") throw new Error("not RIFF");
let off = 12;
let dataOff = 0, dataLen = 0, audioFmt = 1, channels = 1, rate = 44100, bits = 16;
while (off < buf.length) {
  const id = buf.toString("ascii", off, off + 4);
  const size = buf.readUInt32LE(off + 4);
  if (id === "fmt ") {
    audioFmt = buf.readUInt16LE(off + 8);
    channels = buf.readUInt16LE(off + 10);
    rate = buf.readUInt32LE(off + 12);
    bits = buf.readUInt16LE(off + 22);
  } else if (id === "data") {
    dataOff = off + 8;
    dataLen = size;
  }
  off += 8 + size + (size & 1);
}
if (audioFmt !== 1 || bits !== 16) throw new Error("expect PCM16");
const n = Math.floor(dataLen / 2 / channels);
const mono = new Float32Array(n);
for (let i = 0; i < n; i++) {
  let s = 0;
  for (let c = 0; c < channels; c++) {
    s += buf.readInt16LE(dataOff + (i * channels + c) * 2) / 32768;
  }
  mono[i] = s / channels;
}

// 整体 RMS / peak
let sum = 0, peak = 0;
for (let i = 0; i < n; i++) {
  const v = mono[i];
  sum += v * v;
  const a = Math.abs(v);
  if (a > peak) peak = a;
}
const rms = Math.sqrt(sum / n);
const db = (x) => (x <= 0 ? -Infinity : 20 * Math.log10(x));

// 降采样到 11025Hz（每 4 点取 1），分块 DFT 估 2-6kHz 能量占比
const stride = 4;
const sr = rate / stride;
const ds = [];
for (let i = 0; i < n; i += stride) ds.push(mono[i]);
const N = ds.length;
const block = 512;
let totalE = 0, bandE = 0;
const lo = Math.floor(2000 / (sr / block));
const hi = Math.ceil(6000 / (sr / block));
for (let b = 0; b + block <= N; b += block) {
  // 块内加 Hann 窗
  const win = [];
  for (let k = 0; k < block; k++) {
    win.push(ds[b + k] * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (block - 1))));
  }
  for (let j = 0; j < block / 2; j++) {
    let re = 0, im = 0;
    for (let k = 0; k < block; k++) {
      const ph = (2 * Math.PI * j * k) / block;
      re += win[k] * Math.cos(ph);
      im -= win[k] * Math.sin(ph);
    }
    const e = (re * re + im * im) / block;
    totalE += e;
    if (j >= lo && j <= hi) bandE += e;
  }
}
const bandRatio = totalE > 0 ? bandE / totalE : 0;

console.log(JSON.stringify({
  duration: +(n / rate).toFixed(2),
  rate, channels,
  rms: +rms.toFixed(4),
  rmsDbfs: +db(rms).toFixed(2),
  peak: +peak.toFixed(4),
  peakDbfs: +db(peak).toFixed(2),
  bandRatio2to6k: +bandRatio.toFixed(4),
  bandRatioPct: +(bandRatio * 100).toFixed(2),
}, null, 2));
