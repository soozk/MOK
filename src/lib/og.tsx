import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** ImageResponse 기본 폰트에는 한글이 없어서, 쓰는 글자만 Google Fonts에서 받아 온다. */
async function loadKoreanFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(
        `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&text=${encodeURIComponent(text)}`,
      )
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await (await fetch(url)).arrayBuffer();
  } catch {
    return null;
  }
}

function Coin({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="13" stroke="#4F46E5" strokeWidth="4" fill="none" />
      <circle cx="16" cy="16" r="7.5" stroke="#4F46E5" strokeWidth="1.5" fill="none" />
      <path d="M12 16h8" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export async function renderOg(title: string, subtitle: string) {
  const font = await loadKoreanFont(title + subtitle + "MOK");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#EEF2FF",
          padding: 64,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Coin size={72} />
          <span style={{ fontSize: 44, fontWeight: 700, color: "#111827", letterSpacing: 2 }}>MOK</span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#ffffff",
            borderRadius: 8,
            padding: "48px 56px",
            borderTop: "4px dashed #C7D2FE",
            borderBottom: "4px dashed #C7D2FE",
          }}
        >
          <span style={{ fontSize: 64, fontWeight: 700, color: "#111827", lineHeight: 1.25 }}>{title}</span>
          <span style={{ marginTop: 20, fontSize: 34, color: "#4F46E5", fontWeight: 700 }}>{subtitle}</span>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: font ? [{ name: "Noto Sans KR", data: font, weight: 700, style: "normal" }] : undefined,
    },
  );
}
