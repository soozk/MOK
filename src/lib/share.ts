import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { z } from "zod";
import { calculate } from "./calc";
import type { Account, Category, Item, Participant, RoundingOption, Rule, Settlement } from "./types";

/**
 * 공유 링크는 DB 없이 정산 데이터를 압축해서 URL(/s/[데이터])에 그대로 담는다.
 * - 영수증 이미지, 계산 결과는 담지 않는다. 항목·참석자·규칙만 담고 열 때 다시 계산한다.
 * - 만든 시각이 들어 있어 30일 뒤에는 열리지 않는다.
 */

export const LINK_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** 이보다 긴 링크는 카카오톡 등에서 잘릴 수 있어 만들지 않는다. */
export const MAX_LINK_CHARS = 6000;

const CATEGORIES: Category[] = ["food", "alcohol", "drink", "other"];
const RULE_TYPES = ["exclude_category", "only_round", "exclude_item", "exempt"] as const;

const Wire = z.object({
  v: z.literal(1),
  t: z.string().max(60), // 제목
  c: z.number().int().positive(), // 만든 시각(초)
  s: z.union([z.literal(0), z.literal(1)]), // 샘플 여부
  p: z.array(z.string().max(40)).min(1).max(50), // 참석자 이름 (첫 번째가 총무)
  i: z
    .array(
      z.tuple([
        z.string().max(100), // 이름
        z.number().int(), // 금액
        z.number().int().min(0).max(3), // 카테고리
        z.union([z.literal(1), z.literal(2)]), // 차수
      ]),
    )
    .min(1)
    .max(200),
  r: z
    .array(z.tuple([z.number().int().min(0), z.number().int().min(0).max(3), z.number().int()]))
    .max(500),
  u: z.union([z.literal(1), z.literal(10), z.literal(100)]),
  a: z.union([z.literal(0), z.tuple([z.string().max(40), z.string().max(60), z.string().max(40)])]),
});
type Wire = z.infer<typeof Wire>;

export interface ShareInput {
  title: string;
  items: Item[];
  participants: Participant[];
  rules: Rule[];
  rounding: RoundingOption;
  account: Account | null;
  isSample: boolean;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** 정산 데이터를 링크용 문자열로 압축한다. */
export function encodeShare(input: ShareInput, now: number = Date.now()): string {
  const pIndex = new Map(input.participants.map((p, i) => [p.id, i]));
  const iIndex = new Map(input.items.map((it, i) => [it.id, i]));
  const r: Wire["r"] = [];
  for (const rule of input.rules) {
    const pi = pIndex.get(rule.participantId);
    if (pi === undefined) continue;
    const type = RULE_TYPES.indexOf(rule.type);
    if (rule.type === "exclude_category") r.push([pi, type, CATEGORIES.indexOf(rule.value)]);
    else if (rule.type === "only_round") r.push([pi, type, rule.value]);
    else if (rule.type === "exclude_item") {
      const ii = iIndex.get(rule.value);
      if (ii !== undefined) r.push([pi, type, ii]);
    } else r.push([pi, type, 0]);
  }
  const account = input.account && input.account.number.trim() ? input.account : null;
  const wire: Wire = {
    v: 1,
    t: input.title,
    c: Math.floor(now / 1000),
    s: input.isSample ? 1 : 0,
    p: input.participants.map((p) => p.name),
    i: input.items.map((it) => [it.name, it.totalPrice, CATEGORIES.indexOf(it.category), it.round]),
    r,
    u: input.rounding.unit,
    a: account ? [account.bank, account.number, account.holder] : 0,
  };
  return toBase64Url(deflateSync(strToU8(JSON.stringify(wire)), { level: 9 }));
}

export type ShareRead =
  | { status: "ok"; settlement: Settlement }
  | { status: "expired" }
  | { status: "invalid" };

/** 링크 문자열을 풀어 정산 데이터로 되돌린다. 만료 여부는 now 기준. */
export function decodeShare(id: string, now: number): ShareRead {
  let wire: Wire;
  try {
    if (id.length > MAX_LINK_CHARS * 2 || !/^[A-Za-z0-9_-]+$/.test(id)) return { status: "invalid" };
    const raw = strFromU8(inflateSync(fromBase64Url(id)));
    if (raw.length > 300_000) return { status: "invalid" };
    wire = Wire.parse(JSON.parse(raw));
  } catch {
    return { status: "invalid" };
  }

  const createdMs = wire.c * 1000;
  if (now - createdMs > LINK_TTL_MS) return { status: "expired" };

  const participants: Participant[] = wire.p.map((name, i) => ({ id: `p${i}`, name }));
  const items: Item[] = wire.i.map(([name, totalPrice, cat, round], i) => ({
    id: `i${i}`,
    name,
    quantity: 1,
    unitPrice: totalPrice,
    totalPrice,
    category: CATEGORIES[cat] ?? "other",
    round,
  }));
  const rules: Rule[] = [];
  for (const [pi, type, value] of wire.r) {
    const participantId = `p${pi}`;
    if (pi >= participants.length) continue;
    if (type === 0) rules.push({ participantId, type: "exclude_category", value: CATEGORIES[value] ?? "other" });
    else if (type === 1 && (value === 1 || value === 2)) rules.push({ participantId, type: "only_round", value });
    else if (type === 2 && value < items.length) rules.push({ participantId, type: "exclude_item", value: `i${value}` });
    else if (type === 3) rules.push({ participantId, type: "exempt", value: true });
  }
  const rounding: RoundingOption = { unit: wire.u };
  return {
    status: "ok",
    settlement: {
      title: wire.t,
      createdAt: new Date(createdMs).toISOString(),
      expiresAt: new Date(createdMs + LINK_TTL_MS).toISOString(),
      items,
      participants,
      rules,
      rounding,
      result: calculate(items, participants, rules, rounding),
      account: wire.a ? { bank: wire.a[0], number: wire.a[1], holder: wire.a[2] } : null,
      isSample: wire.s === 1,
    },
  };
}
