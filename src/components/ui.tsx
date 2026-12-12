"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CheckIcon, ChevronLeft, WarnIcon } from "@/components/icons";

// 화면에서 쓰는 기본 컴포넌트는 components/ui/ (shadcn/ui 방식)에 있고, 여기서 한 곳으로 다시 내보낸다.
export { Button } from "@/components/ui/button";
export { Chip } from "@/components/ui/chip";
export { inputClass } from "@/components/ui/input";
export { SegmentedControl } from "@/components/ui/segmented-control";
export { CameraIcon, CheckIcon, ChevronDown, ChevronLeft, EditIcon, ImageIcon, PlusIcon, WarnIcon, XIcon } from "@/components/icons";

/**
 * 눈에 덜 띄는 텍스트 버튼 (회색 글자 + 밑줄). 글자는 작아도 누르는 영역은 44px 이상.
 * "이미지로 저장하기", 신뢰 질문의 답 버튼처럼 보조 동작에 쓴다.
 */
export function TextButton({
  align = "center",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { align?: "center" | "start" }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 min-w-11 items-center px-2 text-[14px] text-label underline underline-offset-2 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring rounded-control ${
        align === "start" ? "justify-start" : "justify-center text-center"
      } ${className}`}
      {...props}
    />
  );
}

/**
 * 배지: 누를 수 없는 "표시"(총무·나). 선택 칩(36 높이, 라운드 10, 테두리, 누르면 켜짐)과 구분되게 작고(24) 테두리가 없다.
 * 몬타주 Content Badge(Solid·Small)의 체계를 참고: 높이 24 = 글자 12px·500 + 위아래 4, 좌우 6, 라운드 8. 색은 MOK(연한 메인 배경 + 메인 글자).
 */
export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-inset bg-brand-soft px-1.5 py-1 text-[length:var(--text-tag)] leading-[1.334] font-medium tracking-[0.025em] text-brand ${className}`}
    >
      {children}
    </span>
  );
}

/** 공유 화면에서 "내 줄"을 알아보게 하는 표시 */
export function MeBadge() {
  return <Badge>나</Badge>;
}

/** 총무 표시 (참석자 입력·참석자 카드·결과 카드가 같은 모양) */
export function OrganizerBadge({ className }: { className?: string }) {
  return <Badge className={className}>총무</Badge>;
}

/**
 * 하단 고정 CTA 영역. 본문 맨 아래에 이 영역의 실제 높이만큼 여백을 둬서, 끝까지 스크롤하면
 * 모든 내용이 고정 버튼 위에 보인다. (버튼 개수·경고 문구·기기 하단 안전 영역에 따라 높이가 달라져도 따라간다)
 */
export function BottomCTA({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(176); // 측정 전 기본값 (버튼 3개 정도)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      setHeight(el.offsetHeight);
      root.style.setProperty("--cta-height", `${el.offsetHeight}px`); // 알림(Toast)이 고정 버튼 위에 뜨게
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--cta-height");
    };
  }, []);
  return (
    <>
      <div style={{ height: height + 32 }} aria-hidden="true" />
      <div
        ref={ref}
        data-bottom-cta=""
        // 배경은 불투명한 흰색이라 뒤에 지나가는 내용이 버튼 사이로 비치지 않는다. 위쪽 경계만 짧게 페이드시킨다.
        className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] bg-paper px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-paper before:to-paper/0"
      >
        <div className="flex flex-col gap-2">{children}</div>
      </div>
    </>
  );
}

const STEP_COUNT = 3; // 항목 확인 → 참석자·예외 조건 → 결과

// 페이지가 바뀌어도 진행바가 이전 단계에서 이어서 차오르도록 마지막 단계를 기억
let lastStep = 0;
/** 첫 페이지에서 호출: 다음 단계 진입 시 진행바가 0에서 차오르게 함 */
export function resetStepProgress() {
  lastStep = 0;
}

export function StepHeader({
  step,
  title,
  description,
  backHref,
}: {
  step: 1 | 2 | 3;
  title: string;
  description?: ReactNode;
  backHref?: string;
}) {
  const router = useRouter();
  const [shown, setShown] = useState(lastStep);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(step));
    lastStep = step;
    return () => cancelAnimationFrame(id);
  }, [step]);
  return (
    <header className="pt-2 pb-5">
      <div className="flex h-12 items-center">
        {backHref ? (
          <Link
            href={backHref}
            className="-ml-2 flex size-11 items-center justify-center rounded-control text-ink active:bg-line-soft"
            aria-label="이전 단계"
          >
            <ChevronLeft />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/")}
            className="-ml-2 flex size-11 items-center justify-center rounded-control text-ink active:bg-line-soft"
            aria-label="처음으로"
          >
            <ChevronLeft />
          </button>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="진행 단계"
        aria-valuemin={1}
        aria-valuemax={STEP_COUNT}
        aria-valuenow={step}
        aria-valuetext={`${STEP_COUNT}단계 중 ${step}단계`}
        className="-mx-5 h-1 bg-line-soft"
      >
        <div
          className="h-full bg-brand transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${(shown / STEP_COUNT) * 100}%` }}
        />
      </div>
      <h1 className="mt-5 text-[length:var(--text-title)] leading-tight font-bold text-ink">{title}</h1>
      {description && <p className="mt-2 text-[15px] text-label">{description}</p>}
    </header>
  );
}

/** 경고·오류: 핑크 + 아이콘 + 문구 (색에만 의존하지 않음) */
/**
 * 안내 상자. 기본은 오류(빨강). tone="caution"은 오류는 아니지만 확인이 필요한 안내(주황):
 * 일부러 항목을 지워도 생기는 상황이라 빨간 오류로 보이지 않게 한다. 주의 안내는 role="status"(오류만 role="alert")로 읽힌다.
 */
export function Alert({ children, action, tone = "error" }: { children: ReactNode; action?: ReactNode; tone?: "error" | "caution" }) {
  const caution = tone === "caution";
  return (
    <div role={caution ? "status" : "alert"} className={`flex items-start gap-2.5 rounded-control px-4 py-3 ${caution ? "bg-caution-soft" : "bg-error-soft"}`}>
      <WarnIcon className={`mt-0.5 shrink-0 ${caution ? "text-caution" : "text-error"}`} />
      <div className={`flex-1 text-[14px] leading-relaxed ${caution ? "text-caution-text" : "text-error-text"}`}>
        {children}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

export function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return ok ? (
    <p className="flex items-center gap-1.5 text-[14px] text-brand">
      <CheckIcon /> {children}
    </p>
  ) : (
    <Alert>{children}</Alert>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-label">
      {children}
    </label>
  );
}
