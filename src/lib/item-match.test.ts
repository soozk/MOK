import { describe, expect, it } from "vitest";
import { describeRejected } from "./format";
import { matchItems, matchItemsByName } from "./item-match";
import { expandOnlyEaters } from "./sanitize-rules";

// 실제 피자집 영수증: 옵션 줄이 메뉴에 붙은 모양(옵션 줄 병합 후)과 붙기 전 모양
const merged = [
  { id: "m1", name: "하프앤하프R (사나운버섯피자·더블치즈베이컨)" },
  { id: "m2", name: "콜라" },
];
const unmerged = [
  { id: "a", name: "하프앤하프R" },
  { id: "b", name: "()R사이즈 레터링불가" },
  { id: "c", name: "(선택)사나운버섯피자" },
  { id: "d", name: "(선택)더블치즈베이컨" },
];

describe("matchItemsByName: 이름 일부만 맞아도 찾는다", () => {
  it("메뉴 이름 일부 / 옵션 이름 일부 / 띄어쓰기 없는 문장", () => {
    expect(matchItemsByName("피자", merged)).toEqual(["m1"]);
    expect(matchItemsByName("더블치즈", merged)).toEqual(["m1"]);
    expect(matchItemsByName("하프앤하프", merged)).toEqual(["m1"]);
    expect(matchItemsByName("피자먹었어", merged)).toEqual(["m1"]); // 서술어가 붙어 와도
    expect(matchItemsByName("하프 앤 하프 R", merged)).toEqual(["m1"]); // 띄어쓰기 달라도
    expect(matchItemsByName("콜라 마셨어", merged)).toEqual(["m2"]);
  });
  it("항목 이름이 말한 이름보다 짧아도(말이 더 길 때) 찾는다", () => {
    expect(matchItemsByName("하프앤하프R피자", [{ id: "a", name: "하프앤하프R" }])).toEqual(["a"]);
  });
  it("한 글자·없는 메뉴는 찾지 않는다", () => {
    expect(matchItemsByName("피", merged)).toEqual([]);
    expect(matchItemsByName("라면", merged)).toEqual([]);
  });
  it("옵션 줄이 따로 있으면 옵션 줄에만 맞는다(옵션 병합이 필요한 이유)", () => {
    expect(matchItemsByName("피자", unmerged)).toEqual(["c"]);
  });
});

describe("expandOnlyEaters: AI가 항목 id를 못 골라도 이름으로 찾는다", () => {
  const people = ["gu", "seon", "seo"]; // 구름(총무)·선유·서정
  const ids = new Set(merged.map((i) => i.id));

  it("'선유랑 서정만 피자 먹었어'(itemIds 비어 있음) → 구름만 하프앤하프에서 빠진다", () => {
    const r = expandOnlyEaters([{ item: "피자", itemIds: [], eaterIds: ["seon", "seo"] }], people, ids, merged);
    expect(r.rejected).toEqual([]);
    expect(r.raw).toEqual([{ participantId: "gu", type: "exclude_item", value: "m1" }]);
  });
  it("'선유랑 서정만 피자먹었어'(띄어쓰기 없음, item에 서술어가 섞여 와도)", () => {
    const r = expandOnlyEaters([{ item: "피자먹었어", itemIds: [], eaterIds: ["seon", "seo"] }], people, ids, merged);
    expect(r.raw).toEqual([{ participantId: "gu", type: "exclude_item", value: "m1" }]);
  });
  it("AI가 없는 id를 줘도 이름으로 찾는다", () => {
    const r = expandOnlyEaters([{ item: "피자", itemIds: ["zzz"], eaterIds: ["seon", "seo"] }], people, ids, merged);
    expect(r.raw).toHaveLength(1);
  });
  it("AI가 준 유효한 id는 이름보다 우선한다", () => {
    const r = expandOnlyEaters([{ item: "피자", itemIds: ["m2"], eaterIds: ["seon"] }], people, ids, merged);
    expect(r.raw.every((x) => x.value === "m2")).toBe(true);
  });
  it("이름으로도 못 찾으면 item_not_found", () => {
    const r = expandOnlyEaters([{ item: "라면", itemIds: [], eaterIds: ["seon"] }], people, ids, merged);
    expect(r.rejected).toEqual([{ reason: "item_not_found", subject: "라면" }]);
  });
});

// 같은 영수증(펩시): 실제 Gemini 없이 항목 이름만으로 확인
const pepsi = [
  { id: "coke", name: "코카제로" },
  { id: "pepsi", name: "펩시제로(라임)" },
  { id: "pizza", name: "하프앤하프R (사나운버섯피자·더블치즈베이컨)" },
  { id: "pasta", name: "바질 밤 쉬림프 파스타" },
];

describe("matchItems: 코카제로·펩시제로(라임) 영수증", () => {
  const table: [string, string[], string[]][] = [
    // [말한 것, 찾은 항목 id, 되묻기 후보]
    ["펩시", ["pepsi"], []],
    ["펩시 마셨어", ["pepsi"], []],
    ["코카제로", ["coke"], []],
    ["라임", ["pepsi"], []], // 괄호 안 단어
    ["제로", ["coke", "pepsi"], ["코카제로", "펩시제로"]], // 둘 다 걸림 → 되묻기
    ["콜라", ["coke", "pepsi"], ["코카제로", "펩시제로"]], // 콜라가 둘 다 가리킬 수 있음 → 되묻기
    ["펩시콜라", ["pepsi"], []], // 영수증 이름보다 길게 말해도 상표로 하나로 좁혀지면
    ["파스타", ["pasta"], []],
    ["피자", ["pizza"], []],
    ["음료", [], []], // 종류 말: 이름으로 찾지 않는다(종류 규칙으로 간다)
  ];
  it.each(table)("%s", (spoken, ids, ambiguous) => {
    const m = matchItems(spoken, pepsi);
    expect(m.ids.sort()).toEqual([...ids].sort());
    expect(m.ambiguous).toEqual(ambiguous);
  });
  it("콜라가 하나로 좁혀지면(펩시만 있는 영수증) 연결한다", () => {
    expect(matchItems("콜라", [pepsi[1], pepsi[2]])).toEqual({ ids: ["pepsi"], ambiguous: [] });
  });
  it("차수만 다른 같은 이름은 한 메뉴로 본다(되묻지 않는다)", () => {
    const m = matchItems("펩시", [{ id: "a", name: "펩시제로(라임)" }, { id: "b", name: "펩시제로(라임)" }]);
    expect(m.ids).toEqual(["a", "b"]);
    expect(m.ambiguous).toEqual([]);
  });
});

describe("expandOnlyEaters: 되묻기", () => {
  const people = ["a", "b", "c"];
  const ids = new Set(pepsi.map((i) => i.id));
  it("'펩시'는 펩시제로에서만 뺀다", () => {
    const r = expandOnlyEaters([{ item: "펩시", itemIds: [], eaterIds: ["b"] }], people, ids, pepsi);
    expect(r.rejected).toEqual([]);
    expect(r.raw).toEqual([
      { participantId: "a", type: "exclude_item", value: "pepsi" },
      { participantId: "c", type: "exclude_item", value: "pepsi" },
    ]);
  });
  it("'제로'는 임의로 고르지 않고 item_ambiguous로 되묻는다", () => {
    const r = expandOnlyEaters([{ item: "제로", itemIds: [], eaterIds: ["b"] }], people, ids, pepsi);
    expect(r.raw).toEqual([]);
    expect(r.rejected).toEqual([{ reason: "item_ambiguous", subject: "제로", candidates: ["코카제로", "펩시제로"] }]);
    expect(describeRejected(r.rejected[0])).toEqual({
      reason: "'제로'은(는) 코카제로·펩시제로 중 어느 것인지 알 수 없어요",
      alternative: "메뉴 이름을 조금 더 구체적으로 써 주세요",
    });
  });
  it("AI가 준 유효한 id는 되묻지 않고 그대로 쓴다", () => {
    const r = expandOnlyEaters([{ item: "제로", itemIds: ["coke"], eaterIds: ["b"] }], people, ids, pepsi);
    expect(r.rejected).toEqual([]);
  });
});
