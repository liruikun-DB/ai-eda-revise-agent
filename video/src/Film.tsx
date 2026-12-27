import React from "react";
import { useCurrentFrame, interpolate, AbsoluteFill, Audio, staticFile } from "remotion";
import filmData from "./data/film.json";
import { colors, FONT_STACK } from "./theme";
import { Fonts } from "./Fonts";
import { SceneSwitch } from "./scenes/SceneSwitch";

type Track = (typeof filmData.tracks)[number];

const findTrack = (tracks: Track[], frame: number): Track | undefined =>
  tracks.find((t) => frame >= t.start && frame < t.start + t.duration);

export const Film: React.FC<{ film?: typeof filmData }> = ({ film = filmData }) => {
  const frame = useCurrentFrame();
  const track = findTrack(film.tracks, frame) ?? film.tracks[0];
  const local = frame - track.start;
  const fadeIn = interpolate(local, [0, 12], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        fontFamily: FONT_STACK,
        display: "flex",
        flexDirection: "column",
        opacity: fadeIn,
      }}
    >
      <Fonts />
      <Audio src={staticFile("audio/soundtrack.wav")} />
      <Stepper tracks={film.tracks} activeId={track.id} />
      <ApiBar api={track.api} title={track.title} />
      <div style={{ flex: 1, display: "flex", padding: "24px 40px", gap: 24 }}>
        {(track.command || track.lines?.length) && <TerminalPane track={track} local={local} />}
        <ScenePane track={track} local={local} />
      </div>
      <CaptionBar caption={track.caption} />
    </AbsoluteFill>
  );
};

const Stepper: React.FC<{ tracks: Track[]; activeId: string }> = ({ tracks, activeId }) => (
  <div style={{ display: "flex", gap: 6, padding: "14px 40px 0" }}>
    {tracks.map((t) => (
      <div
        key={t.id}
        style={{
          flex: 1,
          height: 6,
          borderRadius: 3,
          backgroundColor: t.id === activeId ? colors.brand : colors.line,
        }}
      />
    ))}
  </div>
);

const ApiBar: React.FC<{ api: string; title: string }> = ({ api, title }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      padding: "14px 40px",
      color: colors.dim,
      fontSize: 20,
    }}
  >
    <span style={{ color: colors.ai, fontFamily: "Cascadia Code" }}>{api || " "}</span>
    <span>{title}</span>
  </div>
);

const TerminalPane: React.FC<{ track: Track; local: number }> = ({ track, local }) => {
  const lines = track.lines ?? [];
  return (
    <div
      style={{
        width: 460,
        borderRadius: 12,
        border: `1px solid ${colors.line}`,
        backgroundColor: colors.panel,
        padding: 18,
        fontFamily: "Cascadia Code",
        fontSize: 18,
        color: colors.dim,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ color: colors.ai }}>❯ {track.command ?? track.api ?? "lceda-pro"}</div>
      {lines.map((line, i) => {
        if (local < i * 8) return null;
        const m = line.match(/^([^:]+):\s*(.*)$/);
        const key = m ? m[1].trim() : line;
        const val = m ? m[2].trim() : "";
        const valColor = val === "true" ? colors.green : val === "false" ? colors.red : colors.dim;
        return (
          <div key={i} style={{ display: "flex", gap: 14 }}>
            <span>{key}</span>
            <span style={{ color: valColor }}>{val}</span>
          </div>
        );
      })}
      <div style={{ color: colors.dim }}>▌</div>
    </div>
  );
};

const ScenePane: React.FC<{ track: Track; local: number }> = ({ track, local }) => (
  <div style={{ flex: 1, display: "flex", minWidth: 0 }}>
    <SceneSwitch track={track} local={local} />
  </div>
);

const CaptionBar: React.FC<{ caption: { main: string; sub: string } }> = ({ caption }) => (
  <div style={{ padding: "20px 40px 34px", textAlign: "center" }}>
    <div style={{ fontSize: 36, fontWeight: 600, marginBottom: 8 }}>{caption.main}</div>
    <div style={{ fontSize: 20, color: colors.dim }}>{caption.sub}</div>
  </div>
);
