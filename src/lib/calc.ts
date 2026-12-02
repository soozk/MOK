import type {
  BreakdownLine,
  CalcResult,
  CalcWarning,
  Item,
  ItemKind,
  Participant,
  PersonResult,
  Round,
  RoundingOption,
  Rule,
} from "./types";

/**
 * 정산 계산은 모두 이 파일의 순수 함수에서 결정적으로 수행한다.
 * AI는 금액을 계산하지 않는다.
 *
 * - 일반 항목: 그 항목을 부담하는 사람끼리 나눈다.
 * - 부가세·봉사료: 해당 차수 참석자끼리 균등하게 나눈다.
 * - 할인·서비스(0원 이하): 전체 인원이 나눈다.
 * - 차액: 총무 외 참석자는 반올림 규칙으로 맞추고, 남는 차액은 총무 몫에서 조정한다.
 */

const FEE_PATTERN = /(부가세|부가가치세|봉사료|서비스\s*차지|service\s*charge|\bvat\b|\btax\b)/i;
const EPSILON = 1e-6;

export function classifyItem(item: Pick<Item, "name" | "totalPrice">): ItemKind {
  if (item.totalPrice <= 0) return "discount";
  if (FEE_PATTERN.test(item.name)) return "fee";
  return "item";
}

export function roundsOf(items: Item[]): Round[] {
  const set = new Set<Round>(items.map((i) => i.round));
  return ([1, 2] as Round[]).filter((r) => set.has(r));
}

function rulesFor(rules: Rule[], participantId: string) {
  return rules.filter((r) => r.participantId === participantId);
}

export function isExempt(rules: Rule[], participantId: string): boolean {
  return rulesFor(rules, participantId).some((r) => r.type === "exempt");
}

/** 해당 차수에 참석했는지. only_round 규칙이 있으면 그 차수만 참석. */
export function attendsRound(rules: Rule[], participantId: string, round: Round): boolean {
  const only = rulesFor(rules, participantId).filter((r) => r.type === "only_round");
  if (only.length === 0) return true;
  return only.some((r) => r.value === round);
}

/** 이 항목을 누가 나눠 내는지 (participant id 목록, 참석자 순서 유지) */
export function payersFor(item: Item, participants: Participant[], rules: Rule[]): string[] {
  const kind = classifyItem(item);
  return participants
    .filter((p) => {
      const mine = rulesFor(rules, p.id);
      if (mine.some((r) => r.type === "exempt")) return false;
      if (mine.some((r) => r.type === "exclude_item" && r.value === item.id)) return false;
      if (kind === "discount") return true;
      if (!attendsRound(rules, p.id, item.round)) return false;
      if (kind === "fee") return true;
      return !mine.some((r) => r.type === "exclude_category" && r.value === item.category);
    })
    .map((p) => p.id);
}

export function applyRounding(value: number, option: RoundingOption): number {
  // 부동소수 오차 보정 (예: 3333.3333 * 3 = 9999.9999...)
  const v = Math.round(value * 1e6) / 1e6;
  if (option.unit === 1) return Math.floor(v + EPSILON);
  const scaled = v / option.unit;
  const rounded =
    option.mode === "ceil" ? Math.ceil(scaled - EPSILON) : Math.floor(scaled + EPSILON);
  return rounded * option.unit;
}

export function itemsTotal(items: Item[]): number {
  return items.reduce((sum, i) => sum + i.totalPrice, 0);
}

export function calculate(
  items: Item[],
  participants: Participant[],
  rules: Rule[],
  rounding: RoundingOption = { unit: 1, mode: "floor" },
): CalcResult {
  const warnings: CalcWarning[] = [];
  const total = itemsTotal(items);

  const lines = new Map<string, BreakdownLine[]>(participants.map((p) => [p.id, []]));
  let unallocated = 0;

  for (const round of roundsOf(items)) {
    const attendees = participants.filter(
      (p) => !isExempt(rules, p.id) && attendsRound(rules, p.id, round),
    );
    if (attendees.length === 0 && participants.length > 0) {
      warnings.push({ type: "round_without_attendees", round });
    }
  }

  for (const item of items) {
    const payers = payersFor(item, participants, rules);
    if (payers.length === 0) {
      if (item.totalPrice !== 0) {
        warnings.push({ type: "item_without_payers", itemId: item.id, name: item.name });
      }
      unallocated += item.totalPrice;
      continue;
    }
    const share = item.totalPrice / payers.length;
    for (const id of payers) {
      lines.get(id)!.push({
        itemId: item.id,
        name: item.name,
        kind: classifyItem(item),
        round: item.round,
        totalPrice: item.totalPrice,
        sharedBy: payers.length,
        share,
      });
    }
  }

  const organizerId = participants[0]?.id;
  const people: PersonResult[] = participants.map((p) => {
    const myLines = lines.get(p.id)!;
    const rawAmount = myLines.reduce((s, l) => s + l.share, 0);
    return {
      participantId: p.id,
      name: p.name,
      isOrganizer: p.id === organizerId,
      amount: applyRounding(rawAmount, rounding),
      rawAmount,
      lines: myLines,
      adjustment: 0,
    };
  });

  // 총무가 차액을 흡수: 총무 금액 = (배분된 총액) - (나머지 사람들 합)
  const organizer = people.find((p) => p.isOrganizer);
  if (organizer) {
    const allocated = total - unallocated;
    const others = people
      .filter((p) => !p.isOrganizer)
      .reduce((s, p) => s + p.amount, 0);
    const organizerAmount = allocated - others;
    organizer.adjustment = organizerAmount - applyRounding(organizer.rawAmount, rounding);
    organizer.amount = organizerAmount;
  }

  const sum = people.reduce((s, p) => s + p.amount, 0);
  return {
    people,
    total,
    sum,
    balanced: warnings.length === 0 && sum === total,
    warnings,
  };
}
