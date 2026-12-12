export type Category = "food" | "alcohol" | "drink" | "other";
export type Round = 1 | 2;
/** 영수증 가게 종류 (AI가 판단). cafe일 때만 안내를 보여준다. */
export type ReceiptType = "restaurant" | "cafe" | "mart" | "other";
export const RECEIPT_TYPES: readonly ReceiptType[] = ["restaurant", "cafe", "mart", "other"];

/** AI가 영수증에서 읽어 오는 형태 (PRD 5.1) */
export interface RecognizedReceipt {
  storeName: string;
  receipt_type: ReceiptType;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    category: Category;
  }[];
  total: number;
}

export interface Item {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: Category;
  round: Round;
}

export interface Participant {
  id: string;
  name: string;
}

export type RuleType = "exclude_category" | "only_round" | "exclude_item" | "exempt";

export type Rule =
  | { participantId: string; type: "exclude_category"; value: Category }
  | { participantId: string; type: "only_round"; value: Round }
  | { participantId: string; type: "exclude_item"; value: string }
  | { participantId: string; type: "exempt"; value: true };

export type RoundingUnit = 1 | 10 | 100;
/** 참석자 금액은 항상 올림. 차액은 총무 몫에서 조정한다. */
export interface RoundingOption {
  unit: RoundingUnit;
}

export interface Account {
  bank: string;
  number: string;
  holder: string;
}

/** 작성 중 상태 (클라이언트 보관) */
export interface Draft {
  /** 정산을 새로 시작할 때마다 바뀌는 값. 화면이 이 값으로 다시 마운트되어 화면 안의 임시 상태(입력·요약·답변)도 함께 초기화된다. */
  sessionId: string;
  title: string;
  storeName: string;
  /** 첫 영수증의 가게 종류. 직접 입력·샘플이면 없음 */
  receiptType?: ReceiptType;
  /** 영수증에 찍힌 합계. 직접 입력이면 null */
  receiptTotals: Partial<Record<Round, number | null>>;
  /** 합계 차이 안내에서 "확인했어요"를 누른 차수별 차이 금액. 같은 금액이면 안내가 한 줄로 접히고, 차이가 바뀌면 다시 펼쳐진다 */
  receiptDiffAck?: Partial<Record<Round, number>>;
  items: Item[];
  participants: Participant[];
  rules: Rule[];
  rounding: RoundingOption;
  account: Account;
  isSample: boolean;
}

/** 항목 분배 방식 */
export type ItemKind = "item" | "fee" | "discount";

export interface BreakdownLine {
  itemId: string;
  name: string;
  kind: ItemKind;
  round: Round;
  totalPrice: number;
  sharedBy: number;
  /** 반올림 전 몫 (소수 가능) */
  share: number;
}

export interface PersonResult {
  participantId: string;
  name: string;
  isOrganizer: boolean;
  amount: number;
  /** 반올림 전 합계 */
  rawAmount: number;
  lines: BreakdownLine[];
  /** 총무에게만: 단수 차액 조정액 (amount - 반올림한 몫) */
  adjustment: number;
}

export type CalcWarning =
  | { type: "item_without_payers"; itemId: string; name: string }
  | { type: "round_without_attendees"; round: Round };

export interface CalcResult {
  people: PersonResult[];
  total: number;
  sum: number;
  balanced: boolean;
  warnings: CalcWarning[];
}

/** 공유 링크(URL)에 담겨 전달되는 데이터. 금액은 열 때 항목·규칙으로 다시 계산한다. */
export interface Settlement {
  title: string;
  createdAt: string;
  expiresAt: string;
  items: Item[];
  participants: Participant[];
  rules: Rule[];
  rounding: RoundingOption;
  result: CalcResult;
  account: Account | null;
  isSample: boolean;
}
