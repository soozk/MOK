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

/** "결과 보기"를 눌렀을 때 먼저 알려야 하는 것 */
export type ResultGuard = "unapplied" | "zero";

/**
 * 마지막 적용 뒤에 문장이 바뀌었으면 "unapplied", 적용했는데 조건이 하나도 없으면 "zero", 아니면 null.
 */
export function decideResultGuard(input: { text: string; lastApplied: string | null; ruleCount: number }): ResultGuard | null {
  const t = input.text.trim();
  if (t && t !== input.lastApplied) return "unapplied";
  if (input.lastApplied !== null && input.ruleCount === 0) return "zero";
  return null;
}

/**
 * 결과 보기 버튼을 눌렀을 때 할 일. 안내 박스에는 버튼이 없고, 박스가 떠 있는 상태에서 같은 상황이면
 * 한 번 더 누르는 것이 "이대로 넘어가겠다"는 뜻이다. 상황이 바뀌었으면 박스를 새로 판단한다.
 * - "go": 결과로 넘어간다 / "show": 이 안내 박스를 띄운다(안 넘어감)
 */
export function resultCtaAction(
  shown: ResultGuard | null,
  current: ResultGuard | null,
): { action: "go" } | { action: "show"; guard: ResultGuard } {
  if (current === null) return { action: "go" };
  if (shown === current) return { action: "go" };
  return { action: "show", guard: current };
}

/** 박스가 떠 있는 동안(지금 상황과 같을 때) CTA 글자 */
export function resultCtaLabel(shown: ResultGuard | null, current: ResultGuard | null): string {
  return shown !== null && shown === current ? "이대로 결과 보기" : "결과 보기";
}

export const RESULT_GUARD_COPY: Record<ResultGuard, { title: string; hint: string }> = {
  unapplied: { title: "말로 설명한 조건을 아직 적용하지 않았어요", hint: "적용하기를 누르지 않으면 반영되지 않아요" },
  zero: { title: "적용된 조건이 없어요", hint: "이대로 넘어가면 모두 똑같이 나눠요" },
};
