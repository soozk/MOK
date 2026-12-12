import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** 새 화면이 지켜야 할 디자인 규칙(DESIGN.md)을 소스에서 확인한다. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const SRC = path.join(process.cwd(), "src");
const code = files(SRC).filter((f) => /\.(tsx|ts|css)$/.test(f) && !/\.test\./.test(f));
const read = (f: string) => readFileSync(f, "utf8");
/** 주석은 빼고 코드만 본다 */
const codeOnly = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const rel = (f: string) => path.relative(process.cwd(), f);

describe("디자인 규칙", () => {
  it("라운드는 chip 10 / control 12 / surface 16 (+ 세그먼트 안쪽 inset) 만 쓴다: pill·기본 rounded-* 금지", () => {
    const bad: string[] = [];
    for (const f of code.filter((f) => f.endsWith(".tsx") || f.endsWith("design.ts"))) {
      for (const m of codeOnly(f).matchAll(/(?<![\w-])rounded(?:-[a-z0-9\[\]]+)*/g)) {
        if (!/^rounded(-[trbl]{1,2})?-(chip|control|surface|inset|none)$/.test(m[0])) bad.push(`${rel(f)}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("색을 하드코딩하지 않는다: hex·rgb 는 globals.css 와 lib/colors.ts 에만, Tailwind 기본 색 이름도 금지", () => {
    const bad: string[] = [];
    const allowed = new Set(["src/app/globals.css", "src/lib/colors.ts"]);
    for (const f of code) {
      if (allowed.has(rel(f))) continue;
      const text = codeOnly(f);
      for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b(?![^"'`]*[\w-]+\()|\brgba?\(/g)) bad.push(`${rel(f)}: ${m[0]}`);
      for (const m of text.matchAll(/\b(?:text|bg|border|ring|fill|stroke|from|to|via|divide|outline|decoration)-(?:gray|slate|zinc|neutral|red|pink|rose|indigo|blue|violet|purple|green|black|white)(?:-\d+)?\b/g))
        bad.push(`${rel(f)}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it("글자 굵기 800 이상은 쓰지 않는다 (font-extrabold·black)", () => {
    const bad = code.filter((f) => /font-(extrabold|black)/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("아이콘은 Lucide 하나: components/icons.tsx 밖에서 <svg>를 직접 그리지 않는다", () => {
    const allowed = new Set(["src/components/icons.tsx", "src/components/Logo.tsx", "src/app/opengraph-image.tsx", "src/lib/logo.ts"]);
    const bad = code.filter((f) => !allowed.has(rel(f)) && /<svg\b/.test(read(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("로딩 스피너는 SpinnerIcon 하나: components/icons.tsx 밖에서 animate-spin을 직접 쓰지 않는다", () => {
    const allowed = new Set(["src/components/icons.tsx", "src/components/ui/sonner.tsx"]); // sonner.tsx는 shadcn이 만든 알림 래퍼
    const bad = code.filter((f) => !allowed.has(rel(f)) && /animate-spin/.test(codeOnly(f))).map(rel);
    expect(bad).toEqual([]);
  });

  it("버튼은 정해진 다섯 가지만: 밑줄 글자 금지, 연한 배경만 있는 버튼(secondary) 금지", () => {
    const bad: string[] = [];
    for (const f of code.filter((f) => f.endsWith(".tsx"))) {
      const text = codeOnly(f);
      for (const m of text.matchAll(/\bunderline\b|variant="secondary"/g)) bad.push(`${rel(f)}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });
});
