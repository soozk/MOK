import { describe, expect, it } from "vitest";
import { sanitizeRules } from "./sanitize-rules";

const P = new Set(["p1", "p2"]);
const I = new Set(["i1"]);

describe("sanitizeRules", () => {
  it("올바른 규칙은 통과시키고 중복은 한 번만 남긴다", () => {
    const { rules, rejected } = sanitizeRules(
      [
        { participantId: "p1", type: "exclude_category", value: "alcohol" },
        { participantId: "p1", type: "exclude_category", value: "alcohol" },
        { participantId: "p2", type: "only_round", value: "2" },
        { participantId: "p2", type: "exclude_item", value: "i1" },
        { participantId: "p1", type: "exempt", value: "true" },
      ],
      P,
      I,
      true,
      true,
    );
    expect(rules).toHaveLength(4);
    expect(rules[1]).toEqual({ participantId: "p2", type: "only_round", value: 2 });
    expect(rejected).toEqual([]);
  });

  it("버린 규칙은 이유와 함께 돌려준다", () => {
    const { rules, rejected } = sanitizeRules(
      [
        { participantId: "zz", type: "exempt", value: "true" },
        { participantId: "p1", type: "exclude_item", value: "nope" },
        { participantId: "p1", type: "only_round", value: "3" },
        { participantId: "p1", type: "exclude_category", value: "dessert" },
        { participantId: "p1", type: "bogus", value: "x" },
      ],
      P,
      I,
      true,
      true,
    );
    expect(rules).toEqual([]);
    expect(rejected.map((r) => r.reason)).toEqual([
      "person_not_found",
      "item_not_found",
      "invalid_value",
      "invalid_value",
      "invalid_value",
    ]);
  });

  it("2차 영수증이 없으면 1차·2차 조건은 round_unavailable로 돌려준다", () => {
    const { rules, rejected } = sanitizeRules(
      [
        { participantId: "p2", type: "only_round", value: "1" },
        { participantId: "p1", type: "exclude_category", value: "alcohol" },
      ],
      P,
      I,
      false,
      true,
    );
    expect(rules).toEqual([{ participantId: "p1", type: "exclude_category", value: "alcohol" }]);
    expect(rejected).toEqual([{ reason: "round_unavailable", ruleType: "only_round" }]);
  });

  it("술 항목이 없으면 '술 안 마심'은 no_alcohol로 돌려주고 다른 규칙은 그대로 통과시킨다", () => {
    const raw = [
      { participantId: "p1", type: "exclude_category", value: "alcohol" },
      { participantId: "p2", type: "exclude_category", value: "alcohol" },
      { participantId: "p1", type: "exclude_category", value: "drink" },
    ];
    const noAlcohol = sanitizeRules(raw, P, I, true, false);
    expect(noAlcohol.rules).toEqual([{ participantId: "p1", type: "exclude_category", value: "drink" }]);
    expect(noAlcohol.rejected).toEqual([{ reason: "no_alcohol", ruleType: "exclude_category" }]); // 같은 이유는 한 번만
    expect(sanitizeRules(raw, P, I, true, true).rules).toHaveLength(3);
  });
});

import { countUnknown, expandOnlyDrinkers, expandOnlyEaters } from "./sanitize-rules";

describe("expandOnlyEaters: '○○만 [메뉴] 먹음/마심'", () => {
  const ids = ["su", "seo", "ye", "so"]; // 수진(총무)·서정·예은·소정
  const itemIds = new Set(["soju", "cola", "pork"]);

  it("먹은 사람만 남기고 나머지에게 exclude_item을 붙인다", () => {
    const { raw, rejected } = expandOnlyEaters([{ item: "콜라", itemIds: ["cola"], eaterIds: ["seo"] }], ids, itemIds);
    expect(rejected).toEqual([]);
    expect(raw).toEqual([
      { participantId: "su", type: "exclude_item", value: "cola" },
      { participantId: "ye", type: "exclude_item", value: "cola" },
      { participantId: "so", type: "exclude_item", value: "cola" },
    ]);
  });

  it("차수만 다른 같은 메뉴는 모두 빼 준다", () => {
    const { raw } = expandOnlyEaters([{ item: "콜라", itemIds: ["cola", "pork"], eaterIds: ["seo", "ye"] }], ids, itemIds);
    expect(raw).toHaveLength(4); // 수진·소정 × 항목 2개
  });

  it("메뉴가 영수증에 없으면 규칙 없이 item_not_found(메뉴 이름 포함)로 알린다", () => {
    const { raw, rejected } = expandOnlyEaters([{ item: "라면", itemIds: [], eaterIds: ["seo"] }], ids, itemIds);
    expect(raw).toEqual([]);
    expect(rejected).toEqual([{ reason: "item_not_found", subject: "라면" }]);
    // 모델이 없는 id를 지어내도 마찬가지
    expect(expandOnlyEaters([{ item: "라면", itemIds: ["ghost"], eaterIds: ["seo"] }], ids, itemIds).rejected).toEqual([
      { reason: "item_not_found", subject: "라면" },
    ]);
  });

  it("먹은 사람이 참석자 목록에 없으면 person_not_found", () => {
    const r = expandOnlyEaters([{ item: "콜라", itemIds: ["cola"], eaterIds: ["zz"] }], ids, itemIds);
    expect(r.raw).toEqual([]);
    expect(r.rejected).toEqual([{ reason: "person_not_found" }]);
    expect(countUnknown(["seo", "zz"], ids)).toBe(1);
  });

  it("'나랑 예은이만 술마시고 서정이만 콜라마셨어': 술은 서정·소정 제외, 콜라는 나머지 제외, 콜라가 없으면 안내", () => {
    const drinkers = expandOnlyDrinkers(["su", "ye"], ids);
    const withCola = expandOnlyEaters([{ item: "콜라", itemIds: ["cola"], eaterIds: ["seo"] }], ids, itemIds);
    const all = sanitizeRules([...drinkers, ...withCola.raw], new Set(ids), itemIds, false, true);
    expect(all.rejected).toEqual([]);
    expect(all.rules.filter((r) => r.type === "exclude_category").map((r) => r.participantId)).toEqual(["seo", "so"]);
    expect(all.rules.filter((r) => r.type === "exclude_item").map((r) => r.participantId)).toEqual(["su", "ye", "so"]);

    // 영수증에 콜라가 없으면: 술 규칙은 그대로, 콜라는 조용히 사라지지 않고 안내된다
    const noCola = expandOnlyEaters([{ item: "콜라", itemIds: [], eaterIds: ["seo"] }], ids, new Set(["soju", "pork"]));
    const none = sanitizeRules([...drinkers, ...noCola.raw], new Set(ids), new Set(["soju", "pork"]), false, true);
    expect(none.rules.map((r) => r.type)).toEqual(["exclude_category", "exclude_category"]);
    expect(noCola.rejected).toEqual([{ reason: "item_not_found", subject: "콜라" }]);
  });
});
