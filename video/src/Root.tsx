import { Composition } from "remotion";
import { Film } from "./Film";
import { FilmV2 } from "./v2/FilmV2";
import { TOTAL_FRAMES as TOTAL_V2 } from "./v2/data";
import { FilmV3 } from "./v3/FilmV3";
import { TOTAL_FRAMES as TOTAL_V3 } from "./v3/data";
import { FilmV4 } from "./v4/FilmV4";
import { TOTAL_FRAMES as TOTAL_V4 } from "./v4/data";
import { CoverV4 } from "./v4/Cover";
import film from "./data/film.json";
import { FPS, WIDTH, HEIGHT } from "./theme";

export const Root: React.FC = () => {
  const total = film.tracks.reduce((acc, t) => Math.max(acc, t.start + t.duration), 0);
  return (
    <>
      <Composition
        id="WishlistVideo"
        component={Film}
        durationInFrames={total}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ film }}
      />
      <Composition
        id="WishlistVideoV2"
        component={FilmV2}
        durationInFrames={TOTAL_V2}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
      <Composition
        id="WishlistVideoV3"
        component={FilmV3}
        durationInFrames={TOTAL_V3}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
      <Composition
        id="WishlistVideoV4"
        component={FilmV4}
        durationInFrames={TOTAL_V4}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
      <Composition
        id="WishlistCoverV4"
        component={CoverV4}
        durationInFrames={1}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
    </>
  );
};