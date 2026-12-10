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
    );
    expect(rules).toEqual([{ participantId: "p1", type: "exclude_category", value: "alcohol" }]);
    expect(rejected).toEqual([{ reason: "round_unavailable", ruleType: "only_round" }]);
  });
});
