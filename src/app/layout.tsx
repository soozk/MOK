import type { Metadata, Viewport } from "next";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { ToastProvider } from "@/components/Toast";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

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
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="min-h-dvh bg-white antialiased">
        <AnalyticsProvider />
        <ToastProvider>
          {/* 모바일 우선. PC에서는 가운데 정렬된 모바일 폭 */}
          <div className="mx-auto min-h-dvh w-full max-w-[480px] px-5">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
