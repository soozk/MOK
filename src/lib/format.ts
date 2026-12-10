import type { RejectedReason } from "./sanitize-rules";
import type { Category, Rule, Participant, Item } from "./types";

export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
export const num = (n: number) => Math.round(n).toLocaleString("ko-KR");

/** 반올림 전 몫 표시: 정수면 그대로, 아니면 소수 첫째 자리까지 */
export const share = (n: number) =>
  Number.isInteger(n) ? won(n) : `${n.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}원`;

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "음식",
  alcohol: "술",
  drink: "음료",
  other: "기타",
};

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
}

export function describeRule(rule: Rule, items: Item[]): string {
  switch (rule.type) {
    case "exclude_category":
      return rule.value === "alcohol" ? "술 안 마심" : `${CATEGORY_LABEL[rule.value]} 빼고`;
    case "only_round":
      return `${rule.value}차만`;
    case "exempt":
      return "빼고 나누기";
    case "exclude_item": {
      const item = items.find((i) => i.id === rule.value);
      return `${item?.name ?? "항목"} 안 먹음`;
    }
  }
}

export function ruleSentence(rule: Rule, participants: Participant[], items: Item[]): string {
  const name = participants.find((p) => p.id === rule.participantId)?.name ?? "?";
  switch (rule.type) {
    case "exclude_category":
      return rule.value === "alcohol"
        ? `${name}: 술 항목은 계산하지 않아요`
        : `${name}: ${CATEGORY_LABEL[rule.value]} 항목은 계산하지 않아요`;
    case "only_round":
      return `${name}: ${rule.value}차만 참석 · ${rule.value === 1 ? 2 : 1}차 항목 제외`;
    case "exempt":
      return `${name}: 이번엔 내지 않아요 (0원)`;
    case "exclude_item":
      return `${name}: ${items.find((i) => i.id === rule.value)?.name ?? "항목"}은 계산하지 않아요`;
  }
}

/** 조건 한 개의 짧은 이름 (예: 술 제외, 2차만). 요약과 정산 이미지 태그가 같이 쓴다. */
export function ruleLabel(r: Rule, items: Item[]): string {
  switch (r.type) {
    case "exclude_category":
      return `${CATEGORY_LABEL[r.value]} 제외`;
    case "only_round":
      return `${r.value}차만`;
    case "exempt":
      return "빼고 나누기";
    case "exclude_item":
      return `${items.find((i) => i.id === r.value)?.name ?? "항목"} 제외`;
  }
}

/** 조건을 "서정·수진: 술 안 마심"처럼 같은 조건끼리 묶어 한 줄씩 요약 */
export function summarizeRules(rules: Rule[], participants: Participant[], items: Item[]): string[] {
  const groups = new Map<string, { label: string; names: string[] }>();
  for (const r of rules) {
    const name = participants.find((p) => p.id === r.participantId)?.name;
    if (!name) continue;
    const label = describeRule(r, items);
    const key = `${r.type}:${r.value}`;
    const g = groups.get(key) ?? { label, names: [] };
    g.names.push(name);
    groups.set(key, g);
  }
  return [...groups.values()].map((g) => `${g.names.join("·")}: ${g.label}`);
}

/** 반영하지 못한 규칙을 화면에 보여 줄 문구 (사람·항목 이름은 담지 않는다) */
export type RejectedUiReason = RejectedReason | "round_unavailable";

const REJECTED_TYPE_LABEL: Record<Rule["type"], string> = {
  exclude_category: "음식·술 제외 조건",
  only_round: "1차·2차 조건",
  exclude_item: "항목 제외 조건",
  exempt: "빼고 나누기 조건",
};

const REJECTED_REASON_LABEL: Record<RejectedUiReason, string> = {
  round_unavailable: "2차 영수증이 없어서 쓸 수 없어요",
  person_not_found: "참석자 목록에서 찾지 못했어요",
  item_not_found: "영수증에서 해당 항목을 찾지 못했어요",
  invalid_value: "적용할 수 없는 값이에요",
};

export function describeRejected(ruleType: Rule["type"], reason: RejectedUiReason): string {
  return `${REJECTED_TYPE_LABEL[ruleType]} — ${REJECTED_REASON_LABEL[reason]}`;
}
