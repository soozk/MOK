/**
 * MOK 로고. 화면(components/Logo.tsx)과 정산 이미지(lib/share-image.ts)가 이 파일의 같은 마크업을 쓴다.
 * 글자 M·K와 가운데 O를 한 가지 색으로 그린다. O는 코인이 쌓여 있는 모양이다.
 */
import { COLORS } from "@/lib/colors";

export const BRAND = COLORS.brand;

export const LOGO_VIEWBOX = { width: 82, height: 32 } as const;

/** 쌓인 코인 O (32x32 좌표계, 글자와 같은 높이 y 3~29). 코인 3개를 살짝 어긋나게 쌓았다. */
const STACK = {
  cx: 16,
  top: 3,
  bottom: 29,
  ry: 3.3, // 코인 윗면 타원의 세로 반지름
  gap: 1.4, // 코인 사이 틈
  rx: 10, // 코인의 가로 반지름
  dx: [0.9, -0.9, 0.8], // 코인마다 좌우로 어긋난 정도 (코인 개수 = 배열 길이)
  hole: { rx: 5.8, ry: 1.4 }, // 맨 위 코인 윗면의 안쪽 타원(테두리가 남도록)
} as const;

/** 쌓인 코인 O의 도형들(32x32 좌표). 맨 위 코인은 윗면 타원을 비우고, 아래 코인들은 옆면만 보인다. */
export function coinStackPaths(): { d: string; evenodd?: boolean }[] {
  const { cx, top, bottom, ry, gap, rx, dx, hole } = STACK;
  const n = dx.length;
  const period = (bottom - top - 2 * ry + gap) / n; // 코인 한 개가 차지하는 세로 간격
  const c = top + ry; // 맨 위 윗면 타원의 중심 y
  const edge = (i: number) => c + (period - gap) + i * period; // i번째 코인 옆면 아래 가장자리 y
  const f = (v: number) => +v.toFixed(2);

  const out: { d: string; evenodd?: boolean }[] = [];
  const x0 = cx + dx[0];
  out.push({
    evenodd: true,
    d:
      `M${f(x0 - rx)} ${f(c)}A${rx} ${ry} 0 0 1 ${f(x0 + rx)} ${f(c)}L${f(x0 + rx)} ${f(edge(0))}` +
      `A${rx} ${ry} 0 0 1 ${f(x0 - rx)} ${f(edge(0))}Z` +
      `M${f(x0 - hole.rx)} ${f(c)}a${hole.rx} ${hole.ry} 0 1 0 ${hole.rx * 2} 0a${hole.rx} ${hole.ry} 0 1 0 ${-hole.rx * 2} 0Z`,
  });
  for (let i = 1; i < n; i++) {
    // 코인마다 자기 위치(xi)에서 옆면이 수직이 되게 그린다. (윗면은 앞 코인에 가려져 아래 곡선만 보인다)
    const xi = cx + dx[i];
    const yt = edge(i - 1) + gap;
    out.push({
      d:
        `M${f(xi - rx)} ${f(yt)}A${rx} ${ry} 0 0 0 ${f(xi + rx)} ${f(yt)}L${f(xi + rx)} ${f(edge(i))}` +
        `A${rx} ${ry} 0 0 1 ${f(xi - rx)} ${f(edge(i))}Z`,
    });
  }
  return out;
}

/** 쌓인 코인 O 한 개의 마크업 (32x32 좌표, 위치 이동 없음). 파비콘 등에서도 쓴다. */
export function coinStackSvg(color: string): string {
  return coinStackPaths()
    .map((p) => `<path d="${p.d}" fill="${color}"${p.evenodd ? ' fill-rule="evenodd"' : ""}/>`)
    .join("");
}

/** 로고 안쪽 도형(M, 쌓인 코인 O, K). color 는 CSS 색 값(currentColor 가능). */
export function logoInnerSvg(color: string): string {
  return [
    `<path d="M2 29V3h5.2L14 15.6 20.8 3H26v26h-5V12.4l-5.3 9.7h-3.4L7 12.4V29H2z" fill="${color}"/>`,
    `<g transform="translate(27 0)">${coinStackSvg(color)}</g>`,
    `<g transform="translate(-6 0)"><path d="M66 29V3h5v10.6L80.6 3h6.2L76.6 14.1 87.4 29h-6.1l-8.1-11.4L71 20v9h-5z" fill="${color}"/></g>`,
  ].join("");
}

/** 이미지(canvas)에 그리기 위한 독립 SVG 문자열 */
export function logoSvg(color: string, height: number): string {
  const width = (height * LOGO_VIEWBOX.width) / LOGO_VIEWBOX.height;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}">${logoInnerSvg(color)}</svg>`;
}
