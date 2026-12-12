/**
 * UI 캡처 + 측정 스크립트 (소프트케이스 before/after 비교용).
 *
 * 같은 화면 목록을 390×844 모바일 뷰포트로 캡처하고, 화면마다 아이콘 크기·선 굵기, 버튼·입력창의 높이·모서리·글자,
 * 글자 크기·굵기를 `measurements.json`으로 저장한다. before와 after를 같은 스크립트로 재서 비교한다.
 *
 * 실행 (앱은 별도로 띄워 둔다: GEMINI_API_KEY·NEXT_PUBLIC_AMPLITUDE_API_KEY를 비우고 `next build && next start -p 3300`):
 *   npm i --no-save playwright-core
 *   node scripts/measure-ui.mjs --base http://localhost:3300 --out docs/portfolio/soft/after
 *
 * 옵션: --base(기본 http://localhost:3300), --out(기본 docs/portfolio/soft/after), --chrome(기본 macOS Chrome, 환경변수 CHROME_PATH도 가능)
 * localhost가 아닌 요청은 모두 막고, 실제 Gemini는 부르지 않는다(샘플 데이터만 사용).
 * 화면을 찾는 글자(버튼 이름 등)가 바뀌면 아래 목록을 고쳐야 한다.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith("--") ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base || "http://localhost:3300";
const OUT = path.resolve(args.out || "docs/portfolio/soft/after");
const CHROME = args.chrome || process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
fs.mkdirSync(OUT, { recursive: true });

const dump = {};
const browser = await chromium.launch({ executablePath: CHROME });

/** 현재 화면에 보이는 요소의 크기·모양을 읽는다 */
const measure = (p) =>
  p.evaluate(() => {
    const lab = (el) => (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28);
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
    };
    const icons = [...document.querySelectorAll("svg")].filter(vis).map((s) => {
      const r = s.getBoundingClientRect();
      const sh = s.querySelector("path,circle,line,polyline,rect");
      const cs = sh ? getComputedStyle(sh) : null;
      return {
        in: lab(s.closest("button,a,li,div,label") || s.parentElement),
        w: Math.round(r.width),
        h: Math.round(r.height),
        stroke: s.getAttribute("stroke-width") || s.querySelector("[stroke-width]")?.getAttribute("stroke-width") || (cs && cs.strokeWidth) || "",
        fill: s.getAttribute("fill") || "",
      };
    });
    const btns = [...document.querySelectorAll("button,a[href]")].filter(vis).map((e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return { t: lab(e), w: Math.round(r.width), h: Math.round(r.height), radius: s.borderTopLeftRadius, fs: s.fontSize, fw: s.fontWeight, bg: s.backgroundColor, bd: `${s.borderTopWidth} ${s.borderTopColor}`, pad: `${s.paddingTop}/${s.paddingLeft}` };
    });
    const inputs = [...document.querySelectorAll("input,textarea,select,[role=combobox]")].filter(vis).map((e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return { t: e.id || e.getAttribute("placeholder") || lab(e), h: Math.round(r.height), radius: s.borderTopLeftRadius, fs: s.fontSize, bd: `${s.borderTopWidth} ${s.borderTopColor}`, pad: s.paddingLeft };
    });
    const fonts = {};
    document.querySelectorAll("body *").forEach((e) => {
      if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const s = getComputedStyle(e);
      const k = `${s.fontSize}/${s.fontWeight}/${s.fontFamily.split(",")[0].replace(/"/g, "")}`;
      (fonts[k] ||= []).push(lab(e).slice(0, 14));
    });
    const radii = {};
    document.querySelectorAll("li,section>div,[class*=rounded]").forEach((e) => {
      if (!vis(e)) return;
      const r = getComputedStyle(e).borderTopLeftRadius;
      if (r !== "0px") radii[r] = (radii[r] || 0) + 1;
    });
    return { icons, btns, inputs, fonts, radii };
  });

const newPage = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  // 공유 시트 대신 링크를 가로챈다(공유 링크 화면을 열기 위해)
  await ctx.addInitScript(() => {
    navigator.share = async ({ url }) => {
      window.__shared = url;
    };
  });
  const host = new URL(BASE).hostname;
  await ctx.route("**/*", (r) => (new URL(r.request().url()).hostname === host ? r.continue() : r.abort()));
  return ctx.newPage();
};
const shot = async (p, name, full = true) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full });
  dump[name] = await measure(p);
  console.log("saved", name);
};
const click = (p, role, name) => p.getByRole(role, { name }).first().dispatchEvent("click");
const goSample = async (p, label) => {
  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await click(p, "button", "샘플 영수증으로 체험하기");
  await click(p, "button", label);
  await p.waitForURL("**/new/items");
};

// 공통: 첫 화면, 샘플 선택 창
{
  const p = await newPage();
  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await shot(p, "01-home", false);
  await click(p, "button", "샘플 영수증으로 체험하기");
  await p.waitForTimeout(300);
  await shot(p, "02-sample-chooser", false);
  await p.close();
}

// 샘플별: 항목 → 참석자(사람별·메뉴별) → 결과 → 은행 → 공유 링크
for (const [kind, label, pre] of [["restaurant", /고깃집 회식/, "r"], ["cafe", /카페 모임/, "c"]]) {
  const p = await newPage();
  await goSample(p, label);
  await shot(p, `${pre}-03-items`);
  await click(p, "button", "다음");
  await p.waitForURL("**/new/people");
  if (kind === "restaurant") {
    await shot(p, `${pre}-04-people-by-person`);
    await click(p, "radio", "메뉴별 먹은 사람");
    await shot(p, `${pre}-05-people-by-menu`);
    await click(p, "radio", "사람별 조건");
  } else {
    await shot(p, `${pre}-05-people-by-menu`);
    await click(p, "radio", "사람별 조건");
    await shot(p, `${pre}-04-people-by-person`);
    await p.locator("button", { hasText: "안 먹은 메뉴" }).nth(1).dispatchEvent("click");
    await shot(p, `${pre}-04b-people-by-person-picker-open`);
  }
  await click(p, "button", "결과 보기");
  await p.waitForURL("**/new/result");
  await p.waitForTimeout(300);
  await shot(p, `${pre}-06-result`);
  await click(p, "radio", "10원 단위");
  await p.waitForTimeout(200);
  await p.locator("button[aria-expanded]").first().dispatchEvent("click");
  await shot(p, `${pre}-06b-result-breakdown-open`);

  // 은행 드롭다운: 필드를 화면 위쪽으로 스크롤해 닫힘/열림을 화면 크기로 찍고, 목록이 고정 버튼과 겹치는지도 잰다
  await p.locator("#holder").fill("홍길동");
  await p.locator("#number").fill("1000-1234-5678");
  await p.locator("#bank").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 180));
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(OUT, `${pre}-07a-bank-closed.png`) });
  await p.locator("#bank").dispatchEvent("click");
  await p.waitForTimeout(450);
  await p.screenshot({ path: path.join(OUT, `${pre}-07-bank-dropdown.png`) });
  dump[`${pre}-07-bank-dropdown`] = await measure(p);
  dump[`${pre}-07-bank-dropdown`].bankOverlap = await p.evaluate(() => {
    const list = document.querySelector("[role=listbox]")?.getBoundingClientRect();
    const cta = [...document.querySelectorAll("button")].find((x) => x.textContent === "정산 내역 공유하기")?.getBoundingClientRect();
    return { listTop: list && Math.round(list.top), listBottom: list && Math.round(list.bottom), ctaTop: cta && Math.round(cta.top), overlaps: !!(list && cta && list.bottom > cta.top && list.top < cta.bottom) };
  });
  console.log("saved bank dropdown", JSON.stringify(dump[`${pre}-07-bank-dropdown`].bankOverlap));

  // 드롭다운을 닫고(은행은 고르지 않는다: before 캡처와 같은 조건) 공유 링크를 만든 뒤 공유 화면을 연다
  await p.keyboard.press("Escape");
  await p.waitForTimeout(250);
  await click(p, "button", "정산 내역 공유하기");
  await p.waitForTimeout(600);
  const url = await p.evaluate(() => window.__shared);
  if (!url) {
    console.log("공유 링크를 만들지 못했어요:", kind);
  } else {
    const s = await newPage();
    await s.goto(url, { waitUntil: "networkidle" });
    await shot(s, `${pre}-08-share`);
    await s.getByRole("button", { name: /서정/ }).first().dispatchEvent("click");
    await shot(s, `${pre}-08b-share-name-selected`);
    await s.close();
  }
  await p.close();
}

fs.writeFileSync(path.join(OUT, "measurements.json"), JSON.stringify(dump, null, 1));
await browser.close();
console.log("측정값:", path.join(OUT, "measurements.json"));
