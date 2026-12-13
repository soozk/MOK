import { beforeEach, describe, expect, it, vi } from "vitest";
import { describeRejected } from "./format";
import { fixDrinkCategory } from "./drink-fix";
import { categoryFromWord, expandOnlyEaters } from "./sanitize-rules";

vi.mock("server-only", () => ({}));
const generateContent = vi.fn();
vi.mock("@google/genai", async (orig) => {
  const actual = await orig<typeof import("@google/genai")>();
  return { ...actual, GoogleGenAI: class { models = { generateContent }; } };
});
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GEMINI_API_KEY", "test"); // 가짜 응답만 쓴다(실제 Gemini 호출 없음)
  generateContent.mockReset();
});

const participants = [
  { id: "p0", name: "수진" },
  { id: "p1", name: "은조" },
  { id: "p2", name: "도원" },
  { id: "p3", name: "소정" },
];
const items = [
  { id: "n0", name: "삼겹살", category: "food", round: 1 },
  { id: "n1", name: "콜라", category: "drink", round: 1 },
];
const fake = (o: object) =>
  generateContent.mockResolvedValueOnce({ text: JSON.stringify({ rules: [], onlyDrinkers: [], onlyCategory: [], onlyEaters: [], rejected: [], ...o }), candidates: [{}] });

async function run(text: string, its = items) {
  const { parseRules } = await import("./ai");
  const { resolveParsedRules } = await import("./resolve-rules");
  const { rules: out } = await parseRules({ text, participants, items: its });
  return resolveParsedRules(out, participants, its);
}
const excluded = (r: { rules: { participantId: string; type: string; value: unknown }[] }, v: string) =>
  r.rules.filter((x) => x.type === "exclude_category" && x.value === v).map((x) => x.participantId).sort();

describe("재현: '은조랑 도원이만 음료 마셨어' (가짜 응답, 콜라 포함 영수증)", () => {
  it("고치기 전 경로: 음료를 메뉴 이름으로 찾으면 item_not_found('음료' 항목을 찾지 못했어요)", () => {
    const r = expandOnlyEaters([{ item: "음료", itemIds: [], eaterIds: ["p1", "p2"] }], participants.map((p) => p.id), new Set(["n0", "n1"]), items);
    expect(r.rejected).toEqual([{ reason: "item_not_found", subject: "음료" }]);
    expect(describeRejected(r.rejected[0]).reason).toBe("'음료' 항목을 영수증에서 찾지 못했어요");
  });

  it("AI가 종류로 해석(onlyCategory)하면 나머지(수진·소정)가 음료 빼고", async () => {
    fake({ onlyCategory: [{ category: "drink", personIds: ["p1", "p2"] }] });
    const r = await run("은조랑 도원이만 음료 마셨어");
    expect(excluded(r, "drink")).toEqual(["p0", "p3"]);
    expect(r.rejected).toEqual([]);
  });

  it("AI가 예전처럼 메뉴(onlyEaters, 항목 id 없음)로 보내도 앱이 종류로 돌린다", async () => {
    fake({ onlyEaters: [{ item: "음료", itemIds: [], eaterIds: ["p1", "p2"] }] });
    const r = await run("은조랑 도원이만 음료 마셨어");
    expect(excluded(r, "drink")).toEqual(["p0", "p3"]);
    expect(r.rejected).toEqual([]);
    expect(r.groups).toEqual([]);
  });

  it("'음료수'·'마실 것'도 같다", async () => {
    for (const word of ["음료수", "마실 것", "음료마셨어"]) {
      fake({ onlyEaters: [{ item: word, itemIds: [], eaterIds: ["p1"] }] });
      expect(excluded(await run(`은조만 ${word}`), "drink")).toEqual(["p0", "p2", "p3"]);
    }
  });

  it("'콜라 마셨어'는 그대로 메뉴로 처리(콜라 항목만 빼고, 종류 규칙 아님)", async () => {
    fake({ onlyEaters: [{ item: "콜라", itemIds: ["n1"], eaterIds: ["p1", "p2"] }] });
    const r = await run("은조랑 도원이만 콜라 마셨어");
    expect(excluded(r, "drink")).toEqual([]);
    expect(r.rules.filter((x) => x.type === "exclude_item").map((x) => x.participantId).sort()).toEqual(["p0", "p3"]);
  });

  it("술과 같은 방식: '은조만 술 마셨어'는 onlyDrinkers", async () => {
    fake({ onlyDrinkers: ["p1"] });
    const r = await run("은조만 술 마셨어", [...items, { id: "n2", name: "소주", category: "alcohol", round: 1 }]);
    expect(excluded(r, "alcohol")).toEqual(["p0", "p2", "p3"]);
  });
});

describe("음료 항목이 영수증에 없을 때만 '음료 항목을 찾지 못했어요'", () => {
  const noDrink = [{ id: "n0", name: "삼겹살", category: "food", round: 1 }];
  it("음료가 없으면 category_not_found(종류 이름)", async () => {
    fake({ onlyCategory: [{ category: "drink", personIds: ["p1"] }] });
    const r = await run("은조만 음료 마셨어", noDrink);
    expect(r.rules).toEqual([]);
    expect(r.rejected).toEqual([{ reason: "category_not_found", ruleType: "exclude_category", subject: "음료" }]);
    expect(describeRejected(r.rejected[0]).reason).toBe("영수증에서 음료 항목을 찾지 못했어요");
  });
  it("음료가 있는데 해석하지 못한 경우는 다른 문구(문장의 뜻을 알아듣지 못했어요)", () => {
    expect(describeRejected({ reason: "not_understood" }).reason).toContain("알아듣지 못했어요");
    expect(describeRejected({ reason: "not_understood" }).reason).not.toContain("찾지 못했어요");
  });
  it("'은조는 음료 안 마셨어'도 음료가 없으면 같은 안내", async () => {
    fake({ rules: [{ participantId: "p1", type: "exclude_category", value: "drink" }] });
    const r = await run("은조는 음료 안 마셨어", noDrink);
    expect(r.rejected[0].reason).toBe("category_not_found");
  });
});

describe("같은 구조의 다른 표현", () => {
  it("'음식만 먹었어'(음식 종류) → 나머지는 음식 빼고", async () => {
    fake({ onlyEaters: [{ item: "음식", itemIds: [], eaterIds: ["p1"] }] });
    expect(excluded(await run("은조만 음식 먹었어"), "food")).toEqual(["p0", "p2", "p3"]);
  });
  it("종류 말 판별: 메뉴 이름·디저트는 종류가 아니다", () => {
    expect(categoryFromWord("음료")).toBe("drink");
    expect(categoryFromWord("음식")).toBe("food");
    expect(categoryFromWord("술")).toBe("alcohol");
    expect(categoryFromWord("콜라")).toBeNull();
    expect(categoryFromWord("디저트")).toBeNull();
  });
  it("'디저트'는 종류가 아니라 메뉴 이름으로 찾고, 없으면 기존처럼 item_not_found", () => {
    const r = expandOnlyEaters([{ item: "디저트", itemIds: [], eaterIds: ["p1"] }], ["p0", "p1"], new Set(["n0"]), [{ id: "n0", name: "삼겹살" }]);
    expect(r.rejected).toEqual([{ reason: "item_not_found", subject: "디저트" }]);
  });
});

describe("영수증 인식: 음료를 음식으로 분류했을 때 보정", () => {
  const mk = (name: string, category: "food" | "drink" | "alcohol" | "other") => ({ name, category });
  it("콜라·사이다·커피처럼 분명한 음료만 food → drink", () => {
    const out = fixDrinkCategory([mk("콜라", "food"), mk("제로콜라 500ml", "food"), mk("사이다(캔)", "food"), mk("아메리카노", "food"), mk("삼겹살", "food")]);
    expect(out.map((i) => i.category)).toEqual(["drink", "drink", "drink", "drink", "food"]);
  });
  it("술·기타로 분류된 것은 건드리지 않는다", () => {
    expect(fixDrinkCategory([mk("콜라", "other"), mk("맥주", "alcohol")]).map((i) => i.category)).toEqual(["other", "alcohol"]);
  });
  it("이름에 음료 단어가 들어 있어도 다른 음식이면 그대로(콜라겐 족발)", () => {
    expect(fixDrinkCategory([mk("콜라겐 족발", "food")])[0].category).toBe("food");
  });
});
