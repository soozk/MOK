import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getSettlement, store } from "@/lib/db";
import { Logo } from "@/components/Logo";
import { ShareView } from "./ShareView";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = await getSettlement(id);
  const title = s ? `${s.title} 정산이 도착했어요` : "이미 정산이 끝났어요";
  const description = s ? "내 이름을 누르고 내 몫과 계산 근거를 확인해요" : "MOK (몫)";
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function SharePage({ params }: Props) {
  return (
    <main className="pb-10">
      <header className="flex h-14 items-center">
        <Link href="/" aria-label="MOK 처음으로">
          <Logo height={20} />
        </Link>
      </header>
      <Suspense fallback={<ShareSkeleton />}>
        <ShareContent params={params} />
      </Suspense>
    </main>
  );
}

async function ShareContent({ params }: Props) {
  const { id } = await params;
  const s = await getSettlement(id);
  if (!s) return <Expired />;
  // 공유 링크 열람 수 (보조 지표)
  await store.incrViews(id).catch(() => {});
  return <ShareView settlement={s} />;
}

function Expired() {
  return (
    <div className="flex flex-col items-center pt-24 text-center">
      <div className="receipt w-full rounded-sm px-6 py-4">
        <p className="text-[22px] font-bold text-ink">이미 정산이 끝났어요.</p>
        <p className="mt-2 text-[15px] text-label">공유 링크는 만든 날부터 30일 동안만 열려요.</p>
      </div>
      <Link
        href="/"
        className="mt-10 flex min-h-12 w-full items-center justify-center rounded-2xl bg-brand text-[16px] font-semibold text-white"
      >
        나도 정산하기
      </Link>
    </div>
  );
}

function ShareSkeleton() {
  return (
    <div className="pt-6" aria-busy="true" aria-label="불러오는 중">
      <div className="skeleton h-8 w-2/3" />
      <div className="skeleton mt-3 h-4 w-1/3" />
      <div className="mt-8 grid grid-cols-3 gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton h-12" />
        ))}
      </div>
    </div>
  );
}
