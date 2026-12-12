"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  EVENT,
  aiProps,
  conditionKind,
  toFailReason,
  track,
  type AiProps,
  type NaturalLanguageFailReason,
} from "@/lib/analytics";
import { AI_BUSY_MESSAGE, AI_CLIENT_TIMEOUT_MS, AI_SLOW_NOTICE } from "@/lib/ai-limits";
import { useSlowNotice } from "@/lib/use-slow-notice";
import { Alert, BottomCTA, Button, ChevronDown, Chip, OrganizerBadge, SegmentedControl, StepHeader, TextButton, XIcon, inputClass } from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { useDraft } from "@/lib/draft-store";
import { peopleStepRedirect } from "@/lib/flow-guard";
import { calculate, roundsOf } from "@/lib/calc";
import { describeRejected, describeRule, newId, won } from "@/lib/format";
import { addPeople, nlReadiness, visibleParticipants } from "@/lib/people-entry";
import { groupLines, type RuleGroup } from "@/lib/eating-groups";
import type { RejectedRule } from "@/lib/sanitize-rules";
import { CONTROL_CLASS } from "@/lib/design";
import { addRule, replaceNlRules, sameRule } from "@/lib/nl-rules";
import { DUPLICATE_NAME_NOTICE, nextBlocker } from "@/lib/next-blocker";
import { zeroAmountOnly } from "@/lib/zero-amount";
import { MENU_EXPAND_LIMIT, menuState, nlPlaceholder, selectEveryone, toggleEater } from "@/lib/menu-picker";
import type { Rule } from "@/lib/types";

/** 말로 설명하기를 방금 적용한 결과. 규칙은 이미 draft에 들어가 있고, 화면은 이 중 아직 남아 있는 규칙만 보여 준다. */
interface Applied {
  /** 이번에 반영한 규칙 */
  rules: Rule[];
  /** 반영하지 못한 부분(이유). 사용자가 쓴 문장 전체는 담지 않는다. */
  rejected: RejectedRule[];
  /** 사용자가 말한 단위("서정이만 콜라", "예은이랑 소정이만 술")로 묶인 규칙 */
  groups: RuleGroup[];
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
  const [nameError, setNameError] = useState<{ text: string; hint: string } | null>(null);
  /** "내 이름을 넣어 주세요" 안내를 보여 줄지. 처음엔 숨기고, 이름 없이 결과 보기를 누르거나 넣었던 이름을 지웠을 때만 켠다. */
  const [nameNudge, setNameNudge] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState<Applied | null>(null);
  /** 직전 시도가 규칙 0개 / 일부만 반영으로 끝났는지 (다시 시도했을 때 이벤트를 구분하는 데 쓴다) */
  const lastOutcome = useRef<"zero_rules" | "partial" | null>(null);
  /** 마지막으로 적용한(응답을 받은) 문장. 이후 문장이 바뀌었을 때만 결과 보기 가드를 띄운다. 아직 응답을 받은 적이 없으면 null */
  const [lastApplied, setLastApplied] = useState<string | null>(null);
  /** 말로 설명하기로 들어간 규칙. 다시 적용하면 이 규칙만 새 결과로 바꾸고, 칩으로 직접 켠 조건은 유지한다. */
  const nlOwned = useRef<Rule[]>([]);
  /** "결과 보기"를 눌렀을 때 먼저 확인이 필요한 경우 */
  const [guard, setGuard] = useState<"unapplied" | "zero" | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  /** "안 먹은 메뉴" 목록을 펼친 참석자 id */
  const [itemPickerFor, setItemPickerFor] = useState<string | null>(null);
  /** 조건 보기 방식을 사용자가 직접 바꿨다면 그 값. 아니면 영수증 종류의 기본값(카페는 메뉴별)을 쓴다. */
  const [modeChoice, setModeChoice] = useState<"by_person" | "by_menu" | null>(null);
  /** 메뉴별 보기에서 펼친 항목 id (한 번에 하나) */
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);
  /** 응답이 늦어 멈춘 경우: 다시 시도 버튼을 보여준다 */
  const [nlRetryable, setNlRetryable] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  /** 말로 설명하기 요청이 진행 중인지. 연속으로 눌러도 한 번만 실행되고 이벤트도 한 번만 기록된다. */
  const interpreting = useRef(false);
  const slow = useSlowNotice(loading);

  // 메뉴별 보기에서 카드를 펼치면 먹은 사람 칩이 화면 아래 고정된 "결과 보기" 버튼에 가려질 수 있다.
  // 펼친 카드가 버튼 위에 다 보이도록 스크롤한다. (scroll-mb로 버튼과 간격을 둔다)
  useEffect(() => {
    if (!openMenuId) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`menu-card-${openMenuId}`)?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [openMenuId]);

  // 항목 확인을 마치지 않은 상태(새로고침·뒤로 가기·주소 직접 입력)로 열리면 항목 확인으로 돌려보낸다.
  const redirectTo = draft ? peopleStepRedirect(draft) : null;
  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (!draft || redirectTo) return <DraftSkeleton />;

  const names = draft.participants.map((p) => p.name.trim());
  const duplicates = new Set(names.filter((n, i) => n && names.indexOf(n) !== i));
  const nl = nlReadiness(draft.participants);
  const shown = visibleParticipants(draft.participants);
  const hasRound2 = roundsOf(draft.items).includes(2);
  const hasAlcohol = draft.items.some((i) => i.category === "alcohol");
  const result = calculate(draft.items, draft.participants, draft.rules, draft.rounding);

  // 요약은 현재 참석자 기준으로 만든다. 없는 사람의 이름은 나오지 않는다.
  const appliedRules = applied ? applied.rules.filter((r) => draft.rules.some((x) => sameRule(x, r))) : [];
  // 말한 단위로 묶을 수 있는 규칙은 한 줄("콜라: 서정만 먹음")로, 나머지는 규칙 하나가 한 줄
  const groupedApplied = groupLines(applied?.groups ?? [], appliedRules, draft.participants, draft.items);
  const summaryLines = [
    ...groupedApplied.lines.map((l) => ({ key: l.key, text: l.text, rules: l.rules, label: l.text })),
    ...groupedApplied.rest.map((r) => {
      const who = draft.participants.find((p) => p.id === r.participantId)?.name || "?";
      const text = `${who}: ${describeRule(r, draft.items)}`;
      return { key: `${r.participantId}:${r.type}:${r.value}`, text, rules: [r], label: text };
    }),
  ];

  const setRules = (fn: (rules: Rule[]) => Rule[]) => update((d) => ({ ...d, rules: fn(d.rules) }));
  const has = (rule: Rule) => draft.rules.some((r) => sameRule(r, rule));
  const toggle = (rule: Rule) => {
    nlOwned.current = nlOwned.current.filter((r) => !sameRule(r, rule)); // 칩으로 만지면 사용자 조건이 된다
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
    // "서정, 예은 소정" 처럼 여러 명을 한 번에 넣을 수 있다. 내 이름이 비어 있어도 추가된다(입력 순서 제한 없음).
    const res = addPeople(draft!.participants, name, newId);
    if (!res.ok) {
      if (res.reason === "duplicate") setNameError({ text: `'${res.name}'은(는) 이미 있어요`, hint: `이름 뒤에 글자를 붙여 구분해 주세요 (예: ${res.name}A)` });
      return;
    }
    update((d) => ({ ...d, participants: res.participants }));
    // 이름은 보내지 않고 인원 수만 보낸다.
    track(EVENT.participantsAdded, {
      added_count: res.added,
      participant_count: res.participants.length,
    });
    setName("");
    setNameError(null);
    inputRef.current?.focus();
  }

  function remove(id: string) {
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
    setGuard(null);
    // 직전 시도가 0개·일부 반영으로 끝났다면 이번은 다시 쓴 것이다.
    if (lastOutcome.current) {
      // 문장을 고쳐서 다시 적용했는지, 같은 문장을 그대로 다시 눌렀는지 구분한다. (문장 자체는 보내지 않는다)
      track(EVENT.rulesInputRetried, {
        trigger: lastOutcome.current,
        text_changed: text.trim() !== lastApplied,
        is_sample: draft.isSample,
      });
    }
    lastOutcome.current = null;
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
        groups?: RuleGroup[];
        error?: string;
        retries?: number;
        ai?: { retries?: number; model?: string };
      } | null;
      ai = aiProps(data?.ai, data?.retries);
      if (!res.ok || !data?.rules) {
        console.error("[parse-rules] 실패", res.status, data);
        throw new Error(data?.error ?? "request_failed");
      }
      // 서버가 이미 참석자·항목·2차 영수증 여부를 검증해서 쓸 수 있는 규칙만 보낸다. 바로 반영한다.
      const rules = data.rules;
      const rejected = data.rejected ?? [];
      const reasons = [...new Set(rejected.map((r) => r.reason))];
      if (rules.length > 0) {
        // 이전에 말로 설명하기로 들어간 규칙만 새 결과로 바꾸고, 칩으로 직접 켠 조건은 유지한다.
        // (0개로 끝난 경우는 아무것도 바꾸지 않는다: 실패해도 앞서 반영한 규칙이 지워지지 않게)
        setRules((cur) => {
          const next = replaceNlRules(cur, nlOwned.current, rules);
          nlOwned.current = next.owned;
          return next.rules;
        });
        track(EVENT.conditionApplied, {
          method: "natural_language",
          rule_count: rules.length,
          condition_types: [...new Set(rules.map(conditionKind))],
          is_sample: draft.isSample,
          ...ai,
        });
      }
      // 규칙이 0개이거나 일부만 반영된 경우는 실패로 기록한다. (반영된 부분은 위 condition_applied)
      const onlyRound = reasons.length > 0 && reasons.every((r) => r === "round_unavailable");
      if (rules.length === 0) {
        reportFailure(onlyRound ? "round_unavailable" : "no_rules");
        lastOutcome.current = "zero_rules";
      } else if (rejected.length > 0) {
        reportFailure(onlyRound ? "round_unavailable" : "not_understood");
        lastOutcome.current = "partial";
      }
      setApplied({ rules, rejected, groups: data.groups ?? [] });
      setLastApplied(text.trim()); // 성공·실패 모두 입력창 문장은 그대로 둔다
      // 이름·원문 없이 개수와 이유 종류만 보낸다.
      track(EVENT.rulesPreviewViewed, {
        understood_count: rules.length,
        rejected_count: rejected.length,
        rejected_reasons: reasons,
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

  /** 반영 박스의 한 줄을 뺀다. 묶음 줄이면 묶음에 속한 규칙 전체가 한꺼번에 빠진다. */
  function removeApplied(removed: Rule[]) {
    track(EVENT.rulesPreviewEdited, {
      rule_type: conditionKind(removed[0]),
      removed_count: removed.length,
      remaining_count: appliedRules.length - removed.length,
      is_sample: draft!.isSample,
    });
    setRules((rules) => rules.filter((x) => !removed.some((r) => sameRule(x, r))));
  }

  /** "결과 보기": 마지막 적용 뒤에 문장이 바뀌었거나, 적용했는데 조건이 하나도 없으면 먼저 알려 준다. */
  function goResult() {
    if (nameMissing) {
      setNameNudge(true);
      document.getElementById("my-name")?.focus();
      return;
    }
    const t = text.trim();
    if (t && t !== lastApplied) {
      setGuard("unapplied");
      return;
    }
    if (lastApplied !== null && draft!.rules.length === 0) {
      setGuard("zero");
      return;
    }
    router.push("/new/result");
  }

  // 사람별 / 메뉴별 보기. 두 보기는 같은 exclude_item 규칙을 보여 주는 방식만 다르다. 항목이 하나뿐이면 고를 필요가 없다.
  const defaultMode = draft.receiptType === "cafe" ? "by_menu" : "by_person";
  const canPickMode = draft.items.length >= 2;
  const mode = canPickMode ? (modeChoice ?? defaultMode) : "by_person";
  const receiptKind = draft.receiptType === "cafe" ? "cafe" : "general";
  const expandAll = draft.items.length <= MENU_EXPAND_LIMIT;

  const blocker = nextBlocker({
    participants: draft.participants,
    items: draft.items,
    result,
    hasAlcoholExclusion: draft.rules.some((r) => r.type === "exclude_category" && r.value === "alcohol"),
    rules: draft.rules,
    mode,
  });
  const canNext = blocker === null;

  function changeMode(next: "by_person" | "by_menu") {
    if (next === mode) return;
    setModeChoice(next);
    setOpenMenuId(null);
    track(EVENT.eatingModeChanged, { mode: next, is_default: next === defaultMode, receipt_type: receiptKind, is_sample: draft!.isSample });
  }

  /** 메뉴별 보기에서 "전원" 칩을 눌렀을 때: 이 메뉴의 예외를 모두 푼다. */
  function pickEveryone(itemId: string) {
    const item = draft!.items.find((i) => i.id === itemId);
    if (!item) return;
    nlOwned.current = nlOwned.current.filter((r) => !(r.type === "exclude_item" && r.value === itemId));
    setRules((rules) => selectEveryone(item, rules));
  }

  /** 메뉴별 보기에서 사람 칩을 눌렀을 때. 말로 설명하기가 만든 같은 항목 규칙은 사용자 조건이 된다. */
  function pickEater(itemId: string, personId: string) {
    const item = draft!.items.find((i) => i.id === itemId);
    if (!item) return;
    const before = draft!.rules;
    const after = toggleEater(item, draft!.participants, before, personId);
    nlOwned.current = nlOwned.current.filter((r) => !(r.type === "exclude_item" && r.value === itemId));
    const added = after.filter((r) => !before.some((b) => sameRule(b, r)));
    // 조건을 새로 걸 때만 기록 (푸는 건 기록하지 않음)
    if (added.length > 0) {
      track(EVENT.conditionApplied, { method: "menu_picker", rule_count: added.length, condition_types: ["exclude_item"], is_sample: draft!.isSample });
    }
    setRules(() => after);
  }
  // 총무 이름이 비어 있는 것이 막는 이유면 결과 보기를 눌러 볼 수 있게 두고(aria-disabled), 눌렀을 때 안내한다.
  const nameMissing = names[0] === "";
  const showBlocker = blocker !== null && (!nameMissing || nameNudge);

  return (
    <main>
      <StepHeader
        step={2}
        backHref="/new/items"
        title="누가 함께했나요?"
        description="내 이름(총무)과 함께한 사람을 넣어 주세요"
      />

      {/* 1. 내 이름(총무). 조건 카드에서는 이름을 고치지 않고 여기서만 입력한다. */}
      <section aria-labelledby="me-title">
        <h2 id="me-title" className="sr-only">
          내 이름 (총무)
        </h2>
        <div className="relative">
          <label htmlFor="my-name" className="sr-only">
            내 이름 (총무)
          </label>
          <input
            id="my-name"
            className={`${inputClass} pr-16`}
            placeholder="내 이름을 입력해 주세요"
            value={draft.participants[0]?.name ?? ""}
            autoComplete="off"
            onChange={(e) => {
              const value = e.target.value;
              // 내 이름은 "결과 보기"를 누를 때만 필수로 확인한다. 이름이 생기면 그때 띄운 안내는 숨긴다.
              if (value.trim()) setNameNudge(false);
              rename(draft.participants[0].id, value);
            }}
          />
          {/* 입력칸 안쪽 오른쪽의 표시. 누를 수 없고(눌러도 입력칸이 포커스를 받음), 이름은 입력칸 라벨("내 이름 (총무)")이 이미 알려 준다. */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            <OrganizerBadge />
          </span>
        </div>
      </section>

      {/* 2. 함께한 사람 추가. 추가한 이름은 아래 조건 카드에만 쌓인다. */}
      <section aria-labelledby="people-title" className="mt-6">
        <h2 id="people-title" className="sr-only">
          함께한 사람 추가
        </h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label htmlFor="name" className="sr-only">
            함께한 사람 이름
          </label>
          <input
            id="name"
            ref={inputRef}
            className={inputClass}
            placeholder="함께한 사람 이름을 입력해 주세요"
            aria-describedby="name-hint"
            value={name}
            enterKeyHint="done"
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              setNameError(null);
            }}
          />
          <Button type="submit" disabled={!name.trim()} className="w-auto shrink-0">
            추가
          </Button>
        </form>
        {/* placeholder는 입력하면 사라지므로, 쉼표 안내는 입력 중에도 보이는 줄로 둔다 */}
        <p id="name-hint" className="mt-2 text-[length:var(--text-caption)] text-label">
          쉼표로 여러 명을 한 번에 입력할 수 있어요 (예: 서정, 예은)
        </p>
        {nameError && (
          <div className="mt-3">
            <Alert>
              <p className="font-bold">{nameError.text}</p>
              <p className="mt-1">{nameError.hint}</p>
            </Alert>
          </div>
        )}

      </section>

      {/* 3. 말로 설명하기 */}
      <section aria-labelledby="rules-title" className="mt-6">
        <h2 id="rules-title" className="mb-2 text-[15px] font-bold text-ink">
          말로 설명하기 <span className="text-[13px] font-normal text-label">(선택)</span>
        </h2>
        <div className="rounded-control border border-line bg-paper focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-ring">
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
            placeholder={nlPlaceholder(receiptKind, draft.participants, draft.items)}
            className="block w-full resize-none rounded-control bg-transparent px-4 pt-3 text-[16px] text-ink placeholder:text-hint focus:outline-none"
          />
          <div className="flex justify-end p-2">
            <Button size="action" onClick={interpret} disabled={!text.trim() || loading || !nl.ready}>
              {loading ? "적용하는 중…" : "적용하기"}
            </Button>
          </div>
        </div>
        {nl.hint && <p className="mt-2 text-[13px] text-label">{nl.hint}</p>}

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
                  <Button size="action" variant="outlineError" onClick={interpret} disabled={loading}>
                    다시 시도
                  </Button>
                ) : undefined
              }
            >
              {nlError}
            </Alert>
          </div>
        )}
        {applied && (appliedRules.length > 0 || applied.rejected.length > 0) && (
          <div className="mt-3 flex flex-col gap-3" aria-live="polite">
            {appliedRules.length > 0 && (
              <div className="rounded-surface bg-brand-soft p-4">
                <p className="text-[14px] font-bold text-brand-strong">이렇게 반영했어요</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {summaryLines.map((l) => (
                    <li key={l.key} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 text-[15px] text-ink">{l.text}</span>
                      <button
                        type="button"
                        onClick={() => removeApplied(l.rules)}
                        className={`${CONTROL_CLASS.icon} -mr-2 text-label active:bg-line-soft`}
                        aria-label={`${l.label} 빼기`}
                      >
                        <XIcon />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {appliedRules.length > 0 && zeroAmountOnly(appliedRules, draft.items) && (
              <Alert role="status">
                <p className="font-bold">금액이 바뀌지 않는 항목이에요</p>
                <p className="mt-1">메뉴 이름으로 다시 말하거나 아래에서 직접 골라 주세요</p>
              </Alert>
            )}
            {applied.rejected.length > 0 && (
              <Alert role="status">
                <p className="font-bold">반영하지 못한 부분</p>
                <ul className="mt-1 flex flex-col gap-1.5">
                  {applied.rejected.map((r) => {
                    const m = describeRejected(r);
                    return (
                      <li key={`${r.reason}:${r.ruleType ?? ""}:${r.subject ?? ""}`}>
                        {m.reason}
                        {m.alternative && <span className="block">{m.alternative}</span>}
                      </li>
                    );
                  })}
                </ul>
                {appliedRules.length === 0 && draft.rules.length > 0 && (
                  <p className="mt-1.5">이전에 반영한 조건은 그대로 두었어요</p>
                )}
                {/* 이유마다 구체적인 대안을 이미 안내했으면 일반 안내는 붙이지 않는다 */}
                {!applied.rejected.every((r) => describeRejected(r).alternative) && (
                  <p className="mt-1.5">아래 조건 버튼으로 직접 선택할 수도 있어요</p>
                )}
              </Alert>
            )}
          </div>
        )}

      </section>

      {/* 4. 참석자별 조건 카드: 내 이름(총무)을 넣으면 총무 카드부터 나타난다. */}
      {shown.length > 0 && (
      <section aria-label="참석자 목록">
        <p className="mt-6 mb-3 text-[13px] text-label">
          <span className="font-medium">
            참석자 <span className="tnum text-brand">{shown.length}</span>명
          </span>{" "}
          · 예외가 있으면 조건을 눌러 주세요
        </p>
        {canPickMode && (
          <div className="mb-3">
            <p id="mode-title" className="sr-only">
              조건 보기 방식
            </p>
            <SegmentedControl
              labelledBy="mode-title"
              value={mode}
              options={[
                { value: "by_person", label: "사람별 조건" },
                { value: "by_menu", label: "메뉴별 먹은 사람" },
              ]}
              onChange={changeMode}
            />
          </div>
        )}
        {mode === "by_menu" && expandAll && <p className="mb-2 text-[13px] text-label">메뉴마다 먹은 사람을 눌러 주세요 (기본은 전원)</p>}
        {mode === "by_menu" && (
          <ul className="flex flex-col gap-3">
            {draft.items.map((it, idx) => {
              const st = menuState(it, shown, draft.rules);
              // 메뉴가 많지 않으면 카드를 접지 않고 칩을 처음부터 보여 준다(누르는 단계 줄이기). 많으면 접힌 카드.
              const open = expandAll || openMenuId === it.id;
              const showRound = hasRound2 && (idx === 0 || draft.items[idx - 1].round !== it.round);
              const blockedByLabel = new Map<string, string[]>();
              for (const b of st.blocked) {
                const nm = shown.find((p) => p.id === b.id)?.name.trim() || "?";
                blockedByLabel.set(b.label, [...(blockedByLabel.get(b.label) ?? []), nm]);
              }
              const head = (
                <>
                  <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px] font-semibold text-ink">{it.name || "이름 없는 항목"}</span>
                        <span className={`block text-[13px] ${st.hasException ? "font-medium text-brand-strong" : "text-label"}`}>{st.summary}</span>
                      </span>
                      <span className="tnum shrink-0 text-[14px] text-body">{won(it.totalPrice)}</span>
                </>
              );
              return (
                <li key={it.id}>
                  {showRound && <p className="mb-2 text-[13px] font-medium text-label">{it.round}차</p>}
                  <div id={`menu-card-${it.id}`} className="scroll-mb-40 rounded-surface border border-line-soft px-4">
                    {expandAll ? (
                      <div className="flex min-h-14 w-full items-center gap-3 py-2.5">{head}</div>
                    ) : (
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenMenuId(open ? null : it.id)}
                        className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left"
                      >
                        {head}
                        <ChevronDown open={open} />
                      </button>
                    )}
                    {open && (
                      <div className="pb-3" role="group" aria-label={`${it.name} 먹은 사람`}>
                        {!expandAll && <p className="mb-1.5 text-[13px] text-label">먹은 사람을 눌러 주세요</p>}
                        <div className="flex flex-wrap gap-2">
                          <Chip selected={st.selectedIds.length === 0} onClick={() => pickEveryone(it.id)}>
                            전원
                          </Chip>
                          {shown.map((p) => {
                            const isBlocked = st.blocked.some((b) => b.id === p.id);
                            return (
                              <Chip
                                key={p.id}
                                selected={st.selectedIds.includes(p.id)}
                                disabled={isBlocked}
                                onClick={() => pickEater(it.id, p.id)}
                              >
                                {p.name.trim() || "이름 없음"}
                              </Chip>
                            );
                          })}
                        </div>
                        {blockedByLabel.size > 0 && (
                          <p className="mt-2 text-[13px] text-label">
                            {[...blockedByLabel].map(([label, nms]) => `${nms.join("·")}: '${label}'이라 빠져 있어요`).join(" · ")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {mode === "by_person" && (
        <ul className="flex flex-col gap-3">
          {shown.map((p) => {
            const i = draft.participants.indexOf(p); // 몇 번째 참석자인지(총무는 0)
            const dup = duplicates.has(p.name.trim());
            // 칩으로 표현되지 않는 조건(안 먹은 메뉴, 술 외 카테고리 제외)은 지울 수 있는 태그로 보여준다.
            const extra = draft.rules.filter(
              (r) =>
                r.participantId === p.id &&
                (r.type === "exclude_item" || (r.type === "exclude_category" && r.value !== "alcohol")),
            );
            const extraItemRules = extra.filter((r) => r.type === "exclude_item");
            const pickerOpen = itemPickerFor === p.id;
            // 카페처럼 메뉴가 섞이는 영수증은 안 먹은 메뉴를 맨 앞에 둔다.
            const itemChip = (
              <Chip
                key="item-picker"
                // 켜진 표시는 실제로 뺀 항목이 있을 때만. 목록을 펼치기만 한 것은 aria-expanded로 알린다.
                selected={draft.rules.some((r) => r.participantId === p.id && r.type === "exclude_item")}
                expanded={pickerOpen}
                onClick={() => setItemPickerFor(pickerOpen ? null : p.id)}
              >
                안 먹은 메뉴
              </Chip>
            );
            return (
              <li
                key={p.id}
                className={`rounded-surface border px-4 py-2.5 ${dup ? "border-error bg-error-soft" : "border-line-soft"}`}
              >
                <div className="flex items-center gap-2">
                  {i === 0 ? (
                    <p className={`flex h-10 min-w-0 flex-1 items-center truncate text-[16px] ${p.name.trim() ? "font-semibold text-ink" : "text-hint"}`}>
                      {p.name.trim() || "내 이름을 위에 입력해 주세요"}
                    </p>
                  ) : (
                    <input
                      aria-label={`${i + 1}번째 참석자 이름`}
                      placeholder="이름"
                      className="h-10 min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-ink placeholder:font-normal placeholder:text-hint focus:outline-none"
                      value={p.name}
                      onChange={(e) => rename(p.id, e.target.value)}
                    />
                  )}
                  {i === 0 ? (
                    <OrganizerBadge />
                  ) : (
                    <button
                      type="button"
                      onClick={() => remove(p.id)}
                      className={`${CONTROL_CLASS.icon} -mr-2 text-label active:bg-line-soft`}
                      aria-label={`${p.name || "참석자"} 빼기`}
                    >
                      <XIcon />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {draft.receiptType === "cafe" && itemChip}
                  {/* 영수증(모든 차수)에 술 항목이 없으면 숨긴다. 이미 걸려 있는 조건은 지울 수 있게 보여 준다. */}
                  {(hasAlcohol || has({ participantId: p.id, type: "exclude_category", value: "alcohol" })) && (
                    <Chip
                      selected={has({ participantId: p.id, type: "exclude_category", value: "alcohol" })}
                      onClick={() => toggle({ participantId: p.id, type: "exclude_category", value: "alcohol" })}
                    >
                      술 안 마심
                    </Chip>
                  )}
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
                  <div className="mt-2.5" role="group" aria-label={`${p.name || "참석자"} 안 먹은 메뉴`}>
                    <p className="mb-1.5 text-[13px] text-label">안 먹은 메뉴를 골라 주세요</p>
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
                    {/* 안 먹은 메뉴가 2개 이상이면 "메뉴 3개 안 먹음" 한 칩으로 줄이고, 누르면 안 먹은 메뉴 목록이 열려 하나씩 고칠 수 있다. */}
                    {extraItemRules.length >= 2 && (
                      <li key="item-summary">
                        <button
                          type="button"
                          onClick={() => setItemPickerFor(pickerOpen ? null : p.id)}
                          aria-expanded={pickerOpen}
                          className={`${CONTROL_CLASS.chip} bg-surface px-3 text-body`}
                        >
                          {`메뉴 ${extraItemRules.length}개 안 먹음`} <ChevronDown open={pickerOpen} />
                        </button>
                      </li>
                    )}
                    {extra
                      .filter((r) => extraItemRules.length < 2 || r.type !== "exclude_item")
                      .map((r) => (
                        <li key={`${r.type}:${r.value}`}>
                          <button
                            type="button"
                            onClick={() => setRules((rules) => rules.filter((x) => !sameRule(x, r)))}
                            className={`${CONTROL_CLASS.chip} bg-surface px-3 text-body`}
                            aria-label={`${describeRule(r, draft.items)} 조건 지우기`}
                          >
                            {describeRule(r, draft.items)} <XIcon />
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        )}
        {duplicates.size > 0 && (
          <div className="mt-3">
            <Alert>
              <p className="font-bold">{DUPLICATE_NAME_NOTICE.text}</p>
              <p className="mt-1">{DUPLICATE_NAME_NOTICE.hint}</p>
            </Alert>
          </div>
        )}
      </section>
      )}

      <BottomCTA>
        {showBlocker &&
          (blocker.hint ? (
            // 문제와 할 일이 함께 있는 안내는 상자로(첫 줄 문제, 둘째 줄 할 일). 결과 보기가 막히는 상황이라 접기 버튼은 없다.
            <div className="mb-3">
              <Alert>
                <p className="font-bold">{blocker.text}</p>
                <p className="mt-1">{blocker.hint}</p>
              </Alert>
            </div>
          ) : (
            <p className="mb-2 text-center text-[13px] font-medium text-error-text">{blocker.text}</p>
          ))}
        {guard && (
          <div className="mb-3">
            <Alert
              action={
                // 상자 안 Outlined 버튼(투명 배경, 테두리·글자는 상자 글자색)과 텍스트 버튼
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Button
                    size="action"
                    variant="outlineError"
                    onClick={() => {
                      // 아직 적용하지 않은 문장이면 바로 적용하고, 이미 적용한 문장이면 입력창으로 보낸다.
                      if (guard === "unapplied") void interpret();
                      else {
                        setGuard(null);
                        textRef.current?.focus();
                      }
                    }}
                    disabled={loading}
                  >
                    적용하기
                  </Button>
                  <TextButton tone="inherit" onClick={() => router.push("/new/result")}>
                    적용 없이 넘어가기
                  </TextButton>
                </div>
              }
            >
              <p className="font-bold">{guard === "unapplied" ? "말로 설명한 내용이 아직 적용되지 않았어요" : "적용된 조건이 없어요"}</p>
              <p className="mt-1">{guard === "unapplied" ? "이대로 넘어가면 이 내용은 반영되지 않아요" : "이대로 넘어가면 모두 똑같이 나눠요"}</p>
            </Alert>
          </div>
        )}
        <Button
          disabled={!canNext && !nameMissing}
          aria-disabled={nameMissing ? true : undefined}
                    onClick={goResult}
        >
          결과 보기
        </Button>
      </BottomCTA>
    </main>
  );
}
