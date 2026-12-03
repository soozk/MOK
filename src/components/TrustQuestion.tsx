"use client";

import { useRef, useState } from "react";
import { EVENT, track, type TrustReason } from "@/lib/analytics";

const REASONS: { value: TrustReason; label: string }[] = [
  { value: "amount_off", label: "금액이 이상해요" },
  { value: "condition_missing", label: "조건이 반영 안 됐어요" },
  { value: "basis_not_found", label: "근거를 못 찾겠어요" },
];

/** 결과 화면 하단의 작은 질문. 답은 한 번만 기록하고, 자유 입력은 받지 않는다. */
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

  // 눈에 덜 띄게: 기존 하단 텍스트 버튼("이미지로 저장하기")과 같은 작은 텍스트 스타일
  const text = "min-h-11 px-2 text-[14px] text-label underline underline-offset-2";

  if (phase === "done") {
    return (
      <p className="flex min-h-11 items-center justify-center text-[13px] text-label" aria-live="polite">
        답해 주셔서 고마워요
      </p>
    );
  }
  if (phase === "reason") {
    return (
      <div className="flex flex-col items-center" aria-live="polite">
        <p className="text-[13px] text-label">어떤 부분이 헷갈렸나요?</p>
        <div className="flex flex-wrap justify-center">
          {REASONS.map((r) => (
            <button key={r.value} type="button" onClick={() => rate("unsure", r.value)} className={text}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center">
      <p className="text-[13px] text-label">이 계산, 믿을 만한가요?</p>
      <button type="button" onClick={() => rate("yes")} className={text}>
        네
      </button>
      <button type="button" onClick={() => setPhase("reason")} className={text}>
        잘 모르겠어요
      </button>
    </div>
  );
}
