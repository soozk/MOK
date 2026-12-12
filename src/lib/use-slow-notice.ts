"use client";

import { useEffect, useState } from "react";
import { AI_SLOW_NOTICE_MS } from "./ai-limits";

/** active가 true인 채로 ms(기본 AI_SLOW_NOTICE_MS)가 지나면 true. active가 꺼지면 다시 false. */
export function useSlowNotice(active: boolean, ms: number = AI_SLOW_NOTICE_MS): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), ms);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active, ms]);
  return slow;
}
