import { type AiErrorCode, recognizeReceipt, toAiError } from "@/lib/ai";

export const maxDuration = 30;

const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];
// 브라우저가 1MB 이하로 줄여 보내지만, 서버도 한 번 더 막는다 (base64 ~2.7MB).
const MAX_BASE64 = 2_700_000;

const STATUS: Record<AiErrorCode, number> = {
  missing_key: 503,
  rate_limited: 429,
  overloaded: 429,
  unsupported: 415,
  unreadable: 422,
  parse: 502,
  refusal: 422,
  busy: 503,
  timeout: 504,
  upstream: 502,
};

export async function POST(request: Request) {
  let body: { image?: unknown; mediaType?: unknown };
  try {
    body = await request.json();
  } catch (e) {
    console.error("[recognize] bad_request: JSON 본문을 읽지 못했어요", e);
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const image = typeof body.image === "string" ? body.image : "";
  const mediaType = (MEDIA_TYPES as readonly string[]).includes(String(body.mediaType))
    ? (body.mediaType as MediaType)
    : "image/jpeg";
  if (!image) {
    console.error("[recognize] bad_image: 이미지가 비어 있어요");
    return Response.json({ error: "unsupported" }, { status: 400 });
  }
  if (image.length > MAX_BASE64) {
    console.error(`[recognize] too_large: ${Math.round(image.length / 1024)}KB(base64)`);
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  try {
    // 영수증 이미지는 인식에만 쓰고 저장하지 않는다.
    const { receipt, meta, mergedLines } = await recognizeReceipt(image, mediaType);
    return Response.json({ ...receipt, ai: meta, merged_lines: mergedLines });
  } catch (error) {
    const e = toAiError(error, `recognize image=${Math.round(image.length / 1024)}KB`);
    return Response.json({ error: e.code, retries: e.retries }, { status: STATUS[e.code] });
  }
}
