"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Settlement } from "@/lib/types";
import { PersonBreakdown, PersonCard } from "@/components/PersonCard";
import { Button, Check } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { copyText } from "@/lib/clipboard";
import { roundingExplanation, won } from "@/lib/format";
import { roundsOf } from "@/lib/calc";
import { EVENT, track } from "@/lib/analytics";

export function ShareView({ settlement: s }: { settlement: Settlement }) {
  const [selected, setSelected] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  const tracked = useRef(false);
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    track(EVENT.shareLinkOpened, { participant_count: s.participants.length, is_sample: s.isSample });
  }, [s.isSample, s.participants.length]);
  const me = s.result.people.find((p) => p.participantId === selected) ?? null;
  const organizer = s.result.people.find((p) => p.isOrganizer);
  const showRounds = roundsOf(s.items).includes(2);
  // 10원·100원 단위로 올렸다면 결과 화면과 같은 설명을 보여 준다. (그대로면 없음)
  const roundingNote = roundingExplanation(s.rounding, s.result.people.find((p) => p.isOrganizer));
  const expires = new Date(s.expiresAt);

  async function copyAccount() {
    if (!s.account) return;
    const ok = await copyText(`${s.account.bank} ${s.account.number}`.trim());
    toast(ok ? "계좌번호를 복사했어요" : "복사하지 못했어요. 길게 눌러 복사해 주세요");
  }

  return (
    <div className="pt-2">
      <p className="text-[14px] text-label">
        총무 {organizer?.name}님이 보낸 정산 · {s.participants.length}명
      </p>
      <h1 className="mt-1 text-[26px] leading-tight font-bold text-ink">{s.title} 정산이 도착했어요</h1>

      <section className="mt-8" aria-labelledby="pick-title">
        <h2 id="pick-title" className="mb-3 text-[15px] font-bold text-ink">
          내 이름을 선택해 주세요
        </h2>
        <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="pick-title">
          {s.participants.map((p) => {
            const on = p.id === selected;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                // 선택된 이름을 다시 누르면 선택이 풀리고 처음 상태로 돌아간다.
                onClick={() => setSelected(on ? null : p.id)}
                className={`min-h-12 truncate rounded-xl border px-2 text-[15px] font-medium transition-colors ${
                  on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink active:bg-gray-50"
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </section>

      {me && (
        <section className="mt-8" aria-live="polite">
          <p className="text-[15px] text-label">{me.name}님의 몫</p>
          <p className="amount mt-1 text-[40px] text-brand">{won(me.amount)}</p>
          {me.amount === 0 && <p className="mt-1 text-[15px] text-body">보낼 돈이 없어요</p>}

          {/* 위쪽에는 큰 금액 아래에 항목 내역만 바로 보여 준다. (이름+금액 줄은 아래 전체 정산 내역에 있다) */}
          <div className="receipt mt-5 rounded-sm px-5">
            <PersonBreakdown
              person={me}
              rules={s.rules}
              rounding={s.rounding}
              showRounds={showRounds}
              showTotal={false}
            />
          </div>

          {me.isOrganizer && (
            <p className="mt-4 text-[14px] text-label">총무님은 먼저 결제했으니 따로 보낼 필요가 없어요.</p>
          )}
        </section>
      )}

      {/* 이름을 고르기 전에도 보이는 카드. 계좌를 입력하지 않은 정산이거나 내 몫이 0원이면 숨긴다. 순서: 이름 선택 → (선택 시) 내 몫 → 보낼 곳 */}
      {s.account && !(me && me.amount === 0) && (
        <section className="mt-6" aria-labelledby="account-title">
          <div className="rounded-2xl border border-line p-4">
            <h2 id="account-title" className="text-[13px] font-normal text-label">
              보낼 곳
            </h2>
            <p className="tnum mt-1 text-[17px] font-semibold text-ink">
              {s.account.bank} {s.account.number}
            </p>
            {s.account.holder && <p className="text-[14px] text-body">{s.account.holder}</p>}
            <Button variant="secondary" className="mt-3" onClick={copyAccount}>
              계좌번호 복사하기
            </Button>
          </div>
        </section>
      )}

      <section className="mt-10" aria-labelledby="all-title">
        <h2 id="all-title" className="mb-3 text-[15px] font-bold text-ink">
          전체 정산 내역
        </h2>
        <Check ok={s.result.balanced}>모두 더하면 {won(s.result.sum)}, 영수증 합계와 같아요</Check>
        {roundingNote.length > 0 && (
          <div className="tnum mt-2 text-[13px] text-label">
            {roundingNote.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
        <ul className="mt-3 flex flex-col gap-3">
          {s.result.people.map((p) => (
            <PersonCard
              key={p.participantId}
              person={p}
              rules={s.rules}
              items={s.items}
              rounding={s.rounding}
              showRounds={showRounds}
              isMe={p.participantId === selected}
            />
          ))}
        </ul>
      </section>

      <p className="mt-8 text-center text-[12px] text-label">
        이 링크는 {expires.getMonth() + 1}월 {expires.getDate()}일까지 열려요
      </p>
      <div className="mt-6 mb-12">
        <Button
          variant="ghost"
          onClick={() => {
            track(EVENT.sharePageCtaClicked, { is_sample: s.isSample });
            router.push("/");
          }}
        >
          MOK으로 나도 정산하기
        </Button>
      </div>
    </div>
  );
}
