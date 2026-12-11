import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { roundingExplanation } from "./format";
import type { Item, Participant } from "./types";

const people = (n: number): Participant[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: i === 0 ? "총무" : `친구${i}` }));
const item = (totalPrice: number): Item => ({ id: "i", name: "음식", quantity: 1, unitPrice: totalPrice, totalPrice, category: "food", round: 1 });
const explain = (total: number, n: number, unit: 1 | 10 | 100) => {
  const r = calculate([item(total)], people(n), [], { unit });
  return { lines: roundingExplanation({ unit }, r.people.find((p) => p.isOrganizer)), r };
};

describe("roundingExplanation: 원 단위 처리 설명", () => {
  it("'그대로'(1원)일 때는 설명이 없다", () => {
    expect(explain(1919, 3, 1).lines).toEqual([]);
    expect(explain(1917, 3, 1).lines).toEqual([]);
  });

  it("10원 단위: 무엇을 했는지(올림) + 총무가 덜 내는 차액 (올린 값 → 실제 금액)", () => {
    const { lines, r } = explain(10000, 3, 10); // 3,333.33원씩 → 참석자 3,340원, 총무 3,320원
    expect(r.people.map((p) => p.amount)).toEqual([3320, 3340, 3340]);
    expect(lines).toEqual(["각자 10원 단위로 올렸어요", "남는 돈은 총무가 덜 내요 (3,340원 → 3,320원)"]);
  });

  it("100원 단위", () => {
    const { lines, r } = explain(10000, 3, 100); // 참석자 3,400원, 총무 3,200원
    expect(r.people.map((p) => p.amount)).toEqual([3200, 3400, 3400]);
    expect(lines).toEqual(["각자 100원 단위로 올렸어요", "남는 돈은 총무가 덜 내요 (3,400원 → 3,200원)"]);
  });

  it("차액이 0이면 둘째 문장이 숨겨진다", () => {
    const { lines, r } = explain(30000, 3, 10); // 10,000원씩 딱 떨어짐
    expect(r.people.map((p) => p.amount)).toEqual([10000, 10000, 10000]);
    expect(lines).toEqual(["각자 10원 단위로 올렸어요"]);
  });

  it("총무가 더 내는 경우는 '더 내요'", () => {
    expect(roundingExplanation({ unit: 10 }, { amount: 3360, adjustment: 20 })).toEqual([
      "각자 10원 단위로 올렸어요",
      "모자란 돈은 총무가 더 내요 (3,340원 → 3,360원)",
    ]);
  });

  it("총무가 없어도 첫 문장은 나온다", () => {
    expect(roundingExplanation({ unit: 100 }, undefined)).toEqual(["각자 100원 단위로 올렸어요"]);
  });
});
