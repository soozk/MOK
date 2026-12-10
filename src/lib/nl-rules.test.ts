import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { replaceNlRules } from "./nl-rules";
import { expandOnlyDrinkers, sanitizeRules } from "./sanitize-rules";
import type { Item, Participant, Rule } from "./types";

const people: Participant[] = [
  { id: "a", name: "수진" },
  { id: "b", name: "서정" },
  { id: "c", name: "예은" },
  { id: "d", name: "소정" },
];
const item = (id: string, name: string, totalPrice: number, category: Item["category"]): Item => ({
  id, name, quantity: 1, unitPrice: totalPrice, totalPrice, category, round: 1,
});
const items = [item("i1", "삼겹살", 40000, "food"), item("i2", "소주", 8000, "alcohol")];
const ids = people.map((p) => p.id);

/** "예은이는 삼겹살 안먹고 나랑 소정만 술마심" 에서 Gemini가 돌려주는 값 */
const sentence1 = {
  rules: [{ participantId: "c", type: "exclude_item", value: "i1" }],
  onlyDrinkers: ["a", "d"], // 나=수진(총무), 소정
};
/** "서정이만 술마심" */
const sentence2 = { rules: [], onlyDrinkers: ["b"] };

const apply = (out: { rules: { participantId: string; type: string; value: string }[]; onlyDrinkers: string[] }) =>
  sanitizeRules([...out.rules, ...expandOnlyDrinkers(out.onlyDrinkers, ids)], new Set(ids), new Set(["i1", "i2"]), false, true).rules;

const has = (rules: Rule[], participantId: string, type: Rule["type"], value?: unknown) =>
  rules.some((r) => r.participantId === participantId && r.type === type && (value === undefined || r.value === value));

describe("한 사람에게 규칙이 여러 개일 때", () => {
  it("예은 삼겹살 안 먹음 + 예은·서정 술 안 마심이 모두 반영된다", () => {
    const rules = apply(sentence1);
    expect(rules).toHaveLength(3);
    expect(has(rules, "c", "exclude_item", "i1")).toBe(true);
    expect(has(rules, "c", "exclude_category", "alcohol")).toBe(true); // 예전에 빠지던 규칙
    expect(has(rules, "b", "exclude_category", "alcohol")).toBe(true);
    expect(has(rules, "a", "exclude_category")).toBe(false); // 나(총무)와 소정은 술을 마셨다
    expect(has(rules, "d", "exclude_category")).toBe(false);
  });

  it("마신 사람 id가 목록에 없으면 아무 규칙도 만들지 않는다", () => {
    expect(expandOnlyDrinkers(["zz"], ids)).toEqual([]);
    expect(expandOnlyDrinkers([], ids)).toEqual([]);
  });
});

describe("다시 적용할 때 규칙이 쌓이지 않는다", () => {
  it("이전 말로 설명하기 규칙만 새 결과로 바뀌고 칩으로 켠 조건은 남는다", () => {
    const chip: Rule = { participantId: "a", type: "exclude_category", value: "drink" };
    // 칩 → 첫 문장 → 두 번째 문장
    const first = replaceNlRules([chip], [], apply(sentence1));
    expect(first.rules).toHaveLength(4);
    const second = replaceNlRules(first.rules, first.owned, apply(sentence2));

    // 서정은 술을 마신 사람이라 앞 문장의 '서정: 술 안 마심'은 사라진다
    expect(has(second.rules, "b", "exclude_category", "alcohol")).toBe(false);
    // 앞 문장의 예은 삼겹살 규칙도 새 결과에 없으니 사라진다
    expect(has(second.rules, "c", "exclude_item")).toBe(false);
    // 새 결과: 서정 외 전원 술 안 마심
    for (const id of ["a", "c", "d"]) expect(has(second.rules, id, "exclude_category", "alcohol")).toBe(true);
    // 칩으로 켠 조건은 유지
    expect(second.rules.some((r) => r.participantId === "a" && r.type === "exclude_category" && r.value === "drink")).toBe(true);
    expect(second.rules).toHaveLength(4);

    // 전원이 술 안 마심이 되지 않으므로 결과 보기가 꺼지지 않는다
    expect(calculate(items, people, second.rules).balanced).toBe(true);
  });

  it("쌓이면(예전 동작) 전원 술 안 마심이 되어 계산이 막힌다", () => {
    const stacked = [...apply(sentence1), ...apply(sentence2)];
    const everyone = ids.every((id) => has(stacked, id, "exclude_category", "alcohol"));
    expect(everyone).toBe(true);
    expect(calculate(items, people, stacked).balanced).toBe(false);
  });

  it("사용자가 칩으로 이미 켠 규칙과 같은 규칙은 사용자 것으로 남는다", () => {
    const chip: Rule = { participantId: "c", type: "exclude_category", value: "alcohol" };
    const first = replaceNlRules([chip], [], apply(sentence1));
    expect(first.owned.some((r) => r.participantId === "c" && r.type === "exclude_category")).toBe(false);
    const second = replaceNlRules(first.rules, first.owned, apply(sentence2));
    expect(has(second.rules, "c", "exclude_category", "alcohol")).toBe(true);
  });
});
