"use client";

import { useRef, useState } from "react";
import { ImageError, prepareReceiptImage } from "@/lib/image";
import { EVENT, aiProps, toFailReason, track } from "@/lib/analytics";
import { AI_BUSY_MESSAGE, AI_CLIENT_TIMEOUT_MS, AI_SLOW_NOTICE } from "@/lib/ai-limits";
import { useSlowNotice } from "@/lib/use-slow-notice";
import { RECEIPT_TYPES, type RecognizedReceipt } from "@/lib/types";
import { Alert, Button, CameraIcon, ImageIcon, XIcon } from "./ui";

type Phase =
  | { kind: "idle" }
  | { kind: "sheet" }
  | { kind: "loading"; step: "prepare" | "read" }
  | { kind: "error"; message: string; retryable: boolean };

/** 서버·브라우저 오류 종류별 안내 문구. retryable이면 같은 사진으로 다시 시도할 수 있다. */
const ERRORS: Record<string, { message: string; retryable: boolean }> = {
  unreadable: { message: "사진이 너무 흐리거나 영수증이 안 보여요. 밝은 곳에서 영수증 전체가 나오게 다시 찍어 주세요.", retryable: false },
  unsupported: { message: "지원하지 않는 형식이에요. 사진(JPG, PNG)으로 다시 올려 주세요.", retryable: false },
  too_large: { message: "사진 용량이 너무 커요. 다시 찍어 주세요.", retryable: false },
  refusal: { message: "이 사진은 읽을 수 없어요. 다른 사진으로 해 볼까요?", retryable: false },
  missing_key: { message: "지금은 영수증을 읽을 수 없어요", retryable: false },
  overloaded: { message: AI_BUSY_MESSAGE, retryable: true },
  rate_limited: { message: AI_BUSY_MESSAGE, retryable: true },
  // 서버가 재시도·다른 모델까지 해 본 뒤에도 안 될 때(과부하·시간 초과)는 같은 안내를 보여준다.
  timeout: { message: AI_BUSY_MESSAGE, retryable: true },
  busy: { message: "지금 요청이 많아요. 잠시 후 다시 시도해 주세요.", retryable: true },
  parse: { message: "잠시 후 다시 시도해 주세요.", retryable: true },
  upstream: { message: "잠시 후 다시 시도해 주세요.", retryable: true },
  network: { message: "인터넷 연결을 확인하고 다시 시도해 주세요.", retryable: true },
  default: { message: "영수증을 읽지 못했어요. 잠시 후 다시 시도하거나 직접 입력해 주세요.", retryable: true },
};

/**
 * 영수증 등록: 모바일은 [사진 찍기 / 앨범에서 선택] 시트, PC는 바로 파일 선택.
 * capture 속성이 있으면 앨범 선택이 막히므로 input을 둘로 나눈다 (PRD 5.1).
 */
export function useReceiptUpload(opts: {
  /** 1차/2차 영수증 구분 (이벤트 속성용) */
  round?: 1 | 2;
  onRecognized: (receipt: RecognizedReceipt) => void;
  onManual: () => void;
}) {
  const round = opts.round ?? 1;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const lastFile = useRef<File | null>(null);
  const lastSource = useRef<"camera" | "album">("album");
  const startedAt = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const slow = useSlowNotice(phase.kind === "loading" && phase.step === "read");

  const open = () => {
    // 모바일(터치)만 촬영/앨범 시트, PC는 이미지 업로드만
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isTouch) setPhase({ kind: "sheet" });
    else albumRef.current?.click();
  };

  const fail = (code: string, retries?: unknown) => {
    track(EVENT.receiptParseFailed, {
      receipt_round: round,
      reason: toFailReason(code === "default" ? "unknown" : code),
      duration_ms: Math.round(performance.now() - startedAt.current),
      ...aiProps(null, retries),
    });
    const e = ERRORS[code] ?? ERRORS.default;
    // 같은 사진으로 다시 시도할 수 있는 경우에만 버튼을 보여준다.
    setPhase({ kind: "error", message: e.message, retryable: e.retryable && !!lastFile.current });
  };

  async function run(file: File, source: "camera" | "album") {
    lastFile.current = file;
    lastSource.current = source;
    startedAt.current = performance.now();
    setPhase({ kind: "loading", step: "prepare" });
    track(EVENT.receiptUploadStarted, { source, receipt_round: round });
    try {
      const { base64, bytes } = await prepareReceiptImage(file);
      setPhase({ kind: "loading", step: "read" });
      abortRef.current = new AbortController();
      // 서버가 재시도까지 합쳐 20초 안에 끝내므로, 응답이 안 오면 조금 더 기다렸다가 끊는다.
      const timeout = setTimeout(() => abortRef.current?.abort(), AI_CLIENT_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch("/api/recognize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64, mediaType: "image/jpeg" }),
          signal: abortRef.current.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      // 서버가 JSON이 아닌 응답(예: 413)을 줄 수도 있다.
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[recognize] 실패", res.status, data, `${Math.round(bytes / 1024)}KB`);
        fail(data.error ?? (res.status === 413 ? "too_large" : "default"), data.retries);
        return;
      }
      track(EVENT.receiptParseSucceeded, {
        receipt_round: round,
        receipt_type: RECEIPT_TYPES.includes(data.receipt_type) ? data.receipt_type : "other",
        item_count: Array.isArray(data.items) ? data.items.length : 0,
        duration_ms: Math.round(performance.now() - startedAt.current),
        ...aiProps(data.ai),
      });
      setPhase({ kind: "idle" });
      const receipt = { ...data };
      delete receipt.ai; // 분석용 정보는 영수증 데이터에 넣지 않는다
      opts.onRecognized({
        ...receipt,
        receipt_type: RECEIPT_TYPES.includes(data.receipt_type) ? data.receipt_type : "other",
      } as RecognizedReceipt);
    } catch (e) {
      console.error("[recognize] 오류", e);
      if (e instanceof DOMException && e.name === "AbortError") fail("timeout");
      else if (e instanceof ImageError) fail(e.kind === "unsupported" ? "unsupported" : "default");
      else if (e instanceof TypeError) fail("network"); // fetch 실패
      else fail("default");
    }
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>, source: "camera" | "album") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void run(file, source);
    else if (phase.kind === "sheet") setPhase({ kind: "idle" });
  }
  const onPickCamera = (e: React.ChangeEvent<HTMLInputElement>) => pick(e, "camera");
  const onPickAlbum = (e: React.ChangeEvent<HTMLInputElement>) => pick(e, "album");

  const element = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onPickCamera}
      />
      <input
        ref={albumRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onPickAlbum}
      />

      {phase.kind === "sheet" && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="영수증 등록 방법">
          <button
            type="button"
            className="animate-fade absolute inset-0 bg-black/40"
            aria-label="닫기"
            onClick={() => setPhase({ kind: "idle" })}
          />
          <div className="animate-sheet absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-3xl bg-white px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-200" />
            <p className="mb-3 text-[17px] font-bold text-ink">영수증을 어떻게 올릴까요?</p>
            <div className="flex flex-col gap-2">
              <SheetButton icon={<CameraIcon />} onClick={() => cameraRef.current?.click()}>
                사진 찍기
              </SheetButton>
              <SheetButton icon={<ImageIcon />} onClick={() => albumRef.current?.click()}>
                앨범에서 선택
              </SheetButton>
            </div>
          </div>
        </div>
      )}

      {(phase.kind === "loading" || phase.kind === "error") && (
        <div className="animate-fade fixed inset-0 z-40 flex justify-center bg-white" role="dialog" aria-modal="true">
          <div className="flex w-full max-w-[480px] flex-col px-5 pt-6">
            {phase.kind === "loading" ? (
              <div aria-live="polite" aria-busy="true">
                <p className="text-[22px] leading-snug font-bold text-ink">
                  {phase.step === "prepare" ? "사진을 준비하고 있어요" : "영수증을 읽고 있어요"}
                </p>
                <p className="mt-2 text-[15px] text-label">{slow ? AI_SLOW_NOTICE : "보통 10초 안에 끝나요"}</p>
                <div className="receipt mt-8 flex flex-col gap-4 rounded-sm px-5">
                  <div className="skeleton h-5 w-1/2" />
                  <div className="dashed" />
                  {[0.8, 0.6, 0.7, 0.5, 0.65].map((w, i) => (
                    <div key={i} className="flex justify-between gap-6">
                      <div className="skeleton h-4" style={{ width: `${w * 60}%` }} />
                      <div className="skeleton h-4 w-16" />
                    </div>
                  ))}
                  <div className="dashed" />
                  <div className="flex justify-between">
                    <div className="skeleton h-5 w-12" />
                    <div className="skeleton h-5 w-24" />
                  </div>
                </div>
                <div className="mt-8">
                  <Button variant="ghost" onClick={() => { abortRef.current?.abort(); setPhase({ kind: "idle" }); }}>
                    취소
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPhase({ kind: "idle" })}
                    className="-mr-2 flex size-11 items-center justify-center rounded-full text-ink active:bg-gray-100"
                    aria-label="닫기"
                  >
                    <XIcon size={22} />
                  </button>
                </div>
                <p className="mt-2 text-[22px] font-bold text-ink">영수증을 읽지 못했어요</p>
                <div className="mt-5">
                  <Alert>{phase.message}</Alert>
                </div>
                <div className="mt-8 flex flex-col gap-2">
                  <Button onClick={() => { setPhase({ kind: "idle" }); open(); }}>
                    다시 찍기
                  </Button>
                  {phase.retryable && (
                    <Button variant="ghost" onClick={() => run(lastFile.current!, lastSource.current)}>
                      같은 사진으로 다시 시도
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setPhase({ kind: "idle" });
                      track(EVENT.manualEntrySelected, {});
                      opts.onManual();
                    }}
                  >
                    직접 입력하기
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );

  return { open, element, busy: phase.kind === "loading" };
}

function SheetButton({
  icon,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 items-center gap-3 rounded-2xl px-4 text-left text-[16px] font-semibold text-ink active:bg-gray-50"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
        {icon}
      </span>
      {children}
    </button>
  );
}
