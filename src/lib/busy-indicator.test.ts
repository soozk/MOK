import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startBusyIndicator } from "./busy-indicator";

describe("startBusyIndicator: 짧으면 안 보이고, 보이면 최소 시간 유지", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const setup = () => {
    const log: [number, boolean][] = [];
    const t0 = Date.now();
    const busy = startBusyIndicator((v) => log.push([Date.now() - t0, v]));
    return { busy, log, t0 };
  };

  it("1초 안에 끝나면 표시를 켜지 않는다", async () => {
    const { busy, log } = setup();
    vi.advanceTimersByTime(950);
    await busy.finish();
    vi.advanceTimersByTime(2000);
    expect(log).toEqual([]);
  });

  it("1초가 넘으면 켠다", () => {
    const { log } = setup();
    vi.advanceTimersByTime(999);
    expect(log).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log).toEqual([[1000, true]]);
  });

  it("켠 직후(1초 + 곧바로) 끝나도 최소 0.5초는 보여 준다", async () => {
    const { busy, log } = setup();
    vi.advanceTimersByTime(1010); // 켜진 지 10ms
    const hidden = busy.finish();
    vi.advanceTimersByTime(489);
    expect(log).toEqual([[1000, true]]);
    vi.advanceTimersByTime(1);
    await hidden;
    expect(log).toEqual([[1000, true], [1500, false]]);
  });

  it("오래 걸려서 켠 지 0.5초가 지난 뒤 끝나면 바로 끈다", async () => {
    const { busy, log } = setup();
    vi.advanceTimersByTime(2000);
    const hidden = busy.finish();
    await hidden;
    expect(log).toEqual([[1000, true], [2000, false]]);
  });

  it("finish를 여러 번 불러도 한 번만 끈다", async () => {
    const { busy, log } = setup();
    vi.advanceTimersByTime(1100);
    const a = busy.finish();
    const b = busy.finish();
    expect(a).toBe(b);
    vi.advanceTimersByTime(1000);
    await a;
    expect(log.filter(([, v]) => !v)).toHaveLength(1);
  });
});
