"use client";

import { useRef, useState } from "react";
import { EVENT, track, type TrustReason } from "@/lib/analytics";
import { Button } from "@/components/ui";

const REASONS: { value: TrustReason; label: string }[] = [
  { value: "amount_off", label: "금액이 이상해요" },
  { value: "condition_missing", label: "조건이 반영 안 됐어요" },
  { value: "basis_not_found", label: "근거를 못 찾겠어요" },
];

/** 결과 화면의 사람별 정산 카드 아래에 놓는 작은 질문. 답은 한 번만 기록하고, 자유 입력은 받지 않는다. */
export function TrustQuestion() {
  const [phase, setPhase] = useState<"ask" | "reason" | "done">("ask");
  const sent = useRef(false);

  const rate = (answer: "yes" | "unsure", reason?: TrustReason) => {
    if (sent.current) return;
    sent.current = true;
    if (answer === "yes") track(EVENT.resultTrustRated, { answer });
    else track(EVENT.resultTrustRated, { answer, reason: reason! });
    setPhase("done");
  };

  // 세 단계(질문 → 이유 선택 → 감사)가 같은 자리에서 바뀌고, 가장 큰 단계(이유 선택, 모바일에서 버튼 2줄)에 높이를 맞춰
  // 고정한다. 높이가 달라져 아래 요소가 들썩이지 않게 하기 위함.
  return (
    <div className="h-28" aria-live="polite">
      {phase === "done" ? (
        <p className="flex min-h-11 items-center text-[14px] text-label">답해 주셔서 고마워요</p>
      ) : phase === "reason" ? (
        <div>
          <p className="flex min-h-6 items-center text-[14px] text-label">어떤 부분이 헷갈렸나요?</p>
          <div className="flex flex-wrap gap-x-2">
            {REASONS.map((r) => (
              <Button key={r.value} variant="secondary" size="sm" onClick={() => rate("unsure", r.value)}>
                {r.label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-11 items-center gap-2">
          <p className="mr-1 text-[14px] text-label">이 계산, 믿을 만한가요?</p>
          <Button variant="secondary" size="sm" onClick={() => rate("yes")}>
            네
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setPhase("reason")}>
            잘 모르겠어요
          </Button>
        </div>
      )}
    </div>
  );
}
