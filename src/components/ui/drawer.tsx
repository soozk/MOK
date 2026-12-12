"use client";

import type { ComponentProps, ReactNode } from "react";
import { Drawer as Vaul } from "vaul";
import { cn } from "@/lib/utils";

/**
 * 바텀시트 (shadcn/ui의 Drawer = Vaul). 몽타주에는 바텀시트가 없어서 모달 값(딤·여백)을 빌려 MOK 고유 요소로 설계했다.
 * 위쪽 라운드 16, 뒤 딤 #171719 22%, 위쪽 손잡이 표시. 아래로 끌거나 배경·Esc로 닫는다. 열린 동안 포커스는 시트 안에 갇히고, 닫히면 열었던 버튼으로 돌아간다.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Vaul.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Vaul.Portal>
        <Vaul.Overlay className="fixed inset-0 z-40 bg-dim" />
        <Vaul.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[480px] flex-col rounded-t-surface bg-paper px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] outline-none",
            className,
          )}
        >
          <div className="mx-auto mb-4 h-1 w-10 bg-faint" aria-hidden="true" />
          <Vaul.Title className="mb-3 text-[17px] font-bold text-ink">{title}</Vaul.Title>
          {children}
        </Vaul.Content>
      </Vaul.Portal>
    </Vaul.Root>
  );
}

export type BottomSheetProps = ComponentProps<typeof BottomSheet>;
