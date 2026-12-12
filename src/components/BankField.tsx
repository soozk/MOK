"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BANKS, MANUAL_BANK, isListedBank } from "@/lib/banks";
import { ChevronDown, TextButton, inputClass } from "@/components/ui";

const OPTIONS: string[] = [...BANKS, MANUAL_BANK];

/** 목록 한 칸 높이(44)와 보여 줄 최대 높이(5.5칸), 이보다 좁으면 위로 펼친다 */
const ROW = 44;
const LIST_MAX = 240;
const LIST_MIN = ROW * 3;
const GAP = 8;

/**
 * 목록이 하단 고정 버튼(BottomCTA)을 덮지 않게 자리를 정한다.
 * 입력칸 아래 남은 자리(고정 버튼 위까지)가 3칸보다 좁고 위쪽이 더 넓으면 위로 펼치고, 높이는 남은 자리에 맞춘다.
 */
function placeList(trigger: HTMLElement): { above: boolean; maxHeight: number } {
  const r = trigger.getBoundingClientRect();
  const cta = document.querySelector("[data-bottom-cta]")?.getBoundingClientRect().top ?? window.innerHeight;
  const below = cta - r.bottom - GAP;
  const above = r.top - GAP;
  const placeAbove = below < LIST_MIN && above > below;
  const room = placeAbove ? above : below;
  return { above: placeAbove, maxHeight: Math.floor(Math.max(ROW * 2, Math.min(LIST_MAX, room))) };
}

/**
 * 은행 입력칸. 누르면 입력칸 바로 아래에 목록이 펼쳐지고(5~6개 높이, 안에서 스크롤), 목록에 없으면 맨 끝 "직접 입력"으로 직접 쓴다.
 * 바깥을 누르거나 고르면 닫히고, 키보드(↑ ↓ Home End Enter Space Esc Tab)로도 고를 수 있다.
 * 은행 이름은 분석 이벤트로 보내지 않는다 (이 컴포넌트는 track을 쓰지 않는다).
 */
export function BankField({ value, onChange }: { value: string; onChange: (bank: string) => void }) {
  const [open, setOpen] = useState(false);
  // 목록에 없는 이름이 이미 들어 있으면 직접 입력 상태로 시작한다.
  const [manual, setManual] = useState(value !== "" && !isListedBank(value));
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState({ above: false, maxHeight: LIST_MAX });
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const focusInput = useRef(false);

  // "직접 입력"을 고르면 바로 쓸 수 있게 입력칸에 포커스를 준다.
  useEffect(() => {
    if (manual && focusInput.current) {
      focusInput.current = false;
      document.getElementById("bank")?.focus();
    }
  }, [manual, open]);

  const openList = () => {
    const i = OPTIONS.indexOf(manual ? MANUAL_BANK : value);
    setActive(i >= 0 ? i : 0);
    if (trigger.current) setPlace(placeList(trigger.current));
    setOpen(true);
  };

  // 바깥을 누르면 닫는다.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // 열려 있는 동안 화면이 스크롤되거나 크기가 바뀌면 자리를 다시 정한다.
  useEffect(() => {
    if (!open) return;
    const update = () => trigger.current && setPlace(placeList(trigger.current));
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  // 열릴 때 목록이 화면 밖으로 잘리지 않게 하고, 키보드로 움직인 항목이 보이게 한다.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const pick = (bank: string) => {
    if (bank === MANUAL_BANK) {
      focusInput.current = true;
      setManual(true);
      if (isListedBank(value)) onChange(""); // 목록에서 고른 이름은 비우고 새로 쓰게 한다
    } else {
      setManual(false);
      onChange(bank);
      trigger.current?.focus();
    }
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(OPTIONS.length - 1, a + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(OPTIONS.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        pick(OPTIONS[active]);
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  if (manual && !open) {
    return (
      <>
        <input
          id="bank"
          className={inputClass}
          placeholder="은행 이름"
          maxLength={20}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <TextButton align="start" className="-ml-2" onClick={() => { setManual(false); openList(); }}>
          목록에서 고르기
        </TextButton>
      </>
    );
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        id="bank"
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`${inputClass} flex items-center justify-between text-left`}
      >
        <span className={value ? "text-ink" : "text-label"}>{value || "은행 선택"}</span>
        <ChevronDown open={open} className="text-label" />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="은행"
          // 한 칸 44px, 5.5칸 높이만 보여 줘서 더 있다는 걸 알 수 있게 하고 안에서 스크롤한다. 높이·방향은 placeList가 정한다.
          style={{ maxHeight: place.maxHeight }}
          className={`absolute inset-x-0 z-30 overflow-y-auto rounded-surface border border-line-soft bg-paper py-1 shadow-surface ${
            place.above ? "bottom-full mb-1" : "top-full mt-1"
          }`}
        >
          {OPTIONS.map((bank, i) => {
            const selected = bank === MANUAL_BANK ? manual : bank === value;
            return (
              <li
                key={bank}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                // 포커스는 입력칸에 둔 채 목록을 누른다 (키보드 포커스가 입력칸을 벗어나 닫히지 않게)
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(bank)}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center px-3.5 text-[15px] ${
                  selected ? "font-semibold text-brand" : "text-ink"
                } ${i === active ? "bg-brand-soft" : ""}`}
              >
                {bank}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
