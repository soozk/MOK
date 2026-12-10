"use client";

import { useEffect, useState } from "react";
import { BANKS, MANUAL_BANK, isListedBank } from "@/lib/banks";
import { TextButton, inputClass } from "@/components/ui";

/**
 * 은행 입력칸. 누르면 하단 시트에서 은행을 고르고, 목록에 없으면 맨 끝 "직접 입력"으로 직접 쓴다.
 * 은행 이름은 분석 이벤트로 보내지 않는다 (이 컴포넌트는 track을 쓰지 않는다).
 */
export function BankField({ value, onChange }: { value: string; onChange: (bank: string) => void }) {
  const [open, setOpen] = useState(false);
  // 목록에 없는 이름이 이미 들어 있으면 직접 입력 상태로 시작한다.
  const [manual, setManual] = useState(value !== "" && !isListedBank(value));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const pick = (bank: string) => {
    if (bank === MANUAL_BANK) {
      setManual(true);
      if (isListedBank(value)) onChange(""); // 목록에서 고른 이름은 비우고 새로 쓰게 한다
    } else {
      setManual(false);
      onChange(bank);
    }
    setOpen(false);
  };

  return (
    <>
      {manual ? (
        <>
          <input
            id="bank"
            className={inputClass}
            placeholder="은행 이름"
            maxLength={20}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <TextButton align="start" className="-ml-2" onClick={() => setOpen(true)}>
            목록에서 고르기
          </TextButton>
        </>
      ) : (
        <button
          id="bank"
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={`${inputClass} flex items-center justify-between text-left`}
        >
          <span className={value ? "text-ink" : "text-gray-400"}>{value || "은행 선택"}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-label" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="은행 선택">
          <button type="button" className="animate-fade absolute inset-0 bg-black/40" aria-label="닫기" onClick={() => setOpen(false)} />
          <div className="animate-sheet absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-3xl bg-white px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-200" />
            <p className="mb-2 text-[17px] font-bold text-ink">은행을 골라 주세요</p>
            <ul className="-mx-2 max-h-[60vh] overflow-y-auto">
              {[...BANKS, MANUAL_BANK].map((bank) => {
                const selected = bank === MANUAL_BANK ? manual : !manual && bank === value;
                return (
                  <li key={bank}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => pick(bank)}
                      className={`flex min-h-12 w-full items-center rounded-xl px-3 text-left text-[16px] ${
                        selected ? "bg-brand-soft font-semibold text-brand-strong" : "text-ink active:bg-gray-50"
                      }`}
                    >
                      {bank}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
