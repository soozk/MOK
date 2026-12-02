import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "MOK (몫) · 영수증 항목별 정산", template: "%s · MOK" },
  description: "영수증을 찍고 예외 조건만 넣으면 각자 낼 금액을 근거와 함께 알려드려요.",
  openGraph: {
    title: "MOK (몫) · 영수증 항목별 정산",
    description: "술 안 마신 사람, 2차만 온 사람까지. 내 몫을 근거와 함께 확인해요.",
    locale: "ko_KR",
    type: "website",
  },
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
        <ToastProvider>
          {/* 모바일 우선. PC에서는 가운데 정렬된 모바일 폭 */}
          <div className="mx-auto min-h-dvh w-full max-w-[480px] px-5">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
