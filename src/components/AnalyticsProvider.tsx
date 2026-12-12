"use client";

import { useEffect } from "react";
import { captureUserFlags, initAnalytics } from "@/lib/analytics";

/** 앱 최상단(layout)에서 한 번만 Amplitude를 초기화한다. 화면에는 아무것도 그리지 않는다. */
export function AnalyticsProvider() {
  useEffect(() => {
    captureUserFlags();
    initAnalytics();
  }, []);
  return null;
}
