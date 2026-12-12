/**
 * Amplitude 이벤트 정의 + 전송 (브라우저 전용).
 *
 * - 이벤트 이름과 속성은 이 파일에서만 정의한다. 화면을 고쳐도 이름이 바뀌지 않게, 호출하는 쪽은 EVENT 상수만 쓴다.
 * - 속성 타입이 정해져 있어서 자유 문자열을 실수로 보내기 어렵다.
 * - 폼(formInteractions)·클릭(elementInteractions) 자동 수집은 끈다. aria-label(참석자 이름 등)이 전송되지 않게 하기 위함.
 * - 개인정보는 보내지 않는다: 참석자 이름, 계좌번호·예금주, 영수증 항목명, 말로 설명하기 원문은 어떤 속성에도 넣지 않는다.
 * - 개발 환경(localhost)에서는 전송하지 않고 콘솔에만 찍는다. (NEXT_PUBLIC_AMPLITUDE_DEV=true 면 개발에서도 전송)
 * - 배포 환경은 모든 이벤트에 app_env 속성(production / preview / development)으로 구분한다.
 */
import type * as AmplitudeSdk from "@amplitude/analytics-browser";
import type { RejectedReason } from "./sanitize-rules";
import type { ReceiptType, Rule } from "./types";

/* ------------------------------------------------------------------ */
/* 이벤트 이름 (한 곳에서만 관리)                                        */
/* ------------------------------------------------------------------ */

export const EVENT = {
  receiptUploadStarted: "receipt_upload_started",
  receiptParseSucceeded: "receipt_parse_succeeded",
  receiptParseFailed: "receipt_parse_failed",
  secondReceiptAdded: "second_receipt_added",
  participantsAdded: "participants_added",
  conditionApplied: "condition_applied",
  eatingModeChanged: "eating_mode_changed",
  naturalLanguageParseFailed: "natural_language_parse_failed",
  rulesPreviewViewed: "rules_preview_viewed",
  rulesPreviewEdited: "rules_preview_edited",
  rulesInputRetried: "rules_input_retried",
  resultViewed: "result_viewed",
  roundingChanged: "rounding_changed",
  shareClicked: "share_clicked",
  shareCompleted: "share_completed",
  shareLinkOpened: "share_link_opened",
  sharePageCtaClicked: "share_page_cta_clicked",
  sampleToRealClicked: "sample_to_real_clicked",
  breakdownOpened: "breakdown_opened",
  resultTrustRated: "result_trust_rated",
  // PRD 보조 지표 (위 목록 외 추가)
  sampleStarted: "sample_started",
  manualEntrySelected: "manual_entry_selected",
  itemEdited: "item_edited",
  imageSaved: "image_saved",
  imageSaveCompleted: "image_save_completed",
  // 2차 UT 전 추가 (2026-12-13)
  itemsConfirmed: "items_confirmed",
  receiptDiffShown: "receipt_diff_shown",
  receiptDiffAcked: "receipt_diff_acked",
} as const;

/* ------------------------------------------------------------------ */
/* 속성 타입                                                            */
/* ------------------------------------------------------------------ */

/** 영수증 인식·말로 설명하기 실패 원인 (서버 오류 종류와 같은 값) */
export type FailReason =
  | "missing_key"
  | "rate_limited"
  | "unsupported"
  | "unreadable"
  | "too_large"
  | "refusal"
  | "timeout"
  | "busy"
  | "overloaded"
  | "parse"
  | "upstream"
  | "network"
  | "unknown";

const FAIL_REASONS: readonly FailReason[] = [
  "missing_key", "rate_limited", "unsupported", "unreadable", "too_large", "refusal", "timeout", "busy", "overloaded", "parse", "upstream", "network", "unknown",
];

/** 서버·브라우저에서 온 오류 문자열을 허용된 원인 값으로 바꾼다. (알 수 없는 값은 unknown) */
export function toFailReason(code: string | undefined | null): FailReason {
  return FAIL_REASONS.includes(code as FailReason) ? (code as FailReason) : "unknown";
}

/**
 * 말로 설명하기 실패 원인.
 * no_rules: 규칙을 하나도 못 만듦 / not_understood: 일부만 이해(적용된 부분은 condition_applied) /
 * round_unavailable: 1차·2차 조건인데 2차 영수증이 없어 쓸 수 없음 / request_failed: 요청 실패 / 나머지: 서버 오류 종류
 */
export type NaturalLanguageFailReason = FailReason | "no_rules" | "not_understood" | "round_unavailable" | "request_failed";

/** 말로 설명한 내용 중 반영하지 못한 부분의 이유 (이름·항목 이름·원문은 담지 않는다) */
export type RulesRejectReason = RejectedReason;

/** "잘 모르겠어요"를 고른 이유 (자유 입력 없음) */
export type TrustReason = "amount_off" | "condition_missing" | "basis_not_found";

type TotalRange = "under_30k" | "30k_50k" | "50k_100k" | "100k_200k" | "200k_500k" | "over_500k";

/** 총액을 구간으로 바꾼다. 정확한 금액은 보내지 않는다. */
export function totalRange(total: number): TotalRange {
  if (total < 30_000) return "under_30k";
  if (total < 50_000) return "30k_50k";
  if (total < 100_000) return "50k_100k";
  if (total < 200_000) return "100k_200k";
  if (total < 500_000) return "200k_500k";
  return "over_500k";
}

/** 조건 종류만 (항목 이름·사람 이름은 포함하지 않는다) */
export function conditionKind(rule: Rule): string {
  switch (rule.type) {
    case "exclude_category":
      return `exclude_${rule.value}`; // exclude_alcohol, exclude_food, ...
    case "only_round":
      return rule.value === 1 ? "first_round_only" : "second_round_only";
    case "exempt":
      return "exempt";
    case "exclude_item":
      return "exclude_item";
  }
}

type Round = 1 | 2;

/** 영수증 인식에 걸린 시간 구간(초). 정확한 값은 duration_ms로 따로 보낸다. */
export type DurationRange = "under_5s" | "5_10s" | "10_20s" | "over_20s";

export function durationRange(ms: number): DurationRange {
  if (ms < 5_000) return "under_5s";
  if (ms < 10_000) return "5_10s";
  if (ms < 20_000) return "10_20s";
  return "over_20s";
}

/** AI 호출 결과 정보. 재시도(모델 전환 포함) 횟수와 실제로 응답한 모델. 실패하면 모델은 없다. */
export interface AiProps {
  ai_retry_count?: number;
  ai_model?: string;
}

/** 서버 응답의 ai·retries 값을 안전한 속성으로 바꾼다. (알 수 없는 값은 보내지 않음) */
export function aiProps(ai: unknown, retries?: unknown): AiProps {
  const a = ai as { retries?: unknown; model?: unknown } | null | undefined;
  const count = typeof a?.retries === "number" ? a.retries : typeof retries === "number" ? retries : undefined;
  const model = typeof a?.model === "string" && /^gemini-[a-z0-9.-]{1,40}$/.test(a.model) ? a.model : undefined;
  return {
    ...(count !== undefined && Number.isFinite(count) ? { ai_retry_count: Math.max(0, Math.min(10, Math.round(count))) } : {}),
    ...(model ? { ai_model: model } : {}),
  };
}

interface EventMap {
  receipt_upload_started: { source: "camera" | "album"; receipt_round: Round };
  receipt_parse_succeeded: { receipt_round: Round; receipt_type: ReceiptType; item_count: number; merged_line_count: number; duration_ms: number; duration_range: DurationRange } & AiProps;
  receipt_parse_failed: { receipt_round: Round; reason: FailReason; duration_ms: number; duration_range: DurationRange } & AiProps;
  second_receipt_added: { method: "photo" | "manual" };
  participants_added: { added_count: number; participant_count: number };
  condition_applied: {
    method: "chip" | "menu_picker" | "natural_language";
    rule_count: number;
    condition_types: string[];
    is_sample: boolean;
  } & AiProps;
  /** 참석자 화면에서 "사람별 조건 / 메뉴별 먹은 사람" 보기를 바꿨을 때 */
  eating_mode_changed: { mode: "by_person" | "by_menu"; is_default: boolean; receipt_type: "cafe" | "general"; is_sample: boolean };
  natural_language_parse_failed: { reason: NaturalLanguageFailReason; is_sample: boolean } & AiProps;
  rules_preview_viewed: {
    understood_count: number;
    rejected_count: number;
    rejected_reasons: RulesRejectReason[];
    /** 반영된 조건이 모두 0원 항목의 "안 먹음"이라 금액이 안 바뀌는 경우 */
    zero_amount_only: boolean;
    is_sample: boolean;
  } & AiProps;
  rules_preview_edited: { rule_type: string; removed_count: number; remaining_count: number; is_sample: boolean };
  rules_input_retried: { trigger: "zero_rules" | "partial"; text_changed: boolean; is_sample: boolean };
  result_viewed: { participant_count: number; total_range: TotalRange; is_sample: boolean };
  rounding_changed: { unit: 1 | 10 | 100; is_sample: boolean };
  share_clicked: { method: "web_share" | "link_copy"; is_sample: boolean };
  share_completed: { method: "web_share" | "link_copy"; is_sample: boolean };
  share_link_opened: { participant_count: number; is_sample: boolean };
  share_page_cta_clicked: { is_sample: boolean };
  /** 샘플 정산의 결과 화면에서 "내 영수증으로 해 보기"를 눌렀을 때. sample_type은 시작한 샘플 종류 */
  sample_to_real_clicked: { sample_type: "restaurant" | "cafe" };
  breakdown_opened: { is_payer: boolean; has_condition: boolean; is_sample: boolean };
  result_trust_rated: ({ answer: "yes" } | { answer: "unsure"; reason: TrustReason }) & { is_sample: boolean };
  /** sample_type: 어떤 샘플로 시작했는지 (restaurant 고깃집 / cafe 카페) */
  sample_started: { sample_type: "restaurant" | "cafe" };
  manual_entry_selected: Record<string, never>;
  item_edited: { is_sample: boolean };
  image_saved: { is_sample: boolean };
  /**
   * 이미지가 실제로 저장·공유 창까지 갔을 때. 폰(터치)은 공유 창이 열려 사용자가 끝냈을 때(share), PC(마우스)는 내려받기를 시작했을 때(download).
   * 공유 창을 닫았거나 만들기·내려받기에 실패하면 보내지 않는다. 링크 공유의 share_completed와는 별개다.
   */
  image_save_completed: { save_route: "download" | "share"; is_sample: boolean };
  /** 항목 확인 화면에서 "다음"을 누를 때 한 번. 이름·금액은 보내지 않고 개수만 */
  items_confirmed: {
    is_sample: boolean;
    item_count: number;
    edited_count: number;
    deleted_count: number;
    added_count: number;
    has_receipt_diff: boolean;
  };
  /** 영수증 합계와 달라서 합계 차이 상자가 떴을 때(차수별, 화면당 한 번). 차이 금액은 보내지 않는다 */
  receipt_diff_shown: { receipt_round: Round; is_sample: boolean };
  receipt_diff_acked: { receipt_round: Round; is_sample: boolean };
}

/* ------------------------------------------------------------------ */
/* Amplitude 초기화·전송                                                */
/* ------------------------------------------------------------------ */

type Sdk = typeof AmplitudeSdk;

const API_KEY = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY;
const APP_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV ?? "development";
const ENABLED =
  Boolean(API_KEY) && (process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_AMPLITUDE_DEV === "true");

// 공유 링크 주소(/s/...)에는 정산 데이터가 담겨 있어서 Amplitude로 보내지 않는다.
const SHARE_URL = /\/s\/[A-Za-z0-9_-]{8,}/g;
const redactShareUrl = (v: unknown) => (typeof v === "string" ? v.replace(SHARE_URL, "/s/[id]") : v);

/* ------------------------------------------------------------------ */
/* UT 참여자·테스트 기기 표시 (사용자 속성)                               */
/* ------------------------------------------------------------------ */

const UT_KEY = "mok_ut_round";
const TESTER_KEY = "mok_is_tester";

/** 주소의 ?ut=2, ?tester=1(켜기)/?tester=0(끄기)를 읽는다. 알 수 없는 값은 무시한다. */
export function parseUserFlags(search: string): { utRound?: number; tester?: boolean } {
  const q = new URLSearchParams(search);
  const ut = q.get("ut");
  const tester = q.get("tester");
  return {
    ...(ut && /^[1-9]$/.test(ut) ? { utRound: Number(ut) } : {}),
    ...(tester === "1" ? { tester: true } : tester === "0" ? { tester: false } : {}),
  };
}

/** 저장된 UT 회차·테스트 기기 표시를 읽는다. */
export function readUserFlags(): { utRound?: number; tester?: boolean } {
  try {
    const ut = Number(localStorage.getItem(UT_KEY));
    return {
      ...(Number.isInteger(ut) && ut >= 1 && ut <= 9 ? { utRound: ut } : {}),
      ...(localStorage.getItem(TESTER_KEY) === "1" ? { tester: true } : {}),
    };
  } catch {
    return {}; // 저장소를 못 쓰는 환경
  }
}

/**
 * 링크의 ?ut=·?tester=를 기기에 저장하고 주소에서 지운다. initAnalytics 전에 한 번 부른다.
 * 저장된 값은 이후 앱을 열 때마다 사용자 속성(ut_round, is_tester)으로 다시 보낸다.
 */
export function captureUserFlags() {
  if (typeof window === "undefined") return;
  const found = parseUserFlags(window.location.search);
  try {
    if (found.utRound !== undefined) localStorage.setItem(UT_KEY, String(found.utRound));
    if (found.tester === true) localStorage.setItem(TESTER_KEY, "1");
    if (found.tester === false) localStorage.removeItem(TESTER_KEY);
  } catch {
    /* 저장소를 못 쓰면 이번 방문에서만 쓰지 못한다 */
  }
  if (found.utRound === undefined && found.tester === undefined) return;
  const url = new URL(window.location.href);
  url.searchParams.delete("ut");
  url.searchParams.delete("tester");
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

let ready: Promise<Sdk> | null = null;

/** 한 번만 초기화한다. (여러 번 불러도 안전. track()이 먼저 불려도 알아서 초기화) */
export function initAnalytics(): Promise<Sdk> | null {
  if (typeof window === "undefined" || !ENABLED || !API_KEY) return null;
  ready ??= import("@amplitude/analytics-browser").then((amplitude) => {
    amplitude.init(API_KEY, undefined, {
      // 페이지뷰·세션만 자동 수집한다. 폼·클릭 자동 수집은 끄고(이름·계좌 입력란이 있어서), 사용자 행동은 위에서 정의한 이벤트로만 기록한다.
      autocapture: {
        pageViews: { trackHistoryChanges: "pathOnly" }, // 화면 이동(경로 변경)마다 한 번
        sessions: true,
        attribution: false, // 유입 경로(referrer)에 공유 링크 주소가 들어갈 수 있어서 끈다
        pageUrlEnrichment: false, // 이전 페이지 주소를 이벤트에 붙이지 않는다
        formInteractions: false,
        fileDownloads: false,
        elementInteractions: false,
        frustrationInteractions: false,
        networkTracking: false,
        webVitals: false,
        performanceTracking: false,
      },
    });
    // UT 참여자(ut_round)·테스트 기기(is_tester)는 사용자 속성으로 붙여서 이후 모든 이벤트에 따라간다.
    const flags = readUserFlags();
    if (flags.utRound !== undefined || flags.tester) {
      const id = new amplitude.Identify();
      if (flags.utRound !== undefined) id.set("ut_round", flags.utRound);
      if (flags.tester) id.set("is_tester", true);
      amplitude.identify(id);
    }
    amplitude.add({
      name: "mok-privacy-and-env",
      type: "enrichment",
      setup: async () => undefined,
      execute: async (event) => {
        const props = (event.event_properties ??= {}) as Record<string, unknown>;
        for (const key of Object.keys(props)) props[key] = redactShareUrl(props[key]);
        // 공유 페이지의 제목에는 모임 이름이 들어 있어서 바꾼다.
        const pagePath = props["[Amplitude] Page Path"];
        if (typeof pagePath === "string" && pagePath.startsWith("/s/")) {
          props["[Amplitude] Page Path"] = "/s/[id]";
          if ("[Amplitude] Page Title" in props) props["[Amplitude] Page Title"] = "정산 공유 페이지";
        }
        props.app_env = APP_ENV; // production / preview / development 구분
        return event;
      },
    });
    return amplitude;
  });
  return ready;
}

/** 이벤트 전송. 이름과 속성은 EVENT / EventMap 에 정의된 것만 쓸 수 있다. */
export function track<E extends keyof EventMap>(name: E, props: EventMap[E]) {
  if (typeof window === "undefined") return;
  if (!ENABLED) {
    // 개발 환경: 보내지 않고 콘솔에서만 확인
    if (process.env.NODE_ENV !== "production") console.debug(`[analytics] ${name}`, props);
    return;
  }
  void initAnalytics()?.then((amplitude) => amplitude.track(name, props));
}
