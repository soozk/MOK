import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { LINK_TTL_MS, MAX_LINK_CHARS, decodeShare, encodeShare, type ShareInput } from "./share";
import { SAMPLE_RECEIPT } from "./sample";
import type { Item, Rule } from "./types";

const items: Item[] = SAMPLE_RECEIPT.items.map((i, n) => ({ ...i, id: `x${n}`, round: n > 5 ? 2 : 1 }));
const participants = ["수진", "서정", "예은", "소정"].map((name, n) => ({ id: `q${n}`, name }));
const rules: Rule[] = [
  { participantId: "q1", type: "exclude_category", value: "alcohol" },
  { participantId: "q2", type: "only_round", value: 2 },
  { participantId: "q3", type: "exclude_item", value: "x3" },
  { participantId: "q3", type: "exempt", value: true },
];
const input: ShareInput = {
  title: "동아리 회식",
  items,
  participants,
  rules,
  rounding: { unit: 100 },
  account: { bank: "토스뱅크", number: "1000-1234-5678", holder: "김수진" },
  isSample: false,
};
const NOW = Date.UTC(2026, 11, 3);

describe("share link", () => {
  it("인코딩 후 디코딩하면 같은 금액이 나온다", () => {
    const id = encodeShare(input, NOW);
    const r = decodeShare(id, NOW + 1000);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    const expected = calculate(items, participants, rules, { unit: 100 });
    expect(r.settlement.result.people.map((p) => p.amount)).toEqual(expected.people.map((p) => p.amount));
    expect(r.settlement.result.balanced).toBe(true);
    expect(r.settlement.title).toBe("동아리 회식");
    expect(r.settlement.account?.number).toBe("1000-1234-5678");
  });

  it("링크가 URL에 쓸 수 있는 문자만 쓰고 충분히 짧다", () => {
    const id = encodeShare(input, NOW);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(id.length).toBeLessThan(MAX_LINK_CHARS);
  });

  it("30일이 지나면 expired, 깨진 링크는 invalid로 구분한다", () => {
    const id = encodeShare(input, NOW);
    expect(decodeShare(id, NOW + LINK_TTL_MS - 1000).status).toBe("ok");
    expect(decodeShare(id, NOW + LINK_TTL_MS + 1000).status).toBe("expired");
    expect(decodeShare("AAAAAAAAAAAAAAAAAAAAAA", NOW).status).toBe("invalid");
    expect(decodeShare(id.slice(0, -6), NOW).status).toBe("invalid");
    expect(decodeShare("한글!", NOW).status).toBe("invalid");
  });

  it("계좌를 입력하지 않으면 계좌 정보를 담지 않는다", () => {
    const id = encodeShare({ ...input, account: { bank: "", number: " ", holder: "" } }, NOW);
    const r = decodeShare(id, NOW);
    expect(r.status === "ok" && r.settlement.account).toBeNull();
  });
});
