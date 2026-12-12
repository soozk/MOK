import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { isOptionLine, mergeOptionLines } from "./receipt-options";
import { matchItemsByName } from "./item-match";
import { expandOnlyEaters, sanitizeRules } from "./sanitize-rules";
import { zeroAmountOnly } from "./zero-amount";
import type { Item } from "./types";

const L = (name: string, totalPrice: number, quantity = 1) => ({
  name,
  quantity,
  unitPrice: Math.round(totalPrice / quantity),
  totalPrice,
  category: "food" as const,
});

describe("mergeOptionLines: 옵션 줄을 위 메뉴에 붙인다", () => {
  it("옵션 0원: 피자집 영수증", () => {
    const r = mergeOptionLines([
      L("하프앤하프R", 24000),
      L("()R사이즈 레터링불가", 0),
      L("(선택)사나운버섯피자", 0),
      L("(선택)더블치즈베이컨", 0),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe("하프앤하프R (사나운버섯피자·더블치즈베이컨)");
    expect(r[0].totalPrice).toBe(24000);
  });

  it("옵션 유료: 이름에 안 보이는 줄의 금액도 위 메뉴에 더한다", () => {
    const r = mergeOptionLines([L("아메리카노", 4500), L("+샷 추가", 500), L("(선택)바닐라시럽", 300), L("[옵션]얼음 적게", 0)]);
    expect(r).toHaveLength(1);
    expect(r[0].totalPrice).toBe(5300);
    expect(r[0].name).toBe("아메리카노 (바닐라시럽·얼음 적게)"); // "+샷 추가"는 이름에 안 넣지만 금액은 더함
  });

  it("수량 2 이상 + 옵션: 합계는 줄 합계 기준, 단가는 반올림(표시·수정용)", () => {
    const r = mergeOptionLines([L("라떼", 10000, 2), L("(선택)샷 추가", 500)]);
    expect(r[0].totalPrice).toBe(10500);
    expect(r[0].quantity).toBe(2);
    expect(r[0].unitPrice).toBe(5250);
    // 원 단위로 안 떨어지는 경우에도 계산은 totalPrice만 쓴다
    const odd = mergeOptionLines([L("라떼", 10000, 2), L("(선택)샷 추가", 501)]);
    expect(odd[0].totalPrice).toBe(10501);
    expect(odd[0].unitPrice * odd[0].quantity).not.toBe(odd[0].totalPrice);
    const items: Item[] = odd.map((o, i) => ({ ...o, id: `i${i}`, round: 1 }));
    const res = calculate(items, [{ id: "a", name: "가" }, { id: "b", name: "나" }], []);
    expect(res.total).toBe(10501);
    expect(res.balanced).toBe(true);
    expect(res.people.reduce((s, p) => s + p.amount, 0)).toBe(10501);
  });

  it("접두 기호: 한글 자모 ㄴ·[선택]·[옵션]·└ 등. '-'와 기호 없는 서비스 메뉴는 합치지 않는다", () => {
    for (const n of ["(선택)a", "[선택]a", "[옵션]a", "()a", "+a", "└a", "┗a", "↳a", "ㄴa", "ㄴ a"]) expect(isOptionLine(n)).toBe(true);
    for (const n of ["-쿠폰", "서비스 계란찜", "나물", "(서비스)계란찜", "소주"]) expect(isOptionLine(n)).toBe(false);
    const r = mergeOptionLines([L("삼겹살", 16000), L("-쿠폰", -1000), L("서비스 계란찜", 0)]);
    expect(r).toHaveLength(3);
  });

  it("위 메뉴가 없는 첫 줄의 옵션은 그대로 둔다", () => {
    const r = mergeOptionLines([L("(선택)치즈", 0), L("피자", 20000)]);
    expect(r.map((x) => x.name)).toEqual(["(선택)치즈", "피자"]);
  });

  it("옵션이 여러 메뉴에 나뉘어 있으면 각자 바로 위 메뉴에 붙는다", () => {
    const r = mergeOptionLines([L("피자", 20000), L("(선택)치즈", 0), L("콜라", 2000), L("[선택]제로", 0)]);
    expect(r.map((x) => x.name)).toEqual(["피자 (치즈)", "콜라 (제로)"]);
  });
});

describe("피자집 영수증: 말로 설명하기가 옵션 줄이 아니라 메뉴에 걸린다", () => {
  const merged = mergeOptionLines([
    L("하프앤하프R", 24000),
    L("()R사이즈 레터링불가", 0),
    L("(선택)사나운버섯피자", 0),
    L("(선택)더블치즈베이컨", 0),
  ]).map((x, i) => ({ id: `m${i}`, name: x.name, totalPrice: x.totalPrice }));
  const people = ["gu", "seon", "seo"]; // 구름(총무)·선유·서정

  it("'선유랑 서정만 피자 먹었어' / '피자먹었어'(띄어쓰기 없음) → 구름이 24,000원 메뉴에서 빠져 선유·서정 2명이 나눈다", () => {
    for (const spoken of ["피자", "피자먹었어"]) {
      const eaters = expandOnlyEaters([{ item: spoken, itemIds: [], eaterIds: ["seon", "seo"] }], people, new Set(["m0"]), merged);
      const { rules } = sanitizeRules(eaters.raw, new Set(people), new Set(["m0"]), false, false);
      const items: Item[] = [{ id: "m0", name: merged[0].name, quantity: 1, unitPrice: 24000, totalPrice: 24000, category: "food", round: 1 }];
      const res = calculate(items, people.map((id) => ({ id, name: id })), rules);
      expect(res.people.map((p) => p.amount)).toEqual([0, 12000, 12000]);
    }
    expect(matchItemsByName("더블치즈", merged)).toEqual(["m0"]);
  });
});

describe("zeroAmountOnly: 0원 항목에만 걸린 조건 안내", () => {
  const items: Item[] = [
    { id: "a", name: "(선택)치즈", quantity: 1, unitPrice: 0, totalPrice: 0, category: "food", round: 1 },
    { id: "b", name: "피자", quantity: 1, unitPrice: 20000, totalPrice: 20000, category: "food", round: 1 },
  ];
  it("모든 조건이 0원 항목이면 true, 금액 있는 항목이 하나라도 섞이면 false", () => {
    expect(zeroAmountOnly([{ participantId: "p", type: "exclude_item", value: "a" }], items)).toBe(true);
    expect(
      zeroAmountOnly([{ participantId: "p", type: "exclude_item", value: "a" }, { participantId: "p", type: "exclude_item", value: "b" }], items),
    ).toBe(false);
    expect(zeroAmountOnly([{ participantId: "p", type: "exclude_category", value: "alcohol" }], items)).toBe(false);
    expect(zeroAmountOnly([], items)).toBe(false);
  });
});
