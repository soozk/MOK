import { LOGO_VIEWBOX, logoInnerSvg } from "@/lib/logo";

/**
 * 서비스 로고. 기본은 서비스 포인트 컬러(text-brand), mono면 주변 글자색.
 * 마크업은 lib/logo.ts 한 곳에서 만들고, 정산 이미지도 같은 것을 쓴다.
 */
export function Logo({ height = 24, mono = false }: { height?: number; mono?: boolean }) {
  return (
    <svg
      height={height}
      viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}
      role="img"
      aria-label="MOK (몫)"
      className={mono ? "block" : "block text-brand"}
      dangerouslySetInnerHTML={{ __html: logoInnerSvg("currentColor") }}
    />
  );
}
