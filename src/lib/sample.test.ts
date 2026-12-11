import { describe, expect, it } from "vitest";
import { SAMPLES, SAMPLE_PEOPLE } from "./sample";

describe("샘플 영수증", () => {
  it.each(Object.entries(SAMPLES))("%s: 항목 합계가 영수증 합계와 같고 수량×단가가 맞다", (_kind, { receipt }) => {
    expect(receipt.items.reduce((s, i) => s + i.totalPrice, 0)).toBe(receipt.total);
    for (const i of receipt.items) expect(i.quantity * i.unitPrice).toBe(i.totalPrice);
  });

  it("카페 샘플: cafe 영수증, 참석자 4명이 시킨 음료 4개 + 같이 먹는 디저트", () => {
    const cafe = SAMPLES.cafe.receipt;
    expect(cafe.receipt_type).toBe("cafe");
    expect(SAMPLE_PEOPLE).toHaveLength(4);
    expect(cafe.items.filter((i) => i.category === "drink")).toHaveLength(4);
    expect(cafe.items.some((i) => i.category === "food")).toBe(true);
    expect(cafe.total).toBe(37000);
  });

  it("고깃집 샘플은 restaurant", () => {
    expect(SAMPLES.restaurant.receipt.receipt_type).toBe("restaurant");
  });
});
