import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui 방식의 클래스 합치기: 조건부로 붙이고, 겹치는 Tailwind 클래스는 뒤엣것이 이긴다. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
