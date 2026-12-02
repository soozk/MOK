"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  BottomCTA,
  Button,
  ChevronDown,
  Chip,
  StepHeader,
  XIcon,
} from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { useDraft } from "@/lib/draft-store";
import { attendsRound, calculate, classifyItem, payersFor, roundsOf } from "@/lib/calc";
import { describeRule, ruleSentence, won } from "@/lib/format";
import type { Draft, Item, Participant, Rule } from "@/lib/types";

type Proposal = { rules: Rule[]; notUnderstood: string[] };

const sameRule = (a: Rule, b: Rule) =>
  a.participantId === b.participantId && a.type === b.type && a.value === b.value;

/** 규칙 추가. only_round는 한 사람당 하나만 유지 */
function addRule(rules: Rule[], rule: Rule): Rule[] {
  let next = rules;
  if (rule.type === "only_round") {
    next = next.filter((r) => !(r.participantId === rule.participantId && r.type === "only_round"));
  }
  if (next.some((r) => sameRule(r, rule))) return next;
  return [...next, rule];
}

export default function RulesPage() {
  const router = useRouter();
  const [draft, update] = useDraft();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);
  const [itemsOpen, setItemsOpen] = useState(false);

  if (!draft) return <DraftSkeleton />;

  const hasRound2 = roundsOf(draft.items).includes(2);
  const result = calculate(draft.items, draft.participants, draft.rules, draft.rounding);

  const setRules = (fn: (rules: Rule[]) => Rule[]) => update((d) => ({ ...d, rules: fn(d.rules) }));
  const has = (rule: Rule) => draft.rules.some((r) => sameRule(r, rule));
  const toggle = (rule: Rule) =>
    setRules((rules) => (rules.some((r) => sameRule(r, rule)) ? rules.filter((r) => !sameRule(r, rule)) : addRule(rules, rule)));

  async function interpret() {
    if (!text.trim() || !draft) return;
    setLoading(true);
    setNlError(null);
    setProposal(null);
    try {
      const res = await fetch("/api/parse-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          participants: draft.participants.map(({ id, name }) => ({ id, name })),
          items: draft.items.map(({ id, name, category, round }) => ({ id, name, category, round })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error();
      setProposal(data as Proposal);
    } catch {
      setNlError("문장을 이해하지 못했어요. 아래 칩이나 항목별 체크로 넣어 주세요.");
    } finally {
      setLoading(false);
    }
  }

  function applyProposal() {
    if (!proposal) return;
    setRules((rules) => proposal.rules.reduce(addRule, rules));
    setProposal(null);
    setText("");
  }

  const itemWarnings = result.warnings.filter((w) => w.type === "item_without_payers");

  return (
    <main>
      <StepHeader
        step={3}
        backHref="/new/people"
        title="예외가 있나요?"
        description="없으면 바로 결과를 봐도 돼요. 이때는 모든 항목을 똑같이 나눠요."
      />

      {/* 1. 자연어 입력 */}
      <section aria-labelledby="nl-title" className="mb-8">
        <h2 id="nl-title" className="mb-2 text-[15px] font-bold text-ink">
          말로 설명하기
        </h2>
        <div className="rounded-2xl border border-line focus-within:border-brand focus-within:ring-2 focus-within:ring-indigo-100">
          <label htmlFor="nl" className="sr-only">
            예외 조건 설명
          </label>
          <textarea
            id="nl"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`예: ${draft.participants[1]?.name ?? "민지"}는 술 안 마셨고 ${draft.participants[2]?.name ?? "지훈"}이는 2차만 왔어`}
            className="block w-full resize-none rounded-2xl bg-transparent px-4 pt-3 text-[16px] text-ink placeholder:text-gray-400 focus:outline-none"
          />
          <div className="flex justify-end p-2">
            <button
              type="button"
              onClick={interpret}
              disabled={!text.trim() || loading}
              className="min-h-11 rounded-xl bg-brand px-4 text-[14px] font-semibold text-white disabled:bg-gray-200 disabled:text-gray-500"
            >
              {loading ? "이해하는 중…" : "적용해 보기"}
            </button>
          </div>
        </div>

        {loading && (
          <div className="mt-3 flex flex-col gap-2" aria-busy="true">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-4 w-1/2" />
          </div>
        )}
        {nlError && (
          <div className="mt-3">
            <Alert>{nlError}</Alert>
          </div>
        )}
        {proposal && (
          <div className="mt-3 rounded-2xl bg-brand-soft p-4" aria-live="polite">
            <p className="text-[15px] font-bold text-brand-strong">이렇게 이해했어요</p>
            {proposal.rules.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1.5">
                {proposal.rules.map((r, i) => (
                  <li key={i} className="text-[15px] text-ink">
                    · {ruleSentence(r, draft.participants, draft.items)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-body">적용할 조건을 찾지 못했어요.</p>
            )}
            {proposal.notUnderstood.length > 0 && (
              <div className="mt-3">
                <Alert>
                  이해하지 못한 부분: {proposal.notUnderstood.map((s) => `“${s}”`).join(", ")}
                  <br />
                  아래 칩이나 항목별 체크로 넣어 주세요.
                </Alert>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <Button variant="ghost" className="min-h-11 text-[14px]" onClick={() => setProposal(null)}>
                다시 쓸게요
              </Button>
              {proposal.rules.length > 0 && (
                <Button className="min-h-11 text-[14px]" onClick={applyProposal}>
                  맞아요, 적용할게요
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. 사람별 칩 */}
      <section aria-labelledby="chip-title" className="mb-8">
        <h2 id="chip-title" className="mb-3 text-[15px] font-bold text-ink">
          사람별로 고르기
        </h2>
        <ul className="flex flex-col gap-3">
          {draft.participants.map((p) => {
            const extra = draft.rules.filter(
              (r) =>
                r.participantId === p.id &&
                !(r.type === "exclude_category" && r.value === "alcohol") &&
                r.type !== "only_round" &&
                r.type !== "exempt",
            );
            return (
              <li key={p.id} className="rounded-2xl border border-line p-4">
                <div className="mb-2.5 flex items-baseline justify-between">
                  <p className="text-[16px] font-semibold text-ink">
                    {p.name}
                    {p.id === draft.participants[0].id && (
                      <span className="ml-1.5 text-[12px] font-medium text-label">총무</span>
                    )}
                  </p>
                  <span className="amount text-[15px] text-brand">
                    {won(result.people.find((x) => x.participantId === p.id)?.amount ?? 0)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Chip
                    selected={has({ participantId: p.id, type: "exclude_category", value: "alcohol" })}
                    onClick={() => toggle({ participantId: p.id, type: "exclude_category", value: "alcohol" })}
                  >
                    술 안 마심
                  </Chip>
                  {hasRound2 && (
                    <>
                      <Chip
                        selected={has({ participantId: p.id, type: "only_round", value: 1 })}
                        onClick={() => toggle({ participantId: p.id, type: "only_round", value: 1 })}
                      >
                        1차만
                      </Chip>
                      <Chip
                        selected={has({ participantId: p.id, type: "only_round", value: 2 })}
                        onClick={() => toggle({ participantId: p.id, type: "only_round", value: 2 })}
                      >
                        2차만
                      </Chip>
                    </>
                  )}
                  <Chip
                    selected={has({ participantId: p.id, type: "exempt", value: true })}
                    onClick={() => toggle({ participantId: p.id, type: "exempt", value: true })}
                  >
                    빼고 나누기
                  </Chip>
                </div>
                {extra.length > 0 && (
                  <ul className="mt-2.5 flex flex-wrap gap-1.5">
                    {extra.map((r, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => setRules((rules) => rules.filter((x) => !sameRule(x, r)))}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface px-3 text-[13px] text-body"
                          aria-label={`${describeRule(r, draft.items)} 조건 지우기`}
                        >
                          {describeRule(r, draft.items)} <XIcon size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. 항목별 직접 체크 */}
      <section aria-labelledby="item-title" className="mb-6">
        <button
          type="button"
          id="item-title"
          onClick={() => setItemsOpen((v) => !v)}
          aria-expanded={itemsOpen}
          className="flex min-h-12 w-full items-center justify-between text-[15px] font-bold text-ink"
        >
          항목별로 누가 냈는지 직접 고르기
          <ChevronDown open={itemsOpen} />
        </button>
        {itemsOpen && (
          <ul className="mt-2 flex flex-col gap-3">
            {draft.items.map((item) => (
              <ItemCheck key={item.id} item={item} draft={draft} hasRound2={hasRound2} onToggle={toggle} />
            ))}
          </ul>
        )}
      </section>

      {itemWarnings.length > 0 && (
        <div className="mb-4">
          <Alert>
            모든 사람이 빠진 항목이 있어요: {itemWarnings.map((w) => (w.type === "item_without_payers" ? w.name : "")).join(", ")}
            <br />이 항목을 낼 사람을 한 명 이상 남겨 주세요.
          </Alert>
        </div>
      )}

      <BottomCTA>
        <Button disabled={!result.balanced} onClick={() => router.push("/new/result")}>
          결과 보기
        </Button>
      </BottomCTA>
    </main>
  );
}

function ItemCheck({
  item,
  draft,
  hasRound2,
  onToggle,
}: {
  item: Item;
  draft: Draft;
  hasRound2: boolean;
  onToggle: (r: Rule) => void;
}) {
  const payers = new Set(payersFor(item, draft.participants, draft.rules));
  const kind = classifyItem(item);

  /** 다른 조건 때문에 빠진 경우 그 이유 */
  function blockedReason(p: Participant): string | null {
    const mine = draft.rules.filter((r) => r.participantId === p.id);
    if (mine.some((r) => r.type === "exempt")) return "빼고 나누기";
    if (kind === "discount") return null;
    if (!attendsRound(draft.rules, p.id, item.round)) return `${item.round}차 불참`;
    if (kind === "fee") return null;
    if (mine.some((r) => r.type === "exclude_category" && r.value === item.category)) {
      return item.category === "alcohol" ? "술 안 마심" : "종류 제외";
    }
    return null;
  }

  return (
    <li className="rounded-2xl border border-line p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="truncate text-[15px] font-semibold text-ink">
          {hasRound2 && <span className="mr-1 text-[12px] text-label">{item.round}차</span>}
          {item.name}
        </p>
        <span className="tnum shrink-0 text-[14px] text-label">
          {won(item.totalPrice)} ÷ {payers.size}명
        </span>
      </div>
      {kind !== "item" && (
        <p className="mb-2 text-[12px] text-label">
          {kind === "fee" ? "부가세·봉사료는 그 차수 참석자끼리 똑같이 나눠요" : "할인·서비스는 전체 인원이 나눠요"}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {draft.participants.map((p) => {
          const reason = blockedReason(p);
          const rule: Rule = { participantId: p.id, type: "exclude_item", value: item.id };
          return (
            <Chip
              key={p.id}
              selected={payers.has(p.id)}
              disabled={!!reason}
              onClick={() => onToggle(rule)}
            >
              {p.name}
              {reason && <span className="text-[12px] text-label">· {reason}</span>}
            </Chip>
          );
        })}
      </div>
    </li>
  );
}
