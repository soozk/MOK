import type { Participant } from "./types";

/**
 * 참석자 화면의 입력 규칙. 내 이름(총무)과 함께한 사람은 입력 순서에 제한이 없다.
 * - 함께한 사람은 내 이름이 비어 있어도 추가할 수 있고, 추가한 사람의 카드는 바로 보인다.
 * - 총무 카드는 내 이름을 넣으면 맨 위에 생긴다.
 * - 내 이름은 "결과 보기"를 누를 때만 필수로 확인한다(nextBlocker).
 * - 말로 설명하기는 "나"를 총무로 해석하므로 내 이름과 함께한 사람 1명 이상이 있을 때 열린다.
 */

/** "서정, 예은 소정"처럼 쉼표·공백으로 구분된 여러 이름 */
export function splitNames(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((n) => n.trim())
    .filter(Boolean);
}

export type AddPeopleResult =
  | { ok: true; participants: Participant[]; added: number }
  | { ok: false; reason: "empty" }
  | { ok: false; reason: "duplicate"; name: string };

/** 함께한 사람을 추가한다. 첫 칸(총무)의 이름이 비어 있어도 추가된다. 이미 있는 이름이면 막는다. */
export function addPeople(participants: Participant[], raw: string, makeId: () => string): AddPeopleResult {
  const incoming = splitNames(raw);
  if (incoming.length === 0) return { ok: false, reason: "empty" };
  const existing = new Set(participants.map((p) => p.name.trim()));
  const dup = incoming.find((n) => existing.has(n));
  if (dup) return { ok: false, reason: "duplicate", name: dup };
  const added = incoming.slice(0, 50).map((n) => ({ id: makeId(), name: n.slice(0, 20) }));
  return { ok: true, participants: [...participants, ...added], added: added.length };
}

/** 화면에 보일 참석자: 총무(첫 칸)는 이름을 넣었을 때만. 함께한 사람은 항상 */
export function visibleParticipants(participants: Participant[]): Participant[] {
  return participants.filter((p, i) => i > 0 || p.name.trim() !== "");
}

/** 말로 설명하기를 열 수 있는지와, 못 열 때 알려 줄 안내 */
export function nlReadiness(participants: Participant[]): { ready: boolean; hint: string | null } {
  const organizerNamed = (participants[0]?.name.trim() ?? "") !== "";
  const hasOthers = participants.length >= 2;
  if (!organizerNamed || !hasOthers) return { ready: false, hint: "내 이름과 함께한 사람을 넣으면 말로 설명할 수 있어요" };
  if (participants.some((p) => !p.name.trim())) return { ready: false, hint: "참석자 이름을 모두 넣으면 말로 설명할 수 있어요" };
  return { ready: true, hint: null };
}
