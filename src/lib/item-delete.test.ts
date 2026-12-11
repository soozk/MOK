import { describe, expect, it } from "vitest";
import { emptyDraft } from "./draft-store";
import { deleteItem, restoreItem } from "./item-delete";
import { itemsTotal } from "./calc";
import type { Draft, Item, Rule } from "./types";

const item = (id: string, name: string, price: number, round: 1 | 2 = 1): Item => ({
  id, name, quantity: 1, unitPrice: price, totalPrice: price, category: "food", round,
});
const base = (over: Partial<Draft> = {}): Draft => ({
  ...emptyDraft(),
  items: [item("a", "삼겹살", 30000), item("b", "냉면", 8000), item("c", "콜라", 2500)],
  participants: [{ id: "p1", name: "수진" }, { id: "p2", name: "서정" }],
  ...over,
});

describe("항목 삭제와 되돌리기", () => {
  it("삭제하면 항목이 빠지고 총 금액이 바로 줄어든다", () => {
    const { draft, undo } = deleteItem(base(), "b");
    expect(draft.items.map((i) => i.id)).toEqual(["a", "c"]);
    expect(itemsTotal(draft.items)).toBe(32500);
    expect(undo?.index).toBe(1);
  });

  it("그 항목을 쓰는 조건(exclude_item)을 같이 정리하고, 다른 항목의 조건은 그대로 둔다", () => {
    const rules: Rule[] = [
      { participantId: "p1", type: "exclude_item", value: "b" },
      { participantId: "p2", type: "exclude_item", value: "b" },
      { participantId: "p2", type: "exclude_item", value: "c" },
      { participantId: "p1", type: "exclude_category", value: "alcohol" },
    ];
    const { draft, undo } = deleteItem(base({ rules }), "b");
    expect(draft.rules).toEqual([rules[2], rules[3]]);
    expect(undo?.rules).toEqual([rules[0], rules[1]]);
  });

  it("되돌리면 원래 위치에 항목이 돌아오고 조건도 복구된다", () => {
    const rules: Rule[] = [{ participantId: "p1", type: "exclude_item", value: "b" }];
    const d = base({ rules });
    const { draft, undo } = deleteItem(d, "b");
    const back = restoreItem(draft, undo!);
    expect(back.items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(back.rules).toEqual(rules);
    expect(itemsTotal(back.items)).toBe(itemsTotal(d.items));
  });

  it("맨 앞·맨 끝 항목도 제자리로 돌아온다", () => {
    for (const id of ["a", "c"]) {
      const { draft, undo } = deleteItem(base(), id);
      expect(restoreItem(draft, undo!).items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    }
  });

  it("2차 항목을 모두 지워 '2차만' 조건이 같이 해제돼도 되돌리면 조건이 복구된다", () => {
    const rules: Rule[] = [{ participantId: "p2", type: "only_round", value: 2 }];
    const d = base({ items: [item("a", "삼겹살", 30000), item("x", "2차 맥주", 10000, 2)], rules });
    const { draft, undo } = deleteItem(d, "x");
    expect(draft.rules).toEqual([]);
    expect(restoreItem(draft, undo!).rules).toEqual(rules);
  });

  it("그 사이 다른 조건이 바뀌었어도 되돌릴 때 중복 없이 합쳐진다", () => {
    const rules: Rule[] = [{ participantId: "p1", type: "exclude_item", value: "b" }];
    const { draft, undo } = deleteItem(base({ rules }), "b");
    const edited = { ...draft, rules: [{ participantId: "p2", type: "exempt", value: true } as Rule] };
    expect(restoreItem(edited, undo!).rules).toEqual([{ participantId: "p2", type: "exempt", value: true }, rules[0]]);
  });

  it("없는 항목은 아무것도 바꾸지 않는다", () => {
    const d = base();
    const r = deleteItem(d, "zzz");
    expect(r.draft).toBe(d);
    expect(r.undo).toBeNull();
  });
});
