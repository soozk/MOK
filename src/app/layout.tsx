import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { ToastProvider } from "@/components/Toast";
import { COLORS } from "@/lib/colors";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

// 글꼴: Pretendard 가변 폰트(woff2)를 직접 서비스한다. 외부 CDN 요청 없음, 글자가 바뀌어 깜빡이지 않게 swap
const pretendard = localFont({
  src: "../assets/fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  display: "swap",
  weight: "45 920",
  fallback: ["-apple-system", "BlinkMacSystemFont", "Apple SD Gothic Neo", "Noto Sans KR", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s · MOK" },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: "MOK(몫)",
    locale: "ko_KR",
    type: "website",
    // 미리보기 이미지는 app/opengraph-image.tsx 가 코드로 그린다
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: COLORS.paper,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={pretendard.variable}>
      <body className="min-h-dvh bg-paper antialiased">
        <AnalyticsProvider />
        <ToastProvider>
          {/* 모바일 우선. PC에서는 가운데 정렬된 모바일 폭 */}
          <div className="mx-auto min-h-dvh w-full max-w-[480px] px-5">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
