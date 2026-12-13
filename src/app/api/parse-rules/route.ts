import { parseRules, toAiError } from "@/lib/ai";
import { resolveParsedRules } from "@/lib/resolve-rules";

export const maxDuration = 30;

interface Body {
  text: string;
  participants: { id: string; name: string }[];
  items: { id: string; name: string; category: string; round: number }[];
}

function isBody(b: unknown): b is Body {
  const x = b as Body;
  return (
    !!x &&
    typeof x.text === "string" &&
    x.text.trim().length > 0 &&
    x.text.length <= 500 &&
    Array.isArray(x.participants) &&
    x.participants.length <= 50 &&
    Array.isArray(x.items) &&
    x.items.length <= 200
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!isBody(body)) return Response.json({ error: "bad_request" }, { status: 400 });

  try {
    const { rules: out, meta } = await parseRules({
      text: body.text,
      participants: body.participants.map((p) => ({ id: String(p.id), name: String(p.name) })),
      items: body.items.map((i) => ({
        id: String(i.id),
        name: String(i.name),
        category: String(i.category),
        round: Number(i.round),
      })),
    });

    const { rules, rejected, groups } = resolveParsedRules(out, body.participants, body.items);
    return Response.json({ rules, rejected, groups, ai: meta });
  } catch (error) {
    const e = toAiError(error, "parse-rules");
    const status =
      e.code === "missing_key" ? 503 : e.code === "rate_limited" || e.code === "overloaded" ? 429 : e.code === "timeout" ? 504 : e.code === "busy" ? 503 : 502;
    return Response.json({ error: e.code, retries: e.retries }, { status });
  }
}
