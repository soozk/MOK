import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COLORS } from "./colors";

const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");

/** globals.css 의 @theme 변수 값 */
function token(name: string): string {
  const m = css.match(new RegExp(`--color-${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`--color-${name} 없음`);
  return m[1].trim();
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
function lum([r, g, b]: [number, number, number]) {
  const c = [r, g, b].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string) {
  const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** rgb(r g b / a) 를 흰 배경 위 hex 로 환산 */
function overWhite(v: string): string {
  const m = v.match(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/);
  if (!m) throw new Error(v);
  const a = Number(m[4]);
  return (
    "#" +
    [m[1], m[2], m[3]]
      .map((c) => Math.round(Number(c) * a + 255 * (1 - a)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

describe("색 토큰", () => {
  it("lib/colors.ts 가 globals.css 의 변수와 같다 (서버 이미지와 화면이 같은 색)", () => {
    expect(token("brand").toUpperCase()).toBe(COLORS.brand);
    expect(token("brand-strong").toUpperCase()).toBe(COLORS.brandStrong);
    expect(token("brand-soft").toUpperCase()).toBe(COLORS.brandSoft);
    expect(token("error").toUpperCase()).toBe(COLORS.error);
    expect(token("error-text").toUpperCase()).toBe(COLORS.errorText);
    expect(token("caution").toUpperCase()).toBe(COLORS.caution);
    expect(token("caution-text").toUpperCase()).toBe(COLORS.cautionText);
    expect(token("paper").toUpperCase()).toBe(COLORS.paper);
    expect(token("surface").toUpperCase()).toBe(COLORS.surface);
    // 투명도 토큰은 흰 배경 위 환산값이 같아야 한다
    expect(overWhite(token("ink"))).toBe(COLORS.ink);
    expect(overWhite(token("label"))).toBe(COLORS.label);
    expect(overWhite(token("hint"))).toBe(COLORS.hint);
    expect(overWhite(token("line"))).toBe(COLORS.line);
    expect(overWhite(token("line-soft"))).toBe(COLORS.lineSoft);
  });

  it("메인 색은 흰 배경·연한 배경 위에서 4.5:1 이상이다", () => {
    expect(contrast(COLORS.brand, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.brand, COLORS.brandSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.brandStrong, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });

  it("글자 기본·보조와 에러 글자는 흰 배경 위에서 4.5:1 이상이다", () => {
    expect(contrast(COLORS.ink, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.label, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.label, COLORS.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.errorText, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    // 에러 안내 상자 배경(에러색 6%) 위
    expect(contrast(COLORS.errorText, "#FFF5F5")).toBeGreaterThanOrEqual(4.5);
  });

  it("주의 글자색은 흰 배경과 주의 안내 상자 배경(주의색 8%) 위에서 4.5:1 이상이다. 주의색 자체(#FF9200)는 글자로 쓰지 않는다", () => {
    expect(contrast(COLORS.cautionText, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.cautionText, "#FFF6EB")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS.caution, "#FFFFFF")).toBeLessThan(3); // 그래서 글자는 caution-text
  });
});
