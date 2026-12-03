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

/**
 * 시스템 공유 시트.
 * - "shared": 공유가 끝났다
 * - "cancelled": 사용자가 시트를 닫았다 (링크 복사로 넘어가지 않는다)
 * - "unavailable": 시트를 쓸 수 없다 (복사로 대체)
 */
export async function shareNative(data: {
  title: string;
  text?: string;
  url: string;
}): Promise<"shared" | "cancelled" | "unavailable"> {
  if (typeof navigator === "undefined" || !navigator.share) return "unavailable";
  try {
    await navigator.share(data);
    return "shared";
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError" ? "cancelled" : "unavailable";
  }
}
