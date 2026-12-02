/**
 * 성공 지표 이벤트 (PRD 3장). 샘플 세션은 sample=true로 분리 집계한다.
 * /api/events 가 받아 서버 로그에 남긴다. 분석 도구를 붙이면 이 함수만 바꾸면 된다.
 */
export type EventName =
  | "receipt_uploaded"
  | "recognize_failed"
  | "manual_entry"
  | "result_viewed"
  | "share_clicked"
  | "share_viewed"
  | "image_saved"
  | "item_edited";

export function track(name: EventName, props: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ name, props, at: Date.now() });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    // ignore
  }
  fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
}
