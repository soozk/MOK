import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@google/genai";

vi.mock("server-only", () => ({}));

const generateContent = vi.fn();
vi.mock("@google/genai", async (orig) => {
  const actual = await orig<typeof import("@google/genai")>();
  return {
    ...actual,
    GoogleGenAI: class {
      models = { generateContent };
    },
  };
});

const apiError = (status: number) => new ApiError({ message: `status ${status}`, status });
const ok = (rules: unknown[] = []) => ({ text: JSON.stringify({ rules, notUnderstood: [] }), candidates: [{}] });
const input = { text: "민정이는 술 안 마셔", participants: [{ id: "p1", name: "민정" }], items: [] };

beforeEach(() => {
  vi.resetModules(); // 모델 이름은 모듈을 처음 읽을 때 정해지므로 테스트마다 새로 읽는다
  vi.useFakeTimers();
  vi.stubEnv("GEMINI_API_KEY", "test");
  generateContent.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function run() {
  const { parseRules } = await import("./ai");
  const promise = parseRules(input);
  const settled = promise.then(
    (v) => ({ v }),
    (e: unknown) => ({ e }),
  );
  await vi.runAllTimersAsync();
  return settled;
}
const models = () => generateContent.mock.calls.map((c) => c[0].model);

describe("AI 호출 재시도", () => {
  it("첫 시도에 성공하면 재시도 0번", async () => {
    generateContent.mockResolvedValueOnce(ok());
    const r = await run();
    expect(r).toMatchObject({ v: { meta: { retries: 0, model: "gemini-3.1-flash-lite" } } });
  });

  it("503이 두 번 나면 같은 모델로 다시 시도해 성공", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(504)).mockResolvedValueOnce(ok());
    const r = await run();
    expect(r).toMatchObject({ v: { meta: { retries: 2, model: "gemini-3.1-flash-lite" } } });
    expect(models()).toEqual(Array(3).fill("gemini-3.1-flash-lite"));
  });

  it("같은 모델이 3번 실패하면 다른 무료 모델로 한 번 더", async () => {
    generateContent
      .mockRejectedValueOnce(apiError(503))
      .mockRejectedValueOnce(apiError(503))
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValueOnce(ok());
    const r = await run();
    expect(r).toMatchObject({ v: { meta: { retries: 3, model: "gemini-3.5-flash-lite" } } });
    expect(models().at(-1)).toBe("gemini-3.5-flash-lite");
  });

  it("모두 실패하면 overloaded, 재시도 횟수를 담는다", async () => {
    generateContent.mockRejectedValue(apiError(503));
    const r = await run();
    expect(r).toMatchObject({ e: { code: "overloaded", retries: 3 } });
    expect(generateContent).toHaveBeenCalledTimes(4);
  });

  it("시간 초과는 같은 모델을 또 기다리지 않고 바로 다른 모델로", async () => {
    generateContent.mockRejectedValueOnce(Object.assign(new Error("aborted"), { name: "TimeoutError" })).mockResolvedValueOnce(ok());
    const r = await run();
    expect(models()).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
    expect(r).toMatchObject({ v: { meta: { retries: 1, model: "gemini-3.5-flash-lite" } } });
  });

  it("400 같은 요청 오류는 재시도하지 않는다", async () => {
    generateContent.mockRejectedValue(apiError(400));
    const r = await run();
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(r).toHaveProperty("e");
  });

  it("429는 재시도 없이 바로 다른 모델로 한 번 넘어간다", async () => {
    generateContent.mockRejectedValueOnce(apiError(429)).mockResolvedValueOnce(ok());
    const r = await run();
    expect(models()).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
    expect(r).toMatchObject({ v: { meta: { retries: 1, model: "gemini-3.5-flash-lite" } } });
  });

  it("두 모델 모두 429면 overloaded(사용자가 많아요)", async () => {
    generateContent.mockRejectedValue(apiError(429));
    const r = await run();
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ e: { code: "overloaded", retries: 1 } });
  });

  it("GEMINI_MODEL=gemini-3.5-flash-lite면 기본이 3.5, 대체가 3.1", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    vi.resetModules();
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503)).mockResolvedValueOnce(ok());
    const r = await run();
    expect(models()).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
    expect(r).toMatchObject({ v: { meta: { model: "gemini-3.1-flash-lite" } } });
  });

  it("500·502 같은 서버 오류도 재시도하고 다른 모델로 넘어간다", async () => {
    generateContent.mockRejectedValueOnce(apiError(500)).mockRejectedValueOnce(apiError(502)).mockResolvedValueOnce(ok());
    const r = await run();
    expect(models()).toEqual(Array(3).fill("gemini-3.1-flash-lite"));
    expect(r).toMatchObject({ v: { meta: { retries: 2 } } });
  });

  it("GEMINI_FALLBACK_MODELS로 대체 모델을 여러 개 둘 수 있다 (기본 모델은 목록에서 빠진다)", async () => {
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "gemini-3.1-flash-lite, model-b, model-c");
    vi.resetModules();
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(429)).mockResolvedValueOnce(ok());
    const r = await run();
    expect(models().slice(3)).toEqual(["model-b", "model-c"]);
    expect(r).toMatchObject({ v: { meta: { retries: 4, model: "model-c" } } });
  });
});
