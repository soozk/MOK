import { payersFor } from "./calc";
import { eulReul } from "./format";
import type { CalcResult, Item, Participant, Rule } from "./types";

/** 결과 보기가 꺼지는 이유. hint가 있으면 "문제 + 할 일" 안내 상자(첫 줄 text, 둘째 줄 hint), 없으면 한 줄 글자 */
export type Blocker = { text: string; hint?: string };

/** 같은 이름 안내. 결과 보기 위 안내와 참석자 입력 아래 상자가 같은 문구를 쓴다 */
export const DUPLICATE_NAME_NOTICE: Blocker = {
  text: "같은 이름이 있어요",
  hint: "이름 뒤에 글자를 붙여 구분해 주세요 (예: 서정A, 서정B)",
};

/** 비는 차수에 맞춰 해제할 칩 이름을 말한다. 1차가 비면 '2차만', 2차가 비면 '1차만', 둘 다 비면 둘 다. 빼고 나누기는 항상 */
function emptyRoundHint(rounds: number[]): string {
  const chips = [...new Set(rounds.map((r) => `${r === 1 ? 2 : 1}차만`))].sort().map((c) => `'${c}'`);
  const list = chips.length > 1 ? chips.join("·") + "·'빼고 나누기'" : `${chips[0]}이나 '빼고 나누기'`;
  return `${list}를 한 명 이상 해제해 주세요`;
}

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
  /** 조건 목록(낼 사람이 없는 항목의 원인이 "안 먹음"인지 가린다). 없으면 일반 문구 */
  rules?: Rule[];
  /** 지금 보고 있는 참석자 화면 모드(할 일 문구가 칩 이름에 맞게 바뀐다). 기본 사람별 */
  mode?: "by_person" | "by_menu";
}): Blocker | null {
  const { participants, items, result } = input;
  const names = participants.map((p) => p.name.trim());
  if (!names[0]) return { text: "친구들이 알아볼 수 있게 내 이름을 넣어 주세요" };
  if (names.some((n) => !n)) return { text: "이름이 빈 참석자가 있어요", hint: "이름을 넣거나 ×를 눌러 빼 주세요" };
  if (participants.length < 2) return { text: "함께한 사람을 한 명 이상 추가해 주세요" };
  if (new Set(names).size !== names.length) return DUPLICATE_NAME_NOTICE;

  const emptyRounds = result.warnings.flatMap((w) => (w.type === "round_without_attendees" ? [w.round] : []));
  if (emptyRounds.length > 0) {
    return { text: `${emptyRounds.map((r) => `${r}차`).join("·")}에 참석한 사람이 없어요`, hint: emptyRoundHint(emptyRounds) };
  }

  const unpaid = result.warnings.flatMap((w) => (w.type === "item_without_payers" ? [w.itemId] : []));
  if (unpaid.length > 0) {
    const unpaidItems = items.filter((i) => unpaid.includes(i.id));
    if (input.hasAlcoholExclusion && unpaidItems.every((i) => i.category === "alcohol")) {
      return { text: "술값을 낼 사람이 없어요", hint: "술을 마신 사람의 '술 안 마심'을 눌러 해제해 주세요" };
    }
    const shown = unpaidItems.slice(0, 2).map((i) => i.name).join(", ");
    const more = unpaidItems.length > 2 ? ` 외 ${unpaidItems.length - 2}개` : "";
    const text = `${shown}${more}을(를) 낼 사람이 없어요`;
    // 원인이 "안 먹음"(exclude_item)뿐이면 그 칩 이름으로, 아니면 일반 조건 문구로 할 일을 말한다.
    const rules = input.rules ?? [];
    const byExcludeItem = (i: Item) =>
      rules.some((r) => r.type === "exclude_item" && r.value === i.id) &&
      payersFor(i, participants, rules.filter((r) => !(r.type === "exclude_item" && r.value === i.id))).length > 0;
    if (unpaidItems.every(byExcludeItem)) {
      const name = unpaidItems[0].name;
      return {
        text,
        hint:
          input.mode === "by_menu"
            ? `${name}${eulReul(name)} 먹은 사람을 한 명 이상 눌러 주세요`
            : `'안 먹은 메뉴'에서 ${name}${eulReul(name)} 한 명 이상 해제해 주세요`,
      };
    }
    return { text, hint: "'1차만'이나 '빼고 나누기' 같은 조건을 한 명 이상 해제해 주세요" };
  }

  if (!result.balanced) return { text: "계산한 합계가 총 금액과 달라요", hint: "최근에 건 조건을 해제해 다시 확인해 주세요" };
  return null;
}
