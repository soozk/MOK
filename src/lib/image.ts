import { COLORS } from "@/lib/colors";
const MAX_SIDE = 1600;
const MAX_BYTES = 1_000_000; // 업로드 목표 크기 (Vercel 요청 제한 4.5MB보다 훨씬 작게)
const START_QUALITY = 0.85;
const MIN_QUALITY = 0.5;

export class ImageError extends Error {
  constructor(
    message: string,
    public readonly kind: "unsupported" | "failed",
  ) {
    super(message);
  }
}

function looksHeic(file: File) {
  return /image\/hei(c|f)/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

/** EXIF 회전을 반영해서 디코드. iOS Safari는 HEIC도 여기서 바로 열린다. */
async function decode(blob: Blob): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height };
    } catch {
      // 아래 <img> 방식으로 재시도
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    // 최신 브라우저는 <img>/canvas가 EXIF 방향을 자동으로 반영한다.
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", quality),
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * 업로드 전 처리: 모든 형식(HEIC 포함)을 JPEG로 바꾸고, EXIF 회전을 반영해 똑바로 세우고,
 * 긴 변 1600px로 줄인 뒤 1MB 이하가 되도록 압축한다.
 */
export async function prepareReceiptImage(
  file: File,
): Promise<{ base64: string; bytes: number; width: number; height: number }> {
  let decoded: Awaited<ReturnType<typeof decode>>;
  try {
    decoded = await decode(file);
  } catch {
    if (!looksHeic(file)) throw new ImageError("이미지를 열 수 없어요", "unsupported");
    // 이 브라우저가 HEIC를 직접 열지 못하면 변환 후 다시 시도
    try {
      const heic2any = (await import("heic2any")).default;
      const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: START_QUALITY });
      decoded = await decode(Array.isArray(converted) ? converted[0] : converted);
    } catch {
      throw new ImageError("HEIC 사진을 변환하지 못했어요", "unsupported");
    }
  }

  let scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
  let quality = START_QUALITY;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("이미지를 처리할 수 없어요", "failed");

  for (let attempt = 0; attempt < 8; attempt++) {
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = COLORS.paper; // 투명 PNG가 검게 나오지 않도록
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(decoded.source, 0, 0, w, h);

    const blob = await toBlob(canvas, quality);
    if (blob.size <= MAX_BYTES || (quality <= MIN_QUALITY && scale < 0.3)) {
      return { base64: await blobToBase64(blob), bytes: blob.size, width: w, height: h };
    }
    // 먼저 화질을 낮추고, 그래도 크면 크기를 줄인다.
    if (quality > MIN_QUALITY) quality = Math.max(MIN_QUALITY, quality - 0.1);
    else scale *= 0.8;
  }
  throw new ImageError("이미지를 줄이지 못했어요", "failed");
}
