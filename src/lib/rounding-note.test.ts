import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { roundingExplanation } from "./format";
import type { Item, Participant } from "./types";

describe("roundingExplanation: 선택한 옵션의 의미를 항상 보여 준다", () => {
  it("그대로 / 10원 / 100원 문구", () => {
    expect(roundingExplanation({ unit: 1 })).toBe("1원 단위까지 정확히 나눠요");
    expect(roundingExplanation({ unit: 10 })).toBe("각자 금액을 10원 단위로 올려서, 남는 돈은 총무가 덜 내요");
    expect(roundingExplanation({ unit: 100 })).toBe("각자 금액을 100원 단위로 올려서, 남는 돈은 총무가 덜 내요");
  });
});

describe("총무는 원 단위 처리로 더 내는 일이 없다 (그래서 '더 내요' 문구가 없다)", () => {
  it("여러 금액·인원·단위에서 총무의 조정액은 항상 0 이하", () => {
    const item = (t: number): Item => ({ id: "i", name: "음식", quantity: 1, unitPrice: t, totalPrice: t, category: "food", round: 1 });
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 500; k++) {
      const n = 2 + Math.floor(rnd() * 7);
      const people: Participant[] = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}` }));
      const total = 1000 + Math.floor(rnd() * 200000);
      for (const unit of [1, 10, 100] as const) {
        const r = calculate([item(total)], people, [], { unit });
        expect(r.people.find((p) => p.isOrganizer)!.adjustment).toBeLessThanOrEqual(0);
      }
    }
  });
});
