"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BottomCTA, Button, Check, Label, SegmentedControl, StepHeader, TextButton, XIcon, inputClass } from "@/components/ui";
import { BankField } from "@/components/BankField";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { PersonCard } from "@/components/PersonCard";
import { TrustQuestion } from "@/components/TrustQuestion";
import { useToast } from "@/components/Toast";
import { useDraft } from "@/lib/draft-store";
import { resultStepRedirect } from "@/lib/flow-guard";
import { calculate, roundsOf } from "@/lib/calc";
import { roundingExplanation, won } from "@/lib/format";
import { canShareLink, copyText, shareNative } from "@/lib/clipboard";
import { renderResultImage } from "@/lib/share-image";
import { startBusyIndicator } from "@/lib/busy-indicator";
import { chooseSaveRoute, downloadFile, isValidImageFile } from "@/lib/save-image";
import { MAX_LINK_CHARS, encodeShare } from "@/lib/share";
import { EVENT, totalRange, track } from "@/lib/analytics";
import type { Draft, RoundingUnit } from "@/lib/types";

const ROUNDING_OPTIONS: { label: string; unit: RoundingUnit }[] = [
  { label: "그대로", unit: 1 },
  { label: "10원 단위", unit: 10 },
  { label: "100원 단위", unit: 100 },
];

/** 정산을 새로 시작하면(sessionId가 바뀌면) 화면 안의 임시 상태까지 새로 시작한다. */
export default function ResultPage() {
  const [draft] = useDraft();
  return <ResultScreen key={draft?.sessionId ?? "loading"} />;
}

function ResultScreen() {
  const [draft, update] = useDraft();
  const toast = useToast();
  const router = useRouter();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [savingImage, setSavingImage] = useState(false); // 스피너 표시(1초 넘게 걸릴 때만)
  const [pressedImage, setPressedImage] = useState(false); // 누른 순간부터 눌림 상태(스피너가 뜨기 전에도)
  const savingRef = useRef(false);
  const sharingRef = useRef(false);
  const preparedImage = useRef<{ key: string; blob: Blob } | null>(null);
  const viewed = useRef(false);

  // 참석자 화면의 "결과 보기"가 켜지는 조건을 채우지 못한 상태(새로고침·뒤로 가기·주소 직접 입력·저장된 상태 복원)면 돌려보낸다.
  const redirectTo = draft ? resultStepRedirect(draft) : null;
  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  useEffect(() => {
    if (draft && !redirectTo && !viewed.current) {
      viewed.current = true;
      track(EVENT.resultViewed, {
        participant_count: draft.participants.length,
        total_range: totalRange(draft.items.reduce((sum, i) => sum + i.totalPrice, 0)),
        is_sample: draft.isSample,
      });
    }
  }, [draft, redirectTo]);

  // 화면에 필요한 값은 결과 화면이 뜰 때(그리고 입력이 바뀔 때) 미리 준비한다.
  // 공유 링크와 정산 이미지를 눌러서 만들면, 공유창을 부르기 전에 시간이 걸려 브라우저가 "누른 동작"을 인정하지 않을 수 있다.
  const view = useMemo(() => {
    if (!draft || redirectTo) return null;
    const result = calculate(draft.items, draft.participants, draft.rules, draft.rounding);
    const title = draft.title.trim() || draft.storeName || "모임";
    const accountLine = draft.account.number.trim()
      ? `${draft.account.bank} ${draft.account.number} ${draft.account.holder}`.trim()
      : undefined;
    const id = encodeShare({
      title,
      items: draft.items,
      participants: draft.participants.map((p) => ({ ...p, name: p.name.trim() })),
      rules: draft.rules,
      rounding: draft.rounding,
      account: draft.account.number.trim() ? draft.account : null,
      isSample: draft.isSample,
    });
    const shareUrl = id.length > MAX_LINK_CHARS ? null : `${window.location.origin}/s/${id}`;
    const imageArgs = {
      title,
      result,
      rules: draft.rules,
      items: draft.items,
      account: accountLine ? draft.account : null,
      rounding: draft.rounding,
    };
    return { result, title, accountLine, shareUrl, imageArgs, imageKey: JSON.stringify(imageArgs) };
  }, [draft, redirectTo]);

  // 정산 이미지도 미리 만들어 둔다. 입력(imageKey)이 같을 때만 쓰고, 금액이 바뀌면 옛 이미지는 버린다.
  const imageKey = view?.imageKey ?? null;
  useEffect(() => {
    if (!view) return;
    let alive = true;
    const timer = setTimeout(() => {
      renderResultImage(view.imageArgs)
        .then((blob) => {
          if (alive) preparedImage.current = { key: view.imageKey, blob };
        })
        .catch(() => {}); // 실패하면 누를 때 다시 만든다
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey]);

  if (!draft || redirectTo || !view) return <DraftSkeleton />;

  const { result, title, shareUrl } = view;
  const showRounds = roundsOf(draft.items).includes(2);
  const roundingNote = roundingExplanation(draft.rounding);

  async function onShare() {
    if (sharingRef.current) return; // 공유창이 열려 있는 동안 다시 눌러도 무시한다
    const canShare = canShareLink();
    track(EVENT.shareClicked, { method: canShare ? "web_share" : "link_copy", is_sample: draft!.isSample });
    if (!shareUrl) {
      toast("항목이 너무 많아 링크를 만들 수 없어요");
      return;
    }
    sharingRef.current = true;
    try {
      // 미리 만들어 둔 링크로, 누른 바로 그 순간 공유창을 부른다(그 사이에 await 없음).
      const shared = await shareNative(shareUrl);
      if (shared === "shared") {
        track(EVENT.shareCompleted, { method: "web_share", is_sample: draft!.isSample });
        return;
      }
      if (shared === "cancelled") return; // 사용자가 공유창을 닫음: 안내 없이 원래대로
      // 복사로 대신하는 경우: 공유 기능이 없는 환경(PC·인앱 브라우저)은 그냥 복사, 공유를 열다 실패했으면 이유를 알린다
      const ok = await copyText(shareUrl);
      if (ok) track(EVENT.shareCompleted, { method: "link_copy", is_sample: draft!.isSample });
      toast(
        ok
          ? shared === "failed"
            ? "공유창을 열지 못해서 링크를 복사했어요"
            : "링크를 복사했어요"
          : "복사하지 못했어요. 다시 시도해 주세요",
      );
    } finally {
      sharingRef.current = false;
    }
  }

  async function onSaveImage() {
    if (savingRef.current) return; // 누른 순간부터 다시 눌러도 무시한다(스피너가 보이든 안 보이든 중복 클릭 방지)
    savingRef.current = true;
    track(EVENT.imageSaved, { is_sample: draft!.isSample });
    setPressedImage(true); // 눌렀다는 것은 바로 보여 준다(눌림 색 + 비활성)
    // 1초 안에 끝나면 스피너를 보여 주지 않고, 넘어서 뜨면 최소 0.5초는 유지한다(깜빡임 방지)
    const busy = startBusyIndicator(setSavingImage);
    // 눌림 상태는 스피너가 꺼질 때(안 떴으면 작업이 끝날 때) 같이 풀린다
    const finish = () => busy.finish().then(() => setPressedImage(false));
    // 미리 만들어 둔 이미지(입력이 같을 때만)가 있으면 기다림 없이 바로 공유창으로 간다
    const prepared = preparedImage.current?.key === view!.imageKey ? preparedImage.current.blob : null;
    // 없으면, 눌림 색이 화면에 먼저 그려진 뒤에 무거운 그리기를 시작한다(그리기가 화면을 먼저 멈추면 눌린 게 늦게 보인다)
    if (!prepared) await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try {
      const blob = prepared ?? (await renderResultImage(view!.imageArgs));
      void finish(); // 이미지가 다 만들어졌다. 공유·저장은 기다리지 않고 바로 진행한다(스피너는 최소 시간만 더 남는다)
      const file = new File([blob], `mok-${title}.png`, { type: "image/png" });
      if (!isValidImageFile(file)) throw new Error("empty-image"); // 비었거나 이미지가 아니면 저장한 것처럼 알리지 않는다
      // 폰(터치)은 공유 창, PC(마우스)는 공유 창 없이 바로 다운로드. 브라우저 이름(UA)이 아니라 입력 방식으로 가른다.
      const route = chooseSaveRoute({
        coarsePointer: window.matchMedia("(pointer: coarse)").matches,
        canShareFiles: typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }),
      });
      if (route === "share") {
        try {
          await navigator.share({ files: [file] }); // 파일만 넘긴다(title·text를 주면 카톡에 텍스트 메시지가 따로 간다). 공유 창이 결과: 스낵바는 없다
          track(EVENT.imageSaveCompleted, { save_route: "share", is_sample: draft!.isSample });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return; // 사용자가 공유 창을 닫음: 안내 없이 원래대로
          // 그 밖의 공유 실패는 아래 다운로드로 넘어간다
        }
      }
      if (/KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)) {
        // 인앱 브라우저는 다운로드가 막히는 경우가 많아 길게 눌러 저장하도록 안내(화면에 이미지를 띄운다)
        setImageUrl(URL.createObjectURL(file));
        return;
      }
      // 파일로 내려받기: 내려받기를 시작하지 못하면 실패로 알린다. 성공 스낵바는 스피너가 꺼진 뒤에
      if (!downloadFile(file)) throw new Error("download-failed");
      track(EVENT.imageSaveCompleted, { save_route: "download", is_sample: draft!.isSample });
      await finish();
      toast("이미지를 저장했어요");
    } catch {
      await finish(); // 실패 안내도 스피너가 꺼진 뒤에
      toast("이미지를 만들지 못했어요");
    } finally {
      savingRef.current = false; // 공유 창이 닫힐 때까지 다시 시작하지 않는다
      void finish();
    }
  }

  const setAccount = (k: keyof Draft["account"], v: string) =>
    update((d) => ({ ...d, account: { ...d.account, [k]: v } }));

  return (
    <main>
      <StepHeader
        step={3}
        backHref="/new/people"
        title="각자의 몫을 계산했어요"
        description="이름을 누르면 내 정산 내역을 볼 수 있어요"
      />

      <div className="mb-4">
        <p className="amount text-[length:var(--text-total)]">{won(result.total)}</p>
        <p className="mt-1 text-[length:var(--text-caption)] text-label">
          {title} · {result.people.length}명
        </p>
      </div>
      <Check ok={result.balanced}>
        {result.balanced
          ? `모두 더하면 ${won(result.sum)}, 영수증 합계와 같아요`
          : "합계가 맞지 않아요. 이전 단계에서 모든 사람이 빠진 항목이 있는지 확인해 주세요."}
      </Check>

      <section className="mt-6" aria-labelledby="rounding-title">
        <h2 id="rounding-title" className="mb-3 text-[15px] font-bold text-ink">
          원 단위 처리
        </h2>
        <SegmentedControl
          labelledBy="rounding-title"
          value={draft.rounding.unit}
          options={ROUNDING_OPTIONS.map((o) => ({ value: o.unit, label: o.label }))}
          onChange={(unit) => {
            if (unit === draft.rounding.unit) return;
            track(EVENT.roundingChanged, { unit, is_sample: draft.isSample });
            update((d) => ({ ...d, rounding: { unit } }));
          }}
        />
        <p className="tnum mt-2 text-[13px] text-label" aria-live="polite">
          {roundingNote}
        </p>
      </section>

      <ul className="mt-6 flex flex-col gap-3">
        {result.people.map((p) => (
          <PersonCard
            key={p.participantId}
            person={p}
            rules={draft.rules}
            items={draft.items}
            rounding={draft.rounding}
            showRounds={showRounds}
            onOpen={() =>
              track(EVENT.breakdownOpened, {
                is_payer: p.isOrganizer,
                has_condition: draft.rules.some((r) => r.participantId === p.participantId),
                is_sample: draft.isSample,
              })
            }
          />
        ))}
      </ul>

      <div className="mt-8">
        <TrustQuestion isSample={draft.isSample} />
      </div>


      <section className="mt-8" aria-labelledby="account-title">
        <h2 id="account-title" className="mb-1 text-[15px] font-bold text-ink">
          받을 계좌 <span className="text-[13px] font-normal text-label">(선택)</span>
        </h2>
        <p className="mb-3 text-[13px] text-label">입력하면 공유 링크에서 바로 복사할 수 있어요</p>
        <div className="grid grid-cols-[1fr_1fr] gap-2">
          <div>
            <Label htmlFor="bank">은행</Label>
            <BankField value={draft.account.bank} onChange={(bank) => setAccount("bank", bank)} />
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
        <Button onClick={onShare} disabled={!result.balanced}>
          정산 내역 공유하기
        </Button>
        {draft.isSample ? (
          // 샘플로 체험한 정산이면 "처음으로" 대신 실제 영수증으로 이어지게 한다. (영수증 등록 화면 = 첫 화면)
          // 신뢰 질문의 선택 색(연한 메인)과 겹치지 않게 "처음으로 돌아가기"와 같은 흰 바탕 테두리 스타일
          <Button
            variant="ghost"
            onClick={() => {
              track(EVENT.sampleToRealClicked, { sample_type: draft.receiptType === "cafe" ? "cafe" : "restaurant" });
              // 이 버튼으로 온 것만 첫 화면에서 "영수증 등록하기"를 강조한다 (새로고침·직접 접속은 해당 없음)
              router.push("/?from=sample");
            }}
          >
            내 영수증으로 해 보기
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => router.push("/")}>
            처음으로 돌아가기
          </Button>
        )}
        <TextButton onClick={onSaveImage} disabled={!result.balanced} loading={savingImage} pressed={pressedImage} loadingLabel="이미지 만드는 중…">
          이미지로 저장하기
        </TextButton>
        {/* 스크린리더용 진행 안내(버튼 글자가 바뀌어도 읽히도록 항상 있는 영역의 내용만 바꾼다) */}
        <span role="status" aria-live="polite" className="sr-only">
          {savingImage ? "이미지 만드는 중" : ""}
        </span>
      </BottomCTA>

      {imageUrl && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-snackbar p-6" role="dialog" aria-modal="true" aria-label="결과 이미지">
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(imageUrl);
              setImageUrl(null);
            }}
            className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-control text-on-brand"
            aria-label="닫기"
          >
            <XIcon />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={`${title} 정산 결과 이미지`} className="max-h-[75vh] w-auto rounded-surface" />
          <p className="mt-4 text-[15px] text-on-brand">이미지를 길게 눌러 저장해 주세요</p>
        </div>
      )}
    </main>
  );
}
