import type { CalcResult, Item, Participant } from "./types";

/** 결과 보기가 꺼지는 이유. hint가 있으면 "문제 + 할 일" 안내 상자(첫 줄 text, 둘째 줄 hint), 없으면 한 줄 글자 */
export type Blocker = { text: string; hint?: string };

/**
 * "결과 보기"가 꺼지는 이유와 해결 방법을 한 줄로 돌려준다. 켜져 있으면 null.
 * canNext(참석자 2명 이상·이름 있음·중복 없음·계산이 맞음)와 같은 조건을 같은 순서로 본다.
 */
export function nextBlocker(input: {
  participants: Participant[];
  items: Item[];
  result: CalcResult;
  /** 말로 설명하기·칩으로 "술 안 마심"이 하나라도 걸려 있는지 */
  hasAlcoholExclusion: boolean;
}): Blocker | null {
  const { participants, items, result } = input;
  const names = participants.map((p) => p.name.trim());
  if (!names[0]) return { text: "친구들이 알아볼 수 있게 내 이름을 넣어 주세요" };
  if (names.some((n) => !n)) return { text: "이름이 빈 참석자가 있어요 · 이름을 넣거나 ✕로 빼 주세요" };
  if (participants.length < 2) return { text: "함께한 사람을 한 명 이상 추가해 주세요" };
  if (new Set(names).size !== names.length) return { text: "같은 이름이 있어요 · 이름 뒤에 구분자를 붙여 주세요 (예: 서정A)" };

  const emptyRounds = result.warnings.flatMap((w) => (w.type === "round_without_attendees" ? [w.round] : []));
  if (emptyRounds.length > 0) {
    return { text: `${emptyRounds.map((r) => `${r}차`).join("·")}에 참석한 사람이 없어요 · 한 명 이상 남겨 주세요` };
  }

  const unpaid = result.warnings.flatMap((w) => (w.type === "item_without_payers" ? [w.itemId] : []));
  if (unpaid.length > 0) {
    const unpaidItems = items.filter((i) => unpaid.includes(i.id));
    if (input.hasAlcoholExclusion && unpaidItems.every((i) => i.category === "alcohol")) {
      return { text: "술값을 낼 사람이 없어요", hint: "술을 마신 사람의 '술 안 마심'을 눌러 해제해 주세요" };
    }
    const shown = unpaidItems.slice(0, 2).map((i) => i.name).join(", ");
    const more = unpaidItems.length > 2 ? ` 외 ${unpaidItems.length - 2}개` : "";
    return { text: `${shown}${more}을(를) 낼 사람이 없어요 · 이 항목을 낼 사람을 한 명 이상 남겨 주세요` };
  }

  if (!result.balanced) return { text: "금액 합계가 맞지 않아요 · 조건을 확인해 주세요" };
  return null;
}
