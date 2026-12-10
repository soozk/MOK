import { describe, expect, it } from "vitest";
import { applyRounding, calculate, classifyItem, payersFor } from "./calc";
import type { Item, Participant, Rule } from "./types";

const people: Participant[] = [
  { id: "a", name: "총무" },
  { id: "b", name: "서정" },
  { id: "c", name: "예은" },
];

function item(id: string, name: string, totalPrice: number, extra: Partial<Item> = {}): Item {
  return {
    id,
    name,
    quantity: 1,
    unitPrice: totalPrice,
    totalPrice,
    category: "food",
    round: 1,
    ...extra,
  };
}

const amounts = (r: ReturnType<typeof calculate>) =>
  Object.fromEntries(r.people.map((p) => [p.participantId, p.amount]));

describe("classifyItem", () => {
  it("부가세·봉사료는 fee, 0원 이하는 discount", () => {
    expect(classifyItem({ name: "부가세", totalPrice: 3000 })).toBe("fee");
    expect(classifyItem({ name: "봉사료 10%", totalPrice: 3000 })).toBe("fee");
    expect(classifyItem({ name: "서비스 계란찜", totalPrice: 0 })).toBe("discount");
    expect(classifyItem({ name: "쿠폰 할인", totalPrice: -5000 })).toBe("discount");
    expect(classifyItem({ name: "삼겹살", totalPrice: 15000 })).toBe("item");
  });
});

describe("applyRounding", () => {
  it("1원 단위도 올림", () => {
    expect(applyRounding(3333.3333, { unit: 1 })).toBe(3334);
    expect(applyRounding(3333, { unit: 1 })).toBe(3333);
    expect(applyRounding(9999.99999999, { unit: 1 })).toBe(10000);
  });
  it("10원/100원 단위 올림", () => {
    expect(applyRounding(3333.33, { unit: 10 })).toBe(3340);
    expect(applyRounding(3330, { unit: 10 })).toBe(3330);
    expect(applyRounding(3333.33, { unit: 100 })).toBe(3400);
    expect(applyRounding(3300, { unit: 100 })).toBe(3300);
  });
});

describe("calculate", () => {
  it("조건이 없으면 N분의 1", () => {
    const r = calculate([item("1", "삼겹살", 30000)], people, []);
    expect(amounts(r)).toEqual({ a: 10000, b: 10000, c: 10000 });
    expect(r.balanced).toBe(true);
  });

  it("참석자는 올림, 남는 차액은 총무 몫에서 조정", () => {
    const r = calculate([item("1", "삼겹살", 10000)], people, []);
    expect(amounts(r)).toEqual({ a: 3332, b: 3334, c: 3334 });
    expect(r.sum).toBe(10000);
    expect(r.people[0].adjustment).toBe(-2);
  });

  it("술 안 마심: 술 항목은 계산하지 않음", () => {
    const items = [
      item("1", "삼겹살", 30000),
      item("2", "소주", 10000, { category: "alcohol" }),
    ];
    const rules: Rule[] = [{ participantId: "b", type: "exclude_category", value: "alcohol" }];
    const r = calculate(items, people, rules);
    expect(amounts(r)).toEqual({ a: 15000, b: 10000, c: 15000 });
    expect(r.balanced).toBe(true);
  });

  it("1차만 / 2차만: 다른 차수 항목은 계산하지 않음 (부가세 포함)", () => {
    const items = [
      item("1", "삼겹살", 30000, { round: 1 }),
      item("2", "맥주", 12000, { round: 2, category: "alcohol" }),
      item("3", "봉사료", 3000, { round: 2 }),
    ];
    const rules: Rule[] = [
      { participantId: "b", type: "only_round", value: 1 },
      { participantId: "c", type: "only_round", value: 2 },
    ];
    const r = calculate(items, people, rules);
    // 1차: a,b 15000씩 / 2차: a,c 맥주 6000 + 봉사료 1500
    expect(amounts(r)).toEqual({ a: 22500, b: 15000, c: 7500 });
    expect(r.balanced).toBe(true);
  });

  it("부가세는 술을 안 마셔도 그 차수 참석자끼리 균등 분배", () => {
    const items = [
      item("1", "소주", 9000, { category: "alcohol" }),
      item("2", "부가세", 900),
    ];
    const rules: Rule[] = [{ participantId: "b", type: "exclude_category", value: "alcohol" }];
    const r = calculate(items, people, rules);
    expect(amounts(r)).toEqual({ a: 4800, b: 300, c: 4800 });
  });

  it("빼고 나누기(생일자): 내 몫은 0원", () => {
    const r = calculate([item("1", "케이크", 30000)], people, [
      { participantId: "c", type: "exempt", value: true },
    ]);
    expect(amounts(r)).toEqual({ a: 15000, b: 15000, c: 0 });
  });

  it("할인은 전체 인원이 나눔 (차수 조건 무시)", () => {
    const items = [
      item("1", "삼겹살", 30000, { round: 1 }),
      item("2", "쿠폰 할인", -3000, { round: 1 }),
      item("3", "맥주", 6000, { round: 2 }),
    ];
    const rules: Rule[] = [{ participantId: "c", type: "only_round", value: 2 }];
    const r = calculate(items, people, rules);
    // 삼겹살 a,b 15000 / 할인 전원 -1000 / 맥주 전원 2000
    expect(amounts(r)).toEqual({ a: 16000, b: 16000, c: 1000 });
    expect(r.sum).toBe(33000);
  });

  it("항목별 직접 체크 해제(exclude_item)", () => {
    const items = [item("1", "삼겹살", 30000), item("2", "냉면", 8000)];
    const rules: Rule[] = [
      { participantId: "a", type: "exclude_item", value: "2" },
      { participantId: "c", type: "exclude_item", value: "2" },
    ];
    expect(amounts(calculate(items, people, rules))).toEqual({ a: 10000, b: 18000, c: 10000 });
  });

  it("조건이 겹치면 모두 적용 (술 안 마심 + 2차만)", () => {
    const items = [
      item("1", "삼겹살", 30000, { round: 1 }),
      item("2", "맥주", 10000, { round: 2, category: "alcohol" }),
      item("3", "감자튀김", 9000, { round: 2 }),
    ];
    const rules: Rule[] = [
      { participantId: "c", type: "only_round", value: 2 },
      { participantId: "c", type: "exclude_category", value: "alcohol" },
    ];
    expect(payersFor(items[1], people, rules)).toEqual(["a", "b"]);
    expect(amounts(calculate(items, people, rules))).toEqual({ a: 23000, b: 23000, c: 3000 });
  });

  it("모든 사람이 제외된 항목은 경고하고 balanced=false", () => {
    const items = [item("1", "소주", 5000, { category: "alcohol" })];
    const rules: Rule[] = people.map((p) => ({
      participantId: p.id,
      type: "exclude_category" as const,
      value: "alcohol" as const,
    }));
    const r = calculate(items, people, rules);
    expect(r.warnings).toEqual([{ type: "item_without_payers", itemId: "1", name: "소주" }]);
    expect(r.balanced).toBe(false);
  });

  it("100원 단위면 참석자는 100원 올림, 총무가 차액을 흡수하고 합계는 유지", () => {
    const r = calculate([item("1", "삼겹살", 10000)], people, [], { unit: 100 });
    expect(amounts(r)).toEqual({ a: 3200, b: 3400, c: 3400 });
    expect(r.sum).toBe(10000);
    expect(r.people[0].adjustment).toBe(-200);
  });

  it("여러 항목 합산 후 반올림해 합계를 항상 맞춘다", () => {
    const items = [item("1", "A", 10001), item("2", "B", 7), item("3", "C", 333)];
    const four = [...people, { id: "d", name: "수아" }];
    const r = calculate(items, four, [{ participantId: "d", type: "exclude_item", value: "2" }]);
    expect(r.sum).toBe(r.total);
    expect(r.balanced).toBe(true);
  });
});

describe("항목별 제외(exclude_item)", () => {
  it("카페처럼 각자 시킨 음료는 시킨 사람만 나눠 낸다", () => {
    const items = [
      item("d1", "디저트", 9000), // 모두 나눔
      item("m1", "아메리카노", 4000), // 총무만
      item("m2", "라떼", 5000), // 서정만
    ];
    const rules: Rule[] = [
      { participantId: "b", type: "exclude_item", value: "m1" },
      { participantId: "c", type: "exclude_item", value: "m1" },
      { participantId: "a", type: "exclude_item", value: "m2" },
      { participantId: "c", type: "exclude_item", value: "m2" },
    ];
    expect(payersFor(items[1], people, rules)).toEqual(["a"]);
    const r = calculate(items, people, rules, { unit: 1 });
    expect(amounts(r)).toEqual({ a: 7000, b: 8000, c: 3000 });
    expect(r.balanced).toBe(true);
  });
});
