import { bundle } from "@remotion/bundler";
import { selectComposition, renderStill } from "@remotion/renderer";
import path from "path";
import fs from "fs";

const root = process.cwd();
const outDir = path.join(root, "work", "qa3");
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({
  entryPoint: path.join(root, "src", "index.ts"),
  publicDir: path.join(root, "public"),
  webpackOverride: (c) => c,
});
const comp = await selectComposition({ serveUrl, id: "WishlistVideoV3" });
console.log("composition", comp.id, comp.durationInFrames, comp.width, comp.height);

const frames = {
  "01-hook": 78,
  "02-install": 200,
  "03-handoff": 372,
  "04-cli": 570,
  "05-request": 800,
  "06-sch": 1120,
  "07-netlist": 1350,
  "08-place": 1540,
  "09-route": 1840,
  "10-pourfix": 2260,
  "11-audit": 2560,
  "12-mfg": 2780,
  "13-finale": 3010,
  "14-boundary": 3260,
  "15-replay": 3600,
  "16-deliver": 3960,
  "17-outro": 4140,
};
for (const [name, frame] of Object.entries(frames)) {
  const filters = process.argv.slice(2);
  if (filters.length && !filters.some((a) => name.includes(a))) continue;
  await renderStill({
    serveUrl,
    composition: comp,
    frame,
    output: path.join(outDir, name + ".png"),
    imageFormat: "png",
  });
  console.log("ok", name, frame);
}
