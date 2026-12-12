"use client";

import { SAMPLES, type SampleKind } from "@/lib/sample";
import { BottomSheet } from "@/components/ui/drawer";
import { TextButton } from "./ui";

/**
 * 샘플 고르기 창(바텀시트, components/ui/drawer.tsx). 모든 화면 폭에서 아래에서 올라온다.
 * 배경을 누르거나 닫기·Esc를 누르면 닫히고, 카드를 누르면 그 샘플로 바로 시작한다.
 * 열리면 포커스가 시트 안으로 가서 Tab이 시트 안에서만 돌고, 닫히면 열었던 버튼으로 돌아간다.
 */
export function SampleSheet({
  open,
  onPick,
  onClose,
}: {
  open: boolean;
  onPick: (kind: SampleKind) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="어떤 모임으로 체험해 볼까요?">
      <div className="flex flex-col gap-2">
        {(Object.keys(SAMPLES) as SampleKind[]).map((kind) => {
          const s = SAMPLES[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onPick(kind)}
              className="rounded-surface border border-line-soft px-4 py-3 text-left active:bg-line-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
            >
              <span className="block text-[16px] font-semibold text-ink">
                {s.label} <span className="font-normal text-label">· {s.description}</span>
              </span>
              <span className="mt-0.5 block text-[14px] text-brand">{s.feature}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-center">
        <TextButton onClick={onClose}>닫기</TextButton>
      </div>
    </BottomSheet>
  );
}
