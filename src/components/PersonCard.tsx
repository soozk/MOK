"use client";

import { useState } from "react";
import type { PersonResult, RoundingOption, Rule, Item } from "@/lib/types";
import { breakdownDisplay, signedWon } from "@/lib/breakdown-rows";
import { describeRuleSet, won } from "@/lib/format";
import { ChevronDown, MeBadge, OrganizerBadge } from "./ui";

/** 사람별 금액 카드. 펼치면 어떤 항목을 몇 명이 나눴는지 근거를 보여준다. */
export function PersonCard({
  person,
  rules,
  items,
  rounding,
  showRounds,
  defaultOpen = false,
  highlight = false,
  isMe = false,
  onOpen,
}: {
  person: PersonResult;
  rules: Rule[];
  items: Item[];
  rounding: RoundingOption;
  showRounds: boolean;
  defaultOpen?: boolean;
  highlight?: boolean;
  /** 공유 화면에서 내 줄이면 "나" 표시를 붙인다 */
  isMe?: boolean;
  /** 근거를 펼칠 때(닫을 때는 아님) 호출 */
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const mine = rules.filter((r) => r.participantId === person.participantId);
  // 접혀 있으면 한 줄로 줄이고("메뉴 3개 안 먹음"), 펼치면 전부 줄바꿈해서 보여 준다.
  const tags = describeRuleSet(mine, items, !open);

  return (
    <li className={`receipt rounded-sm px-5 ${highlight ? "ring-0" : ""}`}>
      <button
        type="button"
        onClick={() => {
          if (!open) onOpen?.();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className="flex w-full items-center gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[length:var(--text-name)] leading-6 font-semibold text-ink">
            <span>{person.name}</span>
            {isMe && <MeBadge />}
            {person.isOrganizer && <OrganizerBadge />}
          </div>
          {tags.length > 0 && (
            <p className={`mt-0.5 text-[length:var(--text-caption)] text-label ${open ? "" : "truncate"}`}>{tags.join(" · ")}</p>
          )}
        </div>
        <span className={`amount ${highlight ? "text-[28px] text-brand" : "text-[length:var(--text-amount)]"}`}>{won(person.amount)}</span>
        <span className="text-label">
          <ChevronDown open={open} />
        </span>
      </button>

      {open && (
        <div className="mt-3">
          <div className="dashed mb-3" />
          <PersonBreakdown person={person} rules={rules} rounding={rounding} showRounds={showRounds} />
        </div>
      )}
    </li>
  );
}

/**
 * 항목별 근거(어떤 항목을 몇 명이 나눴는지)와 원 단위 처리 내역. 카드를 펼쳤을 때, 또는 공유 화면 위쪽 "내 몫" 아래에 그대로 쓴다.
 * showTotal이 false면 마지막 "내 몫" 줄을 빼서, 바로 위의 큰 금액과 겹치지 않게 한다.
 */
export function PersonBreakdown({
  person,
  rules,
  rounding,
  showRounds,
  showTotal = true,
}: {
  person: PersonResult;
  rules: Rule[];
  rounding: RoundingOption;
  showRounds: boolean;
  showTotal?: boolean;
}) {
  const roundNotes = rules
    .filter((r) => r.participantId === person.participantId && r.type === "only_round")
    .map((r) => `${r.value}차만 참석 · ${r.value === 1 ? 2 : 1}차 항목 제외`);
  // 항목 줄은 원 단위로 반올림해서 보여 주고, 줄 합계와 내 몫의 차이는 아래에 별도 줄로 보여 준다.
  const display = breakdownDisplay(person, rounding);
  const shownOf = new Map(display.lines.map((l) => [l.itemId, l.shown]));

  return (
    <>
      {roundNotes.map((note) => (
        <p key={note} className="mb-2 text-[13px] font-medium text-body">
          {note}
        </p>
      ))}
      {person.lines.length === 0 ? (
        <p className="text-[14px] text-label">이번 정산에서 빠졌어요</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {person.lines.map((l) => (
            <li key={l.itemId} className="flex items-start justify-between gap-3 text-[14px]">
              <div className="min-w-0">
                <p className="text-body">
                  {showRounds && <span className="mr-1 text-[12px] text-label">{l.round}차</span>}
                  {l.name}
                  {l.kind === "fee" && <span className="ml-1 text-[12px] text-label">균등</span>}
                </p>
                <p className="tnum text-[12px] text-label">
                  {won(l.totalPrice)} ÷ {l.sharedBy}명
                </p>
              </div>
              <span className="tnum shrink-0 font-medium text-ink">{won(shownOf.get(l.itemId) ?? Math.round(l.share))}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="dashed my-3" />
      <dl className="flex flex-col gap-1.5 text-[13px]">
        {display.subWonDiff !== 0 && (
          <div className="flex justify-between">
            <dt className="text-label">원 미만 정리</dt>
            <dd className="tnum text-body">{signedWon(display.subWonDiff)}</dd>
          </div>
        )}
        {display.unitDiff !== 0 && (
          <div className="flex justify-between">
            <dt className="text-label">{rounding.unit}원 단위 정리</dt>
            <dd className="tnum text-body">{signedWon(display.unitDiff)}</dd>
          </div>
        )}
        {person.isOrganizer && person.adjustment !== 0 && (
          <div className="flex justify-between">
            <dt className="text-label">나누어떨어지지 않는 차액 조정</dt>
            <dd className="tnum text-body">{signedWon(person.adjustment)}</dd>
          </div>
        )}
        {showTotal && (
          <div className="flex justify-between">
            <dt className="font-medium text-ink">내 몫</dt>
            <dd className="amount">{won(person.amount)}</dd>
          </div>
        )}
      </dl>
    </>
  );
}
