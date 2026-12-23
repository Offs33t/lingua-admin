import type { Metadata } from "next";
import { Suspense } from "react";
import { Cairo, Playfair_Display } from "next/font/google";
import NavigationProgress from "./components/NavigationProgress";
import BrandRouteLoader from "@/components/BrandRouteLoader";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Lingua Admin | لوحة الإدارة والمدرسين",
  description: "لوحة إدارة الكورسات والمحاضرات وطلبات الدفع لمنصة Lingua",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`dark ${cairo.variable} ${playfair.variable}`}
      style={{ colorScheme: "dark" }}
    >
      <body className="bg-[#090A0F] font-sans text-white antialiased selection:bg-[#F43F5E]/30 selection:text-white">
        <Suspense fallback={null}>
          <NavigationProgress />
          <BrandRouteLoader />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
