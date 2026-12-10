"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  EVENT,
  aiProps,
  conditionKind,
  toFailReason,
  track,
  type AiProps,
  type NaturalLanguageFailReason,
  type RulesRejectReason,
} from "@/lib/analytics";
import { AI_BUSY_MESSAGE, AI_CLIENT_TIMEOUT_MS, AI_SLOW_NOTICE } from "@/lib/ai-limits";
import { useSlowNotice } from "@/lib/use-slow-notice";
import { Alert, BottomCTA, Button, Chip, OrganizerBadge, StepHeader, XIcon, inputClass } from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { useDraft } from "@/lib/draft-store";
import { calculate, roundsOf } from "@/lib/calc";
import { describeRejected, describeRule, newId, summarizeRules, type RejectedUiReason } from "@/lib/format";
import type { RejectedRule } from "@/lib/sanitize-rules";
import { CONTROL_CLASS } from "@/lib/design";
import type { Rule } from "@/lib/types";

const sameRule = (a: Rule, b: Rule) =>
  a.participantId === b.participantId && a.type === b.type && a.value === b.value;

/** 규칙 추가. only_round는 한 사람당 하나만 유지(1차만·2차만은 동시에 못 고름), 빼고 나누기를 켜면 차수 조건은 해제 */
function addRule(rules: Rule[], rule: Rule): Rule[] {
  let next = rules;
  if (rule.type === "only_round") {
    next = next.filter((r) => !(r.participantId === rule.participantId && r.type === "only_round"));
  }
  if (rule.type === "exempt") {
    next = next.filter((r) => !(r.participantId === rule.participantId && r.type === "only_round"));
  }
  if (next.some((r) => sameRule(r, rule))) return next;
  return [...next, rule];
}

/** 확정 전 미리보기. 확정(이대로 적용)하기 전에는 draft.rules에 들어가지 않는다. */
interface Preview {
  /** AI가 이해한 규칙 (사용자가 ✕로 뺄 수 있다) */
  rules: Rule[];
  /** 반영하지 못한 부분과 이유. 문구는 화면에만 쓰고 분석 이벤트에는 reason만 보낸다. */
  rejected: { ruleType: Rule["type"]; reason: RejectedUiReason }[];
  /** AI가 이해하지 못했다고 돌려준 원문 구절 (화면에만 표시) */
  notUnderstood: string[];
  ai: AiProps;
  /** 처음 이해한 규칙 수 (✕로 뺀 개수를 세는 데 쓴다) */
  initialCount: number;
}

interface Applied {
  /** 말로 설명하기로 적용한 규칙. 요약 문구는 현재 참석자 기준으로 화면에서 매번 만든다. */
  rules: Rule[];
  notUnderstood: string[];
  previous: Rule[];
}

/** 정산을 새로 시작하면(sessionId가 바뀌면) 화면 안의 입력·요약 상태까지 새로 시작한다. */
export default function PeoplePage() {
  const [draft] = useDraft();
  return <PeopleScreen key={draft?.sessionId ?? "loading"} />;
}

function PeopleScreen() {
  const router = useRouter();
  const [draft, update] = useDraft();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState<Applied | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  /** 말로 설명하기를 한 번이라도 시도했는지 (규칙 0개로 결과로 넘어가는 걸 막는 데 쓴다) */
  const [nlAttempted, setNlAttempted] = useState(false);
  /** "결과 보기"를 눌렀을 때 먼저 확인이 필요한 경우 */
  const [guard, setGuard] = useState<"unapplied" | "zero" | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  /** "항목 빼기" 목록을 펼친 참석자 id */
  const [itemPickerFor, setItemPickerFor] = useState<string | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);
  /** 응답이 늦어 멈춘 경우: 다시 시도 버튼을 보여준다 */
  const [nlRetryable, setNlRetryable] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  /** 말로 설명하기 요청이 진행 중인지. 연속으로 눌러도 한 번만 실행되고 이벤트도 한 번만 기록된다. */
  const interpreting = useRef(false);
  const slow = useSlowNotice(loading);

  if (!draft) return <DraftSkeleton />;

  const names = draft.participants.map((p) => p.name.trim());
  const duplicates = new Set(names.filter((n, i) => n && names.indexOf(n) !== i));
  const hasEmpty = names.some((n) => !n);
  const hasRound2 = roundsOf(draft.items).includes(2);
  const result = calculate(draft.items, draft.participants, draft.rules, draft.rounding);
  const itemWarnings = result.warnings.filter((w) => w.type === "item_without_payers");
  const emptyRounds = result.warnings.flatMap((w) => (w.type === "round_without_attendees" ? [w.round] : []));

  // 요약은 현재 참석자 기준으로 만든다. 없는 사람의 이름은 나오지 않는다.
  const appliedSummary = applied ? summarizeRules(applied.rules, draft.participants, draft.items) : [];

  const setRules = (fn: (rules: Rule[]) => Rule[]) => update((d) => ({ ...d, rules: fn(d.rules) }));
  const has = (rule: Rule) => draft.rules.some((r) => sameRule(r, rule));
  const toggle = (rule: Rule) => {
    // 조건을 새로 켤 때만 기록 (끄는 건 기록하지 않음)
    if (!has(rule)) {
      track(EVENT.conditionApplied, {
        method: "chip",
        rule_count: 1,
        condition_types: [conditionKind(rule)],
        is_sample: draft.isSample,
      });
    }
    setRules((rules) =>
      rules.some((r) => sameRule(r, rule)) ? rules.filter((r) => !sameRule(r, rule)) : addRule(rules, rule),
    );
  };

  /* ---------- 참석자 ---------- */

  function add() {
    // "서정, 예은 소정" 처럼 여러 명을 한 번에 넣을 수 있다.
    const incoming = name
      .split(/[,\s]+/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const existing = new Set(names);
    const dup = incoming.find((n) => existing.has(n));
    if (dup) {
      setNameError(`'${dup}'은(는) 이미 있어요. 이름 뒤에 구분자를 붙여 주세요 (예: ${dup}A)`);
      return;
    }
    const added = incoming.slice(0, 50);
    update((d) => ({
      ...d,
      participants: [...d.participants, ...added.map((n) => ({ id: newId(), name: n.slice(0, 20) }))],
    }));
    // 이름은 보내지 않고 인원 수만 보낸다.
    track(EVENT.participantsAdded, {
      added_count: added.length,
      participant_count: draft!.participants.length + added.length,
    });
    setName("");
    setNameError(null);
    inputRef.current?.focus();
  }

  function remove(id: string) {
    const removedName = draft!.participants.find((p) => p.id === id)?.name.trim();
    // 방금 반영한 요약에서도 이 사람을 뺀다. (되돌리기가 삭제된 사람의 조건을 되살리지 않게 previous도 정리)
    setApplied((a) =>
      a && {
        rules: a.rules.filter((r) => r.participantId !== id),
        previous: a.previous.filter((r) => r.participantId !== id),
        notUnderstood: removedName ? a.notUnderstood.filter((s) => !s.includes(removedName)) : a.notUnderstood,
      },
    );
    setPreview((v) => v && { ...v, rules: v.rules.filter((r) => r.participantId !== id) });
    update((d) => ({
      ...d,
      participants: d.participants.filter((p) => p.id !== id),
      rules: d.rules.filter((r) => r.participantId !== id),
    }));
  }

  function rename(id: string, value: string) {
    update((d) => ({
      ...d,
      participants: d.participants.map((p) => (p.id === id ? { ...p, name: value.slice(0, 20) } : p)),
    }));
  }

  /* ---------- 말로 설명하기 ---------- */

  async function interpret() {
    if (!text.trim() || !draft || interpreting.current) return;
    interpreting.current = true;
    setLoading(true);
    setNlError(null);
    setNlRetryable(false);
    setApplied(null);
    setPreview(null);
    setGuard(null);
    setNlAttempted(true);
    // 실패 안내가 뜨는 모든 경로에서 natural_language_parse_failed를 시도당 한 번만 기록한다.
    let failureReported = false;
    let ai: AiProps = {}; // 서버가 알려 준 재시도 횟수·응답 모델 (최종 결과에만 붙인다)
    const reportFailure = (reason: NaturalLanguageFailReason) => {
      if (failureReported) return;
      failureReported = true;
      track(EVENT.naturalLanguageParseFailed, { reason, is_sample: draft.isSample, ...ai });
    };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_CLIENT_TIMEOUT_MS);
    try {
      const res = await fetch("/api/parse-rules", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          participants: draft.participants.map(({ id, name }) => ({ id, name: name.trim() })),
          items: draft.items.map(({ id, name, category, round }) => ({ id, name, category, round })),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        rules?: Rule[];
        rejected?: RejectedRule[];
        notUnderstood?: string[];
        error?: string;
        retries?: number;
        ai?: { retries?: number; model?: string };
      } | null;
      ai = aiProps(data?.ai, data?.retries);
      if (!res.ok || !data?.rules) {
        console.error("[parse-rules] 실패", res.status, data);
        throw new Error(data?.error ?? "request_failed");
      }
      // 2차 영수증이 없으면 "1차만/2차만"은 반영할 수 없다. 버리지 않고 이유와 함께 보여 준다.
      const rejected: Preview["rejected"] = [...(data.rejected ?? [])];
      const usable = data.rules.filter((r) => {
        if (hasRound2 || r.type !== "only_round") return true;
        rejected.push({ ruleType: "only_round", reason: "round_unavailable" });
        return false;
      });
      const notUnderstood = data.notUnderstood ?? [];
      // 같은 이유·종류는 한 줄로 합친다.
      const uniqueRejected = rejected.filter((r, i) => rejected.findIndex((x) => x.ruleType === r.ruleType && x.reason === r.reason) === i);
      if (usable.length === 0) {
        reportFailure(uniqueRejected.some((r) => r.reason === "round_unavailable") && notUnderstood.length === 0 ? "round_unavailable" : "no_rules");
      } else if (notUnderstood.length > 0 || uniqueRejected.length > 0) {
        // 일부만 이해했을 때도 실패로 기록한다. (확정되면 condition_applied가 따로 기록된다)
        reportFailure(notUnderstood.length === 0 ? "round_unavailable" : "not_understood");
      }
      setPreview({ rules: usable, rejected: uniqueRejected, notUnderstood, ai, initialCount: usable.length });
      // 이름·원문 없이 개수와 이유 종류만 보낸다.
      track(EVENT.rulesPreviewViewed, {
        understood_count: usable.length,
        rejected_count: uniqueRejected.length + notUnderstood.length,
        rejected_reasons: [
          ...new Set<RulesRejectReason>([...uniqueRejected.map((r) => r.reason), ...(notUnderstood.length > 0 ? ["not_understood" as const] : [])]),
        ],
        is_sample: draft.isSample,
        ...ai,
      });
    } catch (e) {
      // 원문은 보내지 않고 실패 원인만 보낸다.
      const aborted = e instanceof DOMException && e.name === "AbortError";
      const code = aborted ? "timeout" : e instanceof Error ? e.message : "";
      // 모든 시도가 실패한 경우(과부하·시간 초과·사용량 초과)는 같은 문구와 다시 시도 버튼을 보여준다.
      const busy = aborted || code === "timeout" || code === "rate_limited" || code === "overloaded";
      if (busy) setNlRetryable(true);
      reportFailure(code === "request_failed" ? "request_failed" : toFailReason(code));
      setNlError(
        busy
          ? AI_BUSY_MESSAGE
          : code === "missing_key"
            ? "지금은 말로 설명하기를 쓸 수 없어요. 아래 조건 버튼으로 직접 선택해 주세요"
            : "아래 조건 버튼으로 직접 선택해 주세요",
      );
    } finally {
      clearTimeout(timer);
      interpreting.current = false;
      setLoading(false);
    }
  }

  /** 미리보기의 규칙을 draft에 확정한다. */
  function confirmPreview() {
    if (!preview || !draft || preview.rules.length === 0) return;
    const previous = draft.rules;
    const rules = preview.rules;
    setRules((cur) => rules.reduce(addRule, cur));
    track(EVENT.conditionApplied, {
      method: "natural_language",
      rule_count: rules.length,
      condition_types: [...new Set(rules.map(conditionKind))],
      is_sample: draft.isSample,
      ...preview.ai,
    });
    track(EVENT.rulesPreviewEdited, {
      action: "confirm",
      removed_count: preview.initialCount - rules.length,
      understood_count: rules.length,
      is_sample: draft.isSample,
    });
    setApplied({ rules, notUnderstood: [], previous });
    setPreview(null);
    setText("");
    setGuard(null);
  }

  /** 입력창으로 돌아가 다시 쓰게 한다. 쓴 문장은 그대로 남는다. */
  function reenter(trigger: "zero_rules" | "partial" | "result_guard") {
    track(EVENT.rulesInputRetried, { trigger, is_sample: draft!.isSample });
    setPreview(null);
    setNlError(null);
    setGuard(null);
    textRef.current?.focus();
  }

  /** "결과 보기": 적용하지 않은 설명이 있거나 말로 설명한 조건이 하나도 없으면 먼저 알려 준다. */
  function goResult() {
    if (text.trim() || preview) {
      setGuard("unapplied");
      return;
    }
    if (nlAttempted && draft!.rules.length === 0) {
      setGuard("zero");
      return;
    }
    router.push("/new/result");
  }

  const canNext = draft.participants.length >= 2 && duplicates.size === 0 && !hasEmpty && result.balanced;

  return (
    <main>
      <StepHeader
        step={2}
        backHref="/new/items"
        title="누가 함께했나요?"
        description="내 이름을 맨 위에 넣고, 함께한 사람을 추가해 주세요"
      />

      {/* 1. 참석자 */}
      <section aria-labelledby="people-title">
        <h2 id="people-title" className="sr-only">
          참석자
        </h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label htmlFor="name" className="sr-only">
            참석자 이름
          </label>
          <input
            id="name"
            ref={inputRef}
            className={inputClass}
            placeholder="이름 입력 후 추가 (쉼표로 여러 명)"
            value={name}
            enterKeyHint="done"
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              setNameError(null);
            }}
          />
          <button
            type="submit"
            disabled={!name.trim()}
            className={`${CONTROL_CLASS.inputButton} shrink-0 rounded-xl bg-brand px-4 text-[15px] font-semibold text-white disabled:bg-gray-200 disabled:text-gray-500`}
          >
            추가
          </button>
        </form>
        {nameError && (
          <div className="mt-3">
            <Alert>{nameError}</Alert>
          </div>
        )}

      </section>

      {/* 2. 예외 조건 */}
      <section aria-labelledby="rules-title" className="mt-6">
        <h2 id="rules-title" className="mb-2 text-[15px] font-bold text-ink">
          말로 설명하기 <span className="text-[13px] font-normal text-label">(선택)</span>
        </h2>
        <div className="rounded-2xl border border-line focus-within:border-brand focus-within:ring-2 focus-within:ring-indigo-100">
          <label htmlFor="nl" className="sr-only">
            예외 조건 설명
          </label>
          <textarea
            id="nl"
            ref={textRef}
            rows={2}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`예: ${draft.participants[2]?.name || "예은"}이랑 ${draft.participants[3]?.name || "소정"}이만 술 마셨어`}
            className="block w-full resize-none rounded-2xl bg-transparent px-4 pt-3 text-[16px] text-ink placeholder:text-gray-400 focus:outline-none"
          />
          <div className="flex justify-end p-2">
            <Button size="action" onClick={interpret} disabled={!text.trim() || loading || hasEmpty}>
              {loading ? "적용하는 중…" : "적용하기"}
            </Button>
          </div>
        </div>
        {hasEmpty && (
          <p className="mt-2 text-[13px] text-label">참석자 이름을 모두 넣으면 말로 설명할 수 있어요</p>
        )}

        {loading && (
          <div className="mt-3 flex flex-col gap-2" aria-busy="true">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-4 w-1/2" />
            {slow && (
              <p className="text-[14px] text-label" aria-live="polite">
                {AI_SLOW_NOTICE}
              </p>
            )}
          </div>
        )}
        {nlError && (
          <div className="mt-3">
            <Alert
              action={
                nlRetryable ? (
                  <button
                    type="button"
                    onClick={interpret}
                    disabled={loading}
                    className="min-h-11 text-[14px] font-semibold underline underline-offset-2 disabled:opacity-50"
                  >
                    다시 시도
                  </button>
                ) : undefined
              }
            >
              {nlError}
            </Alert>
          </div>
        )}
        {preview && (
          <div className="mt-3 flex flex-col gap-3" aria-live="polite">
            <div className="rounded-2xl bg-brand-soft p-4">
              <p className="text-[14px] font-bold text-brand-strong">AI가 이해한 규칙</p>
              {preview.rules.length > 0 ? (
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {preview.rules.map((r) => {
                    const who = draft.participants.find((p) => p.id === r.participantId)?.name || "?";
                    return (
                      <li key={`${r.participantId}:${r.type}:${r.value}`} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 text-[15px] text-ink">
                          {who}: {describeRule(r, draft.items)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            track(EVENT.rulesPreviewEdited, {
                              action: "remove_rule",
                              rule_type: conditionKind(r),
                              understood_count: preview.rules.length - 1,
                              is_sample: draft.isSample,
                            });
                            setPreview((v) => v && { ...v, rules: v.rules.filter((x) => !sameRule(x, r)) });
                          }}
                          className={`${CONTROL_CLASS.icon} -mr-2 text-label active:bg-gray-100`}
                          aria-label={`${who} ${describeRule(r, draft.items)} 빼기`}
                        >
                          <XIcon />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-1.5 text-[15px] text-ink">이해한 규칙이 없어요</p>
              )}
            </div>
            {(preview.rejected.length > 0 || preview.notUnderstood.length > 0) && (
              <Alert>
                <p className="font-bold">반영하지 못한 부분</p>
                <ul className="mt-1 flex flex-col gap-1">
                  {preview.notUnderstood.map((s) => (
                    <li key={s}>“{s}” — 이해하지 못했어요</li>
                  ))}
                  {preview.rejected.map((r) => (
                    <li key={`${r.ruleType}:${r.reason}`}>{describeRejected(r.ruleType, r.reason)}</li>
                  ))}
                </ul>
              </Alert>
            )}
            {preview.rules.length === 0 && (
              <p className="text-[14px] text-label">
                &apos;예은이랑 소정이만 술 마셨어&apos;처럼 다시 써 보거나 아래 조건 버튼으로 직접 선택해 주세요
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button size="action" className="flex-1" onClick={confirmPreview} disabled={preview.rules.length === 0}>
                이대로 적용
              </Button>
              <Button
                size="action"
                variant="ghost"
                className="flex-1"
                onClick={() => reenter(preview.rules.length === 0 ? "zero_rules" : "partial")}
              >
                다시 입력
              </Button>
            </div>
          </div>
        )}
        {appliedSummary.length > 0 && applied && (
          <div className="mt-3 rounded-2xl bg-brand-soft p-4" aria-live="polite">
            <p className="text-[14px] font-bold text-brand-strong">이렇게 반영했어요</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {appliedSummary.map((line) => (
                <li key={line} className="text-[15px] text-ink">
                  {line}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                setRules(() => applied.previous);
                setApplied(null);
              }}
              className="mt-2 min-h-11 text-[14px] font-medium text-brand-strong underline underline-offset-2"
            >
              되돌리기
            </button>
          </div>
        )}

      </section>

      <section aria-label="참석자 목록">
        <p className="mt-6 mb-3 text-[13px] text-label">
          <span className="font-medium">
            참석자 <span className="tnum text-brand">{draft.participants.length}</span>명
          </span>{" "}
          · 예외가 있으면 조건을 눌러 주세요
        </p>
        <ul className="flex flex-col gap-3">
          {draft.participants.map((p, i) => {
            const dup = duplicates.has(p.name.trim());
            // 칩으로 표현되지 않는 조건(항목 제외, 술 외 카테고리 제외)은 지울 수 있는 태그로 보여준다.
            const extra = draft.rules.filter(
              (r) =>
                r.participantId === p.id &&
                (r.type === "exclude_item" || (r.type === "exclude_category" && r.value !== "alcohol")),
            );
            const pickerOpen = itemPickerFor === p.id;
            // 카페처럼 메뉴가 섞이는 영수증은 항목 빼기를 맨 앞에 둔다.
            const itemChip = (
              <Chip
                key="item-picker"
                selected={pickerOpen || draft.rules.some((r) => r.participantId === p.id && r.type === "exclude_item")}
                onClick={() => setItemPickerFor(pickerOpen ? null : p.id)}
              >
                항목 빼기
              </Chip>
            );
            return (
              <li
                key={p.id}
                className={`rounded-2xl border px-4 py-2.5 ${dup ? "border-pink-300 bg-warn-soft" : "border-line"}`}
              >
                <div className="flex items-center gap-2">
                  <input
                    aria-label={i === 0 ? "내 이름 (총무)" : `${i + 1}번째 참석자 이름`}
                    placeholder={i === 0 ? "내 이름을 입력해 주세요" : "이름"}
                    className="h-10 min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-ink placeholder:font-normal placeholder:text-gray-400 focus:outline-none"
                    value={p.name}
                    onChange={(e) => rename(p.id, e.target.value)}
                  />
                  {i === 0 ? (
                    <OrganizerBadge />
                  ) : (
                    <button
                      type="button"
                      onClick={() => remove(p.id)}
                      className={`${CONTROL_CLASS.icon} -mr-2 text-label active:bg-gray-100`}
                      aria-label={`${p.name || "참석자"} 빼기`}
                    >
                      <XIcon />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {draft.receiptType === "cafe" && itemChip}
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
                  {draft.receiptType !== "cafe" && itemChip}
                </div>
                {pickerOpen && (
                  <div className="mt-2.5" role="group" aria-label={`${p.name || "참석자"}가 내지 않을 항목`}>
                    <p className="mb-1.5 text-[13px] text-label">이 사람이 내지 않을 항목을 골라 주세요</p>
                    <div className="flex flex-wrap gap-2">
                      {draft.items.map((it) => {
                        const rule: Rule = { participantId: p.id, type: "exclude_item", value: it.id };
                        return (
                          <Chip key={it.id} selected={has(rule)} onClick={() => toggle(rule)}>
                            {it.name}
                            {hasRound2 ? ` (${it.round}차)` : ""}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>
                )}
                {extra.length > 0 && (
                  <ul className="mt-2.5 flex flex-wrap gap-1.5">
                    {extra.map((r) => (
                      <li key={`${r.type}:${r.value}`}>
                        <button
                          type="button"
                          onClick={() => setRules((rules) => rules.filter((x) => !sameRule(x, r)))}
                          className={`${CONTROL_CLASS.chip} bg-surface px-3 text-body`}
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
        {duplicates.size > 0 && (
          <div className="mt-3">
            <Alert>같은 이름이 있어요. 이름 뒤에 구분자를 붙여 주세요 (예: 서정A, 서정B)</Alert>
          </div>
        )}
      </section>

      {emptyRounds.length > 0 && (
        <div className="mt-4">
          <Alert>
            {emptyRounds.map((r) => `${r}차에 참석한 사람이 없어요`).join(", ")}
            <br />
            {emptyRounds.map((r) => `${r}차`).join("·")}에 함께한 사람을 한 명 이상 남겨 주세요.
          </Alert>
        </div>
      )}

      {itemWarnings.length > 0 && !emptyRounds.length && (
        <div className="mt-4">
          <Alert>
            모든 사람이 빠진 항목이 있어요:{" "}
            {itemWarnings.map((w) => (w.type === "item_without_payers" ? w.name : "")).join(", ")}
            <br />이 항목을 낼 사람을 한 명 이상 남겨 주세요.
          </Alert>
        </div>
      )}

      <BottomCTA>
        {hasEmpty ? (
          <p className="text-center text-[13px] text-label">
            {names[0] ? "이름이 빈 참석자가 있어요" : "친구들이 알아볼 수 있게 내 이름을 넣어 주세요"}
          </p>
        ) : (
          draft.participants.length < 2 && (
            <p className="text-center text-[13px] text-label">함께한 사람을 한 명 이상 추가해 주세요</p>
          )
        )}
        {guard && (
          <div className="mb-3">
            <Alert
              action={
                <div className="flex flex-wrap items-center gap-x-4">
                  {guard === "unapplied" ? (
                    <>
                      {text.trim() && (
                        <button
                          type="button"
                          onClick={interpret}
                          disabled={loading}
                          className="min-h-11 text-[14px] font-semibold underline underline-offset-2 disabled:opacity-50"
                        >
                          적용하기
                        </button>
                      )}
                      {preview && preview.rules.length > 0 && (
                        <button
                          type="button"
                          onClick={confirmPreview}
                          className="min-h-11 text-[14px] font-semibold underline underline-offset-2"
                        >
                          이대로 적용
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => reenter("result_guard")}
                      className="min-h-11 text-[14px] font-semibold underline underline-offset-2"
                    >
                      조건 다시 입력
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => router.push("/new/result")}
                    className="min-h-11 text-[14px] underline underline-offset-2"
                  >
                    {guard === "zero" ? "그대로 나누기" : "적용 없이 넘어가기"}
                  </button>
                </div>
              }
            >
              {guard === "unapplied"
                ? "말로 설명한 내용이 아직 적용되지 않았어요. 이대로 넘어가면 이 내용은 반영되지 않아요."
                : "적용된 조건이 없어요. 이대로 넘어가면 모두 똑같이 나눠요."}
            </Alert>
          </div>
        )}
        <Button disabled={!canNext} onClick={goResult}>
          결과 보기
        </Button>
      </BottomCTA>
    </main>
  );
}
