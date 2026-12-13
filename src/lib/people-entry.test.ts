import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { nextBlocker } from "./next-blocker";
import { RESULT_GUARD_COPY, addPeople, decideResultGuard, nlReadiness, resultCtaAction, resultCtaLabel, splitNames, visibleParticipants } from "./people-entry";
import type { Item, Participant } from "./types";

const P = (...names: string[]): Participant[] => names.map((name, i) => ({ id: `p${i}`, name }));
let n = 0;
const id = () => `n${++n}`;
const items: Item[] = [{ id: "i1", name: "삼겹살", quantity: 1, unitPrice: 40000, totalPrice: 40000, category: "food", round: 1 }];

describe("참석자 입력: 순서 제한 없음", () => {
  it("쉼표·공백으로 여러 명", () => {
    expect(splitNames("서정, 예은  소정,")).toEqual(["서정", "예은", "소정"]);
  });

  it("내 이름이 비어 있어도 함께한 사람을 추가할 수 있다", () => {
    const res = addPeople(P(""), "서정, 예은", id);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.added).toBe(2);
    expect(res.participants.map((p) => p.name)).toEqual(["", "서정", "예은"]);
  });

  it("이미 있는 이름·빈 입력은 막는다", () => {
    expect(addPeople(P("수진", "서정"), "서정", id)).toEqual({ ok: false, reason: "duplicate", name: "서정" });
    expect(addPeople(P("수진"), " , ", id)).toEqual({ ok: false, reason: "empty" });
  });

  it("추가한 사람의 카드는 바로 보이고, 총무 카드는 내 이름을 넣으면 맨 위에 생긴다", () => {
    expect(visibleParticipants(P("", "서정", "예은")).map((p) => p.name)).toEqual(["서정", "예은"]);
    expect(visibleParticipants(P("수진", "서정", "예은")).map((p) => p.name)).toEqual(["수진", "서정", "예은"]);
    expect(visibleParticipants(P("")).length).toBe(0);
  });
});

describe("내 이름은 결과 보기에서만 필수", () => {
  const run = (participants: Participant[]) =>
    nextBlocker({ participants, items, result: calculate(items, participants, []), hasAlcoholExclusion: false })?.text ?? null;

  it("내 이름 없이 함께한 사람만 있으면 결과 보기가 막히고 안내 문구는 그대로", () => {
    expect(run(P("", "서정", "예은"))).toBe("친구들이 알아볼 수 있게 내 이름을 넣어 주세요");
  });
  it("내 이름을 넣으면 풀린다", () => {
    expect(run(P("수진", "서정", "예은"))).toBeNull();
  });
});

describe("말로 설명하기가 열리는 조건: 내 이름 + 함께한 사람 1명 이상", () => {
  const HINT = "내 이름과 함께한 사람을 넣으면 말로 설명할 수 있어요";
  it("둘 다 없음 / 내 이름만 / 함께한 사람만 → 닫힘, 같은 안내", () => {
    expect(nlReadiness(P(""))).toEqual({ ready: false, hint: HINT });
    expect(nlReadiness(P("수진"))).toEqual({ ready: false, hint: HINT });
    expect(nlReadiness(P("", "서정"))).toEqual({ ready: false, hint: HINT });
  });
  it("내 이름 + 함께한 사람 1명 → 열림", () => {
    expect(nlReadiness(P("수진", "서정"))).toEqual({ ready: true, hint: null });
  });
  it("함께한 사람 중 이름이 빈 칸이 있으면 닫힘, 이름을 채우라는 안내", () => {
    expect(nlReadiness(P("수진", "서정", ""))).toEqual({ ready: false, hint: "참석자 이름을 모두 넣으면 말로 설명할 수 있어요" });
  });
});

describe("결과 보기 확인 박스(버튼 없이 CTA로 진행)", () => {
  it("판단: 적용 안 한 글 → unapplied, 적용했는데 조건 0 → zero, 그 밖에는 없음", () => {
    expect(decideResultGuard({ text: "소정이 빼고", lastApplied: null, ruleCount: 0 })).toBe("unapplied");
    expect(decideResultGuard({ text: "소정이 빼고", lastApplied: "다른 글", ruleCount: 2 })).toBe("unapplied");
    expect(decideResultGuard({ text: "소정이 빼고", lastApplied: "소정이 빼고", ruleCount: 0 })).toBe("zero");
    expect(decideResultGuard({ text: "  ", lastApplied: "소정이 빼고", ruleCount: 0 })).toBe("zero");
    expect(decideResultGuard({ text: "소정이 빼고", lastApplied: "소정이 빼고", ruleCount: 1 })).toBeNull();
    expect(decideResultGuard({ text: "", lastApplied: null, ruleCount: 0 })).toBeNull();
  });
  it("첫 번째 누름은 박스를 띄우고 넘어가지 않는다, 박스가 떠 있는 채로 누르면 넘어간다", () => {
    expect(resultCtaAction(null, "zero")).toEqual({ action: "show", guard: "zero" });
    expect(resultCtaAction("zero", "zero")).toEqual({ action: "go" });
    expect(resultCtaAction(null, null)).toEqual({ action: "go" });
  });
  it("박스가 떠 있어도 상황이 달라졌으면 새로 판단한다(글을 지워 없어짐 → 바로 넘어감, 다른 종류로 바뀜 → 새 박스)", () => {
    expect(resultCtaAction("unapplied", null)).toEqual({ action: "go" });
    expect(resultCtaAction("zero", "unapplied")).toEqual({ action: "show", guard: "unapplied" });
  });
  it("CTA 글자: 박스가 떠 있는 동안만 '이대로 결과 보기'", () => {
    expect(resultCtaLabel(null, "zero")).toBe("결과 보기");
    expect(resultCtaLabel("zero", "zero")).toBe("이대로 결과 보기");
    expect(resultCtaLabel("zero", null)).toBe("결과 보기");
    expect(resultCtaLabel("zero", "unapplied")).toBe("결과 보기");
  });
  it("문구", () => {
    expect(RESULT_GUARD_COPY.zero).toEqual({ title: "적용된 조건이 없어요", hint: "이대로 넘어가면 모두 똑같이 나눠요" });
    expect(RESULT_GUARD_COPY.unapplied).toEqual({
      title: "입력한 내용을 아직 적용하지 않았어요",
      hint: "이대로 넘어가면 입력한 내용은 반영되지 않아요",
    });
  });
});
