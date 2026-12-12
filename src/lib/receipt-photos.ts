import type { Round } from "./types";

/**
 * 올린 영수증 사진(리사이즈한 JPEG의 data URL)을 이 브라우저 탭의 메모리에만 둔다.
 * localStorage·서버·Amplitude에는 보내거나 저장하지 않는다. 새로고침하면 사라지고, 정산을 새로 시작하면(resetDraft) 비운다.
 */
const photos = new Map<Round, string>();

export function setReceiptPhoto(round: Round, dataUrl: string) {
  photos.set(round, dataUrl);
}
export function getReceiptPhoto(round: Round): string | null {
  return photos.get(round) ?? null;
}
export function clearReceiptPhoto(round?: Round) {
  if (round === undefined) photos.clear();
  else photos.delete(round);
}

export type ReceiptView = { kind: "sample" } | { kind: "photo"; src: string };

/**
 * 지금 보고 있는 차수의 "영수증 보기"가 무엇을 보여 줄지 정한다. 보여 줄 것이 없으면 null(버튼 숨김).
 * - 사진을 올린 차수: 그 사진. 샘플인 정산의 1차: 샘플 영수증(샘플은 1차뿐이다).
 * - 새로고침으로 사진이 없어진 차수, 직접 입력한 차수: null.
 */
export function receiptViewFor(round: Round, isSample: boolean, photo: string | null): ReceiptView | null {
  if (photo) return { kind: "photo", src: photo };
  if (isSample && round === 1) return { kind: "sample" };
  return null;
}
