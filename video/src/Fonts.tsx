import { staticFile } from "remotion";

// 随工程分发的 OFL 字体；用 staticFile 拼完整 URL，避免打包器把字体当模块解析。
const woff = (name: string) => staticFile(`fonts/${name}`);

const faces = `
@font-face {
  font-family: "Noto Sans SC";
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url("${staticFile("fonts/NotoSansSC-VF.ttf")}") format("truetype");
}
@font-face {
  font-family: "Cascadia Code";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("${woff("cascadia-code-latin-400-normal.woff2")}") format("woff2");
  unicode-range: U+D, U+20-7E, U+A0-FF, U+2013, U+2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+20AC, U+2212, U+2215;
}
@font-face {
  font-family: "Cascadia Code";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("${woff("cascadia-code-symbols2-400-normal.woff2")}") format("woff2");
  unicode-range: U+2500-259F;
}
@font-face {
  font-family: "Cascadia Code";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("${woff("cascadia-code-extra-400-normal.woff2")}") format("woff2");
  unicode-range: U+2190, U+2192, U+2713, U+2767, U+221E, U+2260-2265, U+25A0-25CB;
}
`;

export const Fonts: React.FC = () => (
  <style dangerouslySetInnerHTML={{ __html: faces }} />
);
