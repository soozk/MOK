import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { RECEIPT_READING, RECEIPT_SLOW_NOTICE, RECEIPT_SLOW_NOTICE_MS } from "./ai-limits";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("영수증 읽는 중 로딩 화면", () => {
  it("문구와 10초 기준", () => {
    expect(RECEIPT_READING).toBe("영수증을 읽고 있어요");
    expect(RECEIPT_SLOW_NOTICE).toBe("조금 더 걸리고 있어요");
    expect(RECEIPT_SLOW_NOTICE_MS).toBe(10_000);
  });

  const src = read("../components/ReceiptUpload.tsx");
  it("사진을 고르면 바로 같은 제목으로 바뀌고(준비·읽기 단계 구분 없음) 썸네일과 스켈레톤을 보여 준다", () => {
    expect(src).toContain("{RECEIPT_READING}");
    expect(src).not.toContain("사진을 준비하고 있어요");
    expect(src).toContain('alt="올린 영수증 사진"');
    expect(src).toContain("skeleton");
  });
  it("진행률 숫자를 쓰지 않는다", () => {
    expect(src).not.toMatch(/\d+\s*%|progress/i);
  });
  it("인식 중에는 다시 시작·다시 열 수 없다(중복 호출 방지)", () => {
    expect(src).toMatch(/if \(inFlight\.current\) return;/);
    expect(src).toMatch(/if \(inFlight\.current \|\| phase\.kind === "loading"\) return;/);
    expect(read("../app/new/items/page.tsx")).toContain("disabled={upload2.busy}");
    expect(read("../app/page.tsx")).toContain("disabled={upload.busy}");
  });
  it("스크린리더에 항상 렌더된 상태 영역(role=status, aria-live)으로 읽힌다", () => {
    expect(src).toMatch(/role="status" aria-live="polite" className="sr-only"/);
  });
  it("실패하면 기존 오류 안내·다시 시도 흐름으로 이어진다", () => {
    expect(src).toContain("같은 사진으로 다시 시도");
    expect(src).toContain("영수증을 읽지 못했어요");
  });
  it("사진은 서버·분석 도구에 따로 보내지 않는다(인식 요청 외)", () => {
    expect(src).not.toMatch(/thumb[^\n]*(track|fetch)/);
  });
  it("첫 화면은 넘어가는 동안 로딩 화면을 유지하고, 2차 추가는 바로 닫는다", () => {
    expect(read("../app/page.tsx")).toContain("navigates: true");
    expect(src).toContain("if (opts.navigates) setTimeout");
  });
});
