"use client";

import { useCallback, type ReactNode } from "react";
import { createContext, useContext } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Snackbar } from "@/components/ui/snackbar";

/** 알림에 붙이는 동작 버튼 (예: 삭제 후 "되돌리기"). 동작이 있는 알림은 눌러 볼 시간이 필요해 더 오래 보인다. */
export interface ToastAction {
  label: string;
  /** 스크린리더용 이름 (없으면 label) */
  ariaLabel?: string;
  onClick: () => void;
}

const ToastContext = createContext<(message: string, action?: ToastAction) => void>(() => {});

/** 화면 아래 고정 버튼 영역 위에 뜨게 하는 간격 (ui.tsx BottomCTA 위) */
const OFFSET = { bottom: 128, left: 16, right: 16 };

export function ToastProvider({ children }: { children: ReactNode }) {
  const show = useCallback((message: string, action?: ToastAction) => {
    toast.dismiss(); // 알림은 한 번에 하나만
    toast.custom(
      (id) => (
        <Snackbar
          message={message}
          action={
            action && {
              label: action.label,
              ariaLabel: action.ariaLabel,
              onClick: () => {
                action.onClick();
                toast.dismiss(id);
              },
            }
          }
        />
      ),
      { duration: action ? 6000 : 2000 },
    );
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <Toaster position="bottom-center" offset={OFFSET} mobileOffset={OFFSET} visibleToasts={1} />
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
