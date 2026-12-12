import { describe, expect, it } from "vitest";
import { matchItemsByName } from "./item-match";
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
