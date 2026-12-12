import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * 입력칸·은행 선택칸의 공통 모양: 높이 48, 라운드 12, 테두리 16%.
 * 포커스는 메인색 테두리 + 바깥 4px 링(메인색 14%), 에러(aria-invalid)는 같은 방식으로 #FF4242.
 */
const inputClass =
  "h-12 w-full min-w-0 rounded-control border border-line bg-paper px-3.5 text-[16px] text-ink transition-colors placeholder:text-hint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-disabled aria-invalid:border-error aria-invalid:focus:ring-error-ring";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(inputClass, className)} {...props} />
}

export { Input, inputClass }
