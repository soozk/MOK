import { describe, expect, it } from "vitest";
import { describeRuleSet } from "./format";
import type { Item, Rule } from "./types";

const it_ = (id: string, name: string): Item => ({ id, name, quantity: 1, unitPrice: 1000, totalPrice: 1000, category: "drink", round: 1 });
const items = [it_("a", "카페라떼"), it_("b", "딸기 라떼"), it_("c", "청포도 에이드")];
const ex = (id: string): Rule => ({ participantId: "p", type: "exclude_item", value: id });

describe("describeRuleSet: 접힌 요약", () => {
  it("안 먹은 메뉴가 1개면 이름 그대로", () => {
    expect(describeRuleSet([ex("a")], items, true)).toEqual(["카페라떼 안 먹음"]);
  });
  it("2개 이상이면 개수로, 접힌 상태에서만", () => {
    const rules = [ex("a"), ex("b"), ex("c")];
    expect(describeRuleSet(rules, items, true)).toEqual(["메뉴 3개 안 먹음"]);
    expect(describeRuleSet(rules, items, false)).toEqual(["카페라떼 안 먹음", "딸기 라떼 안 먹음", "청포도 에이드 안 먹음"]);
  });
  it("술 안 마심·2차만 같은 조건은 그대로 함께, 순서도 유지", () => {
    const rules: Rule[] = [
      { participantId: "p", type: "exclude_category", value: "alcohol" },
      ex("a"),
      { participantId: "p", type: "only_round", value: 2 },
      ex("b"),
    ];
    expect(describeRuleSet(rules, items, true)).toEqual(["술 안 마심", "메뉴 2개 안 먹음", "2차만"]);
  });
});

import { eulReul } from "./format";

describe("eulReul", () => {
  it("받침에 따라 을/를", () => {
    expect(eulReul("삼겹살")).toBe("을");
    expect(eulReul("냉면")).toBe("을");
    expect(eulReul("콜라")).toBe("를");
    expect(eulReul("아이스 아메리카노")).toBe("를");
    expect(eulReul("Cola")).toBe("을(를)");
  });
});
