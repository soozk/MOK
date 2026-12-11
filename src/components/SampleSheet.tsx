"use client";

import { useEffect, useId, useRef } from "react";
import { SAMPLES, type SampleKind } from "@/lib/sample";
import { TextButton } from "./ui";

const FOCUSABLE = "button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])";

/**
 * 샘플 고르기 창. 모바일에서는 아래에서 올라오는 시트, 넓은 화면(sm 이상)에서는 가운데 모달.
 * 배경(영수증 등록 시트와 같은 스타일)을 누르거나 닫기·Esc를 누르면 닫히고, 카드를 누르면 그 샘플로 바로 시작한다.
 * 열리면 창으로 포커스가 가고(스크린리더가 제목을 읽는다) Tab이 창 안에서만 돌며, 닫히면 열었던 버튼으로 포커스가 돌아간다.
 */
export function SampleSheet({ onPick, onClose }: { onPick: (kind: SampleKind) => void; onClose: () => void }) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    panel.current?.focus(); // 카드가 선택된 것처럼 보이지 않게 창 자체에 포커스를 둔다. Tab을 누르면 첫 카드로 간다.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // 뒤 화면이 같이 스크롤되지 않게
    return () => {
      document.body.style.overflow = overflow;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      <button type="button" tabIndex={-1} className="animate-fade absolute inset-0 bg-black/40" aria-label="닫기" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className="animate-sheet sm:animate-fade relative w-full outline-none max-w-[480px] rounded-t-3xl bg-white px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] sm:max-w-[420px] sm:rounded-3xl sm:pt-6 sm:pb-5"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-200 sm:hidden" />
        <h2 id={titleId} className="mb-3 text-[17px] font-bold text-ink">
          어떤 모임으로 체험해 볼까요?
        </h2>
        <div className="flex flex-col gap-2">
          {(Object.keys(SAMPLES) as SampleKind[]).map((kind) => {
            const s = SAMPLES[kind];
            return (
              <button
                key={kind}
                type="button"
                onClick={() => onPick(kind)}
                className="rounded-2xl border border-line px-4 py-3 text-left active:bg-gray-50"
              >
                <span className="block text-[16px] font-semibold text-ink">
                  {s.label} <span className="font-normal text-label">· {s.description}</span>
                </span>
                <span className="mt-0.5 block text-[14px] text-brand-strong">{s.feature}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center">
          <TextButton onClick={onClose}>닫기</TextButton>
        </div>
      </div>
    </div>
  );
}
