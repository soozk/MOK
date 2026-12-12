import { describe, expect, it, vi } from "vitest";
import { chooseSaveRoute, downloadFile, isValidImageFile } from "./save-image";

describe("chooseSaveRoute: 입력 방식으로 가른다", () => {
  it("터치 + 파일 공유 가능 → 공유 창 (iOS Safari, 안드로이드 크롬)", () =>
    expect(chooseSaveRoute({ coarsePointer: true, canShareFiles: true })).toBe("share"));
  it("마우스 → 파일 공유가 가능해도 다운로드 (Mac 크롬·사파리, Windows 크롬·엣지)", () =>
    expect(chooseSaveRoute({ coarsePointer: false, canShareFiles: true })).toBe("download"));
  it("터치인데 파일 공유가 안 되면 다운로드(인앱 브라우저 등)", () =>
    expect(chooseSaveRoute({ coarsePointer: true, canShareFiles: false })).toBe("download"));
  it("마우스 + 공유 불가 → 다운로드", () =>
    expect(chooseSaveRoute({ coarsePointer: false, canShareFiles: false })).toBe("download"));
});

describe("isValidImageFile", () => {
  it("내용이 있는 PNG만 통과", () => {
    expect(isValidImageFile({ size: 10, type: "image/png" })).toBe(true);
    expect(isValidImageFile({ size: 0, type: "image/png" })).toBe(false);
    expect(isValidImageFile({ size: 10, type: "" })).toBe(false);
    expect(isValidImageFile({ size: 10, type: "text/plain" })).toBe(false);
  });
});

describe("downloadFile", () => {
  const file = new File([new Uint8Array([1, 2, 3])], "mok-test.png", { type: "image/png" });
  const makeDoc = (clickImpl: () => void) => {
    const a = { href: "", download: "", style: { display: "" }, click: vi.fn(clickImpl), remove: vi.fn() };
    const body = { appendChild: vi.fn() };
    return { a, doc: { createElement: vi.fn(() => a), body } as unknown as Pick<Document, "createElement" | "body"> };
  };
  const urls = () => ({ createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });

  it("파일 이름과 주소로 링크를 눌러 내려받고 true", () => {
    const { a, doc } = makeDoc(() => {});
    const u = urls();
    expect(downloadFile(file, doc, u)).toBe(true);
    expect(a.href).toBe("blob:x");
    expect(a.download).toBe("mok-test.png");
    expect(a.click).toHaveBeenCalledTimes(1);
  });

  it("링크 누르기가 실패하면 false(성공으로 알리지 않는다)이고 주소를 정리한다", () => {
    const { doc } = makeDoc(() => {
      throw new Error("blocked");
    });
    const u = urls();
    expect(downloadFile(file, doc, u)).toBe(false);
    expect(u.revokeObjectURL).toHaveBeenCalledWith("blob:x");
  });

  it("주소를 못 만들면 false", () => {
    const { doc } = makeDoc(() => {});
    const u = { createObjectURL: vi.fn(() => { throw new Error("no"); }), revokeObjectURL: vi.fn() };
    expect(downloadFile(file, doc, u)).toBe(false);
  });
});
