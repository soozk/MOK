import { describe, expect, it } from "vitest";
import { emptyDraft } from "./draft-store";
import { peopleStepRedirect, resultStepRedirect } from "./flow-guard";
import type { Draft, Item } from "./types";

const item = (over: Partial<Item> = {}): Item => ({
  id: "i1", name: "삼겹살", quantity: 1, unitPrice: 30000, totalPrice: 30000, category: "food", round: 1, ...over,
});
const ready = (over: Partial<Draft> = {}): Draft => ({
  ...emptyDraft(),
  items: [item()],
  participants: [{ id: "a", name: "수진" }, { id: "b", name: "서정" }],
  ...over,
});

describe("flow-guard: 비정상 상태로 단계 화면이 열리지 않는다", () => {
  it("정상 상태는 통과", () => {
    expect(peopleStepRedirect(ready())).toBeNull();
    expect(resultStepRedirect(ready())).toBeNull();
  });

  it("빈 정산(참석자 1명·총무 이름 없음·0원)으로 주소를 직접 열면 항목 확인으로 돌려보낸다", () => {
    const d = emptyDraft();
    expect(d.participants).toHaveLength(1);
    expect(peopleStepRedirect(d)).toBe("/new/items");
    expect(resultStepRedirect(d)).toBe("/new/items");
  });

  it("항목 이름이 비었거나 총 금액이 0원이면 참석자·결과 화면에 들어올 수 없다", () => {
    expect(peopleStepRedirect(ready({ items: [item({ name: " " })] }))).toBe("/new/items");
    expect(resultStepRedirect(ready({ items: [item({ totalPrice: 0, unitPrice: 0 })] }))).toBe("/new/items");
  });

  it("참석자 쪽이 비정상이면 결과 화면은 참석자 화면으로 돌려보낸다", () => {
    expect(resultStepRedirect(ready({ participants: [{ id: "a", name: "수진" }] }))).toBe("/new/people"); // 1명
    expect(resultStepRedirect(ready({ participants: [{ id: "a", name: "" }, { id: "b", name: "서정" }] }))).toBe("/new/people"); // 총무 이름 없음
    expect(resultStepRedirect(ready({ participants: [{ id: "a", name: "수진" }, { id: "b", name: "수진" }] }))).toBe("/new/people"); // 같은 이름
  });

  it("전원이 술 안 마심처럼 낼 사람이 없는 항목이 있으면 결과 화면에 들어올 수 없다", () => {
    const d = ready({
      items: [item(), item({ id: "i2", name: "소주", category: "alcohol", totalPrice: 5000, unitPrice: 5000 })],
      rules: [
        { participantId: "a", type: "exclude_category", value: "alcohol" },
        { participantId: "b", type: "exclude_category", value: "alcohol" },
      ],
    });
    expect(resultStepRedirect(d)).toBe("/new/people");
  });
});
