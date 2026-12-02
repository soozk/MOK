import { getSettlement } from "@/lib/db";
import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "MOK 정산 미리보기";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettlement(id);
  if (!s) return renderOg("이미 정산이 끝났어요.", "MOK (몫)");
  return renderOg(`${s.title} 정산이 도착했어요`, "내 몫 확인하기 →");
}
