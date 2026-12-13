import type { RulesOutput } from "./ai";
import {
  countUnknown,
  dedupeRejected,
  drinkersGroup,
  expandOnlyCategory,
  expandOnlyDrinkers,
  expandOnlyEaters,
  sanitizeRules,
  splitCategoryEaters,
  type RejectedRule,
} from "./sanitize-rules";

/**
 * AI가 해석한 결과(RulesOutput)를 실제 참석자·항목에 맞는 규칙으로 바꾼다. (/api/parse-rules가 쓴다)
 * AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시키고, 버린 규칙은 이유와 함께 알려 준다.
 */
export function resolveParsedRules(
  out: RulesOutput,
  participants: { id: string; name: string }[],
  items: { id: string; name: string; category: string; round: number }[],
) {
  const participantIds = participants.map((p) => String(p.id));
  const itemIdSet = new Set(items.map((i) => String(i.id)));
  // "A만 술 마셨어", "A만 음료 마셨어", "A만 콜라 마셨어"를 사람별 규칙으로 펼친다. 참석자·메뉴를 못 찾으면 조용히 버리지 않고 이유로 알린다.
  const expansionRejected: RejectedRule[] = [];
  if (out.onlyDrinkers.length > 0 && countUnknown(out.onlyDrinkers, participantIds) > 0) {
    expansionRejected.push({ reason: "person_not_found" });
  }
  // AI가 "음료"·"음식" 같은 종류 말을 메뉴로 보냈으면 메뉴 이름으로 찾지 않고 종류 규칙으로 돌린다.
  const split = splitCategoryEaters(out.onlyEaters);
  const categories = expandOnlyCategory([...out.onlyCategory, ...split.categories], participantIds);
  expansionRejected.push(...categories.rejected);
  const eaters = expandOnlyEaters(
    split.eaters,
    participantIds,
    itemIdSet,
    items.map((i) => ({ id: String(i.id), name: String(i.name) })),
  );
  expansionRejected.push(...eaters.rejected);
  const { rules, rejected: dropped } = sanitizeRules(
    [...out.rules, ...expandOnlyDrinkers(out.onlyDrinkers, participantIds), ...categories.raw, ...eaters.raw],
    new Set(participantIds),
    itemIdSet,
    items.some((i) => Number(i.round) === 2),
    items.some((i) => i.category === "alcohol"),
    new Set(items.map((i) => String(i.category))),
  );
  const rejected = dedupeRejected([
    ...dropped,
    ...expansionRejected,
    ...out.rejected.map((r) => ({ reason: r.reason, subject: r.subject.trim().slice(0, 20) || undefined })),
  ]);
  // 규칙도 없고 이유도 없으면 화면에 보여 줄 안내가 없으므로 "이해하지 못함"으로 알린다.
  if (rules.length === 0 && rejected.length === 0) rejected.push({ reason: "not_understood" });
  // 말한 단위(묶음)도 함께 보낸다. 화면이 "콜라: 서정만 먹음"처럼 말한 그대로 보여 주고 ×로 한꺼번에 뺀다.
  const drinkers = drinkersGroup(out.onlyDrinkers, participantIds);
  const groups = [...(drinkers ? [drinkers] : []), ...eaters.groups];
  return { rules, rejected, groups };
}
