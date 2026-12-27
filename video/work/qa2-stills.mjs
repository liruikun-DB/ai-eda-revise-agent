import { bundle } from "@remotion/bundler";
import { selectComposition, renderStill } from "@remotion/renderer";
import path from "path";
import fs from "fs";

const root = process.cwd();
const outDir = path.join(root, "work", "qa2");
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({
  entryPoint: path.join(root, "src", "index.ts"),
  publicDir: path.join(root, "public"),
  webpackOverride: (c) => c,
});
const comp = await selectComposition({ serveUrl, id: "WishlistVideoV2" });
console.log("composition", comp.id, comp.durationInFrames, comp.width, comp.height);

const frames = {
  "01-hook": 120,
  "02-cli": 390,
  "03-request": 800,
  "04-sch": 1170,
  "05-candidate-1": 1390,
  "06-candidate-2": 1510,
  "07-candidate-3": 1610,
  "08-cases": 1970,
  "09-writeback": 2280,
  "10-pcb-b3": 2510,
  "11-pcb555-place": 2640,
  "12-pcb555-route": 2790,
  "13-pcb555-pour": 2930,
  "14-pcb555-final": 3070,
  "15-drc": 3280,
  "16-mfg": 3540,
  "17-finale": 3800,
  "18-boundary": 4030,
  "19-replay": 4270,
  "20-deliver": 4420,
  "21-outro": 4590,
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