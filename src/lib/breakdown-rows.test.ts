import { describe, expect, it } from "vitest";
import { breakdownDisplay, signedWon } from "./breakdown-rows";
import { calculate } from "./calc";
import type { Item, Participant, Rule } from "./types";

const people = (n: number): Participant[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: i === 0 ? "총무" : `친구${i}` }));
const item = (id: string, totalPrice: number, category: Item["category"] = "food", round: 1 | 2 = 1): Item => ({
  id, name: id, quantity: 1, unitPrice: totalPrice, totalPrice, category, round,
});
const unit = (u: 1 | 10 | 100) => ({ unit: u });

describe("breakdownDisplay", () => {
  it("64,000원 ÷ 3명, 1원 단위: 항목 21,333 + 원 미만 정리 +1 = 21,334 (총무는 차액 조정 −2)", () => {
    const r = calculate([item("삼겹살", 64000)], people(3), [], unit(1));
    const [org, a] = r.people;
    const d = breakdownDisplay(a, unit(1));
    expect(d.lines[0].shown).toBe(21333);
    expect(d.subWonDiff).toBe(1);
    expect(d.unitDiff).toBe(0);
    expect(a.amount).toBe(21334);
    // 총무: 21,333 + 1 + (차액 조정 −2) = 21,332
    const o = breakdownDisplay(org, unit(1));
    expect(org.adjustment).toBe(-2);
    expect(o.lines[0].shown + o.subWonDiff + o.unitDiff + org.adjustment).toBe(org.amount);
  });

  it("10원 단위를 고르면 원 미만 정리와 10원 단위 정리가 별도 줄로 나온다", () => {
    const r = calculate([item("삼겹살", 64000)], people(3), [], unit(10));
    const d = breakdownDisplay(r.people[1], unit(10));
    expect(d.lines[0].shown).toBe(21333);
    expect(d.subWonDiff).toBe(1); // 21,333 → 21,334
    expect(d.unitDiff).toBe(6); // 21,334 → 21,340
    expect(r.people[1].amount).toBe(21340);
  });

  it("딱 떨어지면 정리 줄이 모두 0이라 숨겨진다", () => {
    const r = calculate([item("음식", 30000)], people(3), [], unit(1));
    const d = breakdownDisplay(r.people[1], unit(1));
    expect([d.subWonDiff, d.unitDiff]).toEqual([0, 0]);
  });

  it("항목 줄을 반올림하면 합이 더 클 수 있어서 원 미만 정리가 음수(−)가 된다", () => {
    // 3원짜리 항목 3개를 5명이 나누면 0.6원씩 → 줄은 1원씩(합 3), 올림한 내 몫은 2원
    const items = [item("a", 3), item("b", 3), item("c", 3)];
    const r = calculate(items, people(5), [], unit(1));
    const d = breakdownDisplay(r.people[1], unit(1));
    expect(d.lines.map((l) => l.shown)).toEqual([1, 1, 1]);
    expect(d.subWonDiff).toBe(-1);
    expect(signedWon(d.subWonDiff)).toBe("−1원");
  });

  it("항상 '항목 줄 합계 + 원 미만 정리 + 단위 정리 + 차액 조정 = 내 몫'이 맞는다 (조건·할인·2차 포함)", () => {
    const rules: Rule[] = [
      { participantId: "p2", type: "exclude_category", value: "alcohol" },
      { participantId: "p3", type: "only_round", value: 2 },
    ];
    const items = [
      item("고기", 64000),
      item("소주", 12500, "alcohol"),
      item("할인", -3333),
      item("부가세", 7777),
      item("2차 맥주", 23456, "alcohol", 2),
    ];
    for (const n of [3, 4, 5, 7]) {
      for (const u of [1, 10, 100] as const) {
        const r = calculate(items, people(n), n >= 4 ? rules : [], unit(u));
        for (const p of r.people) {
          const d = breakdownDisplay(p, unit(u));
          const sum = d.lines.reduce((s, l) => s + l.shown, 0);
          expect(sum + d.subWonDiff + d.unitDiff + p.adjustment).toBe(p.amount);
        }
      }
    }
  });

  it("-0은 0으로 보여 준다", () => {
    const r = calculate([item("a", 1)], people(3), [], unit(1));
    expect(Object.is(breakdownDisplay(r.people[1], unit(1)).lines[0].shown, -0)).toBe(false);
  });
});
