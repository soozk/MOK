import type { RecognizedReceipt } from "./types";

/** 샘플 체험용 영수증 (public/sample-receipt.svg 와 같은 내용). AI 호출 없이 동작한다. */
export const SAMPLE_RECEIPT: RecognizedReceipt = {
  storeName: "한남동 고깃집",
  receipt_type: "restaurant",
  items: [
    { name: "삼겹살 (200g)", quantity: 4, unitPrice: 16000, totalPrice: 64000, category: "food" },
    { name: "목살 (200g)", quantity: 2, unitPrice: 16000, totalPrice: 32000, category: "food" },
    { name: "된장찌개", quantity: 1, unitPrice: 7000, totalPrice: 7000, category: "food" },
    { name: "물냉면", quantity: 2, unitPrice: 8000, totalPrice: 16000, category: "food" },
    { name: "참이슬", quantity: 4, unitPrice: 5000, totalPrice: 20000, category: "alcohol" },
    { name: "카스 맥주", quantity: 3, unitPrice: 5000, totalPrice: 15000, category: "alcohol" },
    { name: "콜라", quantity: 2, unitPrice: 2500, totalPrice: 5000, category: "drink" },
    { name: "서비스 계란찜", quantity: 1, unitPrice: 0, totalPrice: 0, category: "food" },
  ],
  total: 159000,
};

/**
 * 카페 샘플: 참석자 4명이 음료를 각자 다르게 시키고 디저트는 같이 먹은 영수증.
 * 메뉴마다 먹은 사람이 다른 정산(메뉴별 보기)을 체험해 볼 수 있다. 합계 37,000원.
 */
export const SAMPLE_CAFE_RECEIPT: RecognizedReceipt = {
  storeName: "성수동 카페",
  receipt_type: "cafe",
  items: [
    { name: "아이스 아메리카노", quantity: 1, unitPrice: 4500, totalPrice: 4500, category: "drink" },
    { name: "카페라떼", quantity: 1, unitPrice: 5000, totalPrice: 5000, category: "drink" },
    { name: "딸기 라떼", quantity: 1, unitPrice: 6500, totalPrice: 6500, category: "drink" },
    { name: "청포도 에이드", quantity: 1, unitPrice: 6500, totalPrice: 6500, category: "drink" },
    { name: "딸기 케이크", quantity: 1, unitPrice: 8500, totalPrice: 8500, category: "food" },
    { name: "초코칩 쿠키", quantity: 2, unitPrice: 3000, totalPrice: 6000, category: "food" },
  ],
  total: 37000,
};

export const SAMPLE_PEOPLE = ["수진", "서정", "예은", "소정"];

export type SampleKind = "restaurant" | "cafe";

/** 샘플 종류별 체험 데이터 (모임 이름, 영수증). 참석자는 같다. */
export const SAMPLES: Record<
  SampleKind,
  { title: string; receipt: RecognizedReceipt; label: string; description: string; /** 이 샘플로 체험할 수 있는 기능 한 줄 */ feature: string }
> = {
  restaurant: { title: "동아리 회식", receipt: SAMPLE_RECEIPT, label: "고깃집 회식", description: "술 있는 자리", feature: "술 안 마심, 2차만 조건 나누기" },
  cafe: { title: "카페 모임", receipt: SAMPLE_CAFE_RECEIPT, label: "카페 모임", description: "각자 다른 음료", feature: "메뉴별로 먹은 사람 고르기" },
};
