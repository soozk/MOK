import type { RuleGroup } from "./eating-groups";
import { matchItems } from "./item-match";
import type { Category, Rule } from "./types";

const CATEGORIES: Category[] = ["food", "alcohol", "drink", "other"];
const CATEGORY_NAMES: Record<Category, string> = { food: "음식", alcohol: "술", drink: "음료", other: "기타" };

/**
 * 말로 설명한 내용 중 앱이 반영하지 못한 부분의 이유 (분석 이벤트에도 이 값만 보낸다).
 * unsupported_amount: 금액·비율을 정하는 조건 / unsupported_late: 늦게 옴·일찍 감 /
 * unsupported_condition: 뜻은 알겠지만 앱이 지원하지 않는 그 밖의 조건
 * person_not_found / item_not_found: 참석자·영수증 항목 목록에서 찾지 못함
 * round_unavailable: 1차·2차 조건인데 2차 영수증이 없음 / no_alcohol: "술 안 마심"인데 영수증에 술 항목이 없음
 * item_ambiguous: 말한 메뉴 이름이 영수증의 서로 다른 메뉴 둘 이상에 걸려 어느 것인지 알 수 없음("제로" → 코카제로·펩시제로)
 * category_not_found: "음료 안 마심"·"음식만 먹었어"인데 영수증에 그 종류(음료·음식·기타) 항목이 하나도 없음. subject는 종류 이름
 * invalid_value: 규칙 값이 올바르지 않음
 * not_understood: 문장의 뜻을 알 수 없음
 */
export type RejectedReason =
  | "unsupported_amount"
  | "unsupported_late"
  | "unsupported_condition"
  | "person_not_found"
  | "item_not_found"
  | "item_ambiguous"
  | "round_unavailable"
  | "no_alcohol"
  | "category_not_found"
  | "invalid_value"
  | "not_understood";

export const REJECTED_REASONS: readonly RejectedReason[] = [
  "unsupported_amount",
  "unsupported_late",
  "unsupported_condition",
  "person_not_found",
  "item_not_found",
  "item_ambiguous",
  "round_unavailable",
  "no_alcohol",
  "category_not_found",
  "invalid_value",
  "not_understood",
];

export interface RejectedRule {
  reason: RejectedReason;
  /** 규칙은 만들어졌지만 쓸 수 없었던 경우 그 종류 */
  ruleType?: Rule["type"];
  /** 사람·항목 이름 하나(화면에만 쓴다. 분석 이벤트에는 보내지 않는다) */
  subject?: string;
  /** item_ambiguous일 때 걸린 메뉴 이름들(화면에만 쓴다) */
  candidates?: string[];
}

export interface RawRule {
  participantId: string;
  type: string;
  value: string;
}

const RULE_TYPES: Rule["type"][] = ["exclude_category", "only_round", "exclude_item", "exempt"];

/**
 * "A만 술 마셨어"처럼 술을 마신 사람을 꼽은 문장: 나머지 참석자 전원에게 "술 안 마심" 규칙을 붙인다.
 * 사람마다 규칙을 AI가 하나씩 나열하게 하면 빠뜨릴 수 있어서, 마신 사람만 받고 나머지는 코드로 만든다.
 * 참석자 목록에 있는 id만 인정하고, 유효한 id가 하나도 없으면 아무것도 만들지 않는다.
 */
export function expandOnlyDrinkers(drinkerIds: string[], participantIds: string[]): RawRule[] {
  const drinkers = new Set(drinkerIds.filter((id) => participantIds.includes(id)));
  if (drinkers.size === 0) return [];
  return participantIds
    .filter((id) => !drinkers.has(id))
    .map((id) => ({ participantId: id, type: "exclude_category", value: "alcohol" }));
}

/** "A만 음료 마셨어"·"A만 음식 먹었어": 종류(술·음료·음식)별로 그 종류를 낸 사람들 */
export interface OnlyCategory {
  category: string;
  personIds: string[];
}

/** 메뉴 이름이 아니라 종류를 가리키는 말. 이 말은 항목 이름으로 찾지 않고 종류 규칙으로 해석한다. */
const CATEGORY_WORDS: [Category, RegExp][] = [
  ["drink", /^(음료|음료수|음료류|마실것|마실거|드링크|음료종류)$/],
  ["alcohol", /^(술|주류|술종류)$/],
  ["food", /^(음식|음식류|먹을것|먹을거|식사|안주|안주류)$/],
];

/** "음료", "음료수", "마실 것"처럼 종류를 가리키는 말이면 그 종류. 서술어("음료마셨어")와 조사("음료는")는 뗀다 */
export function categoryFromWord(spoken: string): Category | null {
  const key = spoken
    .replace(/[\s·,.]/g, "")
    .replace(/(먹었어요|먹었어|먹었음|먹었|먹음|마셨어요|마셨어|마셨음|마셨|마심)$/, "")
    .replace(/(은|는|만|도)$/, "");
  return CATEGORY_WORDS.find(([, re]) => re.test(key))?.[0] ?? null;
}

/**
 * AI가 "음료"·"음식" 같은 종류 말을 메뉴(onlyEaters)로 보낸 경우(항목 id를 못 골랐을 때)를 종류 규칙(onlyCategory)으로 돌린다.
 * 종류 말이 아니거나 AI가 실제 항목 id를 골랐으면 그대로 둔다.
 */
export function splitCategoryEaters(eaters: OnlyEaters[]): { eaters: OnlyEaters[]; categories: OnlyCategory[] } {
  const keep: OnlyEaters[] = [];
  const categories: OnlyCategory[] = [];
  for (const g of eaters) {
    const category = g.itemIds.length === 0 ? categoryFromWord(g.item) : null;
    if (category) categories.push({ category, personIds: g.eaterIds });
    else keep.push(g);
  }
  return { eaters: keep, categories };
}

/**
 * "A만 음료 마셨어": 나머지 참석자 전원에게 그 종류 "안 냄"(exclude_category)을 붙인다("A만 술 마셨어"와 같은 방식).
 * 참석자 목록에 없는 id는 인정하지 않고, 유효한 사람이 하나도 없으면 만들지 않는다(person_not_found로 알린다).
 */
export function expandOnlyCategory(
  groups: OnlyCategory[],
  participantIds: string[],
): { raw: RawRule[]; rejected: RejectedRule[] } {
  const raw: RawRule[] = [];
  const rejected: RejectedRule[] = [];
  for (const g of groups) {
    if (!CATEGORIES.includes(g.category as Category)) {
      rejected.push({ reason: "not_understood" });
      continue;
    }
    const members = new Set(g.personIds.filter((id) => participantIds.includes(id)));
    if (members.size === 0 || countUnknown(g.personIds, participantIds) > 0) rejected.push({ reason: "person_not_found" });
    if (members.size === 0) continue;
    for (const id of participantIds) if (!members.has(id)) raw.push({ participantId: id, type: "exclude_category", value: g.category });
  }
  return { raw, rejected };
}

/** 어떤 사람들이 마신 사람으로 지목됐는데 참석자 목록에 없는 id가 섞여 있으면 그만큼 안내할 수 있게 개수를 센다 */
export function countUnknown(ids: string[], participantIds: string[]): number {
  return ids.filter((id) => !participantIds.includes(id)).length;
}

/** "A만 [메뉴] 먹었어": 메뉴(항목)마다 그 메뉴를 먹은 사람들 */
export interface OnlyEaters {
  /** 문장에 나온 메뉴 이름 (화면 안내에만 쓴다) */
  item: string;
  /** 영수증에서 찾은 같은 메뉴의 항목 id들(차수만 다르면 여러 개). 못 찾았으면 빈 배열 */
  itemIds: string[];
  eaterIds: string[];
}

/**
 * "서정이만 콜라 마셨어"처럼 메뉴를 먹은 사람을 꼽은 문장: 나머지 참석자 전원에게 그 메뉴 "안 먹음"(exclude_item)을 붙인다.
 * 메뉴를 영수증에서 못 찾았거나(itemIds 없음) 먹은 사람이 참석자 목록에 없으면 규칙을 만들지 않고 이유를 돌려준다.
 */
export function expandOnlyEaters(
  groups: OnlyEaters[],
  participantIds: string[],
  itemIds: Set<string>,
  /** 있으면 AI가 항목 id를 못 골랐을 때 말한 메뉴 이름이 항목 이름에 일부라도 들어 있는 항목으로 찾는다 */
  itemList: { id: string; name: string }[] = [],
): { raw: RawRule[]; rejected: RejectedRule[]; groups: RuleGroup[] } {
  const raw: RawRule[] = [];
  const rejected: RejectedRule[] = [];
  const out: RuleGroup[] = [];
  for (const g of groups) {
    const subject = g.item.trim().slice(0, 20) || undefined;
    let items = g.itemIds.filter((id) => itemIds.has(id));
    if (items.length === 0 && itemList.length > 0) {
      const m = matchItems(g.item, itemList);
      if (m.ambiguous.length > 0) {
        // 어느 메뉴를 말한 건지 알 수 없으면 임의로 고르지 않고 되묻는다
        rejected.push({ reason: "item_ambiguous", subject, candidates: m.ambiguous.slice(0, 4) });
        continue;
      }
      items = m.ids;
    }
    if (items.length === 0) {
      rejected.push({ reason: "item_not_found", subject });
      continue;
    }
    const eaters = new Set(g.eaterIds.filter((id) => participantIds.includes(id)));
    if (eaters.size === 0) {
      rejected.push({ reason: "person_not_found" });
      continue;
    }
    if (countUnknown(g.eaterIds, participantIds) > 0) rejected.push({ reason: "person_not_found" });
    for (const pid of participantIds) {
      if (eaters.has(pid)) continue;
      for (const itemId of items) raw.push({ participantId: pid, type: "exclude_item", value: itemId });
    }
    out.push({ kind: "only_eaters", itemIds: items, memberIds: [...eaters] });
  }
  return { raw, rejected, groups: out };
}

/** "A만 술 마셨어"를 화면에 말한 그대로 보여 줄 묶음. 마신 사람이 없거나 전원이면 만들지 않는다. */
export function drinkersGroup(drinkerIds: string[], participantIds: string[]): RuleGroup | null {
  const members = [...new Set(drinkerIds.filter((id) => participantIds.includes(id)))];
  if (members.length === 0 || members.length === participantIds.length) return null;
  return { kind: "only_drinkers", itemIds: [], memberIds: members };
}

/** 같은 이유·종류·대상은 한 번만 남긴다 */
export function dedupeRejected(list: RejectedRule[]): RejectedRule[] {
  return list.filter(
    (r, i) => list.findIndex((x) => x.reason === r.reason && x.ruleType === r.ruleType && x.subject === r.subject) === i,
  );
}

/**
 * AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시킨다.
 * 버린 규칙은 이유와 함께 돌려줘서 화면이 "반영하지 못한 부분"으로 보여 줄 수 있게 한다.
 * hasRound2가 false면(2차 영수증 없음) 1차·2차 조건은 쓸 수 없고,
 * hasAlcohol이 false면(모든 차수에 술 항목이 없음) "술 안 마심"은 쓸 수 없다. (참석자 카드의 칩을 숨기는 기준과 같다)
 */
export function sanitizeRules(
  raw: RawRule[],
  participantIds: Set<string>,
  itemIds: Set<string>,
  hasRound2: boolean,
  hasAlcohol: boolean,
  /** 영수증에 실제로 있는 종류. 주면 없는 종류(음료·음식·기타)의 "빼고" 규칙은 category_not_found로 알린다 */
  presentCategories?: Set<string>,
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
      if (r.value === "alcohol" && !hasAlcohol) rejected.push({ reason: "no_alcohol", ruleType });
      else if (r.value !== "alcohol" && presentCategories && CATEGORIES.includes(r.value as Category) && !presentCategories.has(r.value))
        rejected.push({ reason: "category_not_found", ruleType, subject: CATEGORY_NAMES[r.value as Category] });
      else if (CATEGORIES.includes(r.value as Category)) rule = { participantId: r.participantId, type: ruleType, value: r.value as Category };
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
