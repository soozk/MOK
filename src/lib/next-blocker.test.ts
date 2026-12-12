import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { nextBlocker } from "./next-blocker";
import type { Item, Participant, Rule } from "./types";

const P = (...names: string[]): Participant[] => names.map((name, i) => ({ id: `p${i}`, name }));
const it_ = (id: string, name: string, totalPrice: number, category: Item["category"], round: 1 | 2 = 1): Item => ({
  id, name, quantity: 1, unitPrice: totalPrice, totalPrice, category, round,
});
const items = [it_("i1", "삼겹살", 40000, "food"), it_("i2", "소주", 8000, "alcohol")];
const runFull = (participants: Participant[], rules: Rule[] = [], its = items, mode?: "by_person" | "by_menu") =>
  nextBlocker({
    participants,
    items: its,
    result: calculate(its, participants, rules),
    hasAlcoholExclusion: rules.some((r) => r.type === "exclude_category" && r.value === "alcohol"),
    rules,
    mode,
  });
const run = (participants: Participant[], rules: Rule[] = [], its = items) => runFull(participants, rules, its)?.text ?? null;

describe("nextBlocker: 결과 보기가 꺼지는 모든 경우", () => {
  it("켜져 있으면 null", () => {
    expect(run(P("수진", "서정"))).toBeNull();
  });
  it("총무 이름이 비었다", () => {
    expect(run(P("", "서정"))).toMatch(/내 이름/);
  });
  it("다른 참석자 이름이 비었다", () => {
    expect(run(P("수진", ""))).toMatch(/이름이 빈 참석자/);
    expect(runFull(P("수진", ""))?.hint).toBe("이름을 넣거나 ×를 눌러 빼 주세요");
  });
  it("참석자가 한 명뿐이다", () => {
    expect(run(P("수진"))).toMatch(/한 명 이상 추가/);
  });
  it("같은 이름이 있다", () => {
    expect(run(P("수진", "서정", "서정"))).toMatch(/같은 이름/);
    expect(runFull(P("수진", "서정", "서정"))?.hint).toBe("이름 뒤에 글자를 붙여 구분해 주세요 (예: 서정A, 서정B)");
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
    // 원인이 "안 먹음"이면 보고 있는 모드의 칩 이름으로 할 일을 말한다
    expect(runFull(people, rules, items, "by_person")?.hint).toBe("'안 먹은 메뉴'에서 삼겹살을 한 명 이상 해제해 주세요");
    expect(runFull(people, rules, items, "by_menu")?.hint).toBe("삼겹살을 먹은 사람을 한 명 이상 눌러 주세요");
  });
  it("낼 사람이 없는 원인이 '안 먹음'이 아니면 일반 조건 문구", () => {
    const people = P("수진", "서정");
    const rules: Rule[] = people.map((p) => ({ participantId: p.id, type: "exclude_category", value: "food" }));
    const its = [items[0]];
    expect(runFull(people, rules, its)?.hint).toBe("'1차만'이나 '빼고 나누기' 같은 조건을 한 명 이상 해제해 주세요");
  });
  it("한 차수에 참석한 사람이 없다", () => {
    const people = P("수진", "서정");
    const its = [...items, it_("i3", "2차 맥주", 10000, "alcohol", 2)];
    const rules: Rule[] = people.map((p) => ({ participantId: p.id, type: "only_round", value: 1 }));
    expect(run(people, rules, its)).toMatch(/2차에 참석한 사람이 없어요/);
    expect(runFull(people, rules, its)?.hint).toBe("'1차만'이나 '빼고 나누기'를 한 명 이상 해제해 주세요");
  });
});
