/** 카카오톡 인앱 브라우저처럼 Clipboard API가 막힌 환경까지 고려한 복사 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback 아래로
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** 이 환경에 공유창(navigator.share)이 있는지. 링크 복사로 대신하는 건 이게 false일 때뿐이다. */
export function canShareLink(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/**
 * 시스템 공유 시트.
 * - "shared": 공유가 끝났다
 * - "cancelled": 사용자가 시트를 닫았다 (복사로 넘어가지 않는다)
 * - "unavailable": 공유 기능이 아예 없다 (PC·인앱 브라우저 등. 복사로 대체)
 * - "failed": 공유 기능은 있는데 열지 못했다 (복사로 대체하되 이유를 알린다)
 * 호출 전에 await하는 작업이 없어야 한다(누른 동작이 살아 있는 동안 불러야 한다).
 */
export async function shareNative(url: string): Promise<"shared" | "cancelled" | "unavailable" | "failed"> {
  if (!canShareLink()) return "unavailable";
  try {
    // title·text를 같이 넘기면 카카오톡이 링크 말풍선 뒤에 별도 말풍선으로 보내므로 url만 넘긴다.
    await navigator.share({ url });
    return "shared";
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError" ? "cancelled" : "failed";
  }
}
