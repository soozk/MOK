"use client";

import { useCallback, type CSSProperties, type ReactNode } from "react";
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

/**
 * 알림 자리: 하단 고정 버튼(BottomCTA가 높이를 --cta-height로 알려 준다) 위 12px.
 * 고정 버튼이 없는 화면은 화면 아래 여백(12px + 안전 영역) 기준.
 * 폭·좌우 위치는 하단 고정 버튼(BottomCTA: 최대 480 컬럼, 좌우 20)과 같다 = 최대 440, 화면이 좁으면 좌우 20.
 * 좌우 위치는 %(고정 요소는 스크롤바를 뺀 화면 기준)로, 폭의 100vw는 화면이 480보다 좁을 때만 값이 정해져(그때는 스크롤바가 없다) BottomCTA의 inset-x-0과 같은 위치가 된다.
 */
const OFFSET = "calc(var(--cta-height, 0px) + 12px + env(safe-area-inset-bottom, 0px))";
const SIDE = "max(20px, calc((100% - 440px) / 2))";
const TOASTER_STYLE = { "--width": "min(440px, calc(100vw - 40px))" } as CSSProperties;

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
      <Toaster position="bottom-center" offset={{ bottom: OFFSET, left: SIDE, right: SIDE }} mobileOffset={{ bottom: OFFSET, left: SIDE, right: SIDE }} visibleToasts={1} style={TOASTER_STYLE} toastOptions={{ style: { width: "var(--width)" } }} />
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
