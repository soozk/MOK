import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { nextBlocker } from "./next-blocker";
import type { Item, Participant, Rule } from "./types";

const P = (...names: string[]): Participant[] => names.map((name, i) => ({ id: `p${i}`, name }));
const it_ = (id: string, name: string, totalPrice: number, category: Item["category"], round: 1 | 2 = 1): Item => ({
  id, name, quantity: 1, unitPrice: totalPrice, totalPrice, category, round,
});
const items = [it_("i1", "삼겹살", 40000, "food"), it_("i2", "소주", 8000, "alcohol")];
const run = (participants: Participant[], rules: Rule[] = [], its = items) =>
  (nextBlocker({
    participants,
    items: its,
    result: calculate(its, participants, rules),
    hasAlcoholExclusion: rules.some((r) => r.type === "exclude_category" && r.value === "alcohol"),
  })?.text ?? null);
const runFull = (participants: Participant[], rules: Rule[]) =>
  nextBlocker({
    participants,
    items,
    result: calculate(items, participants, rules),
    hasAlcoholExclusion: true,
  });

describe("nextBlocker: 결과 보기가 꺼지는 모든 경우", () => {
  it("켜져 있으면 null", () => {
    expect(run(P("수진", "서정"))).toBeNull();
  });
  it("총무 이름이 비었다", () => {
    expect(run(P("", "서정"))).toMatch(/내 이름/);
  });
  it("다른 참석자 이름이 비었다", () => {
    expect(run(P("수진", ""))).toMatch(/이름이 빈 참석자/);
  });
  it("참석자가 한 명뿐이다", () => {
    expect(run(P("수진"))).toMatch(/한 명 이상 추가/);
  });
  it("같은 이름이 있다", () => {
    expect(run(P("수진", "서정", "서정"))).toMatch(/같은 이름/);
  });
  it("전원이 술 안 마심이라 술값을 낼 사람이 없다", () => {
    const people = P("수진", "서정");
    const rules: Rule[] = people.map((p) => ({ participantId: p.id, type: "exclude_category", value: "alcohol" }));
    expect(run(people, rules)).toBe("술값을 낼 사람이 없어요");
    // 문제(첫 줄)와 할 일(둘째 줄)이 함께 있어 안내 상자로 보인다
    expect(runFull(people, rules)).toEqual({
      text: "술값을 낼 사람이 없어요",
      hint: "술을 마신 사람의 '술 안 마심'을 눌러 해제해 주세요",
    });
  });
  it("모두 빠진 항목이 술이 아니면 항목 이름을 알려 준다", () => {
    const people = P("수진", "서정");
    const rules: Rule[] = people.map((p) => ({ participantId: p.id, type: "exclude_item", value: "i1" }));
    expect(run(people, rules)).toMatch(/삼겹살을\(를\) 낼 사람이 없어요/);
  });
  it("한 차수에 참석한 사람이 없다", () => {
    const people = P("수진", "서정");
    const its = [...items, it_("i3", "2차 맥주", 10000, "alcohol", 2)];
    const rules: Rule[] = people.map((p) => ({ participantId: p.id, type: "only_round", value: 1 }));
    expect(run(people, rules, its)).toMatch(/2차에 참석한 사람이 없어요/);
  });
});
