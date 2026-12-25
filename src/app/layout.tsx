import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

export const viewport: Viewport = { themeColor: "#faf7f2" };

export const metadata: Metadata = {
  title: "Frontend Performance Lab — Performance, Accessibility & SEO audits",
  description:
    "Paste any public URL and get a scored Performance, Accessibility and SEO audit with plain-English fixes. Built by Abhisekh Sahoo.",
  openGraph: {
    title: "Frontend Performance Lab",
    description: "Performance, Accessibility & SEO audits for any public URL — with fixes, not just scores.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fraunces.variable}>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-[#3730a3] focus:px-4 focus:py-2 focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
