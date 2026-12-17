import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import SWRegister from '@/components/SWRegister';
import SiteFooter from '@/components/SiteFooter';

export const metadata: Metadata = {
  metadataBase: new URL('https://courtscore-live.vercel.app'),
  title: '코트스코어 — 여러 폰으로 하나 되는 전광판',
  description:
    '농구·풋살·배드민턴·배구까지. 방 코드와 비밀번호로 여러 대의 폰을 연결해 점수와 타이머를 실시간으로 함께 보는 스포츠 전광판.',
  applicationName: '코트스코어',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: '코트스코어',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: '코트스코어 — 여러 폰으로 하나 되는 전광판',
    description: '방 코드 + 비밀번호로 여러 폰을 연결. 점수·타이머·쿼터가 실시간 동기화.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#070d18',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4403933447678778"
          crossOrigin="anonymous"
        />
        {children}
        <SiteFooter />
        <SWRegister />
        <Analytics />
      </body>
    </html>
  );
}
