import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "数脉交管 | 城市微循环拥堵态势感知与决策引擎",
  description: "基于实景视觉大模型的城市微循环拥堵态势感知与决策引擎",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-tactical-bg text-tactical-highlight antialiased font-mono">
        {children}
      </body>
    </html>
  );
}
