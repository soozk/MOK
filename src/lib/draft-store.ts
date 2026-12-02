"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Draft, Item, RecognizedReceipt, Round } from "./types";
import { newId } from "./format";

/** 작성 중 상태는 클라이언트(localStorage)에만 보관한다. */
const KEY = "mok:draft:v1";

export function emptyDraft(): Draft {
  return {
    title: "",
    storeName: "",
    receiptTotals: {},
    items: [],
    // 총무 본인. 공유 링크에서 받는 사람이 알아볼 수 있게 이름을 직접 입력받는다.
    participants: [{ id: newId(), name: "" }],
    rules: [],
    rounding: { unit: 1, mode: "floor" },
    account: { bank: "", number: "", holder: "" },
    isSample: false,
  };
}

let cache: Draft | null = null;
const listeners = new Set<() => void>();

function read(): Draft {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...emptyDraft(), ...(JSON.parse(raw) as Draft) } : emptyDraft();
  } catch {
    cache = emptyDraft();
  }
  return cache;
}

function write(next: Draft) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장 공간이 없어도 메모리 상태로 계속 진행
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function setDraft(updater: (d: Draft) => Draft) {
  write(updater(read()));
}

export function resetDraft(partial: Partial<Draft> = {}) {
  write({ ...emptyDraft(), ...partial });
}

/** 서버 렌더 중에는 null → 페이지에서 스켈레톤을 보여준다. */
export function useDraft(): [Draft | null, (updater: (d: Draft) => Draft) => void] {
  const draft = useSyncExternalStore(subscribe, read, () => null);
  const update = useCallback((u: (d: Draft) => Draft) => setDraft(u), []);
  return [draft, update];
}

export function receiptToItems(receipt: RecognizedReceipt, round: Round): Item[] {
  return receipt.items.map((i) => ({ ...i, id: newId(), round }));
}
