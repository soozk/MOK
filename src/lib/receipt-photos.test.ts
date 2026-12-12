import { beforeEach, describe, expect, it } from "vitest";
import { clearReceiptPhoto, getReceiptPhoto, receiptViewFor, setReceiptPhoto } from "./receipt-photos";
import { readFileSync } from "node:fs";

beforeEach(() => clearReceiptPhoto());

describe("receiptViewFor: 차수마다 자기 영수증", () => {
  it("1차 샘플 + 2차 사진: 1차는 샘플, 2차는 올린 사진", () => {
    setReceiptPhoto(2, "data:image/jpeg;base64,BBB");
    expect(receiptViewFor(1, true, getReceiptPhoto(1))).toEqual({ kind: "sample" });
    expect(receiptViewFor(2, true, getReceiptPhoto(2))).toEqual({ kind: "photo", src: "data:image/jpeg;base64,BBB" });
  });
  it("1차·2차 모두 사진: 각자 자기 사진", () => {
    setReceiptPhoto(1, "data:image/jpeg;base64,AAA");
    setReceiptPhoto(2, "data:image/jpeg;base64,BBB");
    expect(receiptViewFor(1, false, getReceiptPhoto(1))).toEqual({ kind: "photo", src: "data:image/jpeg;base64,AAA" });
    expect(receiptViewFor(2, false, getReceiptPhoto(2))).toEqual({ kind: "photo", src: "data:image/jpeg;base64,BBB" });
  });
  it("샘플은 1차뿐: 2차를 직접 입력했거나 새로고침으로 사진이 없으면 버튼 없음", () => {
    expect(receiptViewFor(2, true, getReceiptPhoto(2))).toBeNull();
    expect(receiptViewFor(1, false, getReceiptPhoto(1))).toBeNull();
  });
  it("사진은 차수별로 지울 수 있고, 전체를 비울 수 있다", () => {
    setReceiptPhoto(1, "a");
    setReceiptPhoto(2, "b");
    clearReceiptPhoto(2);
    expect(getReceiptPhoto(2)).toBeNull();
    expect(getReceiptPhoto(1)).toBe("a");
    clearReceiptPhoto();
    expect(getReceiptPhoto(1)).toBeNull();
  });
});

describe("사진은 브라우저 메모리에만", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  it("저장소·서버·분석 도구를 쓰지 않는다", () => {
    const src = read("./receipt-photos.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); // 주석 제외
    expect(src).not.toMatch(/localStorage|sessionStorage|fetch\(|track\(/);
  });
  it("정산을 새로 시작하면 사진을 비운다", () => {
    expect(read("./draft-store.ts")).toContain("clearReceiptPhoto()");
  });
});
