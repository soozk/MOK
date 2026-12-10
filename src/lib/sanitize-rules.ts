import type { Category, Rule } from "./types";

const CATEGORIES: Category[] = ["food", "alcohol", "drink", "other"];

/** AI가 만들었지만 앱이 쓰지 못한 규칙의 이유 (분석 이벤트에도 이 값만 보낸다) */
export type RejectedReason = "person_not_found" | "item_not_found" | "invalid_value";

export interface RejectedRule {
  reason: RejectedReason;
  /** 어떤 종류의 조건이었는지 (술 안 마심 / 1차만 / 항목 제외 …) 사람·항목 이름은 담지 않는다. */
  ruleType: Rule["type"];
}

export interface RawRule {
  participantId: string;
  type: string;
  value: string;
}

const RULE_TYPES: Rule["type"][] = ["exclude_category", "only_round", "exclude_item", "exempt"];

/**
 * AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시킨다.
 * 버린 규칙은 이유와 함께 돌려줘서 화면이 "반영하지 못한 부분"으로 보여 줄 수 있게 한다.
 */
export function sanitizeRules(
  raw: RawRule[],
  participantIds: Set<string>,
  itemIds: Set<string>,
): { rules: Rule[]; rejected: RejectedRule[] } {
  const rules: Rule[] = [];
  const rejected: RejectedRule[] = [];
  for (const r of raw) {
    const ruleType = RULE_TYPES.includes(r.type as Rule["type"]) ? (r.type as Rule["type"]) : null;
    if (!ruleType) {
      rejected.push({ reason: "invalid_value", ruleType: "exempt" });
      continue;
    }
    if (!participantIds.has(r.participantId)) {
      rejected.push({ reason: "person_not_found", ruleType });
      continue;
    }
    let rule: Rule | null = null;
    if (ruleType === "exclude_category") {
      if (CATEGORIES.includes(r.value as Category)) rule = { participantId: r.participantId, type: ruleType, value: r.value as Category };
      else rejected.push({ reason: "invalid_value", ruleType });
    } else if (ruleType === "only_round") {
      if (r.value === "1" || r.value === "2") rule = { participantId: r.participantId, type: ruleType, value: r.value === "1" ? 1 : 2 };
      else rejected.push({ reason: "invalid_value", ruleType });
    } else if (ruleType === "exclude_item") {
      if (itemIds.has(r.value)) rule = { participantId: r.participantId, type: ruleType, value: r.value };
      else rejected.push({ reason: "item_not_found", ruleType });
    } else {
      rule = { participantId: r.participantId, type: "exempt", value: true };
    }
    if (rule && !rules.some((x) => x.participantId === rule.participantId && x.type === rule.type && x.value === rule.value)) {
      rules.push(rule);
    }
  }
  return { rules, rejected };
}
