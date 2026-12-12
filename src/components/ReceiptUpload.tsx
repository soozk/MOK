"use client";

import { useEffect, useRef, useState } from "react";
import { ImageError, prepareReceiptImage } from "@/lib/image";
import { EVENT, aiProps, durationRange, toFailReason, track } from "@/lib/analytics";
import { AI_BUSY_MESSAGE, AI_CLIENT_TIMEOUT_MS, RECEIPT_READING, RECEIPT_SLOW_NOTICE, RECEIPT_SLOW_NOTICE_MS } from "@/lib/ai-limits";
import { useSlowNotice } from "@/lib/use-slow-notice";
import { RECEIPT_TYPES, type RecognizedReceipt } from "@/lib/types";
import { BottomSheet } from "@/components/ui/drawer";
import { Alert, Button, CameraIcon, ImageIcon, TextButton, XIcon } from "./ui";

type Phase =
  | { kind: "idle" }
  | { kind: "sheet" }
  | { kind: "loading"; step: "prepare" | "read" }
  | { kind: "error"; message: string; retryable: boolean };

/** 사진 문제로 보는 오류: 영수증이 아니거나, 흐리거나, 항목을 하나도 찾지 못한 경우 (서버가 항목 0개면 unreadable로 돌려준다) */
const PHOTO_PROBLEM_MESSAGE = "사진에서 영수증을 읽기 어려워요. 영수증 전체가 밝게 나오도록 다시 찍어 주세요";

/**
 * 오류 종류별 안내 문구. unreadable만 사진 문제로 안내하고, 그 밖의 모든 오류는 AI_BUSY_MESSAGE를 보여준다.
 * (이벤트의 reason 값은 이 문구와 상관없이 오류 종류 그대로 기록한다.)
 * retryable이면 같은 사진으로 다시 시도할 수 있다.
 */
/** 서버가 혼잡할 때 화면이 한 번 더 자동으로 보내는 오류 종류와 대기 시간 */
const AUTO_RETRY_CODES = ["overloaded", "busy", "timeout"];
const AUTO_RETRY_DELAY_MS = 3_000;

const ERRORS: Record<string, { message: string; retryable: boolean }> = {
  unreadable: { message: PHOTO_PROBLEM_MESSAGE, retryable: false },
  unsupported: { message: AI_BUSY_MESSAGE, retryable: false },
  too_large: { message: AI_BUSY_MESSAGE, retryable: false },
  refusal: { message: AI_BUSY_MESSAGE, retryable: false },
  missing_key: { message: AI_BUSY_MESSAGE, retryable: false },
  overloaded: { message: AI_BUSY_MESSAGE, retryable: true },
  rate_limited: { message: AI_BUSY_MESSAGE, retryable: true },
  timeout: { message: AI_BUSY_MESSAGE, retryable: true },
  busy: { message: AI_BUSY_MESSAGE, retryable: true },
  parse: { message: AI_BUSY_MESSAGE, retryable: true },
  upstream: { message: AI_BUSY_MESSAGE, retryable: true },
  network: { message: AI_BUSY_MESSAGE, retryable: true },
  default: { message: AI_BUSY_MESSAGE, retryable: true },
};

/**
 * 영수증 등록: 모바일은 [사진 찍기 / 앨범에서 선택] 시트, PC는 바로 파일 선택.
 * capture 속성이 있으면 앨범 선택이 막히므로 input을 둘로 나눈다 (PRD 5.1).
 */
export function useReceiptUpload(opts: {
  /** 1차/2차 영수증 구분 (이벤트 속성용) */
  round?: 1 | 2;
  /** photo: 방금 올린 사진(리사이즈한 JPEG data URL). 브라우저 메모리에서만 쓰고 서버·분석 도구에는 보내지 않는다 */
  onRecognized: (receipt: RecognizedReceipt, photo: string) => void;
  onManual: () => void;
  /** true면 인식이 끝난 뒤 다른 화면으로 넘어가므로(첫 화면), 넘어가는 동안 로딩 화면을 계속 보여 준다 */
  navigates?: boolean;
}) {
  const round = opts.round ?? 1;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const lastFile = useRef<File | null>(null);
  const lastSource = useRef<"camera" | "album">("album");
  const startedAt = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  // 10초가 넘으면 문구를 바꾼다(사진을 고른 순간부터 센다)
  const slow = useSlowNotice(phase.kind === "loading", RECEIPT_SLOW_NOTICE_MS);
  // 인식 중 보여 줄 올린 사진 썸네일. 고른 즉시는 원본 파일로, 준비가 끝나면 줄인 JPEG로 바꾼다(HEIC 등 못 그리는 형식 대비)
  const [thumb, setThumb] = useState<string | null>(null);
  const objectUrl = useRef<string | null>(null);
  const inFlight = useRef(false);
  const cancelled = useRef(false);
  const clearObjectUrl = () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  };
  useEffect(() => clearObjectUrl, []);

  const open = () => {
    if (inFlight.current || phase.kind === "loading") return; // 인식 중에는 다시 열지 않는다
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
      duration_range: durationRange(performance.now() - startedAt.current),
      ...aiProps(null, retries),
    });
    const e = ERRORS[code] ?? ERRORS.default;
    // 같은 사진으로 다시 시도할 수 있는 경우에만 버튼을 보여준다.
    setPhase({ kind: "error", message: e.message, retryable: e.retryable && !!lastFile.current });
  };

  async function run(file: File, source: "camera" | "album") {
    if (inFlight.current) return; // 인식 중에는 다시 시작하지 않는다(중복 호출 방지)
    inFlight.current = true;
    cancelled.current = false;
    clearObjectUrl();
    objectUrl.current = URL.createObjectURL(file);
    setThumb(objectUrl.current);
    lastFile.current = file;
    lastSource.current = source;
    startedAt.current = performance.now();
    setPhase({ kind: "loading", step: "prepare" });
    track(EVENT.receiptUploadStarted, { source, receipt_round: round });
    // 화면이 "영수증을 읽고 있어요"로 먼저 바뀐 뒤에 무거운 사진 처리를 시작한다
    await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try {
      const { base64, bytes } = await prepareReceiptImage(file);
      setThumb(`data:image/jpeg;base64,${base64}`);
      clearObjectUrl();
      setPhase({ kind: "loading", step: "read" });
      // 서버가 재시도까지 합쳐 20초 안에 끝내므로, 응답이 안 오면 조금 더 기다렸다가 끊는다.
      const attempt = async () => {
        abortRef.current = new AbortController();
        const controller = abortRef.current;
        const timeout = setTimeout(() => controller.abort(), AI_CLIENT_TIMEOUT_MS);
        try {
          const res = await fetch("/api/recognize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: base64, mediaType: "image/jpeg" }),
            signal: controller.signal,
          });
          // 서버가 JSON이 아닌 응답(예: 413)을 줄 수도 있다.
          const data = await res.json().catch(() => ({}));
          return { res, data, controller };
        } finally {
          clearTimeout(timeout);
        }
      };
      const first = await attempt();
      const controller = first.controller;
      let { res, data } = first;
      // 서버가 혼잡해서 실패한 경우(과부하·서버 오류·시간 초과)는 잠깐 쉬었다가 같은 사진으로 한 번 더 자동으로 시도한다.
      // 사용량 초과(rate_limited)는 금방 풀리지 않으니 다시 보내지 않는다.
      if (!res.ok && AUTO_RETRY_CODES.includes(data.error) && !controller.signal.aborted) {
        console.warn("[recognize] 혼잡해서 자동으로 한 번 더 시도해요", data.error);
        await new Promise((r) => setTimeout(r, AUTO_RETRY_DELAY_MS));
        if (!controller.signal.aborted) ({ res, data } = await attempt());
      }
      if (!res.ok) {
        console.error("[recognize] 실패", res.status, data, `${Math.round(bytes / 1024)}KB`);
        fail(data.error ?? (res.status === 413 ? "too_large" : "default"), data.retries);
        return;
      }
      track(EVENT.receiptParseSucceeded, {
        receipt_round: round,
        receipt_type: RECEIPT_TYPES.includes(data.receipt_type) ? data.receipt_type : "other",
        item_count: Array.isArray(data.items) ? data.items.length : 0,
        merged_line_count: typeof data.merged_lines === "number" ? Math.max(0, Math.min(50, Math.round(data.merged_lines))) : 0,
        duration_ms: Math.round(performance.now() - startedAt.current),
        duration_range: durationRange(performance.now() - startedAt.current),
        ...aiProps(data.ai),
      });
      const receipt = { ...data };
      delete receipt.ai; // 분석용 정보는 영수증 데이터에 넣지 않는다
      delete receipt.merged_lines
      // 다른 화면으로 넘어가는 경우(첫 화면)는 넘어갈 때까지 로딩 화면을 그대로 두어 첫 화면이 다시 비치지 않게 한다.
      // 화면이 바뀌지 않는 경우(2차 추가)만 바로 닫는다. 넘어가지 않고 남아 있을 때를 대비해 늦게라도 닫는다.
      if (opts.navigates) setTimeout(() => setPhase({ kind: "idle" }), 5_000);
      else setPhase({ kind: "idle" });
      opts.onRecognized({
        ...receipt,
        receipt_type: RECEIPT_TYPES.includes(data.receipt_type) ? data.receipt_type : "other",
      } as RecognizedReceipt, `data:image/jpeg;base64,${base64}`);
    } catch (e) {
      if (cancelled.current) return; // 사용자가 취소한 것은 오류로 보여 주지 않는다
      console.error("[recognize] 오류", e);
      if (e instanceof DOMException && e.name === "AbortError") fail("timeout");
      else if (e instanceof ImageError) fail(e.kind === "unsupported" ? "unsupported" : "default");
      else if (e instanceof TypeError) fail("network"); // fetch 실패
      else fail("default");
    } finally {
      inFlight.current = false;
      clearObjectUrl();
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

      <BottomSheet open={phase.kind === "sheet"} onClose={() => setPhase({ kind: "idle" })} title="영수증을 어떻게 올릴까요?">
        <div className="flex flex-col gap-2">
          <SheetButton icon={<CameraIcon />} onClick={() => cameraRef.current?.click()}>
            사진 찍기
          </SheetButton>
          <SheetButton icon={<ImageIcon />} onClick={() => albumRef.current?.click()}>
            앨범에서 선택
          </SheetButton>
        </div>
      </BottomSheet>

      {/* 스크린리더용 안내: 항상 렌더해 두고 글만 바꿔야 읽힌다 */}
      <p role="status" aria-live="polite" className="sr-only">
        {phase.kind === "loading" ? (slow ? RECEIPT_SLOW_NOTICE : RECEIPT_READING) : ""}
      </p>

      {(phase.kind === "loading" || phase.kind === "error") && (
        <div className="animate-fade fixed inset-0 z-40 flex justify-center bg-paper" role="dialog" aria-modal="true">
          <div className="flex w-full max-w-[480px] flex-col px-5 pt-6">
            {phase.kind === "loading" ? (
              <div aria-busy="true">
                <p className="text-[length:var(--text-title)] leading-snug font-bold text-ink">{RECEIPT_READING}</p>
                <p className="mt-2 text-[15px] text-label">{slow ? RECEIPT_SLOW_NOTICE : "보통 10초 안에 끝나요"}</p>
                {/* 올린 사진 썸네일 + 항목 줄 모양 스켈레톤 */}
                <div className="mt-8 flex items-start gap-4">
                  {thumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt="올린 영수증 사진"
                      onError={() => setThumb(null)}
                      className="h-32 w-24 shrink-0 rounded-control border border-line object-cover"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-4 pt-1">
                    <div className="skeleton h-5 w-1/2" />
                    <div className="dashed" />
                    {[0.8, 0.6, 0.7, 0.5].map((w, i) => (
                      <div key={i} className="flex justify-between gap-4">
                        <div className="skeleton h-4" style={{ width: `${w * 60}%` }} />
                        <div className="skeleton h-4 w-12" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-8">
                  <Button variant="ghost" onClick={() => { cancelled.current = true; abortRef.current?.abort(); setPhase({ kind: "idle" }); }}>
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
                    className="-mr-2 flex size-11 items-center justify-center rounded-control text-ink active:bg-line-soft"
                    aria-label="닫기"
                  >
                    <XIcon />
                  </button>
                </div>
                <p className="mt-2 text-[length:var(--text-title)] font-bold text-ink">영수증을 읽지 못했어요</p>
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
                  <TextButton
                    onClick={() => {
                      setPhase({ kind: "idle" });
                      track(EVENT.manualEntrySelected, {});
                      opts.onManual();
                    }}
                  >
                    직접 입력하기
                  </TextButton>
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
      className="flex min-h-14 items-center gap-3 rounded-control px-4 text-left text-[16px] font-semibold text-ink active:bg-line-soft"
    >
      <span className="flex size-10 items-center justify-center rounded-control bg-brand-soft text-brand">
        {icon}
      </span>
      {children}
    </button>
  );
}
