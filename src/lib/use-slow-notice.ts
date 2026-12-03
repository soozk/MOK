"use client";

import { useEffect, useState } from "react";
import { AI_SLOW_NOTICE_MS } from "./ai-limits";

/** active가 true인 채로 AI_SLOW_NOTICE_MS가 지나면 true. active가 꺼지면 다시 false. */
export function useSlowNotice(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), AI_SLOW_NOTICE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);
  return slow;
}
