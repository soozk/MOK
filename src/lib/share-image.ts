import type { Account, CalcResult, Item, RoundingOption, Rule } from "./types";
import { readDesignTokens, type DesignTokens } from "./design";
import { roundingExplanation, ruleLabel, won } from "./format";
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

interface Chip {
  text: string;
  kind: "organizer" | "tag";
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

/** 공백 기준으로 줄바꿈 */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = w;
    } else line = next;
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

  // 3) 날짜 · 인원 · 합계
  const metaH = u(t.text.caption * 1.6);
  const metaLead = `${formatDate(opts.createdAt ?? new Date())} · ${result.people.length}명 · 합계 `;
  ctx.font = font(400, t.text.caption);
  const leadW = ctx.measureText(metaLead).width;
  text(metaLead, left, y + metaH / 2, font(400, t.text.caption), t.color.label);
  text(won(result.total), left + leadW, y + metaH / 2, font(600, t.text.caption), t.color.ink);
  y += metaH + u(16);

  // 4) 점선
  dashed(y);
  y += u(16);

  // 5) 사람별 금액 (이름 옆에 총무·조건 태그)
  const chipFont = (kind: Chip["kind"]) => font(kind === "organizer" ? 600 : 500, t.text.tag);
  const chipH = u(t.text.tag + 12);
  const chipPad = u(8);
  const chipGap = u(6);
  const rowGap = u(16);
  for (const person of result.people) {
    const chips: Chip[] = [];
    if (person.isOrganizer) chips.push({ text: "총무", kind: "organizer" });
    const seen = new Set<string>();
    for (const r of rules.filter((r) => r.participantId === person.participantId)) {
      const label = ruleLabel(r, items);
      if (!seen.has(label)) {
        seen.add(label);
        chips.push({ text: label, kind: "tag" });
      }
    }

    ctx.font = font(700, t.text.amount);
    const amountStr = won(person.amount);
    const amountW = ctx.measureText(amountStr).width;
    const nameMax = innerW - amountW - u(12);

    ctx.font = font(600, t.text.name);
    const name = fit(ctx, person.name, nameMax);
    const nameW = ctx.measureText(name).width;
    const lineH = Math.max(u(t.text.name * 1.5), chipH);
    const lineGap = u(6);

    // 이름 옆에 태그를 이어 붙이고, 자리가 모자라면 다음 줄로 내린다.
    const firstStart = left + nameW + u(8);
    let cx = firstStart;
    let line = 0;
    const placed: { kind: Chip["kind"]; label: string; x: number; line: number; w: number }[] = [];
    for (const chip of chips) {
      ctx.font = chipFont(chip.kind);
      const label = fit(ctx, chip.text, nameMax - chipPad * 2);
      const w = ctx.measureText(label).width + chipPad * 2;
      const lineStart = line === 0 ? firstStart : left;
      if (cx + w > left + nameMax && cx > lineStart) {
        line += 1;
        cx = left;
      }
      placed.push({ kind: chip.kind, label, x: cx, line, w });
      cx += w + chipGap;
    }
    const lines = line + 1;
    const rowH = lineH * lines + lineGap * (lines - 1);

    const cy0 = y + lineH / 2;
    text(name, left, cy0, font(600, t.text.name), t.color.ink);
    if (draw && "letterSpacing" in ctx) ctx.letterSpacing = `${-0.02 * u(t.text.amount)}px`;
    text(amountStr, right, cy0, font(700, t.text.amount), t.color.ink, "right");
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    for (const p of placed) {
      const cy = y + p.line * (lineH + lineGap) + lineH / 2;
      if (draw) {
        ctx.fillStyle = p.kind === "organizer" ? t.color.brandSoft : "#ffffff";
        ctx.beginPath();
        ctx.roundRect(p.x, cy - chipH / 2, p.w, chipH, u(6));
        ctx.fill();
      }
      text(p.label, p.x + chipPad, cy, chipFont(p.kind), p.kind === "organizer" ? t.color.brandStrong : t.color.label);
    }
    y += rowH + rowGap;
  }

  // 원 단위 처리 설명 (결과 화면과 같은 문구). "그대로"면 없다.
  const roundingLines = roundingExplanation(opts.rounding ?? { unit: 1 }, result.people.find((p) => p.isOrganizer));
  if (roundingLines.length > 0) {
    const noteH = u(t.text.caption * 1.6);
    y -= u(6);
    for (const line of roundingLines) {
      text(line, left, y + noteH / 2, font(400, t.text.caption), t.color.label);
      y += noteH;
    }
    y += u(10);
  }

  // 6) 점선
  dashed(y);
  y += u(18);

  // 7) 받을 계좌 (사용자가 입력했을 때만. 없으면 영역 전체 숨김)
  const acc = opts.account;
  if (acc && acc.number.trim()) {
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

  // 8) 하단 문구: 확인 문구 + 주소
  const confirm = `모두 더하면 ${won(result.sum)}, 영수증 합계와 같아요`;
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
  y += confirmH + u(12);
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
    ctx.fillStyle = "#ffffff";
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
