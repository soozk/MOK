import Anthropic from "@anthropic-ai/sdk";
import { AiError, recognizeReceipt } from "@/lib/ai";

export const maxDuration = 30;

const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];
const MAX_BASE64 = 6_000_000; // 약 4.5MB 이미지

export async function POST(request: Request) {
  let body: { image?: unknown; mediaType?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const image = typeof body.image === "string" ? body.image : "";
  const mediaType = (MEDIA_TYPES as readonly string[]).includes(String(body.mediaType))
    ? (body.mediaType as MediaType)
    : "image/jpeg";
  if (!image || image.length > MAX_BASE64) {
    return Response.json({ error: "bad_image" }, { status: 400 });
  }

  try {
    // 영수증 이미지는 인식에만 쓰고 저장하지 않는다.
    const receipt = await recognizeReceipt(image, mediaType);
    return Response.json(receipt);
  } catch (error) {
    if (error instanceof AiError) {
      return Response.json({ error: error.code }, { status: 422 });
    }
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      return Response.json({ error: "timeout" }, { status: 504 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "busy" }, { status: 503 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error("[recognize] API error", error.status, error.message);
      return Response.json({ error: "upstream" }, { status: 502 });
    }
    console.error("[recognize]", error);
    return Response.json({ error: "unknown" }, { status: 500 });
  }
}
