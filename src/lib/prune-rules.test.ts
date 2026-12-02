import { describe, expect, it } from "vitest";
import { emptyDraft, pruneRules } from "./draft-store";
import type { Item, Rule } from "./types";

const item = (id: string, round: 1 | 2): Item => ({
  id, name: id, quantity: 1, unitPrice: 1000, totalPrice: 1000, category: "food", round,
});

describe("pruneRules", () => {
  const rules: Rule[] = [
    { participantId: "a", type: "only_round", value: 2 },
    { participantId: "b", type: "exclude_category", value: "alcohol" },
  ];

  it("2차 항목이 없으면 1차만/2차만 조건을 해제하고 나머지는 유지", () => {
    const d = pruneRules({ ...emptyDraft(), items: [item("x", 1)], rules });
    expect(d.rules).toEqual([rules[1]]);
  });

  it("2차 항목이 있으면 그대로 둔다", () => {
    const d = { ...emptyDraft(), items: [item("x", 1), item("y", 2)], rules };
    expect(pruneRules(d)).toBe(d);
  });
});
