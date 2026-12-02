export type Category = "food" | "alcohol" | "drink" | "other";
export type Round = 1 | 2;

/** AI가 영수증에서 읽어 오는 형태 (PRD 5.1) */
export interface RecognizedReceipt {
  storeName: string;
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
export type RoundingMode = "floor" | "ceil";

export interface RoundingOption {
  unit: RoundingUnit;
  /** unit이 1이면 무시된다. */
  mode: RoundingMode;
}

export interface Account {
  bank: string;
  number: string;
  holder: string;
}

/** 작성 중 상태 (클라이언트 보관) */
export interface Draft {
  title: string;
  storeName: string;
  /** 영수증에 찍힌 합계. 직접 입력이면 null */
  receiptTotals: Partial<Record<Round, number | null>>;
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

/** 공유 링크로 저장되는 데이터 (영수증 이미지는 저장하지 않음) */
export interface Settlement {
  id: string;
  title: string;
  storeName: string;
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
