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
        /** Outlined Primary: 흰 배경 + 메인색 글자 + 회색 테두리 16%(몬타주 Outlined Primary 값. 메인색 테두리는 입력칸 포커스와 비슷해 보인다)(보조 강조: 항목 "완료", "계좌번호 복사하기"). 연한 배경만 있는 버튼은 만들지 않는다(선택 상태와 헷갈린다) */
        outline: "border border-line bg-paper text-brand active:bg-brand-soft",
        /** Outlined Assistive: 흰 배경 + 테두리 16% (일반 버튼) */
        ghost: "border border-line bg-paper text-ink active:bg-line-soft",
        /** 색 상자(빨간 안내 상자) 안의 Outlined: 배경 투명 + 테두리·글자는 상자 글자색(테두리 28%). 높이·글자 크기는 size가 정한다 */
        outlineError: "border border-error-line bg-transparent text-error-text active:bg-error-soft",
        /** 선택 상태 전용(신뢰 질문·이름 고르기). 버튼 스타일이 아니다. 칩의 선택 색과 같다(연한 배경 + 메인색 28% 테두리 + 메인색 글자) */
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
