/** 받을 계좌 은행 목록. 많이 쓰는 순. 이름만 쓰고 로고는 쓰지 않는다. 은행 이름은 분석(Amplitude)으로 보내지 않는다. */
export const BANKS = [
  "카카오뱅크",
  "토스뱅크",
  "국민은행",
  "신한은행",
  "우리은행",
  "하나은행",
  "NH농협은행",
  "IBK기업은행",
  "케이뱅크",
  "SC제일은행",
  "우체국",
  "새마을금고",
  "부산은행",
  "대구은행",
  "광주은행",
  "전북은행",
  "경남은행",
  "제주은행",
  "수협은행",
  "신협",
] as const;

/** 목록 맨 끝에 붙는 항목 */
export const MANUAL_BANK = "직접 입력";

export const isListedBank = (name: string) => (BANKS as readonly string[]).includes(name);
