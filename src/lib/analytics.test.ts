import { describe, expect, it } from "vitest";
import { durationRange, parseUserFlags } from "./analytics";

describe("durationRange", () => {
  it("초 단위 구간으로 나눈다", () => {
    expect(durationRange(0)).toBe("under_5s");
    expect(durationRange(4_999)).toBe("under_5s");
    expect(durationRange(5_000)).toBe("5_10s");
    expect(durationRange(9_999)).toBe("5_10s");
    expect(durationRange(10_000)).toBe("10_20s");
    expect(durationRange(19_999)).toBe("10_20s");
    expect(durationRange(20_000)).toBe("over_20s");
  });
});

describe("parseUserFlags", () => {
  it("?ut=2는 회차 2", () => expect(parseUserFlags("?ut=2")).toEqual({ utRound: 2 }));
  it("?tester=1은 켜기, 0은 끄기", () => {
    expect(parseUserFlags("?tester=1")).toEqual({ tester: true });
    expect(parseUserFlags("?tester=0")).toEqual({ tester: false });
  });
  it("둘 다 있으면 둘 다", () => expect(parseUserFlags("?ut=2&tester=1")).toEqual({ utRound: 2, tester: true }));
  it("이상한 값은 무시한다", () => {
    expect(parseUserFlags("?ut=abc&tester=yes")).toEqual({});
    expect(parseUserFlags("?ut=22")).toEqual({});
    expect(parseUserFlags("?ut=0")).toEqual({});
    expect(parseUserFlags("")).toEqual({});
  });
});
