import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-head" });
const body = Geist({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = { title: "Mithu", description: "Content studio and growth dashboard for @nitisfoundry and Bytedepth" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
