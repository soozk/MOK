import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { organizerRoundingNote } from "./format";
import type { Item, Participant } from "./types";

const people = (n: number): Participant[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: i === 0 ? "총무" : `친구${i}` }));
const item = (totalPrice: number): Item => ({ id: "i", name: "음식", quantity: 1, unitPrice: totalPrice, totalPrice, category: "food", round: 1 });
const note = (total: number, n: number, unit: 1 | 10 | 100) => {
  const r = calculate([item(total)], people(n), [], { unit });
  return { text: organizerRoundingNote(r.people.find((p) => p.isOrganizer)), r };
};

describe("organizerRoundingNote: 내는 돈 기준 안내", () => {
  it("참석자 금액이 올림되면 총무가 덜 내요 (바뀐 금액을 함께)", () => {
    // 1,917원 / 3명 = 639원씩이라 딱 떨어진다 → 안내 없음
    expect(note(1917, 3, 1).text).toBeNull();
    // 1,919원 / 3명 = 639.67원 → 참석자는 640원(올림), 총무는 1,919 - 1,280 = 639원
    const a = note(1919, 3, 1);
    expect(a.r.people.map((p) => p.amount)).toEqual([639, 640, 640]);
    expect(a.text).toBe("총무는 1원 덜 내요 (640원 → 639원)");
  });

  it("10원 단위에서도 목록의 총무 금액과 같은 숫자로 안내한다", () => {
    const { text, r } = note(10000, 3, 10); // 3,333.33원씩 → 참석자 3,340원, 총무 3,320원
    const organizer = r.people[0];
    expect(organizer.amount).toBe(3320);
    expect(text).toBe("총무는 13원 덜 내요 (3,333원 → 3,320원)");
  });

  it("총무가 더 내는 경우(반대 방향)에는 '더 내요'로 나온다", () => {
    expect(organizerRoundingNote({ rawAmount: 637.2, amount: 639 })).toBe("총무는 2원 더 내요 (637원 → 639원)");
  });

  it("요청 예시: 639원 → 637원은 '2원 덜 내요'", () => {
    expect(organizerRoundingNote({ rawAmount: 639, amount: 637 })).toBe("총무는 2원 덜 내요 (639원 → 637원)");
  });

  it("총무가 없거나 바뀐 금액이 없으면 null", () => {
    expect(organizerRoundingNote(undefined)).toBeNull();
    expect(organizerRoundingNote({ rawAmount: 639, amount: 639 })).toBeNull();
  });
});
