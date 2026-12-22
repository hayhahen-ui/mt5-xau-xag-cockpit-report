import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MT5 XAU/XAG Cockpit Report — Báo cáo tín hiệu Vàng & Bạc M15',
  description:
    'Báo cáo tín hiệu giao dịch M15 XAUUSD và XAGUSD theo thời gian thực với chấm điểm kỹ thuật, cổng kiểm soát rủi ro và thống kê hiệu suất lịch sử.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased">
			{children}</body>
    </html>
  );
}
