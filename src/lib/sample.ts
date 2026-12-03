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

export const SAMPLE_PEOPLE = ["준호", "민지", "지훈", "서연"];
