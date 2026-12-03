/**
 * 첫 화면 예시 정산 카드. 첫 화면(app/page.tsx)과 미리보기 이미지(app/opengraph-image.tsx)가 같은 값을 쓴다.
 * 이름·금액은 보여주기 위한 예시다. 샘플 영수증 체험(lib/sample.ts)의 참석자와 일부러 다르게 쓴다.
 * 조건 태그(note)가 없으면 태그를 그리지 않는다.
 */
export const PREVIEW_CARD = {
  title: "동아리 회식 · 4명",
  rows: [
    { name: "유진", note: "총무", amount: "36,510원" },
    { name: "민정", note: "술 안 마심", amount: "26,250원" },
    { name: "석영", note: "2차만", amount: "14,000원" },
    { name: "재은", note: "", amount: "36,500원" },
  ],
} as const;
