/** 사이트 공통 메타데이터 값 (layout, 공유 페이지에서 함께 사용) */

export const SITE_HOST = "mok-split.vercel.app"; // 정산 이미지 하단 표기용
export const SITE_TITLE = "MOK(몫) · AI 영수증 정산 도우미";
export const SITE_DESCRIPTION = "술 안 마신 사람, 2차만 온 사람까지 각자 몫을 계산해요";

/** 정산 공유 링크(/s/[id])용 미리보기 이미지: 연보라 편지봉투 + MOK 로고. scripts/make-og-share.mjs로 만든다. */
export const OG_SHARE_IMAGE = {
  url: "/og-share.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "MOK(몫) 정산 결과가 담긴 편지봉투",
};

// 우선순위: NEXT_PUBLIC_SITE_URL → Vercel 배포 주소 → 운영 기본 주소 → 로컬
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.NODE_ENV === "production"
      ? "https://mok-split.vercel.app"
      : "http://localhost:3000");
