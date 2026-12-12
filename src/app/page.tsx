"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { useReceiptUpload } from "@/components/ReceiptUpload";
import { BottomCTA, Button, resetStepProgress } from "@/components/ui";
import { SampleSheet } from "@/components/SampleSheet";
import { PREVIEW_CARD } from "@/lib/preview";
import { receiptToItems, resetDraft } from "@/lib/draft-store";
import { SAMPLES, SAMPLE_PEOPLE, type SampleKind } from "@/lib/sample";
import { newId } from "@/lib/format";
import { setReceiptPhoto } from "@/lib/receipt-photos";
import { EVENT, track } from "@/lib/analytics";

export default function Home() {
  const router = useRouter();
  resetStepProgress();
  /** 샘플 고르기 창이 열려 있는지 */
  const [pickingSample, setPickingSample] = useState(false);
  const sampleTrigger = useRef<HTMLButtonElement>(null);
  /** 샘플 결과의 "내 영수증으로 해 보기"로 온 경우: 안내 한 줄은 계속, 강조 링은 한 번(2초)만 */
  const [fromSample, setFromSample] = useState(false);
  const [ring, setRing] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("from") !== "sample") return;
    // 주소에서 표시를 지워서 새로고침하면 다시 강조되지 않게 한다.
    window.history.replaceState(null, "", window.location.pathname);
    const start = setTimeout(() => {
      setFromSample(true);
      setRing(true);
    }, 0);
    const end = setTimeout(() => setRing(false), 2000);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, []);
  const upload = useReceiptUpload({
    navigates: true,
    onRecognized: (receipt, photo) => {
      resetDraft({
        storeName: receipt.storeName,
        receiptType: receipt.receipt_type,
        title: receipt.storeName,
        receiptTotals: { 1: receipt.total || null },
        items: receiptToItems(receipt, 1),
      });
      setReceiptPhoto(1, photo); // 메모리에만 둔다(새로고침하면 사라짐)
      router.push("/new/items");
    },
    onManual: () => {
      resetDraft();
      router.push("/new/items");
    },
  });

  const startSample = (kind: SampleKind) => {
    track(EVENT.sampleStarted, { sample_type: kind });
    const { title, receipt } = SAMPLES[kind];
    resetDraft({
      isSample: true,
      title,
      storeName: receipt.storeName,
      receiptType: receipt.receipt_type,
      receiptTotals: { 1: receipt.total },
      items: receiptToItems(receipt, 1),
      participants: SAMPLE_PEOPLE.map((name) => ({ id: newId(), name })),
    });
    router.push("/new/items");
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center">
        <Logo height={22} />
      </header>

      <section className="flex flex-1 flex-col justify-center pb-6">
        <h1 className="text-[32px] leading-[1.3] font-bold tracking-tight text-ink">
          영수증을 찍으면
          <br />
          <span className="text-brand">각자 몫</span>만 알려드릴게요
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-body">
          술 안 마신 사람, 2차만 온 사람까지.
          <br />
          AI가 항목을 읽고 정산 내역까지 보여드려요
        </p>

        <ReceiptPreview />
      </section>

      <BottomCTA>
        {fromSample && <p className="text-center text-[13px] text-body">영수증 사진을 올리면 바로 시작해요</p>}
        <Button
          onClick={upload.open}
          disabled={upload.busy}
          className={ring ? "animate-nudge motion-reduce:animate-nudge-ring" : ""}
        >
          영수증 등록하기
        </Button>
        <Button ref={sampleTrigger} variant="ghost" onClick={() => setPickingSample(true)} aria-haspopup="dialog">
          샘플 영수증으로 체험하기
        </Button>
        <p className="pt-1 text-center text-[13px] text-label">
          똑같이 나누면 카카오페이·토스 정산하기가 더 빨라요
        </p>
      </BottomCTA>
      {upload.element}
      <SampleSheet
        open={pickingSample}
        onClose={() => {
          setPickingSample(false);
          // 닫으면 열었던 버튼으로 포커스를 돌려준다 (키보드·스크린리더 사용자가 위치를 잃지 않게)
          requestAnimationFrame(() => sampleTrigger.current?.focus());
        }}
        onPick={(kind) => {
          setPickingSample(false);
          startSample(kind);
        }}
      />
    </main>
  );
}

/** 첫 화면 일러스트: 결과 카드 미리보기 (이미지 없이 그려 LCP를 가볍게). 내용은 lib/preview.ts */
function ReceiptPreview() {
  return (
    <div className="receipt mt-10 px-5" aria-hidden="true">
      <p className="text-[13px] font-medium text-label">{PREVIEW_CARD.title}</p>
      <div className="dashed my-3" />
      <ul className="flex flex-col gap-3">
        {PREVIEW_CARD.rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between">
            <span className="text-[15px] text-ink">
              {r.name}
              {r.note && (
                <span className="ml-2 rounded-chip bg-paper px-1.5 py-0.5 text-[12px] text-label">{r.note}</span>
              )}
            </span>
            <span className="amount text-[17px]">{r.amount}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
