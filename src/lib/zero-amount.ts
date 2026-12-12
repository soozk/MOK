import type { Item, Rule } from "./types";

/**
 * 말로 설명해 반영한 조건이 모두 "항목 안 먹음"이고 그 항목이 전부 0원이면 true.
 * 0원 항목에 걸린 조건은 아무도 금액이 바뀌지 않으므로(옵션 줄처럼 금액이 위 메뉴에 있는 경우) 안내한다.
 */
export function zeroAmountOnly(rules: Rule[], items: Item[]): boolean {
  if (rules.length === 0) return false;
  return rules.every((r) => r.type === "exclude_item" && items.find((i) => i.id === r.value)?.totalPrice === 0);
}
