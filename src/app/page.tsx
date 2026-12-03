"use client";

import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { useReceiptUpload } from "@/components/ReceiptUpload";
import { BottomCTA, Button, resetStepProgress } from "@/components/ui";
import { receiptToItems, resetDraft } from "@/lib/draft-store";
import { SAMPLE_PEOPLE, SAMPLE_RECEIPT } from "@/lib/sample";
import { newId } from "@/lib/format";
import { EVENT, track } from "@/lib/analytics";

export default function Home() {
  const router = useRouter();
  resetStepProgress();
  const upload = useReceiptUpload({
    onRecognized: (receipt) => {
      resetDraft({
        storeName: receipt.storeName,
        receiptType: receipt.receipt_type,
        title: receipt.storeName,
        receiptTotals: { 1: receipt.total || null },
        items: receiptToItems(receipt, 1),
      });
      router.push("/new/items");
    },
    onManual: () => {
      resetDraft();
      router.push("/new/items");
    },
  });

  const startSample = () => {
    track(EVENT.sampleStarted, {});
    resetDraft({
      isSample: true,
      title: "동아리 회식",
      storeName: SAMPLE_RECEIPT.storeName,
      receiptTotals: { 1: SAMPLE_RECEIPT.total },
      items: receiptToItems(SAMPLE_RECEIPT, 1),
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
        <h1 className="text-[30px] leading-[1.3] font-extrabold tracking-tight text-ink">
          영수증을 찍으면
          <br />
          <span className="text-brand">각자 몫</span>만 알려드릴게요
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-body">
          술 안 마신 사람, 2차만 온 사람까지.
          <br />
          AI가 항목을 읽고 계산 근거까지 보여드려요
        </p>

        <ReceiptPreview />
      </section>

      <BottomCTA>
        <Button onClick={upload.open} disabled={upload.busy}>
          영수증 등록하기
        </Button>
        <Button variant="ghost" onClick={startSample}>
          샘플 영수증으로 체험하기
        </Button>
        <p className="pt-1 text-center text-[13px] text-label">
          똑같이 나누면 카카오페이·토스 정산하기가 더 빨라요
        </p>
      </BottomCTA>
      {upload.element}
    </main>
  );
}

/** 첫 화면 일러스트: 결과 카드 미리보기 (이미지 없이 그려 LCP를 가볍게) */
function ReceiptPreview() {
  const rows = [
    { name: "민지", note: "술 안 마심", amount: "28,250원" },
    { name: "지훈", note: "2차만", amount: "14,000원" },
    { name: "나", note: "총무", amount: "47,751원" },
  ];
  return (
    <div className="receipt mt-10 rounded-sm px-5" aria-hidden="true">
      <p className="text-[13px] font-medium text-label">동아리 회식 · 3명</p>
      <div className="dashed my-3" />
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between">
            <span className="text-[15px] text-ink">
              {r.name}
              <span className="ml-2 rounded-md bg-white px-1.5 py-0.5 text-[12px] text-label">
                {r.note}
              </span>
            </span>
            <span className="amount text-[17px]">{r.amount}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
