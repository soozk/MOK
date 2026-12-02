import type { CalcResult } from "./types";
import { won } from "./format";
import { BRAND, COIN } from "./logo";

const FONT = `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`;

/** 결과 이미지 카드 (영수증 메타포: 톱니 가장자리 + 점선) */
export async function renderResultImage(opts: {
  title: string;
  result: CalcResult;
  account?: string;
}): Promise<Blob> {
  const { title, result, account } = opts;
  const W = 1080;
  const PAD = 96;
  const ROW = 96;
  const TOOTH = 24;
  const H = 420 + result.people.length * ROW + (account ? 120 : 0) + 200;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#EEF2FF";
  ctx.fillRect(0, 0, W, H);

  // 영수증 종이
  const x0 = 60;
  const x1 = W - 60;
  const y0 = 60;
  const y1 = H - 60;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(x0, y0 + TOOTH);
  for (let x = x0; x < x1; x += TOOTH * 2) {
    ctx.lineTo(x + TOOTH, y0);
    ctx.lineTo(Math.min(x + TOOTH * 2, x1), y0 + TOOTH);
  }
  ctx.lineTo(x1, y1 - TOOTH);
  for (let x = x1; x > x0; x -= TOOTH * 2) {
    ctx.lineTo(x - TOOTH, y1);
    ctx.lineTo(Math.max(x - TOOTH * 2, x0), y1 - TOOTH);
  }
  ctx.closePath();
  ctx.fill();

  const dashed = (y: number) => {
    ctx.save();
    ctx.strokeStyle = "#D1D5DB";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(x0 + PAD - 36, y);
    ctx.lineTo(x1 - PAD + 36, y);
    ctx.stroke();
    ctx.restore();
  };

  let y = y0 + 120;
  // 로고 (MOK, 코인 O): 모두 포인트 컬러
  ctx.fillStyle = BRAND;
  ctx.font = `800 44px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillText("M", x0 + PAD - 36, y);
  const mW = ctx.measureText("M").width;
  const cx = x0 + PAD - 36 + mW + 26;
  // 코인 O: 32x32 도형을 확대해서 그린다
  const k = 1.4;
  ctx.save();
  ctx.translate(cx - 16 * k, y - 16 * k);
  ctx.scale(k, k);
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = COIN.ring.width;
  ctx.beginPath();
  ctx.arc(16, 16, COIN.ring.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = COIN.inner.width;
  ctx.beginPath();
  ctx.arc(16, 16, COIN.inner.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = BRAND;
  ctx.fillText("K", cx + 32, y);

  y += 90;
  ctx.fillStyle = "#111827";
  ctx.font = `700 56px ${FONT}`;
  ctx.fillText(`${title} 정산`, x0 + PAD - 36, y);
  y += 60;
  ctx.fillStyle = "#6B7280";
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(`${result.people.length}명 · 합계 ${won(result.total)}`, x0 + PAD - 36, y);

  y += 56;
  dashed(y);
  y += 30;

  ctx.textBaseline = "middle";
  for (const p of result.people) {
    y += ROW / 2;
    ctx.fillStyle = "#374151";
    ctx.font = `500 40px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(p.name + (p.isOrganizer ? " (총무)" : ""), x0 + PAD - 36, y);
    ctx.fillStyle = "#111827";
    ctx.font = `700 46px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(won(p.amount), x1 - PAD + 36, y);
    y += ROW / 2;
  }
  ctx.textAlign = "left";

  y += 20;
  dashed(y);
  y += 70;
  ctx.fillStyle = "#4F46E5";
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText(`✓ 모두 더하면 ${won(result.sum)}, 영수증 합계와 같아요`, x0 + PAD - 36, y);

  if (account) {
    y += 80;
    ctx.fillStyle = "#6B7280";
    ctx.font = `500 32px ${FONT}`;
    ctx.fillText("보낼 곳", x0 + PAD - 36, y);
    y += 48;
    ctx.fillStyle = "#111827";
    ctx.font = `600 36px ${FONT}`;
    ctx.fillText(account, x0 + PAD - 36, y);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/png"),
  );
}
