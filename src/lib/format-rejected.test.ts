import { describe, expect, it } from "vitest";
import { describeRejected } from "./format";

describe("describeRejected", () => {
  it("늦게 옴: 이유 다음에 구체적인 대안(안 먹은 메뉴)을 준다", () => {
    expect(describeRejected({ reason: "unsupported_late" })).toEqual({
      reason: "늦게 온 시간만큼 나누는 건 아직 지원하지 않아요",
      alternative: "늦게 와서 못 먹은 메뉴는 '안 먹은 메뉴'로 골라 주세요",
    });
  });

  it("금액·비율 등 다른 이유에는 대안이 없다(화면이 일반 안내를 붙인다)", () => {
    for (const reason of ["unsupported_amount", "unsupported_condition", "person_not_found", "item_not_found", "round_unavailable", "invalid_value", "not_understood"] as const) {
      expect(describeRejected({ reason }).alternative).toBeUndefined();
    }
  });
});
