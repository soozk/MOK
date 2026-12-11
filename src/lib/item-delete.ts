import { pruneRules } from "./draft-store";
import { sameRule } from "./nl-rules";
import type { Draft, Item, Rule } from "./types";

/** 삭제를 되돌리기 위해 기억해 두는 정보: 지운 항목, 원래 위치, 함께 정리된 조건 */
export interface ItemUndo {
  item: Item;
  index: number;
  rules: Rule[];
}

/**
 * 항목을 지운다. 그 항목을 쓰는 조건(exclude_item, 메뉴별 모드에서 고른 선택)과,
 * 지운 결과 2차 영수증이 없어져 함께 해제되는 "1차만/2차만" 조건도 같이 정리하고, 되돌릴 정보를 돌려준다.
 * 없는 항목이면 undo는 null.
 */
export function deleteItem(d: Draft, id: string): { draft: Draft; undo: ItemUndo | null } {
  const index = d.items.findIndex((i) => i.id === id);
  if (index < 0) return { draft: d, undo: null };
  const next = pruneRules({
    ...d,
    items: d.items.filter((i) => i.id !== id),
    rules: d.rules.filter((r) => !(r.type === "exclude_item" && r.value === id)),
  });
  return {
    draft: next,
    undo: { item: d.items[index], index, rules: d.rules.filter((r) => !next.rules.some((x) => sameRule(x, r))) },
  };
}

/** 삭제를 되돌린다: 원래 위치에 항목을 넣고, 같이 정리됐던 조건도 다시 건다. (그 사이 같은 id의 항목이 생겼으면 아무것도 안 함) */
export function restoreItem(d: Draft, undo: ItemUndo): Draft {
  if (d.items.some((i) => i.id === undo.item.id)) return d;
  const items = [...d.items];
  items.splice(Math.min(undo.index, items.length), 0, undo.item);
  const rules = [...d.rules, ...undo.rules.filter((r) => !d.rules.some((x) => sameRule(x, r)))];
  return { ...d, items, rules };
}
