import { describe, expect, it } from "vitest";
import { stripCategoryTail } from "./item-name";

describe("stripCategoryTail: 이름 끝의 분류 꼬리만 뗀다", () => {
  it.each([
    ["버터카레맛 감자칩:기타", "버터카레맛 감자칩"],
    ["버터카레맛 감자칩 : 기타", "버터카레맛 감자칩"],
    ["버터카레맛 감자칩：기타", "버터카레맛 감자칩"],
    ["삼각김밥:식품", "삼각김밥"],
    ["콜라:음료", "콜라"],
    ["참이슬:주류", "참이슬"],
    ["종량제봉투:생활용품", "종량제봉투"],
    ["새우깡:식품:기타", "새우깡"],
    ["우유:기타  ", "우유"],
  ])("%s → %s", (input, expected) => {
    expect(stripCategoryTail(input)).toBe(expected);
  });

  it.each(["세트:A", "런치:2인", "아메리카노(ICE)", "기타", "기타 메뉴", "1:1 쿠폰", "라면:기타맛", "감자칩"])(
    "%s 는 그대로",
    (input) => {
      expect(stripCategoryTail(input)).toBe(input);
    },
  );

  it("분류 단어뿐이면 이름이 비지 않게 그대로 둔다", () => {
    expect(stripCategoryTail(":기타")).toBe(":기타");
  });
});
