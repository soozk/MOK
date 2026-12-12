import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { readShare } from "@/lib/share-server";
import { Logo } from "@/components/Logo";
import { OG_SHARE_IMAGE, SITE_TITLE } from "@/lib/site";
import { ShareView } from "./ShareView";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = await readShare(id);
  // 참석자 이름·금액은 미리보기에 넣지 않는다. 모임 이름만 쓴다.
  const title =
    r.status === "ok"
      ? `${r.settlement.title} · 정산 결과가 도착했어요`
      : r.status === "expired"
        ? "이미 정산이 끝났어요"
        : "정산 링크를 찾을 수 없어요";
  const description =
    r.status === "ok" ? "내 몫과 정산 내역을 확인해요" : SITE_TITLE;
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, siteName: "MOK(몫)", locale: "ko_KR", type: "website", images: [OG_SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_SHARE_IMAGE.url] },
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
  const r = await readShare(id);
  if (r.status === "expired") {
    return (
      <Notice
        title="이미 정산이 끝났어요."
        body="공유 링크는 만든 날부터 30일 동안만 열려요."
      />
    );
  }
  if (r.status === "invalid") {
    return (
      <Notice
        title="정산 링크를 찾을 수 없어요."
        body="링크가 중간에 잘렸거나 잘못 복사됐을 수 있어요. 보낸 사람에게 링크를 다시 받아 주세요."
      />
    );
  }
  return <ShareView settlement={r.settlement} />;
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center pt-24 text-center">
      <div className="receipt w-full px-6 py-4">
        <p className="text-[length:var(--text-title)] font-bold text-ink">{title}</p>
        <p className="mt-2 text-[15px] text-label">{body}</p>
      </div>
      <Link
        href="/"
        className="mt-10 flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-5 text-[15px] font-semibold text-on-brand"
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
