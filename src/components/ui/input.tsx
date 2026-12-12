import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

/**
 * 입력칸·은행 선택칸의 공통 모양: 높이 48, 라운드 12, 테두리 16%.
 * 포커스는 메인색 테두리 + 바깥 4px 링(메인색 14%), 에러(aria-invalid)는 같은 방식으로 #FF4242.
 */
export const inputClass =
  "h-12 w-full rounded-control border border-line bg-paper px-3.5 text-[16px] text-ink placeholder:text-hint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring aria-invalid:border-error aria-invalid:focus:ring-error-ring";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cn(inputClass, className)} {...props} />;
}
