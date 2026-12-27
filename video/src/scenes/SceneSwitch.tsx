import React from "react";
import { BoardImage } from "./BoardImage";
import { CaseCards } from "./CaseCards";
import { CandidateTable } from "./CandidateTable";
import { LandCard } from "./LandCard";
import { PcbDual } from "./PcbDual";
import { DrcPanel } from "./DrcPanel";
import { MfgCards } from "./MfgCards";
import { BoardDetail } from "./BoardDetail";
import { Boundary } from "./Boundary";
import { DeliverTree } from "./DeliverTree";
import { Outro } from "./Outro";
import { DocPage } from "./DocPage";
import { colors } from "../theme";
import filmData from "../data/film.json";

type Track = (typeof filmData.tracks)[number];

export const SceneSwitch: React.FC<{ track: Track; local: number }> = ({ track, local }) => {
  switch (track.id) {
    case "hook":
      return <BoardImage file={local < 80 ? "555-after-power.png" : "b3-routed-crop.png"} local={local} />;
    case "make-read":
      return <CandidateTable local={local} />;
    case "verify-netlist":
      return <CaseCards items={filmData.facts.cases.items} local={local} />;
    case "apply-land":
      return <LandCard local={local} />;
    case "make-pcb":
      return <PcbDual local={local} />;
    case "verify-drc":
      return <DrcPanel local={local} />;
    case "mfg-files":
      return <MfgCards local={local} />;
    case "board555-detail":
      return <BoardDetail local={local} />;
    case "boundary":
      return <Boundary local={local} />;
    case "deliver":
      return <DeliverTree local={local} />;
    case "outro":
      return <Outro local={local} />;
    case "doc-page":
      return <DocPage local={local} />;
    case "env-bridge":
    case "request":
    case "replay":
      return <Placeholder label="命令与回包见左侧终端">{track.title}</Placeholder>;
    default:
      return <Placeholder label={track.title}>{track.title}</Placeholder>;
  }
};

const Placeholder: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div
    style={{
      flex: 1,
      borderRadius: 12,
      border: `1px dashed ${colors.line}`,
      backgroundColor: colors.panel,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      fontSize: 30,
      color: colors.text,
    }}
  >
    <div>{children}</div>
    <div style={{ fontSize: 18, color: colors.dim }}>{label}</div>
  </div>
);
