"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReceiptUpload } from "@/components/ReceiptUpload";
import {
  Alert,
  BottomCTA,
  Button,
  ChevronDown,
  Chip,
  Label,
  PlusIcon,
  StepHeader,
  inputClass,
} from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { receiptToItems, useDraft } from "@/lib/draft-store";
import { classifyItem, itemsTotal, roundsOf } from "@/lib/calc";
import { CATEGORY_LABEL, newId, num, won } from "@/lib/format";
import { track } from "@/lib/analytics";
import type { Category, Item, Round } from "@/lib/types";

export default function ItemsPage() {
  const router = useRouter();
  const [draft, update] = useDraft();
  const [openId, setOpenId] = useState<string | null>(null);
  const [showSample, setShowSample] = useState(false);
  const edited = useRef(new Set<string>());

  const upload2 = useReceiptUpload({
    onRecognized: (receipt) => {
      update((d) => ({
        ...d,
        items: [...d.items.map((i) => ({ ...i, round: i.round })), ...receiptToItems(receipt, 2)],
        receiptTotals: { ...d.receiptTotals, 2: receipt.total || null },
      }));
    },
    onManual: () => addItem(2),
  });

  if (!draft) return <DraftSkeleton />;

  const rounds = roundsOf(draft.items);
  const hasRound2 = rounds.includes(2);
  const invalid = draft.items.some((i) => !i.name.trim());

  function patchItem(id: string, patch: Partial<Item>) {
    if (!edited.current.has(id)) {
      edited.current.add(id);
      track("item_edited", { sample: draft!.isSample });
    }
    update((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  }

  function addItem(round: Round) {
    const id = newId();
    edited.current.add(id);
    update((d) => ({
      ...d,
      items: [
        ...d.items,
        { id, name: "", quantity: 1, unitPrice: 0, totalPrice: 0, category: "food", round },
      ],
    }));
    setOpenId(id);
  }

  function removeItem(id: string) {
    update((d) => ({
      ...d,
      items: d.items.filter((i) => i.id !== id),
      rules: d.rules.filter((r) => !(r.type === "exclude_item" && r.value === id)),
    }));
    setOpenId(null);
  }

  return (
    <main>
      <StepHeader
        step={1}
        title={draft.items.length ? "항목이 맞는지 확인해 주세요" : "항목을 입력해 주세요"}
        description={
          draft.items.length
            ? "틀린 항목은 눌러서 바로 고칠 수 있어요"
            : "영수증에 있는 메뉴와 금액을 넣어 주세요"
        }
      />

      <div className="mb-6">
        <Label htmlFor="title">모임 이름</Label>
        <input
          id="title"
          className={inputClass}
          placeholder="예: 동아리 회식"
          maxLength={20}
          value={draft.title}
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
        />
      </div>

      {draft.isSample && (
        <div className="mb-6">
          <button
            type="button"
            onClick={() => setShowSample((v) => !v)}
            className="flex min-h-11 items-center gap-1 text-[14px] font-medium text-brand"
            aria-expanded={showSample}
          >
            샘플 영수증 보기 <ChevronDown open={showSample} />
          </button>
          {showSample && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/sample-receipt.svg"
              alt="샘플 영수증: 청파동 고깃집, 합계 159,000원"
              className="mt-2 w-full rounded-xl border border-line"
            />
          )}
        </div>
      )}

      {([1, 2] as Round[])
        .filter((r) => r === 1 || hasRound2)
        .map((round) => {
          const items = draft.items.filter((i) => i.round === round);
          const sum = itemsTotal(items);
          const receiptTotal = draft.receiptTotals[round];
          const mismatch = receiptTotal != null && receiptTotal > 0 && receiptTotal !== sum;
          return (
            <section key={round} className="mb-8" aria-label={hasRound2 ? `${round}차` : "항목"}>
              {hasRound2 && (
                <h2 className="mb-2 text-[15px] font-bold text-ink">{round}차</h2>
              )}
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
              <button
                type="button"
                onClick={() => addItem(round)}
                className="mt-1 flex min-h-12 w-full items-center gap-1.5 text-[15px] font-medium text-brand"
              >
                <PlusIcon /> 항목 추가
              </button>

              <div className="mt-3 rounded-2xl bg-surface px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] text-label">항목 합계</span>
                  <span className="amount text-[20px]">{won(sum)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <label htmlFor={`total-${round}`} className="text-[14px] text-label">
                    영수증 합계
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id={`total-${round}`}
                      inputMode="numeric"
                      className="tnum h-10 w-32 rounded-lg border border-line bg-white px-2 text-right text-[15px] text-ink focus:border-brand focus:outline-none"
                      placeholder="선택"
                      value={receiptTotal ? num(receiptTotal) : ""}
                      onChange={(e) => {
                        const v = parseInt(e.target.value.replace(/[^\d]/g, ""), 10);
                        update((d) => ({
                          ...d,
                          receiptTotals: { ...d.receiptTotals, [round]: Number.isFinite(v) ? v : null },
                        }));
                      }}
                    />
                    <span className="text-[14px] text-label">원</span>
                  </div>
                </div>
              </div>
              {mismatch && (
                <div className="mt-3">
                  <Alert>
                    영수증 합계 {won(receiptTotal!)}와 항목 합계 {won(sum)}가{" "}
                    {won(Math.abs(receiptTotal! - sum))} 달라요. 빠지거나 잘못 읽힌 항목이 있는지 확인해 주세요.
                  </Alert>
                </div>
              )}
            </section>
          );
        })}

      {!hasRound2 && draft.items.length > 0 && (
        <div className="mb-4 rounded-2xl border border-dashed border-line p-4">
          <p className="text-[15px] font-semibold text-ink">2차도 있었나요?</p>
          <p className="mt-1 text-[13px] text-label">2차 영수증을 추가하면 1차/2차를 나눠 계산해요</p>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" className="min-h-11 text-[14px]" onClick={upload2.open}>
              2차 영수증 추가
            </Button>
            <Button variant="ghost" className="min-h-11 text-[14px]" onClick={() => addItem(2)}>
              직접 입력
            </Button>
          </div>
        </div>
      )}

      <BottomCTA>
        {invalid && <p className="text-center text-[13px] text-warn">이름이 빈 항목이 있어요</p>}
        <Button
          disabled={draft.items.length === 0 || invalid}
          onClick={() => router.push("/new/people")}
        >
          다음: 누가 왔는지 알려주세요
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
  const tag =
    kind === "fee" ? "균등 분배" : kind === "discount" ? "전체가 나눔" : CATEGORY_LABEL[item.category];

  const setQty = (quantity: number) =>
    onChange({ quantity, totalPrice: item.unitPrice ? item.unitPrice * quantity : item.totalPrice });
  const setUnit = (unitPrice: number) =>
    onChange({ unitPrice, totalPrice: unitPrice * (item.quantity || 1) });

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-14 w-full items-center gap-3 py-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[16px] ${item.name ? "text-ink" : "text-gray-400"}`}>
            {item.name || "이름 없는 항목"}
          </p>
          <p className="tnum mt-0.5 text-[13px] text-label">
            {item.quantity > 1 && `${num(item.unitPrice)} × ${item.quantity} · `}
            <span className={item.category === "alcohol" && kind === "item" ? "text-brand" : ""}>
              {tag}
            </span>
          </p>
        </div>
        <span className="amount text-[16px]">{won(item.totalPrice)}</span>
      </button>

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
            <Label htmlFor={`total-${item.id}`}>금액 (할인은 - 로)</Label>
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
            <Button variant="ghost" className="min-h-11 text-[14px] text-warn" onClick={onRemove}>
              삭제
            </Button>
            <Button variant="secondary" className="min-h-11 text-[14px]" onClick={onToggle}>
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
      className={`${inputClass} tnum text-right`}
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
