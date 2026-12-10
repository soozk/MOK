import { calculate, itemsTotal } from "./calc";
import { nextBlocker } from "./next-blocker";
import type { Draft } from "./types";

/**
 * 단계 화면에 주소로 바로 들어오거나(새로고침·뒤로 가기·저장된 상태 복원 포함) 앞 단계를 건너뛰었을 때,
 * 이 단계를 열 수 없는 상태면 돌려보낼 주소를 알려 준다. 열 수 있으면 null.
 * 각 단계의 "다음" 버튼이 꺼지는 조건과 같은 기준이다.
 */

/** 항목 확인 → 참석자: 항목이 있고, 이름이 모두 있고, 총 금액이 0원보다 커야 한다. */
export function itemsAreReady(d: Pick<Draft, "items">): boolean {
  return d.items.length > 0 && d.items.every((i) => i.name.trim() !== "") && itemsTotal(d.items) > 0;
}

/** 참석자 화면(/new/people)에 들어올 수 있는지 */
export function peopleStepRedirect(d: Draft): string | null {
  return itemsAreReady(d) ? null : "/new/items";
}

/** 결과 화면(/new/result)에 들어올 수 있는지: 참석자 화면의 "결과 보기"가 켜지는 조건과 같다. */
export function resultStepRedirect(d: Draft): string | null {
  const before = peopleStepRedirect(d);
  if (before) return before;
  const blocker = nextBlocker({
    participants: d.participants,
    items: d.items,
    result: calculate(d.items, d.participants, d.rules, d.rounding),
    hasAlcoholExclusion: d.rules.some((r) => r.type === "exclude_category" && r.value === "alcohol"),
  });
  return blocker ? "/new/people" : null;
}
