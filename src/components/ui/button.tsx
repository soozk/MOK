import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

/**
 * 버튼 (shadcn/ui 방식: cva 변형 + cn).
 * - 메인(primary, size md): 높이 48, 좌우 20, 15px·600
 * - 보조(ghost/selected, size action): 높이 40, 14px·600. 누르는 영역은 위아래 2px 늘려 44px.
 * - 큰 흰 테두리 버튼(ghost, size md): 48, 15px·600
 * 비활성은 몽타주 disable 토큰 방식: 연한 회색 바탕 + 16% 글자.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:border-transparent disabled:bg-disabled disabled:text-faint aria-disabled:border-transparent aria-disabled:bg-disabled aria-disabled:text-faint",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand active:bg-brand-strong",
        /** 연한 메인 배경 (카드 안 "계좌번호 복사하기") */
        secondary: "bg-brand-soft text-brand active:bg-brand/15",
        ghost: "border border-line bg-paper text-ink active:bg-line-soft",
        /** 고른 답. 칩의 선택 색과 같다(연한 배경 + 메인색 28% 테두리 + 메인색 글자). 진한 채움(primary)은 주 동작에만 쓴다. */
        selected: "border border-brand-line bg-brand-soft text-brand",
      },
      size: {
        /** 메인 버튼: 화면 폭을 꽉 채운다 */
        md: "min-h-12 w-full gap-2 rounded-control px-5 text-[15px]",
        /** 독립된 보조 버튼 */
        action:
          "relative h-10 gap-1 rounded-control px-4 text-[14px] after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-['']",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { ref?: Ref<HTMLButtonElement> };

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
