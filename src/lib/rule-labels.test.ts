import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeRule, describeRulesForImage } from "./format";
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
    expect(img).toContain("describeRulesForImage(");
    expect(img).not.toMatch(/술 제외|ruleLabel/);
  });

  const named = ["삼겹살", "목살", "냉면", "된장찌개", "소주"].map((n, i) => item(`i${i}`, n));
  const ex = (...ids: string[]) => ids.map((id) => rule({ type: "exclude_item", value: id }));

  describe("정산 이미지 조건 줄: 안 먹은 메뉴는 메뉴마다 한 줄, 최대 3줄, 넘으면 마지막 줄이 '외 N개'", () => {
    it("3개까지는 한 줄씩 그대로", () => {
      expect(describeRulesForImage(ex("i0", "i1", "i2"), named)).toEqual(["삼겹살 안 먹음", "목살 안 먹음", "냉면 안 먹음"]);
    });
    it("4개 이상이면 앞 2개 + 마지막 줄 '외 N개 안 먹음' (총 3줄)", () => {
      expect(describeRulesForImage(ex("i0", "i1", "i2", "i3"), named)).toEqual(["삼겹살 안 먹음", "목살 안 먹음", "외 2개 안 먹음"]);
      expect(describeRulesForImage(ex("i0", "i1", "i2", "i3", "i4"), named)).toEqual(["삼겹살 안 먹음", "목살 안 먹음", "외 3개 안 먹음"]);
    });
    it("다른 조건은 앱 문구 그대로, 안 먹은 메뉴 줄은 처음 나온 자리에 모아서", () => {
      const rules = [rule({ type: "exclude_category", value: "alcohol" }), ...ex("i0", "i1", "i2", "i3"), rule({ type: "only_round", value: 2 })];
      expect(describeRulesForImage(rules, named)).toEqual(["술 안 마심", "삼겹살 안 먹음", "목살 안 먹음", "외 2개 안 먹음", "2차만"]);
    });
    it("메뉴 이름 뒤 규격 표기는 그대로(줄이 넘치면 그림에서 같은 들여쓰기로 줄바꿈)", () => {
      const withSpec = ["삼겹살 (200g)", "목살 (200g)"].map((n, i) => item(`i${i}`, n));
      expect(describeRulesForImage(ex("i0", "i1"), withSpec)).toEqual(["삼겹살 (200g) 안 먹음", "목살 (200g) 안 먹음"]);
    });
  });

  it("정산 이미지는 조건을 칩 배경 없이 이름 아래 한 줄씩 그린다(회색 글자, 칩 그리기 코드 없음)", () => {
    const img = src("src/lib/share-image.ts");
    expect(img).toContain("CONDITION_PX");
    expect(img).toContain("personGap");
    expect(img).not.toMatch(/kind: "tag"|chipBg|chipH/);
  });
});
