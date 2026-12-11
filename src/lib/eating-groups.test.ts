import { describe, expect, it } from "vitest";
import { eatingSummary, groupLines, type RuleGroup } from "./eating-groups";
import { drinkersGroup, expandOnlyDrinkers, expandOnlyEaters, sanitizeRules } from "./sanitize-rules";
import type { Item, Participant } from "./types";

const P: Participant[] = [
  { id: "su", name: "수진" },
  { id: "seo", name: "서정" },
  { id: "ye", name: "예은" },
  { id: "so", name: "소정" },
];
const ids = P.map((p) => p.id);
const item = (id: string, name: string, category: Item["category"] = "food", round: 1 | 2 = 1): Item => ({
  id, name, quantity: 1, unitPrice: 1000, totalPrice: 1000, category, round,
});
const items = [item("pork", "삼겹살"), item("soju", "소주", "alcohol"), item("cola", "콜라", "drink"), item("cola2", "콜라", "drink", 2)];

describe("eatingSummary: 적은 쪽을 기준으로", () => {
  it("먹은 사람이 같거나 적으면 'A만 먹음'", () => {
    expect(eatingSummary(["서정"], ["수진", "예은", "소정"], "먹음")).toBe("서정만 먹음");
    expect(eatingSummary(["수진", "예은"], ["서정", "소정"], "마심")).toBe("수진·예은만 마심"); // 같으면 먹은 쪽
  });
  it("안 먹은 사람이 적으면 'A 빼고 먹음'", () => {
    expect(eatingSummary(["서정", "예은", "소정"], ["수진"], "먹음")).toBe("수진 빼고 먹음");
    expect(eatingSummary(["수진", "서정", "예은"], ["소정"], "마심")).toBe("소정 빼고 마심");
  });
  it("예외가 없으면 전원", () => {
    expect(eatingSummary(["수진", "서정"], [], "먹음")).toBe("전원");
  });
  it("이름이 길어지면 3명까지 쓰고 '외 N명'", () => {
    expect(eatingSummary(["가", "나", "다", "라", "마"], ["바", "사", "아", "자", "차", "카", "타"], "먹음")).toBe("가·나·다 외 2명만 먹음");
  });
});

describe("groupLines: 말한 단위로 묶어 보여 주기", () => {
  const eaters = expandOnlyEaters([{ item: "콜라", itemIds: ["cola"], eaterIds: ["seo"] }], ids, new Set(items.map((i) => i.id)));
  const drinkers = drinkersGroup(["su", "ye"], ids)!;
  const groups: RuleGroup[] = [drinkers, ...eaters.groups];
  const { rules } = sanitizeRules([...expandOnlyDrinkers(["su", "ye"], ids), ...eaters.raw], new Set(ids), new Set(items.map((i) => i.id)), true, true);

  it("'서정이만 콜라', '수진·예은만 술'이 규칙 5개 대신 두 줄", () => {
    expect(rules).toHaveLength(5);
    const { lines, rest } = groupLines(groups, rules, P, items);
    expect(lines.map((l) => l.text)).toEqual(["술: 수진·예은만 마심", "콜라: 서정만 먹음"]);
    expect(rest).toEqual([]);
    // ×를 누르면 묶음의 규칙 전체가 빠진다
    expect(lines[0].rules).toHaveLength(2);
    expect(lines[1].rules).toHaveLength(3);
  });

  it("안 먹은 사람이 적은 말은 '빼고'로 보여 준다", () => {
    const g = expandOnlyEaters([{ item: "콜라", itemIds: ["cola"], eaterIds: ["seo", "ye", "so"] }], ids, new Set(["cola"]));
    const { lines } = groupLines(g.groups, sanitizeRules(g.raw, new Set(ids), new Set(["cola"]), false, false).rules, P, items);
    expect(lines.map((l) => l.text)).toEqual(["콜라: 수진 빼고 먹음"]);
  });

  it("차수만 다른 같은 이름의 항목은 한 줄", () => {
    const g = expandOnlyEaters([{ item: "콜라", itemIds: ["cola", "cola2"], eaterIds: ["seo"] }], ids, new Set(["cola", "cola2"]));
    const r = sanitizeRules(g.raw, new Set(ids), new Set(["cola", "cola2"]), true, false).rules;
    const { lines } = groupLines(g.groups, r, P, items);
    expect(lines).toHaveLength(1);
    expect(lines[0].rules).toHaveLength(6);
  });

  it("묶음의 규칙 일부를 사용자가 직접 뺐으면 묶지 않고 남은 규칙을 하나씩 보여 준다", () => {
    const edited = rules.filter((r) => !(r.participantId === "so" && r.type === "exclude_item"));
    const { lines, rest } = groupLines(groups, edited, P, items);
    expect(lines.map((l) => l.text)).toEqual(["술: 수진·예은만 마심"]);
    expect(rest.map((r) => `${r.participantId}:${r.type}`)).toEqual(["su:exclude_item", "ye:exclude_item"]);
  });

  it("묶음이 아닌 규칙은 그대로 rest에 남는다", () => {
    const { rest } = groupLines(groups, [...rules, { participantId: "so", type: "exempt", value: true }], P, items);
    expect(rest).toEqual([{ participantId: "so", type: "exempt", value: true }]);
  });
});

describe("서버 묶음", () => {
  it("전원이 마신 문장은 묶음을 만들지 않는다", () => {
    expect(drinkersGroup(ids, ids)).toBeNull();
    expect(drinkersGroup(["zz"], ids)).toBeNull();
  });
});
