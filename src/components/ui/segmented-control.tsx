import { cn } from "@/lib/utils";

/**
 * 둘 이상 중 하나를 고르는 전환 컨트롤 (결과 화면의 원 단위 처리, 참석자 화면의 조건 보기 방식).
 * 바깥 높이 44(터치 영역 기준). 칸은 36이고 위아래 4px를 ::after로 늘려 눌리는 영역도 44다. 바깥 배경 #70737C 8%, 안쪽 여백 4, 선택 칸은 흰색·라운드 8·옅은 그림자.
 */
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
      className="grid h-11 gap-1 rounded-control bg-line-soft p-1"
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
            className={cn(
              "relative rounded-inset text-[14px] font-semibold transition-colors after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
              on ? "bg-paper text-brand shadow-segment" : "text-label",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
