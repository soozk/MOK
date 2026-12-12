"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReceiptUpload } from "@/components/ReceiptUpload";
import {
  Alert,
  BottomCTA,
  Button,
  ChevronDown,
  Chip,
  EditIcon,
  Label,
  PlusIcon,
  StepHeader,
  TextButton,
  XIcon,
  inputClass,
} from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { receiptToItems, useDraft } from "@/lib/draft-store";
import { deleteItem, restoreItem } from "@/lib/item-delete";
import { useToast } from "@/components/Toast";
import { itemsAreReady } from "@/lib/flow-guard";
import { clearReceiptPhoto, getReceiptPhoto, receiptViewFor, setReceiptPhoto } from "@/lib/receipt-photos";
import { classifyItem, itemsTotal, roundsOf } from "@/lib/calc";
import { CATEGORY_LABEL, eulReul, newId, num, won } from "@/lib/format";
import { EVENT, track } from "@/lib/analytics";
import { CONTROL_CLASS } from "@/lib/design";
import type { Category, Item, Round } from "@/lib/types";

/** 정산을 새로 시작하면(sessionId가 바뀌면) 화면 안의 임시 상태까지 새로 시작한다. */
export default function ItemsPage() {
  const [draft] = useDraft();
  return <ItemsScreen key={draft?.sessionId ?? "loading"} />;
}

function ItemsScreen() {
  const router = useRouter();
  const [draft, update] = useDraft();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [receiptOpenRound, setReceiptOpenRound] = useState<Round | null>(null); // 영수증을 펼쳐 둔 차수(탭을 옮기면 닫힌 상태로)
  const [tab, setTab] = useState<Round>(1);
  const [add2Open, setAdd2Open] = useState(false);
  const edited = useRef(new Set<string>());
  // items_confirmed 집계용(개수만 센다). baseline: 사용자가 추가한 게 아닌 항목(인식·샘플·2차 영수증), added: 직접 추가, editedBase: baseline 항목 중 고친 것
  const baselineIds = useRef(new Set<string>());
  const addedIds = useRef(new Set<string>());
  const editedBase = useRef(new Set<string>());
  const diffShown = useRef(new Set<number>());

  const upload2 = useReceiptUpload({
    round: 2,
    onRecognized: (receipt, photo) => {
      track(EVENT.secondReceiptAdded, { method: "photo" });
      setReceiptPhoto(2, photo); // 메모리에만 둔다(새로고침하면 사라짐)
      update((d) => ({
        ...d,
        items: [...d.items.map((i) => ({ ...i, round: i.round })), ...receiptToItems(receipt, 2)],
        receiptTotals: { ...d.receiptTotals, 2: receipt.total || null },
      }));
      setTab(2);
      setAdd2Open(false);
    },
    onManual: () => {
      track(EVENT.secondReceiptAdded, { method: "manual" });
      clearReceiptPhoto(2); // 이전에 올렸던 2차 사진이 남아 있으면 직접 입력한 2차에 잘못 보이지 않게
      addItem(2);
      setTab(2);
      setAdd2Open(false);
    },
  });

  useEffect(() => {
    for (const i of draft?.items ?? []) if (!addedIds.current.has(i.id)) baselineIds.current.add(i.id);
  }, [draft?.items]);

  // 합계 차이 상자가 뜨면 차수별로 한 번만 기록한다(차이 금액은 보내지 않는다)
  const diffRounds = draft
    ? roundsOf(draft.items).filter((r) => {
        const t = draft.receiptTotals[r];
        return t != null && t > 0 && t !== itemsTotal(draft.items.filter((i) => i.round === r));
      })
    : [];
  const diffKey = diffRounds.join(",");
  const isSample = draft?.isSample ?? false;
  useEffect(() => {
    for (const r of diffKey ? diffKey.split(",").map(Number) : []) {
      if (diffShown.current.has(r)) continue;
      diffShown.current.add(r);
      track(EVENT.receiptDiffShown, { receipt_round: r === 2 ? 2 : 1, is_sample: isSample });
    }
  }, [diffKey, isSample]);

  if (!draft) return <DraftSkeleton />;

  const rounds = roundsOf(draft.items);
  const hasRound2 = rounds.includes(2);
  const activeRound: Round = hasRound2 ? tab : 1;
  const showReceipt = receiptOpenRound === activeRound;
  const receiptView = receiptViewFor(activeRound, draft.isSample, getReceiptPhoto(activeRound));
  const invalid = draft.items.some((i) => !i.name.trim());

  // 합계는 "총 금액" 하나. 영수증에 적힌 합계(AI가 읽은 값)는 달라질 때만 경고로 보여준다.
  const roundSum = (r: Round) => itemsTotal(draft.items.filter((i) => i.round === r));
  const total = itemsTotal(draft.items);
  const mismatches = rounds.flatMap((r) => {
    const receiptTotal = draft.receiptTotals[r];
    const sum = roundSum(r);
    return receiptTotal != null && receiptTotal > 0 && receiptTotal !== sum
      ? [{ round: r, receiptTotal, sum, diff: Math.abs(receiptTotal - sum) }]
      : [];
  });

  function patchItem(id: string, patch: Partial<Item>) {
    if (!addedIds.current.has(id)) editedBase.current.add(id);
    if (!edited.current.has(id)) {
      edited.current.add(id);
      track(EVENT.itemEdited, { is_sample: draft!.isSample });
    }
    update((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  }

  function addItem(round: Round) {
    const id = newId();
    edited.current.add(id);
    addedIds.current.add(id);
    update((d) => ({
      ...d,
      items: [
        ...d.items,
        { id, name: "", quantity: 1, unitPrice: 0, totalPrice: 0, category: "food", round },
      ],
    }));
    setOpenId(id);
  }

  /**
   * 항목을 바로 지우고(그 항목을 쓰는 조건도 같이 정리) 잠깐 "되돌리기"를 보여 준다. 편집 폼의 삭제 버튼도 같다.
   * 되돌리면 원래 위치에 항목이 돌아오고 정리됐던 조건도 복구된다. 알림은 가장 최근 삭제 하나만 되돌릴 수 있다.
   */
  function removeItem(id: string) {
    const { undo } = deleteItem(draft!, id);
    if (!undo) return;
    update((d) => deleteItem(d, id).draft);
    setOpenId((cur) => (cur === id ? null : cur));
    const name = undo.item.name.trim();
    const shown = name.length > 10 ? `${name.slice(0, 10)}…` : name || "항목";
    toast(`${shown}${eulReul(shown)} 삭제했어요`, {
      label: "되돌리기",
      ariaLabel: `${name || "항목"} 삭제 되돌리기`,
      onClick: () => update((d) => restoreItem(d, undo)),
    });
  }

  return (
    <main>
      <StepHeader
        step={1}
        title={draft.items.length ? "항목이 맞는지 확인해 주세요" : "항목을 입력해 주세요"}
      />

      {draft.receiptType === "cafe" && (
        <p className="mb-5 text-[13px] leading-relaxed break-keep text-label">
          각자 주문한 영수증이라면 각자 시킨 금액만 보내면 돼요.
          <br />
          MOK은 술, 1차·2차처럼 조건이 있는 모임 정산에 맞춰져 있어요.
        </p>
      )}

      {/* 합계: 박스 없이 라벨 아래에 금액 */}
      <div className="mb-6">
        <p className="text-[14px] text-label">총 금액</p>
        <p className="amount mt-1 text-[length:var(--text-total)]">{won(total)}</p>
        {hasRound2 && (
          <p className="tnum mt-1 flex gap-3 text-[13px] text-label">
            <span>1차 {won(roundSum(1))}</span>
            <span>2차 {won(roundSum(2))}</span>
          </p>
        )}
      </div>

      {/* 영수증 합계와 총 금액이 다르면 총 금액 바로 아래에 안내 박스 하나만 둔다(같은 말을 두 번 하지 않는다). 일부러 항목을 지워도 생기는 상황이라 막는 오류는 아니지만(role="status"), 놓치면 금액이 틀어지므로 색은 빨강. */}
      {mismatches.map((m) => {
        const label = `${hasRound2 ? `${m.round}차 ` : ""}영수증 합계와 ${won(m.diff)} 달라요`;
        // "확인했어요"를 누른 차이 금액과 같으면 첫 줄만 남기고, 항목을 고쳐 차이가 바뀌면 다시 펼친다(차이가 0이면 mismatches에서 빠져 사라진다).
        const acked = draft.receiptDiffAck?.[m.round] === m.diff;
        return (
          <div key={m.round} className="mb-5">
            <Alert role="status">
              <p className="tnum font-bold">{label}</p>
              {!acked && (
                <>
                  <p className="tnum mt-1">
                    영수증 합계 {won(m.receiptTotal)} · 지금 {hasRound2 ? `${m.round}차 ` : ""}총 금액 {won(m.sum)}
                  </p>
                  <p className="mt-1">빠지거나 잘못 읽힌 항목이 있는지 확인해 주세요</p>
                  <Button
                    size="action"
                    variant="outlineError"
                    className="mt-3"
                    onClick={() => {
                      track(EVENT.receiptDiffAcked, { receipt_round: m.round, is_sample: draft.isSample });
                      update((d) => ({ ...d, receiptDiffAck: { ...d.receiptDiffAck, [m.round]: m.diff } }));
                    }}
                  >
                    확인했어요
                  </Button>
                </>
              )}
            </Alert>
          </div>
        );
      })}

      {/* 1차/2차 탭: 영수증이 길어도 스크롤 없이 바로 찾을 수 있게 위쪽에 둔다 */}
      <div className="mb-5">
        <div role="tablist" aria-label="차수" className="flex gap-2">
          <TabButton selected={activeRound === 1} onClick={() => setTab(1)}>
            1차
          </TabButton>
          {hasRound2 ? (
            <TabButton selected={activeRound === 2} onClick={() => setTab(2)}>
              2차
            </TabButton>
          ) : (
            <TabButton selected={false} onClick={() => setAdd2Open((v) => !v)} aria-expanded={add2Open} plus>
              <PlusIcon /> 2차 추가
            </TabButton>
          )}
        </div>
        {!hasRound2 && add2Open && (
          <div className="mt-3 rounded-surface border border-dashed border-line p-4">
            <p className="text-[13px] text-label">2차 영수증을 추가하면 1차/2차를 나눠 계산해요</p>
            <div className="mt-3 flex gap-2">
              <Button variant="outline" size="action" className="flex-1" onClick={upload2.open} disabled={upload2.busy}>
                2차 영수증 사진
              </Button>
              <Button
                variant="ghost"
                size="action"
                className="flex-1"
                onClick={() => {
                  track(EVENT.secondReceiptAdded, { method: "manual" });
                  addItem(2);
                  setTab(2);
                  setAdd2Open(false);
                }}
              >
                직접 입력
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 영수증 보기: 지금 보고 있는 차수의 영수증 기준. 샘플인 1차는 샘플 영수증, 사진을 올린 차수는 그 사진, 보여 줄 것이 없으면 숨긴다 */}
      {receiptView && (
        <div className="mb-6">
          <TextButton
            tone="primary"
            align="start"
            className="-ml-2"
            onClick={() => setReceiptOpenRound(showReceipt ? null : activeRound)}
            aria-expanded={showReceipt}
          >
            {receiptView.kind === "sample" ? "샘플 영수증 보기" : "영수증 사진 보기"} <ChevronDown open={showReceipt} />
          </TextButton>
          {showReceipt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={receiptView.kind === "sample" ? "/sample-receipt.svg" : receiptView.src}
              alt={receiptView.kind === "sample" ? "샘플 영수증: 한남동 고깃집, 합계 159,000원" : `${hasRound2 ? `${activeRound}차 ` : ""}영수증 사진`}
              className="mt-2 w-full rounded-control border border-line"
            />
          )}
        </div>
      )}

      {[activeRound].map((round) => {
          const items = draft.items.filter((i) => i.round === round);
          return (
            <section key={round} className="mb-8" aria-label={hasRound2 ? `${round}차` : "항목"}>
              <p className="mb-1.5 flex items-center gap-1.5 text-[13px] text-label">
                {items.length > 0 ? (
                  <>
                    <EditIcon /> 항목을 누르면 고칠 수 있어요
                  </>
                ) : (
                  "영수증에 있는 메뉴와 금액을 넣어 주세요"
                )}
              </p>
              <ul className="divide-y divide-line border-y border-line">
                {items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    open={openId === item.id}
                    canRound2={hasRound2}
                    onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                    onChange={(p) => patchItem(item.id, p)}
                    onRemove={() => removeItem(item.id)}
                  />
                ))}
              </ul>
              <TextButton tone="primary" align="start" className="mt-1 -ml-2 min-h-12" onClick={() => addItem(round)}>
                <PlusIcon /> 항목 추가
              </TextButton>

            </section>
          );
        })}

      <BottomCTA>
        {invalid && (
          <div className="mb-3">
            <Alert>
              <p className="font-bold">이름이 빈 항목이 있어요</p>
            </Alert>
          </div>
        )}
        {!invalid && draft.items.length > 0 && total <= 0 && (
          <div className="mb-3">
            <Alert>
              <p className="font-bold">총 금액이 0원이에요</p>
              <p className="mt-1">항목 금액을 넣어 주세요</p>
            </Alert>
          </div>
        )}
        <Button
          disabled={!itemsAreReady(draft)}
          onClick={() => {
            // 이름·금액 없이 개수만. 삭제 후 되돌린 항목은 삭제로 세지 않고, 추가했다가 지운 항목은 추가로 세지 않는다.
            const now = new Set(draft.items.map((i) => i.id));
            track(EVENT.itemsConfirmed, {
              is_sample: draft.isSample,
              item_count: draft.items.length,
              edited_count: [...editedBase.current].filter((id) => now.has(id)).length,
              deleted_count: [...baselineIds.current].filter((id) => !now.has(id)).length,
              added_count: [...addedIds.current].filter((id) => now.has(id)).length,
              has_receipt_diff: mismatches.length > 0,
            });
            router.push("/new/people");
          }}
        >
          다음
        </Button>
      </BottomCTA>
      {upload2.element}
    </main>
  );
}

function ItemRow({
  item,
  open,
  canRound2,
  onToggle,
  onChange,
  onRemove,
}: {
  item: Item;
  open: boolean;
  canRound2: boolean;
  onToggle: () => void;
  onChange: (p: Partial<Item>) => void;
  onRemove: () => void;
}) {
  const kind = classifyItem(item);
  // 0원 항목은 누가 나눠도 0원이라 "전체가 나눔"이 오해를 주므로 다른 항목처럼 종류를 보여 주고 서비스로 표시한다. 음수(할인)만 "전체가 나눔".
  const tag =
    kind === "fee"
      ? "균등 분배"
      : kind === "discount"
        ? item.totalPrice === 0
          ? `${CATEGORY_LABEL[item.category]} · 서비스`
          : "전체가 나눔"
        : CATEGORY_LABEL[item.category];

  const setQty = (quantity: number) =>
    onChange({ quantity, totalPrice: item.unitPrice ? item.unitPrice * quantity : item.totalPrice });
  const setUnit = (unitPrice: number) =>
    onChange({ unitPrice, totalPrice: unitPrice * (item.quantity || 1) });

  return (
    <li>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <p className={`truncate text-[16px] ${item.name ? "text-ink" : "text-hint"}`}>
              {item.name || "이름 없는 항목"}
            </p>
            <p className="tnum mt-0.5 text-[13px] text-label">
              {/* 옵션 금액을 더해 단가가 원 단위로 안 떨어지면 "단가 × 수량"이 합계와 어긋나 보이므로 숨긴다(계산은 합계만 쓴다) */}
              {item.quantity > 1 && item.unitPrice * item.quantity === item.totalPrice && `${won(item.unitPrice)} × ${item.quantity} · `}
              {tag}
            </p>
          </div>
          <span className="amount text-[16px]">{won(item.totalPrice)}</span>
          <EditIcon className={`shrink-0 ${open ? "text-brand" : "text-hint"}`} />
        </button>
        {/* 확인창 없이 바로 지우고, 삭제 직후 "되돌리기"를 보여 준다. 펜과 간격을 두고 터치 영역은 44px. */}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${item.name.trim() || "이름 없는 항목"} 삭제`}
          className={`${CONTROL_CLASS.icon} ml-1 text-label active:bg-line-soft`}
        >
          <XIcon />
        </button>
      </div>

      {open && (
        <div className="flex flex-col gap-3 pb-4">
          <div>
            <Label htmlFor={`name-${item.id}`}>메뉴명</Label>
            <input
              id={`name-${item.id}`}
              className={inputClass}
              value={item.name}
              autoFocus={!item.name}
              placeholder="예: 삼겹살"
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <div>
              <Label htmlFor={`qty-${item.id}`}>수량</Label>
              <NumberInput id={`qty-${item.id}`} value={item.quantity} onChange={(v) => setQty(Math.max(1, v))} />
            </div>
            <div>
              <Label htmlFor={`unit-${item.id}`}>단가</Label>
              <NumberInput id={`unit-${item.id}`} value={item.unitPrice} onChange={setUnit} allowNegative />
            </div>
          </div>
          <div>
            <Label htmlFor={`total-${item.id}`}>총 금액 (할인은 - 로)</Label>
            <NumberInput
              id={`total-${item.id}`}
              value={item.totalPrice}
              allowNegative
              onChange={(totalPrice) => onChange({ totalPrice })}
            />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-label">종류</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                <Chip key={c} selected={item.category === c} onClick={() => onChange({ category: c })}>
                  {CATEGORY_LABEL[c]}
                </Chip>
              ))}
            </div>
          </div>
          {canRound2 && (
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-label">차수</p>
              <div className="flex gap-2">
                {([1, 2] as Round[]).map((r) => (
                  <Chip key={r} selected={item.round === r} onClick={() => onChange({ round: r })}>
                    {r}차
                  </Chip>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <Button variant="ghost" size="action" className="flex-1 text-label" onClick={onRemove}>
              삭제
            </Button>
            <Button variant="outline" size="action" className="flex-1" onClick={onToggle}>
              완료
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function NumberInput({
  id,
  value,
  onChange,
  allowNegative,
}: {
  id: string;
  value: number;
  onChange: (v: number) => void;
  allowNegative?: boolean;
}) {
  const [text, setText] = useState(value ? num(value) : value === 0 ? "" : String(value));
  const [focused, setFocused] = useState(false);
  const display = focused ? text : value ? num(value) : "";
  return (
    <input
      id={id}
      inputMode={allowNegative ? "text" : "numeric"}
      className={`${inputClass} tnum`}
      placeholder="0"
      value={display}
      onFocus={() => {
        setFocused(true);
        setText(value ? num(value) : "");
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const neg = allowNegative && raw.trim().startsWith("-");
        const digits = parseInt(raw.replace(/[^\d]/g, ""), 10);
        onChange(Number.isFinite(digits) ? (neg ? -digits : digits) : 0);
      }}
    />
  );
}

function TabButton({
  selected,
  onClick,
  children,
  plus,
  ...rest
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  plus?: boolean;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      {...rest}
      className={`${CONTROL_CLASS.chip} border px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${
        selected
          ? "border-brand-line bg-brand-soft text-brand"
          : plus
            ? "border-dashed border-line bg-paper text-brand active:bg-line-soft"
            : "border-line bg-paper text-ink active:bg-line-soft"
      }`}
    >
      {children}
    </button>
  );
}
