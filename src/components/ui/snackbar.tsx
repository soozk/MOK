import { cn } from "@/lib/utils";

/**
 * 스낵바(알림 + 되돌리기 같은 동작). 몬타주 스낵바 값(docs/design-tokens-montage.md 8)을 따른다:
 * 라운드 12, 좌우 16·위아래 11, 최소 높이 54, 메시지 15px·600 흰색 88%(줄높이 1.467, 최대 2줄), 글자~액션 간격 12,
 * 액션은 흰색 15px·600 텍스트 버튼(밑줄 없음, 높이 32, 최소 너비 40, 눌림 배경 라운드 10)이고 눌리는 영역은 44를 맞춘다.
 * 배경은 불투명(입력 폼 위에 떠도 뒤 글자가 비치지 않게). 위치·폭은 여기서 정하지 않고 Toaster(Toast.tsx)가 정한다.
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
        "animate-toast pointer-events-auto flex min-h-[54px] w-full items-center gap-3 rounded-control bg-snackbar px-4 py-[11px] text-[15px] leading-[1.467] font-semibold text-on-brand/88",
        className,
      )}
    >
      <span className="line-clamp-2 min-w-0 flex-1 break-keep">{message}</span>
      {action && (
        <button
          type="button"
          aria-label={action.ariaLabel}
          onClick={action.onClick}
          className="relative -mr-2 flex h-8 min-w-10 shrink-0 items-center justify-center rounded-chip px-2 font-semibold text-on-brand after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-[''] active:bg-on-brand/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-on-brand/30"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
