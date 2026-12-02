import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "MOK (몫) · 영수증 항목별 정산";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return renderOg("영수증 찍고, 각자 몫만", "술 안 마신 사람, 2차만 온 사람까지");
}
