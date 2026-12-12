/**
 * 영수증의 옵션 줄을 바로 위 메뉴에 붙인다. 예: 하프앤하프R 24,000원 아래의
 * "(선택)사나운버섯피자 0원", "(선택)더블치즈베이컨 0원", "()R사이즈 레터링불가 0원" →
 * "하프앤하프R (사나운버섯피자·더블치즈베이컨)" 24,000원 한 줄.
 *
 * - 옵션 줄 = 이름이 접두 기호로 시작하는 줄. 기호 없이 0원인 줄("서비스 계란찜")은 따로 나온 메뉴라 건드리지 않는다.
 * - 옵션 줄의 금액은 이름에 보이든 안 보이든 위 메뉴 totalPrice에 반드시 더한다(줄 합계 기준).
 * - 이름에 보여 주는 것은 선택 옵션 표시("(선택)"·"[선택]"·"(옵션)"·"[옵션]")가 붙은 줄뿐이다. 사이즈·안내 문구("()R사이즈 레터링불가")는 이름에 넣지 않는다.
 * - 위 메뉴가 없는 첫 줄의 옵션은 붙일 곳이 없어 그대로 둔다.
 */
export interface OptionItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

/** 이름에 보여 주는 선택 옵션 표시 */
const SHOWN_PREFIX = /^(?:\(선택\)|\[선택\]|\(옵션\)|\[옵션\])\s*/;
/** 옵션 줄 접두 기호(보여 주지 않는 것 포함). "-"는 할인 줄과 헷갈려 넣지 않는다 */
const OPTION_PREFIX = /^(?:\(선택\)|\[선택\]|\(옵션\)|\[옵션\]|\(\)|\[\]|[+└┗↳ㄴ])\s*/;

export function isOptionLine(name: string): boolean {
  return OPTION_PREFIX.test(name.trim());
}

export function mergeOptionLines<T extends OptionItem>(items: T[]): T[] {
  const out: T[] = [];
  const shown: string[][] = []; // out과 같은 순서: 메뉴마다 이름에 붙일 옵션 이름
  for (const item of items) {
    const name = item.name.trim();
    const parentIdx = out.length - 1;
    if (isOptionLine(name) && parentIdx >= 0) {
      const parent = out[parentIdx];
      if (SHOWN_PREFIX.test(name)) {
        const optionName = name.replace(SHOWN_PREFIX, "").trim();
        if (optionName && !shown[parentIdx].includes(optionName)) shown[parentIdx].push(optionName);
      }
      const total = parent.totalPrice + item.totalPrice;
      out[parentIdx] = {
        ...parent,
        totalPrice: total,
        // 계산은 totalPrice만 쓴다. 단가는 표시·수량 수정용이라 수량으로 나눠 반올림한다.
        unitPrice: item.totalPrice === 0 ? parent.unitPrice : Math.round(total / Math.max(1, parent.quantity)),
      };
      continue;
    }
    out.push({ ...item });
    shown.push([]);
  }
  return out.map((item, i) => (shown[i].length ? { ...item, name: `${item.name.trim()} (${shown[i].join("·")})` } : item));
}
