import { z } from "zod";
import { calculate } from "@/lib/calc";
import { TTL_SECONDS, newSettlementId, store } from "@/lib/db";
import type { Rule, Settlement } from "@/lib/types";

const str = (max: number) => z.string().trim().max(max);

const BodySchema = z.object({
  title: str(40),
  storeName: str(60),
  items: z
    .array(
      z.object({
        id: str(40),
        name: str(80),
        quantity: z.number().int().min(0).max(9999),
        unitPrice: z.number().int().min(-10_000_000).max(10_000_000),
        totalPrice: z.number().int().min(-100_000_000).max(100_000_000),
        category: z.enum(["food", "alcohol", "drink", "other"]),
        round: z.union([z.literal(1), z.literal(2)]),
      }),
    )
    .min(1)
    .max(200),
  participants: z
    .array(z.object({ id: str(40), name: str(20).min(1) }))
    .min(1)
    .max(50),
  rules: z
    .array(
      z.discriminatedUnion("type", [
        z.object({
          participantId: str(40),
          type: z.literal("exclude_category"),
          value: z.enum(["food", "alcohol", "drink", "other"]),
        }),
        z.object({
          participantId: str(40),
          type: z.literal("only_round"),
          value: z.union([z.literal(1), z.literal(2)]),
        }),
        z.object({ participantId: str(40), type: z.literal("exclude_item"), value: str(40) }),
        z.object({ participantId: str(40), type: z.literal("exempt"), value: z.literal(true) }),
      ]),
    )
    .max(500),
  rounding: z.object({
    unit: z.union([z.literal(1), z.literal(10), z.literal(100)]),
    mode: z.enum(["floor", "ceil"]),
  }),
  account: z.object({ bank: str(20), number: str(40), holder: str(20) }).nullable(),
  isSample: z.boolean(),
});

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const b = parsed.data;

  // 금액은 클라이언트 값을 믿지 않고 서버에서 다시 계산한다.
  const result = calculate(b.items, b.participants, b.rules as Rule[], b.rounding);
  if (!result.balanced) {
    return Response.json({ error: "unbalanced", warnings: result.warnings }, { status: 422 });
  }

  const now = new Date();
  const settlement: Settlement = {
    id: newSettlementId(),
    title: b.title || b.storeName || "모임",
    storeName: b.storeName,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + TTL_SECONDS * 1000).toISOString(),
    items: b.items,
    participants: b.participants,
    rules: b.rules as Rule[],
    rounding: b.rounding,
    result,
    account: b.account && b.account.number ? b.account : null,
    isSample: b.isSample,
  };
  await store.set(settlement);
  return Response.json({ id: settlement.id }, { status: 201 });
}
