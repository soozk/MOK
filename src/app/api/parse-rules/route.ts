import { parseRules, toAiError } from "@/lib/ai";
import type { Category, Rule } from "@/lib/types";

export const maxDuration = 30;

const CATEGORIES: Category[] = ["food", "alcohol", "drink", "other"];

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

    // AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시킨다.
    const pIds = new Set(body.participants.map((p) => String(p.id)));
    const iIds = new Set(body.items.map((i) => String(i.id)));
    const rules: Rule[] = [];
    for (const r of out.rules) {
      if (!pIds.has(r.participantId)) continue;
      if (r.type === "exclude_category" && CATEGORIES.includes(r.value as Category)) {
        rules.push({ participantId: r.participantId, type: r.type, value: r.value as Category });
      } else if (r.type === "only_round" && (r.value === "1" || r.value === "2")) {
        rules.push({ participantId: r.participantId, type: r.type, value: r.value === "1" ? 1 : 2 });
      } else if (r.type === "exclude_item" && iIds.has(r.value)) {
        rules.push({ participantId: r.participantId, type: r.type, value: r.value });
      } else if (r.type === "exempt") {
        rules.push({ participantId: r.participantId, type: "exempt", value: true });
      }
    }
    return Response.json({ rules, notUnderstood: out.notUnderstood, ai: meta });
  } catch (error) {
    const e = toAiError(error, "parse-rules");
    const status =
      e.code === "missing_key" ? 503 : e.code === "rate_limited" || e.code === "overloaded" ? 429 : e.code === "timeout" ? 504 : e.code === "busy" ? 503 : 502;
    return Response.json({ error: e.code, retries: e.retries }, { status });
  }
}
