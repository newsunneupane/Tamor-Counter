import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { SwrProvider } from "@/client/components/SwrProvider";
import { APP_NAME } from "@/shared/constants";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Counter management and daily daybook accounting",
};

export const viewport: Viewport = {
  themeColor: "#047857",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SwrProvider>{children}</SwrProvider>
      </body>
    </html>
  );
}
