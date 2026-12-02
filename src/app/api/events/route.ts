/**
 * 지표 이벤트 수집 (PRD 3장). 지금은 서버 로그(Vercel Logs)로 남긴다.
 * 샘플 세션은 props.sample=true 로 구분해 집계한다.
 */
const NAMES = new Set([
  "receipt_uploaded",
  "recognize_failed",
  "manual_entry",
  "result_viewed",
  "share_clicked",
  "share_viewed",
  "image_saved",
  "item_edited",
]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string; props?: Record<string, unknown> };
    if (body.name && NAMES.has(body.name)) {
      console.log(JSON.stringify({ event: body.name, ...(body.props ?? {}) }));
    }
  } catch {
    // 지표 수집 실패는 무시
  }
  return new Response(null, { status: 204 });
}
