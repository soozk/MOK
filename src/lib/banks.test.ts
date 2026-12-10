import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BANKS, MANUAL_BANK, isListedBank } from "./banks";

describe("은행 목록", () => {
  it("중복이 없고, 많이 쓰는 은행이 앞에 있으며, '직접 입력'은 목록 밖의 마지막 항목으로 붙는다", () => {
    expect(new Set(BANKS).size).toBe(BANKS.length);
    expect(BANKS.slice(0, 3)).toEqual(["카카오뱅크", "토스뱅크", "국민은행"]);
    expect(isListedBank(MANUAL_BANK)).toBe(false);
  });

  it("은행 이름은 분석 이벤트로 보내지 않는다 (BankField는 analytics를 쓰지 않는다)", () => {
    const src = readFileSync("src/components/BankField.tsx", "utf8");
    expect(src).not.toMatch(/analytics|track\(|EVENT\./);
  });
});
