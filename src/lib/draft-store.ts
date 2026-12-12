"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Draft, Item, RecognizedReceipt, Round } from "./types";
import { newId } from "./format";
import { roundsOf } from "./calc";
import { clearReceiptPhoto } from "./receipt-photos";

/** 작성 중 상태는 클라이언트(localStorage)에만 보관한다. */
const KEY = "mok:draft:v1";

export function emptyDraft(): Draft {
  return {
    sessionId: newId(),
    title: "",
    storeName: "",
    receiptTotals: {},
    items: [],
    // 총무 본인. 공유 링크에서 받는 사람이 알아볼 수 있게 이름을 직접 입력받는다.
    participants: [{ id: newId(), name: "" }],
    rules: [],
    rounding: { unit: 1 },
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

/**
 * 영수증이 바뀐 뒤에도 앞뒤가 맞게 정리한다.
 * 2차 영수증이 없어지면 "1차만/2차만" 조건을 모두 해제한다. (남겨 두면 1차 항목을 낼 사람이 없어질 수 있다)
 */
export function pruneRules(d: Draft): Draft {
  if (roundsOf(d.items).length >= 2) return d;
  if (!d.rules.some((r) => r.type === "only_round")) return d;
  return { ...d, rules: d.rules.filter((r) => r.type !== "only_round") };
}

export function setDraft(updater: (d: Draft) => Draft) {
  write(pruneRules(updater(read())));
}

/** 정산을 새로 시작한다. 이전 정산의 참석자·조건·2차 영수증·원 단위·계좌와 화면 임시 상태(sessionId)를 모두 비운다. */
export function resetDraft(partial: Partial<Draft> = {}) {
  clearReceiptPhoto(); // 올린 사진은 메모리에만 있고, 새 정산에는 남기지 않는다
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
