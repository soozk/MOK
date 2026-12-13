import type { Category } from "./types";

/**
 * 영수증 인식(AI)이 콜라·사이다 같은 음료를 "food"로 돌려주는 경우를 고친다.
 * 이름이 분명한 무알코올 음료이고 AI가 음식(food)이라고 했을 때만 음료(drink)로 바꾼다. 술·기타로 분류된 것은 건드리지 않는다.
 * 이름 앞뒤의 규격(500ml, 제로, 캔 등)은 무시하고, 이름이 음료 단어로 시작하거나 끝나는 경우만 본다.
 */
const DRINK_WORDS =
  "콜라|제로콜라|사이다|제로사이다|탄산수|탄산음료|토닉워터|환타|스프라이트|펩시|주스|쥬스|에이드|아메리카노|카페라떼|라떼|카푸치노|커피|아이스티|스무디|식혜|생수|미네랄워터|우유|두유|음료수|음료|보리차|옥수수차|녹차|홍차|밀크티";
const DRINK = new RegExp(`^(${DRINK_WORDS})$`);

const strip = (name: string) =>
  name
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, "") // 괄호 안 설명
    .replace(/[\s·_\-+.]/g, "")
    .replace(/\d+(\.\d+)?(ml|l|cc|oz|병|캔|잔|개|팩)?$/g, "") // 용량·수량 꼬리
    .replace(/(제로|라이트|캔|병|ice|hot|아이스|핫)/g, "");

export function fixDrinkCategory<T extends { name: string; category: Category }>(items: T[]): T[] {
  return items.map((i) => (i.category === "food" && DRINK.test(strip(i.name)) ? { ...i, category: "drink" as const } : i));
}
