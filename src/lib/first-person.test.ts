import { describe, expect, it } from "vitest";
import { resolveFirstPerson } from "./first-person";

describe("resolveFirstPerson", () => {
  it("나/내/저/제를 총무 이름으로 바꾼다", () => {
    expect(resolveFirstPerson("예은이는 삼겹살 안먹고 나랑 소정이만 술마셨어", "수진")).toBe(
      "예은이는 삼겹살 안먹고 수진랑 소정이만 술마셨어",
    );
    expect(resolveFirstPerson("내가 낼게", "수진")).toBe("수진가 낼게");
    expect(resolveFirstPerson("나 빼고 나눠줘", "수진")).toBe("수진 빼고 나눠줘");
    expect(resolveFirstPerson("저는 술 안 마셨어", "수진")).toBe("수진는 술 안 마셨어");
  });

  it("다른 낱말 속의 글자는 바꾸지 않는다", () => {
    expect(resolveFirstPerson("나눠줘", "수진")).toBe("나눠줘");
    expect(resolveFirstPerson("우리나라 음식 내기로 했어", "수진")).toBe("우리나라 음식 내기로 했어");
    expect(resolveFirstPerson("제육볶음은 지훈이 안 먹었어", "수진")).toBe("제육볶음은 지훈이 안 먹었어");
  });

  it("총무 이름이 비어 있으면 그대로 둔다", () => {
    expect(resolveFirstPerson("나랑 소정이만", "  ")).toBe("나랑 소정이만");
    expect(resolveFirstPerson("나랑 소정이만", undefined)).toBe("나랑 소정이만");
  });
});
