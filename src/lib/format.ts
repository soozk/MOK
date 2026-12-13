import type { RejectedRule } from "./sanitize-rules";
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

/** 받침 유무에 따라 "을"/"를" (예: 삼겹살을, 냉면을, 콜라를). 한글이 아니면 "을(를)" */
export function eulReul(word: string): string {
  const ch = word.trim().slice(-1).charCodeAt(0);
  if (!(ch >= 0xac00 && ch <= 0xd7a3)) return "을(를)";
  return (ch - 0xac00) % 28 === 0 ? "를" : "을";
}

/** 받침 유무에 따라 "은"/"는" (예: 혜주는, 은조는). 한글이 아니면 "은(는)" */
export function eunNeun(word: string): string {
  const ch = word.trim().slice(-1).charCodeAt(0);
  if (!(ch >= 0xac00 && ch <= 0xd7a3)) return "은(는)";
  return (ch - 0xac00) % 28 === 0 ? "는" : "은";
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
}

/** 조건 한 개의 짧은 이름. 앱 조건 칩·태그, 공유 링크 화면, 정산 이미지 태그가 모두 이 문구를 쓴다(예: 술 안 마심, 2차만). */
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

/**
 * 한 사람의 조건 태그 목록. compact(접힌 상태)이면 안 먹은 메뉴가 2개 이상일 때 "메뉴 3개 안 먹음" 하나로 줄이고,
 * 1개면 "카페라떼 안 먹음"처럼 이름을 그대로 쓴다. 그 밖의 조건(술 안 마심, 2차만 등)은 그대로 함께 보여 준다.
 * compact가 아니면(펼친 상태) 모두 하나씩 풀어서 돌려준다.
 */
export function describeRuleSet(rules: Rule[], items: Item[], compact: boolean): string[] {
  const itemRules = rules.filter((r) => r.type === "exclude_item");
  const out: string[] = [];
  let summarized = false;
  for (const r of rules) {
    if (compact && r.type === "exclude_item" && itemRules.length >= 2) {
      if (!summarized) out.push(`메뉴 ${itemRules.length}개 안 먹음`);
      summarized = true;
      continue;
    }
    out.push(describeRule(r, items));
  }
  return out;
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

/** 정산 이미지에서 한 사람의 안 먹은 메뉴를 보여 주는 줄 수(최대). 넘으면 마지막 줄을 "외 N개 안 먹음"으로 바꾼다 */
export const MAX_IMAGE_ITEM_LINES = 3;

/**
 * 정산 이미지에 쓸 한 사람의 조건 줄(영수증처럼 이름 아래에 한 줄에 하나). 받는 사람이 금액 근거를 확인하는 그림이라 안 먹은 메뉴는
 * 앱 접힌 카드처럼 "메뉴 3개 안 먹음"으로 줄이지 않고 메뉴마다 한 줄씩 보여 준다("아이스 아메리카노 안 먹음").
 * 안 먹은 메뉴는 최대 3줄이고, 4개 이상이면 마지막(3번째) 줄을 "외 N개 안 먹음"으로 바꾼다(앞 2개 + 외 N개). 다른 조건은 앱 칩·태그와 같은 describeRule 문구.
 * 안 먹은 메뉴 줄들은 첫 안 먹은 메뉴 조건이 나온 자리에 한꺼번에 놓는다.
 */
export function describeRulesForImage(rules: Rule[], items: Item[]): string[] {
  const itemLines = [...new Set(rules.filter((r) => r.type === "exclude_item").map((r) => describeRule(r, items)))];
  const shownItems =
    itemLines.length > MAX_IMAGE_ITEM_LINES
      ? [...itemLines.slice(0, MAX_IMAGE_ITEM_LINES - 1), `외 ${itemLines.length - (MAX_IMAGE_ITEM_LINES - 1)}개 안 먹음`]
      : itemLines;
  const out: string[] = [];
  let itemsDone = false;
  for (const r of rules) {
    if (r.type === "exclude_item") {
      if (!itemsDone) {
        out.push(...shownItems);
        itemsDone = true;
      }
      continue;
    }
    const label = describeRule(r, items);
    if (!out.includes(label)) out.push(label);
  }
  return out;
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

/**
 * 반영하지 못한 부분을 화면에 보여 줄 문구. 사용자가 쓴 문장 전체는 다시 보여 주지 않고 이유만 말한다.
 * subject(이름·항목 이름 하나)는 화면에만 쓰고 분석 이벤트에는 보내지 않는다.
 */
export interface RejectedMessage {
  /** 반영하지 못한 이유 */
  reason: string;
  /** 구체적인 대안이 있을 때만. 있으면 화면은 일반 안내("조건 버튼으로 직접 선택")를 따로 붙이지 않는다. */
  alternative?: string;
}

export function describeRejected(r: RejectedRule): RejectedMessage {
  switch (r.reason) {
    case "unsupported_amount":
      return { reason: "금액이나 비율을 정하는 조건은 아직 지원하지 않아요" };
    case "unsupported_late":
      return {
        reason: "늦게 온 시간만큼 나누는 건 아직 지원하지 않아요",
        alternative: "늦게 와서 못 먹은 메뉴는 '안 먹은 메뉴'로 골라 주세요",
      };
    case "unsupported_condition":
      return { reason: "아직 지원하지 않는 조건이에요" };
    case "person_not_found":
      return { reason: r.subject ? `'${r.subject}'은(는) 참석자 목록에 없는 이름이에요` : "참석자 목록에 없는 이름이에요" };
    case "item_not_found":
      return { reason: r.subject ? `'${r.subject}' 항목을 영수증에서 찾지 못했어요` : "영수증에서 해당 항목을 찾지 못했어요" };
    case "item_ambiguous": {
      const c = r.candidates?.join("·");
      return {
        reason: r.subject && c ? `'${r.subject}'은(는) ${c} 중 어느 것인지 알 수 없어요` : "어느 메뉴를 말한 건지 알 수 없어요",
        alternative: "메뉴 이름을 조금 더 구체적으로 써 주세요",
      };
    }
    case "round_unavailable":
      return { reason: "2차 영수증이 없어서 1차·2차 조건은 쓸 수 없어요" };
    case "no_alcohol":
      return { reason: "영수증에 술 항목이 없어서 '술 안 마심'은 쓸 수 없어요" };
    case "category_not_found":
      // 종류 항목이 영수증에 하나도 없을 때만. 있는데 해석하지 못한 경우는 not_understood 문구를 쓴다.
      return { reason: r.subject ? `영수증에서 ${r.subject} 항목을 찾지 못했어요` : "영수증에서 해당 종류의 항목을 찾지 못했어요" };
    case "invalid_value":
      return { reason: "적용할 수 없는 조건이에요" };
    case "not_understood":
      return { reason: "문장의 뜻을 알아듣지 못했어요. 누가 어떤 조건인지 조금 더 구체적으로 써 주세요" };
  }
}

/**
 * 원 단위 처리 옵션의 의미(결과 화면·공유 화면·저장 이미지가 같이 쓴다). 차액 유무와 상관없이 항상 보여 준다.
 * 계산은 올림이고, 남는 돈은 총무가 흡수한다. 총무 금액 = 전체 − 나머지 사람들의 올림 합이라
 * 총무가 더 내는 경우는 생기지 않으므로("더 내요" 문구 없음) 항상 "덜 내요". 금액 차이는 펼친 카드의 "N원 단위 정리" 줄에서 본다.
 */
export function roundingExplanation(rounding: { unit: number }): string {
  if (rounding.unit <= 1) return "1원 단위까지 정확히 나눠요";
  return `각자 금액을 ${rounding.unit}원 단위로 올려서, 남는 돈은 총무가 덜 내요`;
}
