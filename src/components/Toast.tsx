"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/** 알림에 붙이는 동작 버튼 (예: 삭제 후 "되돌리기"). 동작이 있는 알림은 눌러 볼 시간이 필요해 더 오래 보인다. */
export interface ToastAction {
  label: string;
  /** 스크린리더용 이름 (없으면 label) */
  ariaLabel?: string;
  onClick: () => void;
}

const ToastContext = createContext<(message: string, action?: ToastAction) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; action?: ToastAction } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((msg: string, action?: ToastAction) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message: msg, action });
    timer.current = setTimeout(() => setToast(null), action ? 6000 : 2000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none">
        {toast && (
          <div className="animate-toast fixed bottom-32 left-1/2 z-50 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-1 rounded-full bg-gray-900/90 py-1 pr-1.5 pl-4 text-[14px] font-medium text-white">
            <span className="min-w-0 truncate py-1.5">{toast.message}</span>
            {toast.action && <span aria-hidden="true">·</span>}
            {toast.action && (
              <button
                type="button"
                aria-label={toast.action.ariaLabel}
                onClick={() => {
                  toast.action?.onClick();
                  if (timer.current) clearTimeout(timer.current);
                  setToast(null);
                }}
                className="pointer-events-auto min-h-11 shrink-0 rounded-full px-3 font-semibold text-indigo-200 underline underline-offset-2 active:bg-white/10"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
