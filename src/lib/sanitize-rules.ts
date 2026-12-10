import type { Category, Rule } from "./types";

const CATEGORIES: Category[] = ["food", "alcohol", "drink", "other"];

/**
 * 말로 설명한 내용 중 앱이 반영하지 못한 부분의 이유 (분석 이벤트에도 이 값만 보낸다).
 * unsupported_condition: 뜻은 알겠지만 앱이 지원하지 않는 조건(비율·금액 지정, 늦게 옴 등)
 * person_not_found / item_not_found: 참석자·영수증 항목 목록에서 찾지 못함
 * round_unavailable: 1차·2차 조건인데 2차 영수증이 없음
 * invalid_value: 규칙 값이 올바르지 않음
 * not_understood: 문장의 뜻을 알 수 없음
 */
export type RejectedReason =
  | "unsupported_condition"
  | "person_not_found"
  | "item_not_found"
  | "round_unavailable"
  | "invalid_value"
  | "not_understood";

export const REJECTED_REASONS: readonly RejectedReason[] = [
  "unsupported_condition",
  "person_not_found",
  "item_not_found",
  "round_unavailable",
  "invalid_value",
  "not_understood",
];

export interface RejectedRule {
  reason: RejectedReason;
  /** 규칙은 만들어졌지만 쓸 수 없었던 경우 그 종류 */
  ruleType?: Rule["type"];
  /** 사람·항목 이름 하나(화면에만 쓴다. 분석 이벤트에는 보내지 않는다) */
  subject?: string;
}

export interface RawRule {
  participantId: string;
  type: string;
  value: string;
}

const RULE_TYPES: Rule["type"][] = ["exclude_category", "only_round", "exclude_item", "exempt"];

/** 같은 이유·종류·대상은 한 번만 남긴다 */
export function dedupeRejected(list: RejectedRule[]): RejectedRule[] {
  return list.filter(
    (r, i) => list.findIndex((x) => x.reason === r.reason && x.ruleType === r.ruleType && x.subject === r.subject) === i,
  );
}

/**
 * AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시킨다.
 * 버린 규칙은 이유와 함께 돌려줘서 화면이 "반영하지 못한 부분"으로 보여 줄 수 있게 한다.
 * hasRound2가 false면(2차 영수증 없음) 1차·2차 조건은 쓸 수 없다.
 */
export function sanitizeRules(
  raw: RawRule[],
  participantIds: Set<string>,
  itemIds: Set<string>,
  hasRound2: boolean,
): { rules: Rule[]; rejected: RejectedRule[] } {
  const rules: Rule[] = [];
  const rejected: RejectedRule[] = [];
  for (const r of raw) {
    const ruleType = RULE_TYPES.includes(r.type as Rule["type"]) ? (r.type as Rule["type"]) : null;
    if (!ruleType) {
      rejected.push({ reason: "invalid_value" });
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
      if (r.value !== "1" && r.value !== "2") rejected.push({ reason: "invalid_value", ruleType });
      else if (!hasRound2) rejected.push({ reason: "round_unavailable", ruleType });
      else rule = { participantId: r.participantId, type: ruleType, value: r.value === "1" ? 1 : 2 };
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
  return { rules, rejected: dedupeRejected(rejected) };
}
