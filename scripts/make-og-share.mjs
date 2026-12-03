// 공유 링크(/s/[id]) 미리보기 이미지(public/og-share.png)를 만든다. 실행: node scripts/make-og-share.mjs
// 연보라 편지봉투 + 봉한 자리의 MOK 로고. 글자는 로고 하나뿐이다.
// 카카오톡이 가운데를 잘라 보여줘도 안 잘리도록, 그림 전체를 가운데 630x630 안에 둔다.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { LOGO_VIEWBOX, logoInnerSvg } from "../src/lib/logo.ts";

const W = 1200;
const H = 630;
const BG = "#EEF2FF"; // 기존 미리보기 배경 (indigo-50)
const BRAND = "#4F46E5"; // 서비스 인디고

// 봉투: 가운데 정렬. 가로 480, 세로 320.
const ex = 360, ey = 150, ew = 480, eh = 320, er = 26;
const cx = ex + ew / 2; // 600
const tip = ey + 190; // 윗덮개 끝(봉인 자리) y
const sealR = 66;

// 로고: 봉인 원 안에 흰색으로, 가로 92px
const logoW = 92;
const logoH = (logoW * LOGO_VIEWBOX.height) / LOGO_VIEWBOX.width;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <ellipse cx="${cx}" cy="${ey + eh + 26}" rx="${ew / 2 - 20}" ry="16" fill="#C7D2FE" opacity="0.55"/>
  <defs><clipPath id="env"><rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" rx="${er}"/></clipPath></defs>
  <g clip-path="url(#env)">
    <rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" fill="#E0E7FF"/>
    <!-- 좌·우 접힌 면 -->
    <path d="M${ex} ${ey}L${cx} ${ey + eh * 0.62}L${ex} ${ey + eh}Z" fill="#D3DBFF"/>
    <path d="M${ex + ew} ${ey}L${cx} ${ey + eh * 0.62}L${ex + ew} ${ey + eh}Z" fill="#D3DBFF"/>
    <!-- 아랫면 -->
    <path d="M${ex} ${ey + eh}L${cx} ${ey + eh * 0.5}L${ex + ew} ${ey + eh}Z" fill="#C7D2FE"/>
    <!-- 윗덮개 -->
    <path d="M${ex - 4} ${ey - 4}L${ex + ew + 4} ${ey - 4}L${cx} ${tip}Z" fill="#B8C5FD"/>
  </g>
  <!-- 윗덮개 테두리 하이라이트 -->
  <path d="M${ex + 14} ${ey + 8}L${cx} ${tip - 10}L${ex + ew - 14} ${ey + 8}" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- 봉인 -->
  <circle cx="${cx}" cy="${tip}" r="${sealR}" fill="${BRAND}"/>
  <circle cx="${cx}" cy="${tip}" r="${sealR - 8}" fill="none" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
  <svg x="${cx - logoW / 2}" y="${tip - logoH / 2}" width="${logoW}" height="${logoH}" viewBox="0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}">${logoInnerSvg("#FFFFFF")}</svg>
</svg>`;

const out = fileURLToPath(new URL("../public/og-share.png", import.meta.url));
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out);
const meta = await sharp(out).metadata();
console.log(`wrote ${out} ${meta.width}x${meta.height}`);
