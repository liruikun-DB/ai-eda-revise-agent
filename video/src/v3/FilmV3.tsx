import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK } from "./theme";
import { Fonts } from "../Fonts";
import { SCENES, SCENE_START, SceneMeta, TOTAL_FRAMES } from "./data";
import { Background, CaptionBar, Footnote, Header, TitleBlock } from "./Chrome";
import { easeOut, ramp } from "./ui";
import { Hook, Install, Handoff, CliCards, Request } from "./scenes/ScenesA";
import { Netlist, Place, Route, PourFix, Boundary } from "./scenes/ScenesB";
import { Replay, Deliver, Outro } from "./scenes/ScenesC";
import { SchReveal } from "./scenes/SchReveal";
import { Drc } from "./scenes/Drc";
import { Mfg } from "./scenes/Mfg";
import { Finale3D } from "./scenes/Finale3D";

const SCENE_COMPONENTS: Record<string, React.FC> = {
  hook: Hook,
  install: Install,
  handoff: Handoff,
  cli: CliCards,
  request: Request,
  sch: SchReveal,
  netlist: Netlist,
  place: Place,
  route: Route,
  pourfix: PourFix,
  audit: Drc,
  mfg: Mfg,
  finale: Finale3D,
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

export const FilmV3: React.FC = () => (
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
    <Audio src={staticFile("audio/soundtrack-v3.wav")} />
  </AbsoluteFill>
);

export { TOTAL_FRAMES };