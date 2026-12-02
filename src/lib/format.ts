import type { Category, Rule, Participant, Item, CalcResult, Account } from "./types";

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
      return `${name}: ${rule.value}차 항목만 계산해요`;
    case "exempt":
      return `${name}: 이번엔 내지 않아요 (0원)`;
    case "exclude_item":
      return `${name}: ${items.find((i) => i.id === rule.value)?.name ?? "항목"}은 계산하지 않아요`;
  }
}

export function settlementText(opts: {
  title: string;
  result: CalcResult;
  account: Account | null;
  url?: string;
}): string {
  const { title, result, account, url } = opts;
  const lines = [`[MOK] ${title} 정산`, ""];
  for (const p of result.people) {
    lines.push(`${p.name}${p.isOrganizer ? " (총무)" : ""}: ${won(p.amount)}`);
  }
  lines.push("", `합계 ${won(result.sum)}`);
  if (account && account.number) {
    lines.push("", `보낼 곳: ${account.bank} ${account.number} ${account.holder}`.trim());
  }
  if (url) lines.push("", `내 몫 확인하기 👉 ${url}`);
  return lines.join("\n");
}
