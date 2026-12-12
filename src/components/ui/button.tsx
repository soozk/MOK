import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  // MOK: 포커스 = 바깥 4px 링(메인 14%), 비활성 = 연한 회색 바탕 + 16% 글자(몽타주 disable 토큰 방식)
  "group/button inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:pointer-events-none disabled:border-transparent disabled:bg-disabled disabled:text-faint aria-disabled:border-transparent aria-disabled:bg-disabled aria-disabled:text-faint [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand active:bg-brand-strong",
        /** 연한 메인 배경 (카드 안 "계좌번호 복사하기") */
        secondary: "bg-brand-soft text-brand active:bg-brand/15",
        ghost: "border border-line bg-paper text-ink active:bg-line-soft",
        /** 고른 답. 칩의 선택 색과 같다(연한 배경 + 메인색 28% 테두리 + 메인색 글자) */
        selected: "border border-brand-line bg-brand-soft text-brand",
      },
      size: {
        /** 메인 버튼: 높이 48, 좌우 20, 15px·600, 화면 폭을 꽉 채운다 */
        md: "min-h-12 w-full gap-2 rounded-control px-5 text-[15px]",
        /** 보조 버튼: 높이 40, 14px·600. 누르는 영역은 위아래 2px 늘려 44px */
        action:
          "relative h-10 gap-1 rounded-control px-4 text-[14px] after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-['']",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  type = "button",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      type={asChild ? undefined : type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
