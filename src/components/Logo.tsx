import { BRAND, COIN } from "@/lib/logo";

/**
 * MOK 로고. 글자 전체를 포인트 컬러(인디고) 한 가지로 통일하고, 가운데 O만 동전 모양으로 그린다.
 * 동전 테두리 굵기는 M·K 기둥과 같다. mono면 주변 글자색(currentColor) 한 가지로 그린다.
 */
export function Logo({ height = 24, mono = false }: { height?: number; mono?: boolean }) {
  const color = mono ? "currentColor" : BRAND;
  return (
    <svg height={height} viewBox="0 0 86 32" role="img" aria-label="MOK (몫)" className="block">
      {/* M */}
      <path d="M2 29V3h5.2L14 15.6 20.8 3H26v26h-5V12.4l-5.3 9.7h-3.4L7 12.4V29H2z" fill={color} />
      {/* 코인 O: 글자(y 3~29)와 같은 높이·세로 중앙 */}
      <g transform="translate(29 0)" fill="none" stroke={color}>
        <circle cx="16" cy="16" r={COIN.ring.r} strokeWidth={COIN.ring.width} />
        <circle cx="16" cy="16" r={COIN.inner.r} strokeWidth={COIN.inner.width} />
      </g>
      {/* K */}
      <g transform="translate(-2 0)">
        <path d="M66 29V3h5v10.6L80.6 3h6.2L76.6 14.1 87.4 29h-6.1l-8.1-11.4L71 20v9h-5z" fill={color} />
      </g>
    </svg>
  );
}
