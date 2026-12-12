/**
 * "이미지로 저장하기"의 기기별 경로.
 *
 * - 입력 방식이 터치(pointer: coarse)인 폰·태블릿 → 공유 창. 폰 웹에서 사진첩에 넣는 길이 공유 창("이미지 저장")뿐이다.
 * - 마우스(pointer: fine)인 PC → 공유 창 없이 바로 파일 다운로드.
 * - 브라우저 이름(UA)으로 가르지 않는다. PC 크롬·사파리도 `navigator.canShare({files})`가 true라서 "공유가 되면 공유"로 가르면 PC도 공유 창으로 간다.
 *   (Mac 크롬은 `navigator.share`가 끝나지 않고 멈추고, Mac 사파리 공유 창에는 파일로 저장 항목이 없다. docs/portfolio/soft/process.md)
 */
export type SaveRoute = "share" | "download";

export function chooseSaveRoute(env: { coarsePointer: boolean; canShareFiles: boolean }): SaveRoute {
  return env.coarsePointer && env.canShareFiles ? "share" : "download";
}

/** 저장할 파일이 실제 이미지인지(비어 있거나 PNG가 아니면 저장된 것처럼 알리지 않는다) */
export function isValidImageFile(file: { size: number; type: string }): boolean {
  return file.size > 0 && file.type === "image/png";
}

/**
 * 파일을 내려받는다. 브라우저는 내려받기가 실제로 끝났는지 알려 주지 않으므로, 여기서 알 수 있는 실패
 * (주소 만들기·링크 누르기가 예외를 내는 경우)만 false로 돌려준다.
 */
export function downloadFile(
  file: File,
  doc: Pick<Document, "createElement" | "body"> = document,
  urls: Pick<typeof URL, "createObjectURL" | "revokeObjectURL"> = URL,
): boolean {
  let url: string | null = null;
  try {
    url = urls.createObjectURL(file);
    const a = doc.createElement("a");
    a.href = url;
    a.download = file.name;
    a.style.display = "none";
    doc.body.appendChild(a); // 일부 브라우저는 문서에 붙어 있어야 내려받는다
    a.click();
    a.remove();
    const done = url;
    setTimeout(() => urls.revokeObjectURL(done), 10_000);
    return true;
  } catch {
    if (url) urls.revokeObjectURL(url);
    return false;
  }
}
