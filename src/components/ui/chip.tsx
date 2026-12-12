import type { ReactNode } from "react";
import { CONTROL_CLASS } from "@/lib/design";
import { cn } from "@/lib/utils";

/**
 * 선택용 칩: 높이 36, 라운드 10.
 * 선택 = 연한 배경 + 메인색 28% 테두리 + 메인색 글자, 미선택 = 16% 테두리.
 */
export function Chip({
  selected,
  onClick,
  children,
  disabled,
  expanded,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  /** 이 칩이 목록을 펼치는 칩이면 펼쳐졌는지 (켜진 표시와 별개) */
  expanded?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        CONTROL_CLASS.chip,
        "border px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:opacity-40",
        selected ? "border-brand-line bg-brand-soft text-brand" : "border-line bg-paper text-ink active:bg-line-soft",
        className,
      )}
    >
      {children}
    </button>
  );
}
