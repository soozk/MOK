import { eatingSummary } from "./eating-groups";
import { CATEGORY_LABEL } from "./format";
import type { Item, Participant, Rule } from "./types";

/**
 * 메뉴별로 먹은 사람 고르기. 저장은 사람별 모드와 같은 exclude_item 규칙 그대로다.
 * 화면에서는 "고른 사람 = 먹은 사람"이고, 아무도 고르지 않으면 전원이 먹은 것이다.
 */

/** 사람별 조건 때문에 이 항목에서 이미 빠져 있다면 그 이유(칩을 비활성으로 보여 주고 안내한다). 아니면 null. */
export function autoExcludedLabel(person: Participant, item: Item, rules: Rule[]): string | null {
  const mine = rules.filter((r) => r.participantId === person.id);
  if (mine.some((r) => r.type === "exempt")) return "빼고 나누기";
  const only = mine.find((r) => r.type === "only_round");
  if (only && only.value !== item.round) return `${only.value}차만`;
  const cat = mine.find((r) => r.type === "exclude_category" && r.value === item.category);
  if (cat && cat.type === "exclude_category") return cat.value === "alcohol" ? "술 안 마심" : `${CATEGORY_LABEL[cat.value]} 빼고`;
  return null;
}

export interface MenuState {
  /** 사람별 조건으로 이미 빠져 있어 고를 수 없는 사람과 그 이유 */
  blocked: { id: string; label: string }[];
  /** 칩이 켜진 사람(= 이 사람들만 먹음). 비어 있으면 전원이 먹음 */
  selectedIds: string[];
  /** 접힌 카드 요약. 반영 박스와 같은 문구 함수를 쓴다: "전원" / "서정만 먹음" / "수진 빼고 먹음" */
  summary: string;
  /** 전원이 아닌 예외가 있는지 */
  hasException: boolean;
}

export function menuState(item: Item, participants: Participant[], rules: Rule[]): MenuState {
  const blocked = participants.flatMap((p) => {
    const label = autoExcludedLabel(p, item, rules);
    return label ? [{ id: p.id, label }] : [];
  });
  const blockedIds = new Set(blocked.map((b) => b.id));
  const eligible = participants.filter((p) => !blockedIds.has(p.id));
  const excluded = new Set(
    eligible.filter((p) => rules.some((r) => r.participantId === p.id && r.type === "exclude_item" && r.value === item.id)).map((p) => p.id),
  );
  const selectedIds = excluded.size === 0 ? [] : eligible.filter((p) => !excluded.has(p.id)).map((p) => p.id);
  const eaters = participants.filter((p) => !blockedIds.has(p.id) && !excluded.has(p.id));
  const others = participants.filter((p) => blockedIds.has(p.id) || excluded.has(p.id));
  const nm = (p: Participant) => p.name.trim() || "?";
  return {
    blocked,
    selectedIds,
    summary: eatingSummary(eaters.map(nm), others.map(nm), item.category === "alcohol" ? "마심" : "먹음"),
    hasException: others.length > 0,
  };
}

/** "전원" 칩: 이 항목의 exclude_item을 모두 지워 예외 없는 상태(전원)로 되돌린다. */
export function selectEveryone(item: Item, rules: Rule[]): Rule[] {
  return rules.filter((r) => !(r.type === "exclude_item" && r.value === item.id));
}

/**
 * 사람 한 명의 칩을 눌렀을 때의 새 규칙 목록.
 * 고른 사람이 없으면 전원, 한 명 이상이면 그 사람들만 먹은 것으로 보고 나머지에게 exclude_item을 붙인다.
 * 모두 고르거나 모두 끄면 예외가 없는 것(전원)이라 이 항목의 exclude_item을 모두 지운다.
 */
export function toggleEater(item: Item, participants: Participant[], rules: Rule[], personId: string): Rule[] {
  const { blocked, selectedIds } = menuState(item, participants, rules);
  if (blocked.some((b) => b.id === personId)) return rules;
  const eligible = participants.filter((p) => !blocked.some((b) => b.id === p.id));
  const next = selectedIds.includes(personId) ? selectedIds.filter((id) => id !== personId) : [...selectedIds, personId];
  const kept = rules.filter((r) => !(r.type === "exclude_item" && r.value === item.id));
  if (next.length === 0 || next.length === eligible.length) return kept;
  return [
    ...kept,
    ...eligible.filter((p) => !next.includes(p.id)).map((p): Rule => ({ participantId: p.id, type: "exclude_item", value: item.id })),
  ];
}

/** 메뉴별 보기에서 메뉴가 이 개수 이하면 카드를 접지 않고 먹은 사람 칩을 처음부터 보여 준다(넘으면 접힌 카드) */
export const MENU_EXPAND_LIMIT = 12;

/** 받침 유무. 한글이 아니면(영문·숫자 등) 받침이 없는 것으로 본다 */
function hasBatchim(word: string): boolean {
  const ch = word.trim().slice(-1).charCodeAt(0);
  return ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
}

/**
 * 말로 설명하기 입력 예시. 카페는 메뉴마다 먹은 사람이 다르다는 점을 보여 주는 예시를 쓴다.
 * 그 밖은 실제 참석자 중 총무가 아닌 앞의 두 명 이름을 받침에 맞는 조사로 쓴다
 * (받침 있으면 "서정이랑 ○○이만", 없으면 "선유랑 ○○만"). 이름 있는 그 두 명이 없으면 고정 예시.
 */
export function nlPlaceholder(kind: "cafe" | "general", participants: { name: string }[]): string {
  if (kind === "cafe") return "예: 수진은 아메리카노, 서정은 라떼 마셨어";
  const [a, b] = participants.slice(1, 3).map((p) => p.name.trim());
  if (!a || !b) return "예: 예은이랑 소정이만 술 마셨어";
  return `예: ${a}${hasBatchim(a) ? "이랑" : "랑"} ${b}${hasBatchim(b) ? "이" : ""}만 술 마셨어`;
}
