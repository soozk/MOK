import { afterEach, describe, expect, it, vi } from "vitest";
import { canShareLink, shareNative } from "./clipboard";

const setShare = (fn: unknown) => vi.stubGlobal("navigator", fn ? { share: fn } : {});

afterEach(() => vi.unstubAllGlobals());

describe("shareNative", () => {
  it("공유 기능이 없으면 unavailable(복사로 대신)", async () => {
    setShare(undefined);
    expect(canShareLink()).toBe(false);
    expect(await shareNative("https://x")).toBe("unavailable");
  });
  it("성공하면 url만 넘기고 shared", async () => {
    const fn = vi.fn().mockResolvedValue(undefined);
    setShare(fn);
    expect(await shareNative("https://x")).toBe("shared");
    expect(fn).toHaveBeenCalledWith({ url: "https://x" });
  });
  it("공유창을 닫으면(AbortError) cancelled", async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException("x", "AbortError")));
    expect(await shareNative("https://x")).toBe("cancelled");
  });
  it("그 밖의 실패는 failed(이유를 알리고 복사)", async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException("x", "NotAllowedError")));
    expect(await shareNative("https://x")).toBe("failed");
  });
});
