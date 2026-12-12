import { parseRules, toAiError } from "@/lib/ai";
import { countUnknown, dedupeRejected, drinkersGroup, expandOnlyDrinkers, expandOnlyEaters, sanitizeRules, type RejectedRule } from "@/lib/sanitize-rules";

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

    // AI 출력은 그대로 믿지 않고 실제 참석자·항목에 맞는 규칙만 통과시키고, 버린 규칙은 이유와 함께 알려 준다.
    // 이해는 했지만 앱이 처리하지 못하는 내용(AI의 rejected)도 같은 목록에 이유와 함께 담는다.
    const participantIds = body.participants.map((p) => String(p.id));
    const itemIdSet = new Set(body.items.map((i) => String(i.id)));
    // "A만 술 마셨어", "A만 콜라 마셨어"를 사람별 규칙으로 펼친다. 참석자·메뉴를 못 찾으면 조용히 버리지 않고 이유로 알린다.
    const expansionRejected: RejectedRule[] = [];
    if (out.onlyDrinkers.length > 0 && countUnknown(out.onlyDrinkers, participantIds) > 0) {
      expansionRejected.push({ reason: "person_not_found" });
    }
    const eaters = expandOnlyEaters(
      out.onlyEaters,
      participantIds,
      itemIdSet,
      body.items.map((i) => ({ id: String(i.id), name: String(i.name) })),
    );
    expansionRejected.push(...eaters.rejected);
    const { rules, rejected: dropped } = sanitizeRules(
      [...out.rules, ...expandOnlyDrinkers(out.onlyDrinkers, participantIds), ...eaters.raw],
      new Set(participantIds),
      itemIdSet,
      body.items.some((i) => Number(i.round) === 2),
      body.items.some((i) => i.category === "alcohol"),
    );
    const rejected = dedupeRejected([
      ...dropped,
      ...expansionRejected,
      ...out.rejected.map((r) => ({ reason: r.reason, subject: r.subject.trim().slice(0, 20) || undefined })),
    ]);
    // 규칙도 없고 이유도 없으면 화면에 보여 줄 안내가 없으므로 "이해하지 못함"으로 알린다.
    if (rules.length === 0 && rejected.length === 0) rejected.push({ reason: "not_understood" });
    // 말한 단위(묶음)도 함께 보낸다. 화면이 "콜라: 서정만 먹음"처럼 말한 그대로 보여 주고 ×로 한꺼번에 뺀다.
    const drinkers = drinkersGroup(out.onlyDrinkers, participantIds);
    const groups = [...(drinkers ? [drinkers] : []), ...eaters.groups];
    return Response.json({ rules, rejected, groups, ai: meta });
  } catch (error) {
    const e = toAiError(error, "parse-rules");
    const status =
      e.code === "missing_key" ? 503 : e.code === "rate_limited" || e.code === "overloaded" ? 429 : e.code === "timeout" ? 504 : e.code === "busy" ? 503 : 502;
    return Response.json({ error: e.code, retries: e.retries }, { status });
  }
}
