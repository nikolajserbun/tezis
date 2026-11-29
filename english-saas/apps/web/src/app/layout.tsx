import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "English SaaS — изучение английского",
  description: "SaaS-платформа: сайт, админка, Telegram-бот и Mini App для изучения английского.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
