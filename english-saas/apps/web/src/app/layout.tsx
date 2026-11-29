import type { Metadata } from "next";
import Script from "next/script";
import { Nunito, Unbounded } from "next/font/google";
import "./globals.css";
import "../styles/play.css";
import { SessionRefresher } from "@/components/SessionRefresher";

const display = Unbounded({ subsets: ["latin", "cyrillic"], variable: "--font-concept-display", display: "swap" });
const playful = Nunito({ subsets: ["latin", "cyrillic"], variable: "--font-concept-play", display: "swap" });

export const metadata: Metadata = {
  title: "Реплика — английский каждый день",
  description: "Короткие уроки, живые фразы и AI-репетитор в Telegram Mini App. Для России и СНГ.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className={`${display.variable} ${playful.variable}`}>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <SessionRefresher />
        {children}
      </body>
    </html>
  );
}
