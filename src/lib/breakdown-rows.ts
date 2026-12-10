import { applyRounding } from "./calc";
import type { PersonResult, RoundingOption } from "./types";

/** 부호가 있는 금액 표시: +1원 / −2원 (0은 쓰지 않는다) */
export function signedWon(n: number): string {
  return `${n > 0 ? "+" : "−"}${Math.abs(Math.round(n)).toLocaleString("ko-KR")}원`;
}

export interface BreakdownDisplay {
  /** 항목 줄: 반올림한 원 단위 금액 */
  lines: { itemId: string; shown: number }[];
  /** 항목 줄 합계와 올림한 내 몫(원 미만 처리) 사이의 차이. 0이면 줄을 숨긴다. */
  subWonDiff: number;
  /** 10원·100원 단위 올림으로 더해진 금액. 1원 단위이거나 0이면 줄을 숨긴다. */
  unitDiff: number;
}

/**
 * 계산(calc.ts)은 그대로 두고, 화면에 보이는 항목 줄을 원 단위로 반올림해 보여 줄 때
 * 줄 합계와 내 몫이 눈으로 맞도록 차이를 별도 줄로 만든다.
 *   항목 줄 합계 + 원 미만 정리 + N원 단위 정리 (+ 총무의 차액 조정) = 내 몫
 */
export function breakdownDisplay(person: PersonResult, rounding: RoundingOption): BreakdownDisplay {
  const lines = person.lines.map((l) => ({ itemId: l.itemId, shown: Math.round(l.share) + 0 })); // + 0: -0 방지
  const sum = lines.reduce((s, l) => s + l.shown, 0);
  // 원 미만만 올림한 값 → 그다음 10원·100원 단위로 올림한 값(= 총무 차액 조정 전 금액)
  const wonCeil = applyRounding(person.rawAmount, { unit: 1 });
  const rounded = person.amount - person.adjustment;
  return {
    lines,
    subWonDiff: wonCeil - sum,
    unitDiff: rounding.unit > 1 ? rounded - wonCeil : 0,
  };
}
