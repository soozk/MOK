"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BANKS, MANUAL_BANK, isListedBank } from "@/lib/banks";
import { TextButton, inputClass } from "@/components/ui";

const OPTIONS: string[] = [...BANKS, MANUAL_BANK];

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
        <span className={value ? "text-ink" : "text-gray-400"}>{value || "은행 선택"}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 text-label transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="은행"
          // 한 칸 44px, 5.5칸 높이만 보여 줘서 더 있다는 걸 알 수 있게 하고 안에서 스크롤한다.
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-lg"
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
                  selected ? "font-semibold text-brand-strong" : "text-ink"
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
