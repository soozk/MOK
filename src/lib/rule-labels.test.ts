import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeRule } from "./format";
import type { Item, Rule } from "./types";

const item = (id: string, name: string): Item => ({ id, name, quantity: 1, unitPrice: 1000, totalPrice: 1000, category: "food", round: 1 });
const items = [item("a", "삼겹살")];
const rule = (r: Omit<Rule, "participantId">) => ({ participantId: "p", ...r }) as Rule;
const src = (f: string) => readFileSync(path.join(process.cwd(), f), "utf8");

describe("조건 표시 문구: 앱 칩·공유 링크 화면·정산 이미지가 같은 말을 쓴다", () => {
  it("조건 문구", () => {
    expect(describeRule(rule({ type: "exclude_category", value: "alcohol" }), items)).toBe("술 안 마심");
    expect(describeRule(rule({ type: "only_round", value: 1 }), items)).toBe("1차만");
    expect(describeRule(rule({ type: "only_round", value: 2 }), items)).toBe("2차만");
    expect(describeRule(rule({ type: "exempt", value: true }), items)).toBe("빼고 나누기");
    expect(describeRule(rule({ type: "exclude_item", value: "a" }), items)).toBe("삼겹살 안 먹음");
  });

  it("앱의 조건 칩 글자가 이 문구와 같다 (참석자 화면)", () => {
    const page = src("src/app/new/people/page.tsx");
    for (const label of ["술 안 마심", "1차만", "2차만", "빼고 나누기"]) expect(page).toMatch(new RegExp(`>\\s*${label}\\s*<`));
  });

  it("정산 이미지는 같은 함수(describeRule)로 조건 태그를 만든다 (술 제외 같은 다른 문구 금지)", () => {
    const img = src("src/lib/share-image.ts");
    expect(img).toContain("describeRule(r, items)");
    expect(img).not.toMatch(/술 제외|ruleLabel/);
  });
});
