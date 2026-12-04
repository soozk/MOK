"use client";

import { useRef, useState } from "react";
import { EVENT, track, type TrustReason } from "@/lib/analytics";
import { TextButton } from "@/components/ui";

const REASONS: { value: TrustReason; label: string }[] = [
  { value: "amount_off", label: "금액이 이상해요" },
  { value: "condition_missing", label: "조건이 반영 안 됐어요" },
  { value: "basis_not_found", label: "정산 내역을 못 찾겠어요" },
];

/** 결과 화면의 사람별 정산 카드 아래에 놓는 작은 질문. 답은 한 번만 기록하고, 자유 입력은 받지 않는다. */
export function TrustQuestion({ isSample }: { isSample: boolean }) {
  const [phase, setPhase] = useState<"ask" | "reason" | "done">("ask");
  const sent = useRef(false);

  const rate = (answer: "yes" | "unsure", reason?: TrustReason) => {
    if (sent.current) return;
    sent.current = true;
    if (answer === "yes") track(EVENT.resultTrustRated, { answer, is_sample: isSample });
    else track(EVENT.resultTrustRated, { answer, reason: reason!, is_sample: isSample });
    setPhase("done");
  };

  // 세 단계(질문 → 이유 선택 → 감사)가 같은 자리에서 바뀌고, 가장 큰 단계(이유 선택, 모바일에서 버튼 2줄)에 높이를 맞춰
  // 고정한다. 높이가 달라져 아래 요소가 들썩이지 않게 하기 위함. 모두 왼쪽 정렬(버튼 안쪽 여백만큼 -ml-2로 글자 맞춤).
  return (
    <div className="h-22" aria-live="polite">
      {phase === "done" ? (
        <p className="mt-9 flex min-h-11 items-center text-[14px] text-label">답해 주셔서 고마워요</p>
      ) : phase === "reason" ? (
        <div className="-ml-2 flex flex-wrap items-center">
          <p className="pr-1 pl-2 text-[14px] text-label">어떤 부분이 헷갈렸나요?</p>
          {REASONS.map((r) => (
            <TextButton key={r.value} onClick={() => rate("unsure", r.value)}>
              {r.label}
            </TextButton>
          ))}
        </div>
      ) : (
        <>
          <p className="flex h-9 items-end text-[14px] text-label">이 계산, 믿을 만한가요?</p>
          <div className="relative -ml-2 flex items-center">
            <TextButton align="start" onClick={() => rate("yes")}>
              네
            </TextButton>
            {/* 가운데 점: 밑줄이 따라붙지 않게 버튼 밖에 겹쳐 두고, 두 버튼의 누르는 영역(44px 폭)은 겹치지 않게 한다. */}
            <span
              className="pointer-events-none absolute top-1/2 left-9 -translate-y-1/2 text-[14px] text-label"
              aria-hidden="true"
            >
              ·
            </span>
            <TextButton onClick={() => setPhase("reason")}>잘 모르겠어요</TextButton>
          </div>
        </>
      )}
    </div>
  );
}
