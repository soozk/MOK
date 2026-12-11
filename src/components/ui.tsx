"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { CONTROL_CLASS } from "@/lib/design";

type Variant = "primary" | "secondary" | "ghost" | "selected";

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-brand text-white active:bg-brand-strong disabled:bg-gray-200 disabled:text-gray-500",
  secondary: "bg-brand-soft text-brand-strong active:bg-indigo-100 disabled:opacity-50",
  ghost: "bg-white text-body border border-line active:bg-gray-50 disabled:opacity-50",
  /** 고른 답. 참석자 조건 칩의 선택 색(연한 메인 배경 + 메인 테두리·글자)과 같다. 진한 채움(primary)은 주 동작에만 쓴다. */
  selected: "bg-brand-soft text-brand-strong border border-brand",
};

const SIZE = {
  /** 메인 버튼: 화면 폭을 꽉 채운다 */
  md: "min-h-12 w-full gap-2 rounded-2xl px-4 text-[16px]",
  /** 독립된 보조 버튼(40px, 누르는 영역 44px). 폭은 내용만큼이고, 나란히 놓을 땐 flex-1을 준다. */
  action: CONTROL_CLASS.action,
} as const;

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZE; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${SIZE[size]} ${VARIANT[variant]} ${className}`}
      {...props}
    />
  );
}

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
      className={`inline-flex min-h-11 min-w-11 items-center px-2 text-[14px] text-label underline underline-offset-2 disabled:opacity-40 ${
        align === "start" ? "justify-start" : "justify-center text-center"
      } ${className}`}
      {...props}
    />
  );
}

/** 총무 표시 칩 (참석자 목록·결과 카드에서 같은 모양으로 쓴다) */
/** 공유 화면에서 "내 줄"을 알아보게 하는 작은 표시 (총무 배지와 같은 모양) */
export function MeBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-brand-soft px-2 py-1.5 text-[length:var(--text-tag)] leading-none font-semibold text-brand-strong">
      나
    </span>
  );
}

export function OrganizerBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-brand-soft px-2 py-1.5 text-[length:var(--text-tag)] leading-none font-semibold text-brand-strong">
      총무
    </span>
  );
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
    const update = () => setHeight(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <div style={{ height: height + 32 }} aria-hidden="true" />
      <div
        ref={ref}
        // 배경은 불투명한 흰색이라 뒤에 지나가는 내용이 버튼 사이로 비치지 않는다. 위쪽 경계만 짧게 페이드시킨다.
        className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] bg-white px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-white before:to-white/0"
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
            className="-ml-2 flex size-11 items-center justify-center rounded-full text-ink active:bg-gray-100"
            aria-label="이전 단계"
          >
            <ChevronLeft />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/")}
            className="-ml-2 flex size-11 items-center justify-center rounded-full text-ink active:bg-gray-100"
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
        className="-mx-5 h-1 bg-gray-100"
      >
        <div
          className="h-full rounded-r-full bg-brand transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${(shown / STEP_COUNT) * 100}%` }}
        />
      </div>
      <h1 className="mt-5 text-[length:var(--text-title)] leading-tight font-bold text-ink">{title}</h1>
      {description && <p className="mt-2 text-[15px] text-label">{description}</p>}
    </header>
  );
}

/** 경고·오류: 핑크 + 아이콘 + 문구 (색에만 의존하지 않음) */
export function Alert({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-warn-soft px-4 py-3">
      <WarnIcon className="mt-0.5 shrink-0 text-warn-icon" />
      <div className="flex-1 text-[14px] leading-relaxed text-warn">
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

export function Chip({
  selected,
  onClick,
  children,
  disabled,
  expanded,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  /** 이 칩이 목록을 펼치는 칩이면 펼쳐졌는지 (켜진 표시와 별개) */
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className={`${CONTROL_CLASS.chip} border px-3.5 font-medium transition-colors disabled:opacity-40 ${
        selected
          ? "border-brand bg-brand-soft text-brand-strong"
          : "border-line bg-white text-body active:bg-gray-50"
      }`}
    >
      {children}
    </button>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-label">
      {children}
    </label>
  );
}

export const inputClass =
  `${CONTROL_CLASS.input} w-full rounded-xl border border-line bg-white px-3.5 text-[16px] text-ink placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-indigo-100`;

/* ---------- icons ---------- */

export function ChevronLeft() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 둘 이상 중 하나를 고르는 전환 컨트롤 (결과 화면의 원 단위 처리, 참석자 화면의 조건 보기 방식) */
export function SegmentedControl<T extends string | number>({
  labelledBy,
  options,
  value,
  onChange,
}: {
  labelledBy: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      className="grid gap-1 rounded-2xl bg-gray-100 p-1"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`min-h-11 rounded-xl text-[14px] font-semibold transition-colors ${
              on ? "bg-white text-brand-strong shadow-sm" : "text-label"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ChevronDown({ open }: { open?: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`transition-transform ${open ? "rotate-180" : ""}`}
    >
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WarnIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="M12 7v6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r="1.3" fill="#fff" />
    </svg>
  );
}

export function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EditIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M14 7l3 3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CameraIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 016.5 6h1.6l1.2-2h5.4l1.2 2h1.6A2.5 2.5 0 0120 8.5v9a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 17.5v-9z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="13" r="3.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function ImageIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1.8" fill="currentColor" />
      <path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
