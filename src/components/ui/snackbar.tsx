import { cn } from "@/lib/utils";

/**
 * 스낵바(알림 + 되돌리기 같은 동작). 어두운 배경, 라운드 12, 글자는 흰색 15px·600.
 * 동작 글자는 흰색 굵게(몽타주 스낵바는 동작도 흰색). 눌러야 하는 영역은 44px 이상.
 */
export function Snackbar({
  message,
  action,
  className,
}: {
  message: string;
  action?: { label: string; ariaLabel?: string; onClick: () => void };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "animate-toast pointer-events-auto mx-auto flex w-fit max-w-[calc(100vw-32px)] items-center gap-1 rounded-control bg-snackbar py-1 pl-4 text-[15px] font-semibold text-on-brand",
        action ? "pr-1.5" : "pr-4",
        className,
      )}
    >
      <span className="min-w-0 truncate py-1.5">{message}</span>
      {action && (
        <button
          type="button"
          aria-label={action.ariaLabel}
          onClick={action.onClick}
          className="min-h-11 shrink-0 rounded-control px-3 font-bold text-on-brand underline underline-offset-2 active:bg-on-brand/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-on-brand/30"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
