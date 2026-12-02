"use client";

import { useEffect, useRef, useState } from "react";
import { BottomCTA, Button, Check, Chip, Label, StepHeader, XIcon, inputClass } from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { PersonCard } from "@/components/PersonCard";
import { useToast } from "@/components/Toast";
import { useDraft } from "@/lib/draft-store";
import { calculate, roundsOf } from "@/lib/calc";
import { settlementText, won } from "@/lib/format";
import { copyText, shareNative } from "@/lib/clipboard";
import { renderResultImage } from "@/lib/share-image";
import { track } from "@/lib/analytics";
import type { Draft, RoundingOption } from "@/lib/types";

const ROUNDING_OPTIONS: { label: string; value: RoundingOption }[] = [
  { label: "1원 단위", value: { unit: 1, mode: "floor" } },
  { label: "10원 올림", value: { unit: 10, mode: "ceil" } },
  { label: "10원 내림", value: { unit: 10, mode: "floor" } },
  { label: "100원 올림", value: { unit: 100, mode: "ceil" } },
  { label: "100원 내림", value: { unit: 100, mode: "floor" } },
];

function payload(d: Draft) {
  const account = d.account.number.trim() ? d.account : null;
  return {
    title: d.title.trim() || d.storeName || "모임",
    storeName: d.storeName,
    items: d.items,
    participants: d.participants.map((p) => ({ ...p, name: p.name.trim() })),
    rules: d.rules,
    rounding: d.rounding,
    account,
    isSample: d.isSample,
  };
}

export default function ResultPage() {
  const [draft, update] = useDraft();
  const toast = useToast();
  const [sharing, setSharing] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const linkCache = useRef<{ key: string; url: string } | null>(null);
  const viewed = useRef(false);

  useEffect(() => {
    if (draft && !viewed.current) {
      viewed.current = true;
      track("result_viewed", { sample: draft.isSample });
    }
  }, [draft]);

  if (!draft) return <DraftSkeleton />;

  const result = calculate(draft.items, draft.participants, draft.rules, draft.rounding);
  const showRounds = roundsOf(draft.items).includes(2);
  const organizer = result.people.find((p) => p.isOrganizer);
  const title = draft.title.trim() || draft.storeName || "모임";
  const accountLine = draft.account.number.trim()
    ? `${draft.account.bank} ${draft.account.number} ${draft.account.holder}`.trim()
    : undefined;

  /** 같은 내용이면 링크를 다시 만들지 않는다 */
  async function getLink(): Promise<string> {
    const body = JSON.stringify(payload(draft!));
    if (linkCache.current?.key === body) return linkCache.current.url;
    const res = await fetch("/api/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) throw new Error("save");
    const { id } = (await res.json()) as { id: string };
    const url = `${window.location.origin}/s/${id}`;
    linkCache.current = { key: body, url };
    return url;
  }

  async function onShare() {
    track("share_clicked", { sample: draft!.isSample });
    setSharing(true);
    try {
      const url = await getLink();
      const shared = await shareNative({ title: `${title} 정산이 도착했어요`, text: "내 몫 확인하기", url });
      if (!shared) {
        const ok = await copyText(url);
        toast(ok ? "링크를 복사했어요. 단톡방에 붙여 넣어 주세요" : "복사하지 못했어요. 다시 시도해 주세요");
      }
    } catch {
      toast("링크를 만들지 못했어요. 잠시 뒤에 다시 시도해 주세요");
    } finally {
      setSharing(false);
    }
  }

  async function onCopyText() {
    track("text_copied", { sample: draft!.isSample });
    let url: string | undefined;
    try {
      url = await getLink();
    } catch {
      url = undefined;
    }
    const ok = await copyText(
      settlementText({ title, result, account: accountLine ? draft!.account : null, url }),
    );
    toast(ok ? "정산 내역을 복사했어요" : "복사하지 못했어요");
  }

  async function onSaveImage() {
    track("image_saved", { sample: draft!.isSample });
    try {
      const blob = await renderResultImage({ title, result, account: accountLine });
      const file = new File([blob], `mok-${title}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `${title} 정산` });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
      if (inApp) {
        // 인앱 브라우저는 다운로드가 막히는 경우가 많아 길게 눌러 저장하도록 안내
        setImageUrl(url);
        return;
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast("이미지를 저장했어요");
    } catch {
      toast("이미지를 만들지 못했어요");
    }
  }

  const setRounding = (rounding: RoundingOption) => update((d) => ({ ...d, rounding }));
  const setAccount = (k: keyof Draft["account"], v: string) =>
    update((d) => ({ ...d, account: { ...d.account, [k]: v } }));

  return (
    <main>
      <StepHeader step={4} backHref="/new/rules" title="각자 낼 금액이에요" description="카드를 누르면 계산 근거가 보여요" />

      <div className="mb-4 flex items-end justify-between">
        <div>
          <p className="text-[13px] text-label">{title} · {result.people.length}명</p>
          <p className="amount mt-1 text-[30px]">{won(result.total)}</p>
        </div>
      </div>
      <Check ok={result.balanced}>
        {result.balanced
          ? `모두 더하면 ${won(result.sum)}, 영수증 합계와 같아요`
          : "합계가 맞지 않아요. 이전 단계에서 모든 사람이 빠진 항목이 있는지 확인해 주세요."}
      </Check>

      <ul className="mt-5 flex flex-col gap-3">
        {result.people.map((p) => (
          <PersonCard
            key={p.participantId}
            person={p}
            rules={draft.rules}
            items={draft.items}
            rounding={draft.rounding}
            showRounds={showRounds}
          />
        ))}
      </ul>

      <section className="mt-8" aria-labelledby="rounding-title">
        <h2 id="rounding-title" className="mb-1 text-[15px] font-bold text-ink">
          원 단위 처리
        </h2>
        <p className="mb-3 text-[13px] text-label">
          나누어떨어지지 않는 차액은 총무 몫에서 조정해요
          {organizer && organizer.adjustment !== 0 && ` (지금 ${organizer.adjustment > 0 ? "+" : ""}${won(organizer.adjustment)})`}
        </p>
        <div className="flex flex-wrap gap-2">
          {ROUNDING_OPTIONS.map((o) => (
            <Chip
              key={o.label}
              selected={draft.rounding.unit === o.value.unit && (o.value.unit === 1 || draft.rounding.mode === o.value.mode)}
              onClick={() => setRounding(o.value)}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="account-title">
        <h2 id="account-title" className="mb-1 text-[15px] font-bold text-ink">
          받을 계좌 <span className="text-[13px] font-normal text-label">(선택)</span>
        </h2>
        <p className="mb-3 text-[13px] text-label">입력하면 공유 링크에서 바로 복사할 수 있어요</p>
        <div className="grid grid-cols-[1fr_1fr] gap-2">
          <div>
            <Label htmlFor="bank">은행</Label>
            <input id="bank" className={inputClass} placeholder="토스뱅크" maxLength={20} value={draft.account.bank} onChange={(e) => setAccount("bank", e.target.value)} />
          </div>
          <div>
            <Label htmlFor="holder">예금주</Label>
            <input id="holder" className={inputClass} placeholder="홍길동" maxLength={20} value={draft.account.holder} onChange={(e) => setAccount("holder", e.target.value)} />
          </div>
        </div>
        <div className="mt-2">
          <Label htmlFor="number">계좌번호</Label>
          <input
            id="number"
            className={`${inputClass} tnum`}
            inputMode="numeric"
            placeholder="1000-0000-0000"
            maxLength={40}
            value={draft.account.number}
            onChange={(e) => setAccount("number", e.target.value.replace(/[^\d-]/g, ""))}
          />
        </div>
      </section>

      <BottomCTA>
        <Button onClick={onShare} disabled={!result.balanced || sharing}>
          {sharing ? "링크 만드는 중…" : "정산 내역 공유하기"}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" className="min-h-11 text-[14px]" onClick={onCopyText} disabled={!result.balanced}>
            텍스트 복사
          </Button>
          <Button variant="ghost" className="min-h-11 text-[14px]" onClick={onSaveImage} disabled={!result.balanced}>
            이미지 저장
          </Button>
        </div>
      </BottomCTA>

      {imageUrl && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-6" role="dialog" aria-modal="true" aria-label="결과 이미지">
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(imageUrl);
              setImageUrl(null);
            }}
            className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full text-white"
            aria-label="닫기"
          >
            <XIcon size={24} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={`${title} 정산 결과 이미지`} className="max-h-[75vh] w-auto rounded-lg" />
          <p className="mt-4 text-[15px] text-white">이미지를 길게 눌러 저장해 주세요</p>
        </div>
      )}
    </main>
  );
}
