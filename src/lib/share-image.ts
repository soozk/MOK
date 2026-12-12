import type { Account, CalcResult, Item, RoundingOption, Rule } from "./types";
import { readDesignTokens, type DesignTokens } from "./design";
import { describeRulesForImage, roundingExplanation, won } from "./format";
import { LOGO_VIEWBOX, logoSvg } from "./logo";
import { SITE_HOST } from "./site";

/**
 * 정산 결과 이미지: 서비스 화면의 영수증 카드와 같은 디자인.
 * 색상·글꼴·글자 크기·물결 가장자리·점선은 화면과 같은 값(lib/design.ts → globals.css)을 읽어서 쓴다.
 * 세로형(가로 1080 기준)이고, 사람 수에 따라 세로 길이가 늘어난다. 저장은 pixelRatio 배 해상도.
 */

const WIDTH = 1080; // 레이아웃 기준 가로(px)
const SCALE = WIDTH / 400; // 화면(약 400px 폭)의 CSS px → 이미지 px 배율
const LOGO_HEIGHT = 24; // 화면 헤더 로고와 같은 비율(CSS px)
const CONDITION_PX = 14; // 조건 줄 글자(CSS px). 이미지 본문(이름 16)보다 한 단계 작은 "보조" 단계

export interface ResultImageOptions {
  title: string;
  result: CalcResult;
  rules: Rule[];
  items: Item[];
  /** 사용자가 입력했을 때만 넘긴다. 없으면 받을 계좌 영역은 통째로 숨긴다. */
  account: Account | null;
  /** 원 단위 처리. 10원·100원이면 결과 화면과 같은 설명을 이미지에도 넣는다. */
  rounding?: RoundingOption;
  createdAt?: Date;
  pixelRatio?: number;
}

function formatDate(d: Date) {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}.${mm}.${dd}`;
}

async function loadLogo(color: string, heightPx: number): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg(color, heightPx))}`;
  await img.decode();
  return img;
}

/** 글자가 maxWidth 를 넘으면 …로 줄인다. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

/** 공백 기준으로 줄바꿈. 공백 없이 한 덩어리가 너무 길면 글자 단위로 자른다. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  const push = (word: string) => {
    const next = line ? `${line} ${word}` : word;
    if (!line || ctx.measureText(next).width <= maxWidth) {
      line = next;
      return;
    }
    lines.push(line);
    line = word;
  };
  for (const w of words) {
    if (ctx.measureText(w).width <= maxWidth) {
      push(w);
      continue;
    }
    // 한 단어가 한 줄보다 길다: 글자 단위로 채운다
    for (const ch of w) {
      if (line && ctx.measureText(`${line}${ch}`).width > maxWidth) {
        lines.push(line);
        line = ch;
      } else line = `${line}${ch}`;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 화면의 .receipt 와 같은 모양: 위아래 가장자리가 작고 촘촘한 물결(톱니) */
function receiptPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, period: number) {
  const depth = period / 2;
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  for (let px = 0; px < w; px += period) {
    // 위: 타일 가운데가 가장 위로 튀어나온 꼭짓점 / 아래: 가운데가 가장 아래로
    top.push([px, depth], [Math.min(px + period / 2, w), 0]);
    bottom.push([px, h - depth], [Math.min(px + period / 2, w), h]);
  }
  top.push([w, depth]);
  bottom.push([w, h - depth]);
  ctx.beginPath();
  top.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(x + px, y + py) : ctx.lineTo(x + px, y + py)));
  [...bottom].reverse().forEach(([px, py]) => ctx.lineTo(x + px, y + py));
  ctx.closePath();
}

/** 레이아웃 계산과 그리기를 한 함수로. draw=false 면 높이만 계산한다. */
function layout(
  ctx: CanvasRenderingContext2D,
  t: DesignTokens,
  opts: ResultImageOptions,
  logo: HTMLImageElement | null,
  draw: boolean,
): number {
  const u = (n: number) => n * SCALE;
  const font = (weight: number, px: number) => `${weight} ${u(px)}px ${t.fontFamily}`;
  const { result, rules, items } = opts;

  const margin = u(20);
  const padX = u(20);
  const period = u(t.tooth);
  const padBlock = u(t.tooth + 12);
  const cardX = margin;
  const cardW = WIDTH - margin * 2;
  const left = cardX + padX;
  const right = cardX + cardW - padX;
  const innerW = right - left;

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const text = (str: string, x: number, cy: number, fnt: string, color: string, align: CanvasTextAlign = "left") => {
    ctx.font = fnt;
    if (!draw) return;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x, cy);
    ctx.textAlign = "left";
  };
  const dashed = (y: number) => {
    if (!draw) return;
    ctx.save();
    ctx.strokeStyle = t.color.line;
    ctx.lineWidth = u(t.dashWidth);
    ctx.setLineDash([u(t.dashWidth) * 3, u(t.dashWidth) * 3]);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.restore();
  };

  let y = margin + padBlock;

  // 1) 로고 (화면 헤더와 같은 로고)
  const logoH = u(LOGO_HEIGHT);
  if (draw && logo) ctx.drawImage(logo, left, y, (logoH * LOGO_VIEWBOX.width) / LOGO_VIEWBOX.height, logoH);
  y += logoH + u(20);

  // 2) 모임 이름
  let titlePx = t.text.title;
  ctx.font = font(700, titlePx);
  const titleW = ctx.measureText(opts.title).width;
  if (titleW > innerW) titlePx = (titlePx * innerW) / titleW;
  const titleH = u(titlePx * 1.3);
  text(opts.title, left, y + titleH / 2, font(700, titlePx), t.color.ink);
  y += titleH + u(6);

  // 3) 날짜 · 인원 (합계는 맨 아래 영수증 합계 줄에)
  const metaH = u(t.text.caption * 1.6);
  text(`${formatDate(opts.createdAt ?? new Date())} · ${result.people.length}명`, left, y + metaH / 2, font(400, t.text.caption), t.color.label);
  y += metaH + u(16);

  // 4) 점선
  dashed(y);
  y += u(16);

  // 5) 사람별 금액: 영수증 스타일. 이름(+총무 배지)과 금액은 한 줄, 조건은 그 아래 줄부터 들여써서 한 줄에 하나씩(칩 배경 없이 회색 글자).
  const badgePad = u(6); // 총무 배지(몬타주 Content Badge Small: 좌우 6)
  const badgeH = u(t.text.tag + 12);
  const condPx = CONDITION_PX; // 이미지 본문(이름 16)보다 한 단계 작은 글자
  const condLineH = u(condPx * 1.5);
  const condGap = u(2); // 조건 줄 사이(같은 사람 안)
  const condIndent = u(12);
  const personGap = u(20); // 사람 사이: 조건 줄 사이보다 넓게 해서 한 사람 단위로 묶여 보이게
  for (const person of result.people) {
    const conds = describeRulesForImage(rules.filter((r) => r.participantId === person.participantId), items);

    ctx.font = font(700, t.text.amount);
    const amountStr = won(person.amount);
    const amountW = ctx.measureText(amountStr).width;
    const nameMax = innerW - amountW - u(12);

    ctx.font = font(600, t.text.name);
    const name = fit(ctx, person.name, nameMax);
    const nameW = ctx.measureText(name).width;
    const lineH = Math.max(u(t.text.name * 1.5), person.isOrganizer ? badgeH : 0);

    const cy0 = y + lineH / 2;
    text(name, left, cy0, font(600, t.text.name), t.color.ink);
    if (draw && "letterSpacing" in ctx) ctx.letterSpacing = `${-0.02 * u(t.text.amount)}px`;
    text(amountStr, right, cy0, font(700, t.text.amount), t.color.ink, "right");
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    if (person.isOrganizer) {
      ctx.font = font(500, t.text.tag);
      const label = "총무";
      const w = ctx.measureText(label).width + badgePad * 2;
      const bx = left + nameW + u(8);
      if (draw) {
        ctx.fillStyle = t.color.brandSoft;
        ctx.beginPath();
        ctx.roundRect(bx, cy0 - badgeH / 2, w, badgeH, u(t.radius.inset));
        ctx.fill();
      }
      text(label, bx + badgePad, cy0, font(500, t.text.tag), t.color.brand);
    }
    y += lineH;

    // 조건: 한 줄에 하나. 길어서 넘치면 두 번째 줄도 같은 들여쓰기
    for (const cond of conds) {
      ctx.font = font(400, condPx);
      y += condGap;
      for (const piece of wrap(ctx, cond, innerW - condIndent)) {
        text(piece, left + condIndent, y + condLineH / 2, font(400, condPx), t.color.label);
        y += condLineH;
      }
    }
    y += personGap;
  }

  // 원 단위 처리 설명 (결과 화면과 같은 문구, 항상 표시)
  {
    const noteH = u(t.text.caption * 1.6);
    y -= u(6);
    text(roundingExplanation(opts.rounding ?? { unit: 1 }), left, y + noteH / 2, font(400, t.text.caption), t.color.label);
    y += noteH + u(10);
  }

  // 6) 점선 + 합계: 진짜 영수증처럼 사람별 금액 아래에 구분선을 긋고 합계 한 줄(굵게, 사람별 금액보다 작게)
  dashed(y);
  y += u(18);
  const totalPx = 17; // 사람별 금액(22)보다 작은 몬타주 단계
  const totalH = u(totalPx * 1.5);
  text("합계", left, y + totalH / 2, font(600, totalPx), t.color.ink);
  if (draw && "letterSpacing" in ctx) ctx.letterSpacing = `${-0.02 * u(totalPx)}px`;
  text(won(result.total), right, y + totalH / 2, font(700, totalPx), t.color.ink, "right");
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  y += totalH + u(8);

  // 7) 확인 줄: 합계와 같은 말을 되풀이하지 않게 짧게
  const confirm = "영수증 합계와 같아요";
  const checkSize = u(16);
  let confirmPx = 14;
  ctx.font = font(400, confirmPx);
  const confirmMax = innerW - checkSize - u(6);
  const cw = ctx.measureText(confirm).width;
  if (cw > confirmMax) confirmPx = Math.max(11, (confirmPx * confirmMax) / cw);
  const confirmH = u(22);
  if (draw) {
    ctx.save();
    ctx.translate(left, y + confirmH / 2 - checkSize / 2);
    ctx.scale(checkSize / 24, checkSize / 24);
    ctx.strokeStyle = t.color.brand;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D("M5 12.5l4.5 4.5L19 7.5"));
    ctx.restore();
  }
  text(confirm, left + checkSize + u(6), y + confirmH / 2, font(400, confirmPx), t.color.brand);
  y += confirmH + u(18);

  // 8) 받을 계좌 (사용자가 입력했을 때만. 없으면 영역 전체 숨김)
  const acc = opts.account;
  if (acc && acc.number.trim()) {
    dashed(y);
    y += u(18);
    const capH = u(t.text.caption * 1.6);
    text("받을 계좌", left, y + capH / 2, font(400, t.text.caption), t.color.label);
    y += capH + u(4);
    ctx.font = font(600, t.text.name);
    const accLines = wrap(ctx, `${acc.bank} ${acc.number} ${acc.holder}`.replace(/\s+/g, " ").trim(), innerW);
    const lh = u(t.text.name * 1.5);
    for (const l of accLines) {
      text(l, left, y + lh / 2, font(600, t.text.name), t.color.ink);
      y += lh;
    }
    y += u(18);
  }

  // 9) 주소
  const hostH = u(t.text.tag * 1.6);
  text(SITE_HOST, left + innerW / 2, y + hostH / 2, font(400, t.text.tag), t.color.label, "center");
  y += hostH;

  const cardBottom = y + padBlock;

  // 카드 배경은 내용 뒤로 깐다.
  if (draw) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    receiptPath(ctx, cardX, margin, cardW, cardBottom - margin, period);
    ctx.fillStyle = t.color.surface;
    ctx.fill();
    // 배경은 흰색 (카드보다 더 뒤)
    ctx.fillStyle = t.color.paper;
    ctx.fillRect(0, 0, WIDTH, cardBottom + margin);
    ctx.restore();
  }
  return cardBottom + margin;
}

/** 결과 이미지 PNG 를 만든다. */
export async function renderResultImage(opts: ResultImageOptions): Promise<Blob> {
  await document.fonts?.ready;
  const pixelRatio = opts.pixelRatio ?? 2;
  const t = readDesignTokens();
  const logo = await loadLogo(t.color.brand, LOGO_HEIGHT * SCALE * pixelRatio);

  // 1) 높이 계산 → 2) 그리기
  const measureCtx = document.createElement("canvas").getContext("2d")!;
  const height = Math.ceil(layout(measureCtx, t, opts, null, false));

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * pixelRatio;
  canvas.height = height * pixelRatio;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(pixelRatio, pixelRatio);
  layout(ctx, t, opts, logo, true);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/png"),
  );
}
