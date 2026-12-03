import "server-only";
import { ApiError, GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";

/**
 * AI 역할은 두 가지뿐이다 (PRD 5.2).
 *  1) 영수증 이미지 → 항목 JSON
 *  2) 자연어 예외 조건 → 규칙 JSON
 * 금액 계산은 하지 않는다. API 키(GEMINI_API_KEY)는 서버에서만 사용한다.
 */

// 무료 등급에서 이미지 입력과 JSON 응답 모드를 쓸 수 있는 가벼운 모델. GEMINI_MODEL로 바꿀 수 있다.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";
const TIMEOUT_MS = 25_000;
const TOTAL_BUDGET_MS = 27_000; // 재시도 포함 전체 제한 (maxDuration 30초보다 짧게)
const RETRY_CUTOFF_MS = 12_000; // 첫 시도가 이보다 오래 걸렸으면 재시도하지 않는다

let client: GoogleGenAI | null = null;
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiError("GEMINI_API_KEY 환경변수가 설정되지 않았어요", "missing_key");
  client ??= new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT_MS } });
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
  ) {
    super(message);
  }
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

/** JSON 응답 모드로 호출하고 zod로 한 번 더 검증한다. */
async function generateJson<T>(
  schema: z.ZodType<T>,
  config: { responseSchema: object; systemInstruction?: string },
  parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[],
): Promise<T> {
  const startedAt = Date.now();
  const call = () =>
    getClient().models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts }],
      config: {
        ...config,
        responseMimeType: "application/json",
        temperature: 0,
        // 재시도까지 합쳐서 라우트의 maxDuration(30초) 안에 끝나게 한다.
        abortSignal: AbortSignal.timeout(Math.max(1_000, TOTAL_BUDGET_MS - (Date.now() - startedAt))),
      },
    });
  let response;
  try {
    response = await call();
  } catch (error) {
    // 503(과부하)은 잠깐 뒤 한 번만 다시 시도한다. 시간이 충분히 남았을 때만.
    if (!(error instanceof ApiError && error.status === 503) || Date.now() - startedAt > RETRY_CUTOFF_MS) throw error;
    console.warn("[ai] 503 과부하, 1회 재시도");
    await new Promise((r) => setTimeout(r, 1_000));
    response = await call();
  }
  if (response.promptFeedback?.blockReason) {
    throw new AiError(`요청이 차단됐어요 (${response.promptFeedback.blockReason})`, "refusal");
  }
  const finish = response.candidates?.[0]?.finishReason;
  const text = response.text;
  if (!text) throw new AiError(`빈 응답 (finishReason=${finish})`, finish === "SAFETY" ? "refusal" : "parse");
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    throw new AiError(`JSON 파싱 실패 (finishReason=${finish})`, "parse");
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
  - category: 소주·맥주·막걸리·와인·하이볼·사케 등 주류는 "alcohol", 콜라·사이다·주스·커피 등 무알코올 음료는 "drink", 음식은 "food", 음식·술·음료가 아닌 항목(생활용품, 봉투, 휴지 등)은 "other".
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
): Promise<ReceiptOutput> {
  const parsed = await generateJson(ReceiptSchema, { responseSchema: RECEIPT_RESPONSE_SCHEMA }, [
    { inlineData: { mimeType: mediaType, data: base64 } },
    { text: RECEIPT_PROMPT },
  ]);
  if (parsed.items.length === 0) throw new AiError("읽은 항목이 없어요", "unreadable");
  return {
    ...parsed,
    items: parsed.items.map((i) => ({
      ...i,
      quantity: Math.max(1, Math.round(i.quantity)),
      unitPrice: Math.round(i.unitPrice),
      totalPrice: Math.round(i.totalPrice),
    })),
    total: Math.round(parsed.total),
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
  notUnderstood: z.array(z.string()),
});
export type RulesOutput = z.infer<typeof RulesSchema>;

const RULES_SYSTEM = `당신은 회식 정산 앱의 조건 해석기입니다. 사용자가 쓴 문장을 아래 규칙 목록으로 바꿉니다. 금액은 계산하지 않습니다.

규칙 type:
- exclude_category: 그 사람은 해당 카테고리 항목을 내지 않음. value는 "alcohol" | "food" | "drink" | "other".
- only_round: 그 사람은 해당 차수만 참석. value는 "1" 또는 "2".
- exclude_item: 그 사람은 특정 항목을 내지 않음. value는 항목 id.
- exempt: 그 사람은 아무것도 내지 않음(생일자 등). value는 "true".

해석 방법:
- 참석자 이름은 목록의 이름과 맞추고 participantId에 id를 넣습니다. 이름 뒤에 붙은 조사·호칭(이, 가, 는, 은, 도, 랑, 이랑, 하고, 과, 와, 만)은 떼고 비교합니다. 예: "지훈이만" → 지훈, "서연이랑" → 서연, "민지는" → 민지, "준호하고" → 준호.
- 띄어쓰기가 없거나 줄여 쓴 말도 같은 뜻으로 읽습니다. "술마셨어"="술 마셨어", "술안마심"·"술 안마심"·"술x"·"술X"·"술 노노" = 술 안 마심, "술 안 먹었어"도 같은 뜻입니다.
- 핵심 규칙: "A만 술 마셨어" = A를 뺀 나머지 참석자 모두 술 안 마심. 언급되지 않은 모든 참석자에게 exclude_category alcohol 규칙을 만듭니다. A가 여럿이면("A랑 B만") A, B 모두를 뺀 나머지 전원입니다. 참석자 목록에 있는 사람이면 총무도 나머지에 포함합니다.
- "A 빼고 다 술 안 마셨어" / "A 빼고 다 술 안 마심"도 같은 뜻입니다. A를 뺀 나머지 전원에게 exclude_category alcohol을 만듭니다. (A에게는 규칙 없음)
- "A는 술 안 마셨어" = A 한 명만 exclude_category alcohol. 다른 사람에게는 만들지 않습니다.
- "A는 빼고 나눠줘", "A 빼고 계산해줘", "A는 안 내도 돼" = A 한 명만 exempt. ("술" 이야기가 없는 "빼고"는 술 규칙이 아니라 exempt입니다.)
- 항목은 이름이 가장 비슷한 항목 하나를 골라 id를 씁니다. 같은 이름이 여러 개면(차수만 다르면) 모두 규칙으로 만듭니다.
- 목록에 없는 사람, 해당 항목이 없는 경우, 위 규칙으로 표현할 수 없는 내용(늦게 옴, 금액 직접 지정, 비율 등)은 규칙을 만들지 말고 notUnderstood에 원문 구절을 넣습니다. 이름이 목록의 어떤 사람과 같다고 볼 수 있으면(조사·호칭만 다름) 못 찾았다고 하지 마세요.

예시 (참석자: 준호, 민지, 지훈, 서연 / 항목: 삼겹살(food), 냉면(food, id n1), 소주(alcohol))
- "지훈이만 술 마셨어" → 준호·민지·서연에게 exclude_category alcohol
- "지훈이만 술마셨어" → 준호·민지·서연에게 exclude_category alcohol
- "지훈이랑 서연이만 술 마셨어" → 준호·민지에게 exclude_category alcohol
- "지훈하고 서연이만 술마심" → 준호·민지에게 exclude_category alcohol
- "지훈 빼고 다 술 안 마셨어" → 준호·민지·서연에게 exclude_category alcohol
- "지훈 빼고 다 술안마심" → 준호·민지·서연에게 exclude_category alcohol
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
- "지훈이는 늦게 왔어" → 규칙 없음, notUnderstood ["지훈이는 늦게 왔어"]`;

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
    notUnderstood: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["rules", "notUnderstood"],
};

export async function parseRules(input: {
  text: string;
  participants: { id: string; name: string }[];
  items: { id: string; name: string; category: string; round: number }[];
}): Promise<RulesOutput> {
  return generateJson(RulesSchema, { responseSchema: RULES_RESPONSE_SCHEMA, systemInstruction: RULES_SYSTEM }, [
    {
      text: `참석자: ${JSON.stringify(input.participants)}
항목: ${JSON.stringify(input.items)}

<사용자_입력>
${input.text}
</사용자_입력>`,
    },
  ]);
}
