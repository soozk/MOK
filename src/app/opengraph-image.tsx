import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/logo";
import { PREVIEW_CARD } from "@/lib/preview";

/**
 * 첫 화면 미리보기 이미지(카카오톡·메신저 링크 미리보기). 코드로 직접 그린다.
 * - 문구·예시 카드는 lib/preview.ts, 색·글꼴·카드 모양은 서비스 화면(globals.css)과 같은 값을 쓴다.
 * - 고치려면 이 파일이나 lib/preview.ts의 글자만 바꾸면 된다. 빌드할 때 PNG로 만들어진다.
 * - 정산 공유 링크(/s/[id])는 별도의 편지봉투 이미지(public/og-share.png)를 쓴다.
 * - 확인: 개발 서버에서 http://localhost:3000/opengraph-image 를 열면 된다.
 */
export const alt = "MOK(몫) · 영수증을 찍으면 각자 몫만 알려드릴게요";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 서비스 색 (globals.css 의 토큰과 같은 값)
const COLOR = {
  bg: "#EEF2FF", // brand-soft (indigo-50)
  brand: "#4F46E5", // brand (indigo-600)
  ink: "#111827", // gray-900
  body: "#374151", // gray-700
  label: "#6B7280", // gray-500
  line: "#E5E7EB", // gray-200
  card: "#FFFFFF", // 카드 바탕 (화면은 gray-50이지만 연보라 배경 위에서 윤곽이 보이도록 흰색)
  tag: "#F3F4F6", // gray-100
};

/** 화면의 첫 화면 카드를 이 배율로 키워 그린다 */
const S = 1.8;
const TOOTH = 8 * S; // 가장자리 톱니 한 칸 너비 (화면의 --receipt-tooth 8px)
const CARD_W = Math.round(TOOTH * 29);

const dataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** 영수증 카드 위·아래 톱니 가장자리 (화면의 .receipt 와 같은 90도 톱니) */
function edgeSvg(position: "top" | "bottom") {
  const h = TOOTH / 2;
  const n = Math.round(CARD_W / TOOTH);
  let d = position === "top" ? `M0 ${h}` : "M0 0";
  for (let i = 0; i < n; i++) {
    const x = i * TOOTH;
    d += position === "top" ? `L${x + TOOTH / 2} 0L${x + TOOTH} ${h}` : `L${x + TOOTH / 2} ${h}L${x + TOOTH} 0`;
  }
  d += "Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${h}" viewBox="0 0 ${CARD_W} ${h}"><path d="${d}" fill="${COLOR.card}"/></svg>`;
}

/** 카드 안 점선 구분선 (화면의 .dashed) */
function dashedSvg(width: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="3" viewBox="0 0 ${width} 3"><line x1="0" y1="1.5" x2="${width}" y2="1.5" stroke="${COLOR.line}" stroke-width="3" stroke-dasharray="9 6"/></svg>`;
}

/** 글꼴 파일(src/assets/fonts)을 읽는다. 캐시해 두면 이미지가 빌드할 때 한 번만 만들어져 정적 파일로 제공된다. */
async function loadFonts() {
  "use cache";
  cacheLife("max");
  const dir = path.join(process.cwd(), "src/assets/fonts");
  const files = ["Pretendard-Regular.otf", "Pretendard-Bold.otf", "Pretendard-ExtraBold.otf"];
  // 캐시 값은 문자열로 저장한다
  return Promise.all(files.map(async (f) => (await readFile(path.join(dir, f))).toString("base64")));
}

export default async function Image() {
  const [regular, bold, extraBold] = (await loadFonts()).map((b64) => Buffer.from(b64, "base64"));

  const padX = 20 * S;
  const innerW = CARD_W - padX * 2;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: COLOR.bg,
          padding: "0 90px",
          fontFamily: "Pretendard",
          position: "relative",
        }}
      >
        {/* 로고 */}
        <img
          src={dataUri(logoSvg(COLOR.brand, 56))}
          width={Math.round((56 * 82) / 32)}
          height={56}
          alt=""
          style={{ position: "absolute", left: 90, top: 48 }}
        />

        {/* 왼쪽: 첫 화면 문구 */}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 70 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 66,
              lineHeight: 1.3,
              fontWeight: 800,
              letterSpacing: "-0.02em",
              color: COLOR.ink,
            }}
          >
            <div>영수증을 찍으면</div>
            <div style={{ display: "flex" }}>
              <span style={{ color: COLOR.brand }}>각자 몫</span>
              <span>만</span>
            </div>
            <div>알려드릴게요</div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 28,
              fontSize: 26,
              lineHeight: 1.6,
              fontWeight: 400,
              color: COLOR.body,
            }}
          >
            <div>술 안 마신 사람, 2차만 온 사람까지.</div>
            <div>AI가 항목을 읽고 정산 내역까지 보여드려요</div>
          </div>
        </div>

        {/* 오른쪽: 예시 정산 카드 */}
        <div style={{ display: "flex", flexDirection: "column", width: CARD_W, marginTop: 30 }}>
          <img src={dataUri(edgeSvg("top"))} width={CARD_W} height={TOOTH / 2} alt="" />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: COLOR.card,
              padding: `${12 * S}px ${padX}px`,
            }}
          >
            <div style={{ fontSize: 13 * S, fontWeight: 400, color: COLOR.label }}>{PREVIEW_CARD.title}</div>
            <img src={dataUri(dashedSvg(innerW))} width={innerW} height={3} alt="" style={{ margin: `${12 * S}px 0` }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 12 * S }}>
              {PREVIEW_CARD.rows.map((r) => (
                <div key={r.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <span style={{ fontSize: 15 * S, color: COLOR.ink }}>{r.name}</span>
                    {r.note ? (
                      <span
                        style={{
                          marginLeft: 8 * S,
                          padding: `${0.5 * 4 * S}px ${1.5 * 4 * S}px`,
                          borderRadius: 6 * S,
                          background: COLOR.tag,
                          fontSize: 12 * S,
                          color: COLOR.label,
                        }}
                      >
                        {r.note}
                      </span>
                    ) : null}
                  </div>
                  <span style={{ fontSize: 17 * S, fontWeight: 700, letterSpacing: "-0.02em", color: COLOR.ink }}>
                    {r.amount}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <img src={dataUri(edgeSvg("bottom"))} width={CARD_W} height={TOOTH / 2} alt="" />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: regular, weight: 400, style: "normal" },
        { name: "Pretendard", data: bold, weight: 700, style: "normal" },
        { name: "Pretendard", data: extraBold, weight: 800, style: "normal" },
      ],
    },
  );
}
