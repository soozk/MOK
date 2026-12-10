"use client";

import { useEffect, useRef, useState } from "react";
import { EVENT, track, type TrustReason } from "@/lib/analytics";
import { Button, Chip } from "@/components/ui";

const REASONS: { value: TrustReason; label: string }[] = [
  { value: "amount_off", label: "금액이 이상해요" },
  { value: "condition_missing", label: "조건이 반영 안 됐어요" },
  { value: "basis_not_found", label: "정산 내역을 못 찾겠어요" },
];

type Choice = "yes" | "unsure" | null;

/**
 * 결과 화면의 사람별 정산 카드 아래에 놓는 질문. 답은 한 번만 기록하고, 자유 입력은 받지 않는다.
 * 버튼 문구와 이벤트 값은 1차 UT와 같다(answer: yes / unsure, reason은 enum).
 * "잘 모르겠어요"는 이유를 고른 뒤에 기록한다.
 */
export function TrustQuestion({ isSample }: { isSample: boolean }) {
  const [choice, setChoice] = useState<Choice>(null);
  const [reason, setReason] = useState<TrustReason | null>(null);
  const sent = useRef(false);
  const answerArea = useRef<HTMLDivElement>(null);

  // 이유 칩·감사 문구는 질문 바로 아래에 생기는데, 화면 아래에 고정된 버튼 뒤에 가려질 수 있다.
  // 생길 때 고정 버튼 위로 스크롤해서(scroll-mb로 버튼과 한 섹션 간격 이상 띄움) 항상 보이게 한다.
  useEffect(() => {
    if (choice === null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    answerArea.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [choice]);

  const done = choice === "yes" || reason !== null;

  const answerYes = () => {
    if (sent.current) return;
    sent.current = true;
    track(EVENT.resultTrustRated, { answer: "yes", is_sample: isSample });
    setChoice("yes");
  };
  const answerUnsure = () => {
    if (!sent.current) setChoice("unsure"); // 이유를 고를 때 기록한다
  };
  const pickReason = (r: TrustReason) => {
    if (sent.current) return;
    sent.current = true;
    track(EVENT.resultTrustRated, { answer: "unsure", reason: r, is_sample: isSample });
    setReason(r);
  };

  // 선택된 버튼만 강조하고 다른 버튼은 흐리게. 답이 기록된 뒤에는 흐린 버튼을 누를 수 없다.
  const buttonProps = (me: "yes" | "unsure") => ({
    size: "action" as const,
    variant: choice === me ? ("selected" as const) : ("ghost" as const),
    className: `flex-1 ${choice !== null && choice !== me ? "opacity-50" : ""}`,
    "aria-pressed": choice === me,
    disabled: done && choice !== me,
  });

  // 이유 칩과 감사 문구는 누르는 순간 질문 바로 아래에 생기고, 아래 내용을 밀어낸다. (자리를 미리 비워 두지 않는다)
  return (
    <div className="text-center" aria-live="polite">
      <p className="text-[15px] font-medium text-ink">이 계산, 믿을 만한가요?</p>
      <div className="mt-3 flex gap-2">
        <Button {...buttonProps("yes")} onClick={answerYes}>
          네
        </Button>
        <Button {...buttonProps("unsure")} onClick={answerUnsure}>
          잘 모르겠어요
        </Button>
      </div>
      <div ref={answerArea} className="scroll-mb-52">
        {choice === "unsure" && (
          <div className="mt-3">
            <p className="text-[14px] text-label">{reason ? "답해 주셔서 고마워요" : "어떤 부분이 헷갈렸나요?"}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {REASONS.map((r) => (
                <Chip
                  key={r.value}
                  selected={reason === r.value}
                  disabled={reason !== null && reason !== r.value}
                  onClick={() => pickReason(r.value)}
                >
                  {r.label}
                </Chip>
              ))}
            </div>
          </div>
        )}
        {choice === "yes" && <p className="mt-3 text-[14px] text-label">답해 주셔서 고마워요</p>}
      </div>
    </div>
  );
}
