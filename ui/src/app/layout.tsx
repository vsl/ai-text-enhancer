import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/context/LocaleContext";
import { AuthProvider } from "@/context/AuthContext";
import { Header } from "@/components/features/Header";
import { Footer } from "@/components/features/Footer";
import { GoogleAnalytics } from "@/components/features/GoogleAnalytics";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-app-sans",
});

export const metadata: Metadata = {
  title: "AI Text Enhancer",
  description: "Turn repeated text-editing prompts into reusable multi-model workflows.",
  keywords: ["AI", "text enhancer", "editing", "translation", "grammar", "paraphrasing"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <GoogleAnalytics />
      <body className={`${inter.variable} font-sans antialiased`}>
        <LocaleProvider>
          <AuthProvider>
            <div className="flex flex-col min-h-screen bg-background text-foreground">
              <Header />
              <main id="main-content" className="flex-1">{children}</main>
              <Footer />
            </div>
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
