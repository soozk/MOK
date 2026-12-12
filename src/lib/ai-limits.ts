/**
 * AI 호출 대기 시간 기준. 서버(lib/ai.ts)와 화면이 같은 값을 쓴다.
 * 재시도(같은 모델 2번)와 다른 모델 시도를 모두 합쳐 AI_TOTAL_BUDGET_MS 안에 끝낸다.
 * Vercel 서버 함수 제한(라우트의 maxDuration 30초)보다 짧아야 한다.
 */
export const AI_TOTAL_BUDGET_MS = 20_000;
/** 화면이 응답을 기다리는 최대 시간. 서버 제한 + 네트워크 여유 */
export const AI_CLIENT_TIMEOUT_MS = AI_TOTAL_BUDGET_MS + 3_000;
/** 이 시간이 지나도 로딩 중이면 "조금 오래 걸리고 있어요"를 보여준다 */
export const AI_SLOW_NOTICE_MS = 5_000;
export const AI_SLOW_NOTICE = "조금 오래 걸리고 있어요";
/** 영수증 읽기: "보통 10초 안에 끝나요"라고 알려 주므로 10초가 넘으면 문구를 바꾼다 */
export const RECEIPT_SLOW_NOTICE_MS = 10_000;
export const RECEIPT_SLOW_NOTICE = "조금 더 걸리고 있어요";
export const RECEIPT_READING = "영수증을 읽고 있어요";
/** 모든 시도가 실패했을 때(과부하·시간 초과) 보여주는 문구 */
export const AI_BUSY_MESSAGE = "사용자가 많아요. 잠시 후 다시 시도해 주세요";
