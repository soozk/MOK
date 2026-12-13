import { describe, expect, it } from "vitest";
import { calculate } from "./calc";
import { blockedNotice, menuState, toggleEater } from "./menu-picker";
import type { Item, Participant, Rule } from "./types";

const P: Participant[] = [
  { id: "su", name: "수진" },
  { id: "seo", name: "서정" },
  { id: "ye", name: "예은" },
  { id: "so", name: "소정" },
];
const item = (id: string, name: string, category: Item["category"] = "food", price = 4000, round: 1 | 2 = 1): Item => ({
  id, name, quantity: 1, unitPrice: price, totalPrice: price, category, round,
});
const cola = item("cola", "콜라", "drink");
const soju = item("soju", "소주", "alcohol");
const excl = (rules: Rule[], itemId: string) => rules.filter((r) => r.type === "exclude_item" && r.value === itemId).map((r) => r.participantId);

describe("메뉴별로 먹은 사람 고르기", () => {
  it("처음엔 아무도 안 골라진 상태 = 전원", () => {
    const s = menuState(cola, P, []);
    expect(s.selectedIds).toEqual([]);
    expect(s.summary).toBe("전원");
    expect(s.hasException).toBe(false);
  });

  it("이름을 누르면 '이 사람만 먹음': 나머지에게 exclude_item", () => {
    const r = toggleEater(cola, P, [], "seo");
    expect(excl(r, "cola")).toEqual(["su", "ye", "so"]);
    expect(menuState(cola, P, r).summary).toBe("서정만 먹음");
    expect(menuState(cola, P, r).selectedIds).toEqual(["seo"]);
  });

  it("여러 명 누르면 그 사람들만", () => {
    let r = toggleEater(cola, P, [], "seo");
    r = toggleEater(cola, P, r, "ye");
    expect(excl(r, "cola")).toEqual(["su", "so"]);
    expect(menuState(cola, P, r).summary).toBe("서정·예은만 먹음"); // 같은 수면 먹은 쪽
  });

  it("먹은 사람이 많으면 '○○ 빼고 먹음'", () => {
    let r: Rule[] = [];
    for (const id of ["seo", "ye", "so"]) r = toggleEater(cola, P, r, id);
    expect(excl(r, "cola")).toEqual(["su"]);
    expect(menuState(cola, P, r).summary).toBe("수진 빼고 먹음");
  });

  it("모두 끄면 다시 전원, 모두 고르면 예외 없음(전원)", () => {
    let r = toggleEater(cola, P, [], "seo");
    r = toggleEater(cola, P, r, "seo");
    expect(excl(r, "cola")).toEqual([]);
    let all: Rule[] = [];
    for (const id of ["su", "seo", "ye", "so"]) all = toggleEater(cola, P, all, id);
    expect(excl(all, "cola")).toEqual([]);
    expect(menuState(cola, P, all).summary).toBe("전원");
  });

  it("다른 항목·다른 종류의 규칙은 건드리지 않는다", () => {
    const base: Rule[] = [
      { participantId: "su", type: "exclude_item", value: "pork" },
      { participantId: "so", type: "exempt", value: true },
    ];
    const r = toggleEater(cola, P, base, "seo");
    expect(r).toEqual(expect.arrayContaining(base));
  });

  it("사람별 모드에서 만든 exclude_item이 메뉴별 모드에 그대로 보이고, 계산도 같다", () => {
    const personMode: Rule[] = ["su", "ye", "so"].map((id) => ({ participantId: id, type: "exclude_item", value: "cola" }));
    const menuMode = toggleEater(cola, P, [], "seo");
    expect(menuMode).toEqual(personMode);
    const items = [cola, item("pork", "삼겹살", "food", 40000)];
    expect(calculate(items, P, menuMode, { unit: 1 }).people.map((p) => p.amount)).toEqual(
      calculate(items, P, personMode, { unit: 1 }).people.map((p) => p.amount),
    );
  });

  describe("술 항목", () => {
    const rules: Rule[] = [
      { participantId: "seo", type: "exclude_category", value: "alcohol" },
      { participantId: "so", type: "exclude_category", value: "alcohol" },
    ];
    it("술 안 마심인 사람은 칩이 비활성(이유 포함)이고 눌러도 규칙이 바뀌지 않는다", () => {
      const s = menuState(soju, P, rules);
      expect(s.blocked).toEqual([{ id: "seo", label: "술 안 마심" }, { id: "so", label: "술 안 마심" }]);
      expect(s.summary).toBe("수진·예은만 마심");
      expect(toggleEater(soju, P, rules, "seo")).toBe(rules);
    });
    it("나머지 사람 사이에서만 고르고, 빠진 사람에게는 중복 규칙을 만들지 않는다", () => {
      const r = toggleEater(soju, P, rules, "su");
      expect(excl(r, "soju")).toEqual(["ye"]); // 서정·소정은 이미 술 안 마심
      expect(menuState(soju, P, r).summary).toBe("수진만 마심");
    });
    it("술이 아닌 항목에서는 술 안 마심 사람도 고를 수 있다", () => {
      expect(menuState(cola, P, rules).blocked).toEqual([]);
    });
  });

  it("빼고 나누기·1차/2차만인 사람도 그 항목에서는 비활성", () => {
    const rules: Rule[] = [
      { participantId: "su", type: "exempt", value: true },
      { participantId: "ye", type: "only_round", value: 2 },
    ];
    expect(menuState(cola, P, rules).blocked).toEqual([{ id: "su", label: "빼고 나누기" }, { id: "ye", label: "2차만" }]);
    expect(menuState(item("c2", "2차 콜라", "drink", 3000, 2), P, rules).blocked).toEqual([{ id: "su", label: "빼고 나누기" }]);
  });
});

import { selectEveryone } from "./menu-picker";

describe("'전원' 칩", () => {
  it("전원을 누르면 그 항목의 예외만 모두 풀린다", () => {
    const base: Rule[] = [{ participantId: "su", type: "exclude_item", value: "pork" }];
    let r = toggleEater(cola, P, base, "seo");
    expect(excl(r, "cola")).toEqual(["su", "ye", "so"]);
    r = selectEveryone(cola, r);
    expect(excl(r, "cola")).toEqual([]);
    expect(excl(r, "pork")).toEqual(["su"]); // 다른 항목은 그대로
    expect(menuState(cola, P, r).selectedIds).toEqual([]); // 전원 칩이 켜진 상태
  });
  it("이름을 눌러 '전원'이 꺼졌다가 이름을 모두 끄면 다시 전원", () => {
    let r = toggleEater(cola, P, [], "seo");
    r = toggleEater(cola, P, r, "ye");
    expect(menuState(cola, P, r).selectedIds).toEqual(["seo", "ye"]);
    r = toggleEater(cola, P, r, "seo");
    r = toggleEater(cola, P, r, "ye");
    expect(menuState(cola, P, r).selectedIds).toEqual([]);
    expect(excl(r, "cola")).toEqual([]);
  });
});

import { MENU_EXPAND_LIMIT, nlPlaceholder } from "./menu-picker";

describe("nlPlaceholder / MENU_EXPAND_LIMIT", () => {
  it("카페 영수증은 메뉴별 예시, 그 밖은 기존 술 예시(참석자 이름 사용)", () => {
    expect(nlPlaceholder("cafe", [{ name: "수진" }])).toBe("예: 수진은 아메리카노, 서정은 라떼 마셨어"); // 참석자·메뉴가 없으면 고정 예시
    expect(nlPlaceholder("general", [])).toBe("예: 예은이랑 소정이만 술 마셨어");
  });
  it("일반 영수증은 총무가 아닌 앞의 두 명 이름에 받침에 맞는 조사를 붙인다", () => {
    const g = (...names: string[]) => nlPlaceholder("general", names.map((name) => ({ name })));
    expect(g("구름", "서정", "소정")).toBe("예: 서정이랑 소정이만 술 마셨어"); // 둘 다 받침 있음
    expect(g("구름", "선유", "서정")).toBe("예: 선유랑 서정이만 술 마셨어"); // 앞 이름 받침 없음
    expect(g("구름", "서정", "선유")).toBe("예: 서정이랑 선유만 술 마셨어"); // 뒤 이름 받침 없음
    expect(g("구름", "선유", "예지")).toBe("예: 선유랑 예지만 술 마셨어"); // 둘 다 받침 없음
    expect(g("구름", "민", "재은", "석영")).toBe("예: 민이랑 재은이만 술 마셨어"); // 세 번째 이후는 안 씀
    expect(g("구름", "Kim", "Lee")).toBe("예: Kim랑 Lee만 술 마셨어"); // 한글이 아니면 받침 없음
  });
  it("총무가 아닌 이름 있는 참석자가 2명 미만이면 고정 예시", () => {
    const g = (...names: string[]) => nlPlaceholder("general", names.map((name) => ({ name })));
    expect(g("구름")).toBe("예: 예은이랑 소정이만 술 마셨어");
    expect(g("구름", "선유")).toBe("예: 예은이랑 소정이만 술 마셨어");
    expect(g("구름", "선유", "  ")).toBe("예: 예은이랑 소정이만 술 마셨어"); // 이름이 비어 있으면 없는 것으로
  });
  describe("카페: 실제 참석자 이름과 메뉴", () => {
    const P = (...n: string[]) => n.map((name) => ({ name }));
    const M = (...m: [string, number?][]) => m.map(([name, totalPrice]) => ({ name, totalPrice: totalPrice ?? 5000 }));
    it("총무가 아닌 앞의 두 명 + 앞의 메뉴 두 개, 받침에 맞게 은/는", () => {
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["아이스 아메리카노"], ["카페라떼"], ["딸기 라떼"]))).toBe(
        "예: 서정은 아이스 아메리카노, 선유는 카페라떼 마셨어",
      );
      expect(nlPlaceholder("cafe", P("구름", "선유", "서정"), M(["라떼"], ["에이드"]))).toBe("예: 선유는 라떼, 서정은 에이드 마셨어");
    });
    it("괄호 안 옵션은 빼고, 10자를 넘는 메뉴는 건너뛴다", () => {
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["라떼 (샷 추가·바닐라)"], ["청포도에이드 블루베리 스무디"], ["딸기 케이크"]))).toBe(
        "예: 서정은 라떼, 선유는 딸기 케이크 마셨어",
      );
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["가나다라마바사아자차"], ["가나다라마바사아자차카"], ["카푸치노"]))).toBe(
        "예: 서정은 가나다라마바사아자차, 선유는 카푸치노 마셨어", // 10자는 쓰고 11자는 건너뜀
      );
    });
    it("0원 메뉴·수수료·같은 이름은 메뉴로 안 쓴다", () => {
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["서비스 쿠키", 0], ["부가세", 500], ["라떼"], ["라떼"], ["스콘"]))).toBe(
        "예: 서정은 라떼, 선유는 스콘 마셨어",
      );
    });
    it("참석자가 2명 미만이거나 쓸 만한 메뉴가 2개 미만이면 고정 예시", () => {
      const fixed = "예: 수진은 아메리카노, 서정은 라떼 마셨어";
      expect(nlPlaceholder("cafe", P("구름", "서정"), M(["라떼"], ["에이드"]))).toBe(fixed);
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["라떼"]))).toBe(fixed);
      expect(nlPlaceholder("cafe", P("구름", "서정", "선유"), M(["가나다라마바사아자차카"], ["라떼"]))).toBe(fixed);
      expect(nlPlaceholder("cafe", P("구름", "서정", ""), M(["라떼"], ["에이드"]))).toBe(fixed);
    });
  });
  it("메뉴가 12개까지는 펼쳐서 보여 준다", () => {
    expect(MENU_EXPAND_LIMIT).toBe(12);
  });
});

describe("blockedNotice: 조건 때문에 빠진 사람 안내", () => {
  it("모든 조건 이름에서 같은 문장 틀('X는 '조건' 조건이라 빠져 있어요')", () => {
    for (const label of ["음료 빼고", "술 안 마심", "1차만", "2차만", "빼고 나누기", "음식 빼고"]) {
      expect(blockedNotice([{ name: "혜주", label }])).toEqual([`혜주는 '${label}' 조건이라 빠져 있어요`, "사람별 조건에서 바꿀 수 있어요"]);
    }
  });
  it("이름 받침에 따라 은/는", () => {
    expect(blockedNotice([{ name: "은조", label: "음료 빼고" }])[0]).toBe("은조는 '음료 빼고' 조건이라 빠져 있어요");
    expect(blockedNotice([{ name: "민준", label: "음료 빼고" }])[0]).toBe("민준은 '음료 빼고' 조건이라 빠져 있어요");
  });
  it("같은 조건인 사람은 묶고 조사는 마지막 이름 기준", () => {
    expect(blockedNotice([{ name: "혜주", label: "음료 빼고" }, { name: "민준", label: "음료 빼고" }])[0]).toBe(
      "혜주·민준은 '음료 빼고' 조건이라 빠져 있어요",
    );
  });
  it("조건이 다르면 조건마다 한 문장(한 줄)씩, 마지막에 바꾸는 곳", () => {
    expect(blockedNotice([{ name: "혜주", label: "음료 빼고" }, { name: "은조", label: "2차만" }])).toEqual([
      "혜주는 '음료 빼고' 조건이라 빠져 있어요",
      "은조는 '2차만' 조건이라 빠져 있어요",
      "사람별 조건에서 바꿀 수 있어요",
    ]);
  });
  it("빠진 사람이 없으면 안내 없음", () => {
    expect(blockedNotice([])).toEqual([]);
  });
  it("조건이 겹친 사람(빼고 나누기 + 음료 빼고)은 이유가 하나만(우선순위) 나온다", () => {
    const cola = { id: "c", name: "콜라", quantity: 1, unitPrice: 2000, totalPrice: 2000, category: "drink" as const, round: 1 as const };
    const people = [{ id: "h", name: "혜주" }];
    const rules = [
      { participantId: "h", type: "exclude_category" as const, value: "drink" as const },
      { participantId: "h", type: "exempt" as const, value: true as const },
    ];
    const st = menuState(cola, people, rules);
    expect(blockedNotice(st.blocked.map((b) => ({ name: "혜주", label: b.label })))).toEqual([
      "혜주는 '빼고 나누기' 조건이라 빠져 있어요",
      "사람별 조건에서 바꿀 수 있어요",
    ]);
  });
});
