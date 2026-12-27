import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK } from "./theme";
import { Fonts } from "../Fonts";
import { SCENES, SCENE_START, SceneMeta, TOTAL_FRAMES } from "./data";
import { Background, CaptionBar, Footnote, Header, TitleBlock } from "./Chrome";
import { easeOut, ramp } from "./ui";
import { CliCards } from "./scenes/CliCards";
import { Hook } from "./scenes/Hook";
import { Request } from "./scenes/Request";
import { SchReveal } from "./scenes/SchReveal";
import { CandidateTable } from "./scenes/CandidateTable";
import { CaseCards } from "./scenes/CaseCards";
import { WriteBack } from "./scenes/WriteBack";
import { PcbB3 } from "./scenes/PcbB3";
import { Pcb555 } from "./scenes/Pcb555";
import { Drc } from "./scenes/Drc";
import { Mfg } from "./scenes/Mfg";
import { Finale3D } from "./scenes/Finale3D";
import { Boundary } from "./scenes/Boundary";
import { Replay } from "./scenes/Replay";
import { Deliver } from "./scenes/Deliver";
import { Outro } from "./scenes/Outro";

const SCENE_COMPONENTS: Record<string, React.FC> = {
  hook: Hook,
  cli: CliCards,
  request: Request,
  sch: SchReveal,
  candidate: CandidateTable,
  cases: CaseCards,
  writeback: WriteBack,
  "pcb-b3": PcbB3,
  "pcb-555": Pcb555,
  drc: Drc,
  mfg: Mfg,
  "finale-3d": Finale3D,
  boundary: Boundary,
  replay: Replay,
  deliver: Deliver,
  outro: Outro,
};

const SceneFade: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const f = useCurrentFrame();
  const pin = easeOut(ramp(f, 0, 10));
  const pout = ramp(f, dur - 7, 7);
  return (
    <AbsoluteFill style={{ opacity: pin * (1 - pout), transform: `translateY(${(1 - pin) * 10 - pout * 6}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

const Chrome: React.FC = () => {
  const frame = useCurrentFrame();
  let scene: SceneMeta = SCENES[0];
  for (const s of SCENES) if (frame >= SCENE_START[s.id]) scene = s;
  const local = frame - SCENE_START[scene.id];
  if (!scene.chrome) return null;
  return (
    <>
      <Header step={scene.step} sinceStart={local} />
      <TitleBlock scene={scene} local={local} />
      <CaptionBar captions={scene.captions} local={local} />
      <Footnote text={scene.footnote} />
    </>
  );
};

export const FilmV2: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.bg, color: C.text, fontFamily: FONT_STACK }}>
    <Fonts />
    <Background />
    {SCENES.map((s) => {
      const Comp = SCENE_COMPONENTS[s.id];
      return (
        <Sequence key={s.id} from={SCENE_START[s.id]} durationInFrames={s.dur} name={s.id}>
          <SceneFade dur={s.dur}>
            <Comp />
          </SceneFade>
        </Sequence>
      );
    })}
    <Chrome />
    <Audio src={staticFile("audio/soundtrack-v2.wav")} />
  </AbsoluteFill>
);

export { TOTAL_FRAMES };