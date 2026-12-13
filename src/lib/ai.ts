import { fixDrinkCategory } from "./drink-fix";
import "server-only";
import { ApiError, GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { stripCategoryTail } from "./item-name";
import { mergeOptionLines } from "./receipt-options";
import { AI_TOTAL_BUDGET_MS } from "./ai-limits";
import { resolveFirstPerson } from "./first-person";

/**
 * AI 역할은 두 가지뿐이다 (PRD 5.2).
 *  1) 영수증 이미지 → 항목 JSON
 *  2) 자연어 예외 조건 → 규칙 JSON
 * 금액 계산은 하지 않는다. API 키(GEMINI_API_KEY)는 서버에서만 사용한다.
 */

// 무료 등급에서 이미지 입력과 JSON 응답 모드를 쓸 수 있는 가벼운 모델. GEMINI_MODEL로 바꿀 수 있다.
// 영수증 인식과 말로 설명하기가 같은 모델을 쓴다.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";
// 기본 모델이 계속 과부하(5xx)일 때 차례로 한 번씩 써 보는 다른 무료 모델. 기본값은 지금 쓰지 않는 쪽 하나.
// GEMINI_FALLBACK_MODELS(쉼표로 구분)로 바꾸거나 늘릴 수 있다. 무료 등급에서 쓸 수 있는 모델만 넣는다.
const DEFAULT_FALLBACK = MODEL === "gemini-3.5-flash-lite" ? "gemini-3.1-flash-lite" : "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
  ...new Set(
    (process.env.GEMINI_FALLBACK_MODELS?.split(",").map((m) => m.trim()).filter(Boolean) ?? [DEFAULT_FALLBACK]).filter((m) => m !== MODEL),
  ),
];

/** 재시도·모델 전환을 모두 합친 전체 대기 시간 (maxDuration 30초 안, 화면 제한과 같은 기준) */
const TOTAL_BUDGET_MS = AI_TOTAL_BUDGET_MS;
const FIRST_ATTEMPT_CAP_MS = 12_000; // 첫 시도가 이보다 오래 걸리면 끊고 다른 모델로 넘어간다
const RETRY_DELAYS_MS = [1_000, 2_000]; // 같은 모델 재시도(최대 2번) 전 대기
const MIN_ATTEMPT_MS = 2_500; // 남은 시간이 이보다 적으면 새 시도를 하지 않는다
const FALLBACK_RESERVE_MS = 5_000; // 다른 모델 시도를 위해 기본 모델 시도가 쓰지 못하게 남겨 두는 시간

let client: GoogleGenAI | null = null;
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiError("GEMINI_API_KEY 환경변수가 설정되지 않았어요", "missing_key");
  client ??= new GoogleGenAI({ apiKey, httpOptions: { timeout: TOTAL_BUDGET_MS } });
  return client;
}

/** 사용자에게 보여줄 문구를 고르기 위한 오류 종류 */
export type AiErrorCode =
  | "missing_key" // API 키 없음·잘못됨·권한 오류 (서버 설정 문제)
  | "rate_limited" // 무료 사용량 초과 (429)
  | "unsupported" // 이미지 형식·내용을 API가 받지 못함
  | "unreadable" // 영수증 글자를 읽지 못함 (흐림 등)
  | "parse" // 응답이 정해진 JSON 형식이 아님
  | "refusal"
  | "overloaded" // 모델 과부하 (503). 한 번 재시도한 뒤에도 실패한 경우
  | "busy" // 그 밖의 서버 오류 (5xx)
  | "timeout"
  | "upstream"; // 그 밖의 API 오류

export class AiError extends Error {
  constructor(
    message: string,
    public readonly code: AiErrorCode,
    /** 실패하기까지 다시 시도한 횟수 (모델 전환 포함) */
    public readonly retries = 0,
  ) {
    super(message);
  }
}

/** 성공했을 때 함께 돌려주는 정보 (분석 이벤트용) */
export interface AiMeta {
  retries: number; // 성공하기까지 다시 시도한 횟수 (모델 전환 포함)
  model: string; // 실제로 응답한 모델
}

/** SDK 오류를 AiError로 바꾸고, 원인을 서버 로그에 남긴다. */
export function toAiError(error: unknown, where: string): AiError {
  if (error instanceof AiError) {
    console.error(`[${where}] ${error.code}: ${error.message}`);
    return error;
  }
  let code: AiErrorCode = "upstream";
  const status = error instanceof ApiError ? error.status : undefined;
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Error && (error.name === "AbortError" || /timed? ?out|deadline/i.test(message))) {
    code = "timeout";
  } else if (status === 429) code = "rate_limited";
  else if (status === 401 || status === 403 || /API key (not valid|expired)|API_KEY_INVALID/i.test(message)) {
    code = "missing_key";
  } else if (status === 400) {
    code = /image|mime|inline.?data|base64/i.test(message) ? "unsupported" : "upstream";
  } else if (status === 503) code = "overloaded";
  else if (status !== undefined && status >= 500) code = "busy";
  const detail = error instanceof ApiError ? `status=${status} ${message}` : error instanceof Error ? `${error.name}: ${message}` : message;
  console.error(`[${where}] ${code}: ${detail}`);
  return new AiError(detail, code);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isTimeout = (e: unknown) =>
  e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError" || /timed? ?out|deadline/i.test(e.message));
/** 잠깐 뒤 다시 하면 풀릴 수 있는 오류: 503(과부하)·504(시간 초과)·500/502 같은 서버 오류. 4xx(키·요청 문제)는 제외 */
const isOverload = (e: unknown) => e instanceof ApiError && typeof e.status === "number" && e.status >= 500;

/**
 * JSON 응답 모드로 호출하고 zod로 한 번 더 검증한다.
 * 5xx(503·504 등)면 1~2초 쉬고 같은 모델로 최대 2번 다시 시도하고, 그래도 안 되면 다른 무료 모델로 한 번 더 시도한다.
 * 429(사용량 한도)·시간 초과는 재시도 없이 바로 다른 모델로 넘어간다.
 * 전체 대기 시간은 TOTAL_BUDGET_MS 안이다. 모두 실패하면 overloaded 오류를 던진다.
 */
async function generateJson<T>(
  schema: z.ZodType<T>,
  config: { responseSchema: object; systemInstruction?: string },
  parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[],
): Promise<{ value: T; meta: AiMeta }> {
  const startedAt = Date.now();
  const remaining = () => TOTAL_BUDGET_MS - (Date.now() - startedAt);
  const call = (model: string, cap: number) =>
    getClient().models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        ...config,
        responseMimeType: "application/json",
        temperature: 0,
        abortSignal: AbortSignal.timeout(Math.max(1_000, Math.min(cap, remaining()))),
      },
    });

  // 시도 순서: 기본 모델 최대 3번(처음 + 재시도 2번), 그다음 다른 모델을 한 번씩
  const plan = [
    { model: MODEL, wait: 0 },
    ...RETRY_DELAYS_MS.map((wait) => ({ model: MODEL, wait })),
    ...FALLBACK_MODELS.map((model) => ({ model, wait: 0 })),
  ];
  const firstFallback = 1 + RETRY_DELAYS_MS.length;
  let response;
  let usedModel = MODEL;
  let retries = 0;
  let lastError: unknown;
  for (let i = 0; i < plan.length; i++) {
    const { model, wait } = plan[i];
    if (i > 0) {
      if (remaining() - wait < MIN_ATTEMPT_MS) break; // 남은 시간이 부족하면 더 시도하지 않는다
      await sleep(wait);
      retries++;
    }
    usedModel = model;
    try {
      // 마지막 시도가 아니면 다음 시도 시간을 남겨 두고, 마지막 시도는 남은 시간을 모두 쓴다.
      const cap = i === plan.length - 1 && i >= firstFallback ? remaining() : Math.min(FIRST_ATTEMPT_CAP_MS, remaining() - FALLBACK_RESERVE_MS);
      response = await call(model, cap);
      break;
    } catch (error) {
      lastError = error;
      const timedOut = isTimeout(error);
      // 429는 무료 사용량 한도라 같은 모델을 다시 해도 소용없지만, 한도는 모델마다 따로라 다른 모델은 될 수 있다.
      const quota = error instanceof ApiError && error.status === 429;
      // 503/504·429·시간 초과가 아니면(키·요청 문제 등) 다시 해도 소용없다.
      if (!timedOut && !quota && !isOverload(error)) throw error;
      console.warn(`[ai] ${model} ${timedOut ? "시간 초과" : (error as ApiError).status}, 다음 시도`);
      // 시간 초과·429는 같은 모델을 또 시도하지 않고 바로 다른 모델로 넘어간다.
      if ((timedOut || quota) && i < firstFallback) i = firstFallback - 1;
    }
  }
  if (!response) {
    const detail = lastError instanceof Error ? lastError.message : String(lastError);
    throw new AiError(`모든 시도 실패 (retries=${retries}, last=${usedModel}): ${detail}`, "overloaded", retries);
  }
  if (response.promptFeedback?.blockReason) {
    throw new AiError(`요청이 차단됐어요 (${response.promptFeedback.blockReason})`, "refusal", retries);
  }
  const finish = response.candidates?.[0]?.finishReason;
  const text = response.text;
  if (!text) throw new AiError(`빈 응답 (finishReason=${finish})`, finish === "SAFETY" ? "refusal" : "parse", retries);
  try {
    return { value: schema.parse(JSON.parse(text)), meta: { retries, model: usedModel } };
  } catch {
    throw new AiError(`JSON 파싱 실패 (finishReason=${finish})`, "parse", retries);
  }
}

/* ---------------- 1. 영수증 인식 ---------------- */

const ReceiptSchema = z.object({
  storeName: z.string(),
  receipt_type: z.enum(["restaurant", "cafe", "mart", "other"]).catch("other"),
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unitPrice: z.number(),
      totalPrice: z.number(),
      category: z.enum(["food", "alcohol", "drink", "other"]),
    }),
  ),
  total: z.number(),
});
export type ReceiptOutput = z.infer<typeof ReceiptSchema>;

const RECEIPT_PROMPT = `한국 음식점·술집 영수증 사진입니다. 영수증에 적힌 내용만 읽어서 JSON으로 돌려주세요.

- storeName: 상호명. 안 보이면 빈 문자열.
- receipt_type: 가게 종류. 식당·술집·고깃집·포차 등은 "restaurant", 카페·커피전문점·디저트·베이커리는 "cafe", 마트·편의점·슈퍼·생활용품점은 "mart", 어디에도 맞지 않거나 알 수 없으면 "other".
- items: 주문 항목을 영수증 순서대로. 금액은 원 단위 정수.
  - quantity, unitPrice, totalPrice는 영수증에 적힌 값. 단가가 없으면 totalPrice / quantity.
  - category: 소주·맥주·막걸리·와인·하이볼·사케 등 주류는 "alcohol", 마시는 것 중 술이 아닌 것은 모두 "drink"(콜라·사이다·제로콜라·탄산수·토닉워터·주스·에이드·커피·아메리카노·라떼·차·티·스무디·식혜·생수·물·우유 등. 음식과 같은 줄에 있어도 마시는 것이면 "food"로 하지 않는다), 씹어 먹는 음식은 "food", 음식·술·음료가 아닌 항목(생활용품, 봉투, 휴지 등)은 "other".
  - 과자·간식·빵은 "food".
  - 항목 이름에 분류나 카테고리를 붙이지 않는다. 영수증에 적힌 상품명만 name에 쓴다(예: "감자칩:기타"가 아니라 "감자칩").
  - 옵션 줄: 이름이 "(선택)", "[선택]", "[옵션]", "()", "+", "└", "ㄴ" 등으로 시작하거나 바로 위 메뉴에 딸린 줄은 영수증에 적힌 이름 그대로(접두 기호 포함) 위 메뉴 바로 아래에 별도 항목으로 두고, 금액을 위 메뉴에 더하지 않는다(앱이 합친다). 기호 없이 따로 나온 서비스 메뉴는 독립 항목이다.
  - 부가세·봉사료가 합계와 별도로 더해져 있으면 각각 항목으로 넣고 category는 "other".
  - 할인·쿠폰은 음수 totalPrice로, 서비스로 나온 메뉴는 0원으로 넣는다.
  - 소계·합계·받을금액·카드승인 정보·과세물품가액처럼 합계에 이미 포함된 줄은 넣지 않는다.
- total: 최종 결제(청구) 금액. 안 보이면 0.
- 읽을 수 없는 글자는 추측하지 말고 보이는 대로 적는다. 영수증이 아니거나 전혀 읽을 수 없으면 items를 빈 배열로.`;

const RECEIPT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    storeName: { type: Type.STRING },
    receipt_type: { type: Type.STRING, enum: ["restaurant", "cafe", "mart", "other"] },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unitPrice: { type: Type.NUMBER },
          totalPrice: { type: Type.NUMBER },
          category: { type: Type.STRING, enum: ["food", "alcohol", "drink", "other"] },
        },
        required: ["name", "quantity", "unitPrice", "totalPrice", "category"],
      },
    },
    total: { type: Type.NUMBER },
  },
  required: ["storeName", "receipt_type", "items", "total"],
};

export async function recognizeReceipt(
  base64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp",
): Promise<{ receipt: ReceiptOutput; meta: AiMeta; mergedLines: number }> {
  const { value: parsed, meta } = await generateJson(ReceiptSchema, { responseSchema: RECEIPT_RESPONSE_SCHEMA }, [
    { inlineData: { mimeType: mediaType, data: base64 } },
    { text: RECEIPT_PROMPT },
  ]);
  if (parsed.items.length === 0) throw new AiError("읽은 항목이 없어요", "unreadable", meta.retries);
  // 옵션 줄("(선택)…", "()…" 등)은 바로 위 메뉴에 붙이고 금액을 더한다(합치는 계산은 코드 한 곳에서만 한다).
  const items = mergeOptionLines(
    parsed.items.map((i) => ({
      ...i,
      name: stripCategoryTail(i.name), // "감자칩:기타"처럼 분류가 이름에 섞여 오면 꼬리를 뗀다
      quantity: Math.max(1, Math.round(i.quantity)),
      unitPrice: Math.round(i.unitPrice),
      totalPrice: Math.round(i.totalPrice),
    })),
  );
  return {
    mergedLines: parsed.items.length - items.length, // 옵션 줄이라 위 메뉴에 합친 줄 수(분석용, 개수만)
    receipt: {
      ...parsed,
      // 옵션 줄("(선택)…", "()…" 등)은 바로 위 메뉴에 붙이고 금액을 더한다(합치는 계산은 코드 한 곳에서만 한다).
      items: fixDrinkCategory(items), // AI가 콜라·사이다 같은 음료를 음식으로 분류했으면 음료로 고친다
      total: Math.round(parsed.total),
    },
    meta,
  };
}

/* ---------------- 2. 자연어 → 규칙 ---------------- */

const RulesSchema = z.object({
  rules: z.array(
    z.object({
      participantId: z.string(),
      type: z.enum(["exclude_category", "only_round", "exclude_item", "exempt"]),
      /** exclude_category: 카테고리 / only_round: "1"|"2" / exclude_item: 항목 id / exempt: "true" */
      value: z.string(),
    }),
  ),
  /** "A만 술 마셨어"처럼 술을 마신 사람을 꼽은 문장에서 그 사람들의 id. 나머지 전원의 "술 안 마심"은 앱이 붙인다. */
  onlyDrinkers: z.array(z.string()).default([]),
  /** "A만 음료 마셨어"·"A만 음식 먹었어"처럼 메뉴 이름이 아니라 종류(drink·food·alcohol)를 낸 사람을 꼽은 문장. 나머지 전원의 "그 종류 빼고"는 앱이 붙인다. */
  onlyCategory: z
    .array(z.object({ category: z.string().catch(""), personIds: z.array(z.string()).default([]) }))
    .default([]),
  /** "서정이만 콜라 마셨어"처럼 메뉴를 먹은 사람을 꼽은 문장. 나머지 전원의 "그 메뉴 안 먹음"은 앱이 붙인다. */
  onlyEaters: z
    .array(
      z.object({
        item: z.string().catch(""),
        itemIds: z.array(z.string()).default([]),
        eaterIds: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  /** 규칙으로 만들 수 없는 내용과 그 이유. 원문 문장은 담지 않고 이름·항목 이름 하나만 담는다. */
  rejected: z
    .array(
      z.object({
        reason: z.enum(["unsupported_amount", "unsupported_late", "unsupported_condition", "person_not_found", "item_not_found", "not_understood"]).catch("not_understood"),
        subject: z.string().catch(""),
      }),
    )
    // 형식이 어긋나도 조용히 버리지 않고 "이해하지 못함"으로 알린다.
    .catch([{ reason: "not_understood" as const, subject: "" }]),
});
export type RulesOutput = z.infer<typeof RulesSchema>;

const RULES_SYSTEM = `당신은 회식 정산 앱의 조건 해석기입니다. 사용자가 쓴 문장을 아래 규칙 목록으로 바꿉니다. 금액은 계산하지 않습니다.

규칙 type:
- exclude_category: 그 사람은 해당 카테고리 항목을 내지 않음. value는 "alcohol" | "food" | "drink" | "other".
- only_round: 그 사람은 해당 차수만 참석. value는 "1" 또는 "2".
- exclude_item: 그 사람은 특정 항목을 내지 않음. value는 항목 id.
- exempt: 그 사람은 아무것도 내지 않음(생일자 등). value는 "true".

해석 방법:
- 문장의 "나·내·저·제"는 말하는 사람, 곧 총무(참석자 목록의 첫 번째 사람)입니다. 총무 이름으로 바꿔 읽습니다. 총무도 다른 참석자와 똑같이 규칙의 대상이 되며, 목록에 없는 사람으로 보지 마세요.
- 참석자 이름은 목록의 이름과 맞추고 participantId에 id를 넣습니다. 이름 뒤에 붙은 조사·호칭(이, 가, 는, 은, 도, 랑, 이랑, 하고, 과, 와, 만)은 떼고 비교합니다. 예: "지훈이만" → 지훈, "서연이랑" → 서연, "민지는" → 민지, "준호하고" → 준호.
- 띄어쓰기가 없거나 줄여 쓴 말도 같은 뜻으로 읽습니다. "술마셨어"="술 마셨어", "술안마심"·"술 안마심"·"술x"·"술X"·"술 노노" = 술 안 마심, "술 안 먹었어"도 같은 뜻입니다.
- "A만 술 마셨어" / "A랑 B만 술 마셨어" / "A 빼고 다 술 안 마셨어"처럼 술을 마신 사람을 꼽는 문장은 rules에 술 규칙을 만들지 말고, 술을 마신 사람의 id를 모두 onlyDrinkers에 넣습니다. 나머지 참석자 전원의 "술 안 마심"은 앱이 알아서 붙입니다. "나·내"는 총무 id입니다. 같은 문장에 다른 내용(항목 안 먹음 등)이 있으면 그것은 rules에 따로 만듭니다.
- 술을 마신 사람을 꼽는 문장이 아니면 onlyDrinkers는 빈 배열입니다.
- "음료", "음료수", "마실 것"처럼 메뉴 이름이 아니라 종류를 가리키는 말은 항목 이름으로 찾지 말고 종류 규칙으로 만듭니다. 종류는 항목 목록의 category와 같습니다: 음료·음료수·마실 것 = "drink", 음식·안주·식사 = "food". (술은 위의 onlyDrinkers)
  - "A만 음료 마셨어" / "A랑 B만 음식 먹었어"처럼 그 종류를 낸 사람을 꼽는 문장은 onlyCategory에 {category: "drink"|"food", personIds: 낸 사람 id 전부}로 넣습니다. 나머지 전원의 "그 종류 빼고"는 앱이 붙입니다. 이때 onlyEaters에는 넣지 않습니다.
  - "A는 음료 안 마셨어" / "A는 음식 빼고" = A 한 명만 exclude_category drink(또는 food). "음료"가 영수증 항목 이름에 없어도 item_not_found로 하지 않습니다.
  - 종류가 아니라 실제 메뉴 이름(콜라·냉면·커피 등)이면 아래 onlyEaters·exclude_item으로 처리합니다. 디저트·사이드처럼 category에 없는 말은 종류가 아니므로 항목 이름으로 찾습니다.
- "A만 콜라 마셨어" / "A랑 B만 냉면 먹었어"처럼 술이 아닌 특정 메뉴를 먹은 사람을 꼽는 문장은 rules에 만들지 말고 onlyEaters에 {item: 문장에 나온 메뉴 이름, itemIds: 항목 목록에서 같은 메뉴로 볼 수 있는 항목 id 전부(차수만 다르면 여러 개), eaterIds: 먹은 사람 id 전부}로 넣습니다. 나머지 참석자의 "그 메뉴 안 먹음"은 앱이 붙입니다. 메뉴가 항목 목록에 없으면 itemIds는 빈 배열로 둡니다(앱이 안내합니다). 확실히 같은 메뉴일 때만 id를 고르세요. 한 문장에 메뉴가 여러 개면 메뉴마다 따로 넣습니다. 예: "수진은 아메리카노, 서정은 라떼 마셨어" → onlyEaters 두 개({item: 아메리카노, eaterIds: [수진]}, {item: 라떼, eaterIds: [서정]}).
- 문장의 모든 부분은 rules, onlyDrinkers, onlyEaters, rejected 중 어딘가에 반드시 들어가야 합니다. 어디에도 넣을 수 없는 부분은 not_understood로 rejected에 넣으세요. 일부만 처리하고 나머지를 말없이 빠뜨리지 마세요. 처리하기 전에 문장을 쉼표·접속("~고", "~하고", "~는데")로 나눠 부분마다 어디에 넣었는지 확인하세요.
- 한 사람에게 필요한 규칙이 여러 개여도 하나도 빠뜨리지 말고 모두 만듭니다.
- "A는 술 안 마셨어" = A 한 명만 exclude_category alcohol. 다른 사람에게는 만들지 않습니다.
- "A는 빼고 나눠줘", "A 빼고 계산해줘", "A는 안 내도 돼" = A 한 명만 exempt. ("술" 이야기가 없는 "빼고"는 술 규칙이 아니라 exempt입니다.)
- 메뉴 이름이나 괄호 안 옵션 이름의 일부만 맞아도 그 메뉴로 봅니다. 예: 항목 "하프앤하프R (사나운버섯피자·더블치즈베이컨)"은 "피자"·"하프앤하프"·"더블치즈"로 말해도 같은 항목입니다.
- 항목은 이름이 가장 비슷한 항목 하나를 골라 id를 씁니다. 같은 이름이 여러 개면(차수만 다르면) 모두 규칙으로 만듭니다.
- "2차는 A 빼고" / "A는 2차 빼고"처럼 어떤 차수에서 빠진다는 말은 A가 나머지 차수만 참석한 것입니다. 2차에서 빠지면 only_round "1", 1차에서 빠지면 only_round "2"입니다. 항목에 2차가 없어도 규칙은 만듭니다(적용 여부는 앱이 판단).
- 규칙으로 만들 수 없는 내용은 rejected에 한 항목씩 넣고 규칙은 만들지 않습니다. 원문 문장을 그대로 넣지 말고, 이름·항목 이름 하나만 subject에 씁니다.
  - unsupported_amount: 금액을 직접 정하거나 비율·퍼센트로 나누는 조건. subject는 빈 문자열.
  - unsupported_late: 늦게 오거나 일찍 가서 먹지 못했다는 식의 조건. subject는 빈 문자열.
  - unsupported_condition: 뜻은 알겠지만 위 규칙으로 표현할 수 없는 그 밖의 조건. subject는 빈 문자열.
  - person_not_found: 문장에 나온 이름이 참석자 목록의 누구와도 같다고 볼 수 없음. subject에 그 이름만(조사 제외).
  - item_not_found: 말한 항목이 항목 목록에 없음. subject에 항목 이름.
  - not_understood: 문장의 뜻을 알 수 없음(규칙과 상관없는 말 등). subject는 빈 문자열.
- 이름이 목록의 어떤 사람과 같다고 볼 수 있으면(조사·호칭만 다름) 못 찾았다고 하지 마세요.

예시 (참석자: 준호(총무), 민지, 지훈, 서연 / 항목: 삼겹살(food, id n0), 냉면(food, id n1), 소주(alcohol), 콜라(drink, id n2))
- "지훈이만 술 마셨어" → onlyDrinkers [지훈]
- "지훈이만 술마셨어" → onlyDrinkers [지훈]
- "지훈이랑 서연이만 술 마셨어" → onlyDrinkers [지훈, 서연]
- "지훈하고 서연만 술마심" → onlyDrinkers [지훈, 서연]
- "지훈 빼고 다 술 안 마셨어" → onlyDrinkers [지훈]
- "지훈 빼고 다 술안마심" → onlyDrinkers [지훈]
- "민지는 술 안 마셨어" → 민지 exclude_category alcohol
- "민지 술안마심" → 민지 exclude_category alcohol
- "민지 술x" → 민지 exclude_category alcohol
- "준호는 빼고 나눠줘" → 준호 exempt "true"
- "민지 빼고 나눠줘" → 민지 exempt "true"
- "준호는 냉면 안 먹었어" → 준호 exclude_item n1
- "서연이는 2차만 왔어" → 서연 only_round "2"
- "민지는 2차만 왔어" → 민지 only_round "2"
- "지훈이는 1차 끝나고 갔어" → 지훈 only_round "1"
- "지훈이는 1차만 있다 갔어" → 지훈 only_round "1"
- "민지는 2차만 왔고 술은 안 마셨어" → 민지 only_round "2" + 민지 exclude_category alcohol
- "민지 생일이라 빼고 나눠줘" → 민지 exempt "true"
- "민지는 삼겹살 안 먹고 나랑 서연만 술마심" → 규칙 민지 exclude_item n0 + onlyDrinkers [준호, 서연] (나=준호. 민지·지훈의 술 규칙은 앱이 붙임)
- "서연이랑 지훈이만 음료 마셨어" → onlyCategory [{category: "drink", personIds: [서연, 지훈]}]
- "민지는 음료 안 마셨어" → 민지 exclude_category drink
- "서연이만 음식 먹었어" → onlyCategory [{category: "food", personIds: [서연]}]
- "서연이만 콜라 마셨어" → onlyEaters [{item: "콜라", itemIds: [n2], eaterIds: [서연]}]
- "민지랑 지훈이만 냉면 먹었어" → onlyEaters [{item: "냉면", itemIds: [n1], eaterIds: [민지, 지훈]}]
- "나랑 지훈이만 술마시고 서연이만 라면 먹었어" → onlyDrinkers [준호, 지훈] + onlyEaters [{item: "라면", itemIds: [], eaterIds: [서연]}] (라면은 항목 목록에 없음)
- "나는 술 안 마셨어" → 준호 exclude_category alcohol
- "2차는 서연이 빼고" → 서연 only_round "1"
- "지훈이는 늦게 왔어" → 규칙 없음, rejected [{reason: "unsupported_late", subject: ""}]
- "서연이가 본인 몫의 50%를 내기로 했어" → 규칙 없음, rejected [{reason: "unsupported_amount", subject: ""}]
- "민지는 3만원만 낼게" → 규칙 없음, rejected [{reason: "unsupported_amount", subject: ""}]
- "철수는 술 안 마셨어" → 규칙 없음, rejected [{reason: "person_not_found", subject: "철수"}]`;

const RULES_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rules: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          participantId: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["exclude_category", "only_round", "exclude_item", "exempt"] },
          value: { type: Type.STRING },
        },
        required: ["participantId", "type", "value"],
      },
    },
    onlyDrinkers: { type: Type.ARRAY, items: { type: Type.STRING } },
    onlyCategory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, enum: ["drink", "food", "alcohol"] },
          personIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["category", "personIds"],
      },
    },
    onlyEaters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          item: { type: Type.STRING },
          itemIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          eaterIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["item", "itemIds", "eaterIds"],
      },
    },
    rejected: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          reason: { type: Type.STRING, enum: ["unsupported_amount", "unsupported_late", "unsupported_condition", "person_not_found", "item_not_found", "not_understood"] },
          subject: { type: Type.STRING },
        },
        required: ["reason", "subject"],
      },
    },
  },
  required: ["rules", "onlyDrinkers", "onlyCategory", "onlyEaters", "rejected"],
};

export async function parseRules(input: {
  text: string;
  participants: { id: string; name: string }[];
  items: { id: string; name: string; category: string; round: number }[];
}): Promise<{ rules: RulesOutput; meta: AiMeta }> {
  const organizer = input.participants[0];
  // 나·내·저는 총무 이름으로 바꿔서 보낸다 (프롬프트 규칙과 같은 해석을 코드로도 보장).
  const text = resolveFirstPerson(input.text, organizer?.name);
  const { value, meta } = await generateJson(RulesSchema, { responseSchema: RULES_RESPONSE_SCHEMA, systemInstruction: RULES_SYSTEM }, [
    {
      text: `참석자: ${JSON.stringify(input.participants)}
총무(나·내·저·제): ${organizer ? JSON.stringify(organizer) : "없음"}
항목: ${JSON.stringify(input.items)}

<사용자_입력>
${text}
</사용자_입력>`,
    },
  ]);
  return { rules: value, meta };
}
