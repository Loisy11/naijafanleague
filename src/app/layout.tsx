import React from 'react';
import type { Metadata, Viewport } from 'next';
import { DM_Sans, Barlow_Condensed } from 'next/font/google';
import Script from 'next/script';
import '../styles/tailwind.css';
import ToastProvider from '@/components/ToastProvider';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-barlow-condensed',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'NaijaFanLeague — World Cup Prediction Game for Nigerian Fans',
  description: 'Create a private league, pick your country, predict match scores and compete with friends during the 2026 FIFA World Cup. No app download needed.',
  icons: {
    icon: [{ url: '/favicon.ico', type: 'image/x-icon' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${barlowCondensed.variable}`} suppressHydrationWarning>
      <body className={dmSans.className} suppressHydrationWarning>
        {children}
        <ToastProvider />
        <Script src="https://js.paystack.co/v1/inline.js" strategy="beforeInteractive" />
</body>
    </html>
  );
}