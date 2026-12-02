const MAX_SIDE = 1600;
const QUALITY = 0.85;

function isHeic(file: File) {
  return /image\/hei(c|f)/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지를 열 수 없어요"));
    };
    img.src = url;
  });
}

/**
 * 업로드 전에 HEIC → JPG 변환, 긴 변 1600px로 리사이즈, JPEG 압축.
 * 반환값은 base64(데이터 URL 접두사 제외)와 미리보기용 데이터 URL.
 */
export async function prepareReceiptImage(file: File): Promise<{ base64: string; dataUrl: string }> {
  let blob: Blob = file;
  if (isHeic(file)) {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: QUALITY });
    blob = Array.isArray(converted) ? converted[0] : converted;
  }

  const img = await loadImage(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이미지를 처리할 수 없어요");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
  return { base64: dataUrl.split(",")[1], dataUrl };
}
