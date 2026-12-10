import type { Rule } from "./types";

export const sameRule = (a: Rule, b: Rule) =>
  a.participantId === b.participantId && a.type === b.type && a.value === b.value;

/** 규칙 추가. only_round는 한 사람당 하나만 유지(1차만·2차만은 동시에 못 고름), 빼고 나누기를 켜면 차수 조건은 해제 */
export function addRule(rules: Rule[], rule: Rule): Rule[] {
  let next = rules;
  if (rule.type === "only_round") {
    next = next.filter((r) => !(r.participantId === rule.participantId && r.type === "only_round"));
  }
  if (rule.type === "exempt") {
    next = next.filter((r) => !(r.participantId === rule.participantId && r.type === "only_round"));
  }
  if (next.some((r) => sameRule(r, rule))) return next;
  return [...next, rule];
}

/**
 * 말로 설명하기를 다시 적용할 때: 이전에 말로 설명하기로 들어간 규칙(owned)만 새 결과로 바꾸고,
 * 사용자가 칩으로 직접 켠 조건은 그대로 둔다.
 * owned는 새로 돌려준 값을 쓴다: 이번에 말로 설명하기가 새로 넣은 규칙(이미 사용자가 켠 규칙과 같으면 사용자 것으로 둔다).
 */
export function replaceNlRules(
  current: Rule[],
  owned: Rule[],
  incoming: Rule[],
): { rules: Rule[]; owned: Rule[] } {
  const userRules = current.filter((r) => !owned.some((o) => sameRule(o, r)));
  const rules = incoming.reduce(addRule, userRules);
  return { rules, owned: rules.filter((r) => !userRules.some((u) => sameRule(u, r))) };
}
