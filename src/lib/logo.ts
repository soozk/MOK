/**
 * MOK 로고의 O: 동전. 굵은 바깥 테두리(M·K 기둥과 같은 굵기 5) + 얇은 안쪽 원.
 * 32x32 좌표계, 중심 (16, 16), 글자(M, K)와 같은 높이(y 3~29).
 * Logo 컴포넌트, OG 이미지, 결과 이미지(canvas), 파비콘이 같은 도형을 쓴다.
 */
export const BRAND = "#4F46E5";

export const COIN = {
  /** 바깥 테두리: 바깥 반지름 13, 굵기 5 */
  ring: { r: 10.5, width: 5 },
  /** 안쪽 원: 동전 느낌을 주는 얇은 선 */
  inner: { r: 4.6, width: 1.5 },
} as const;
