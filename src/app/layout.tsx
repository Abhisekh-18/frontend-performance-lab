import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-[#c6f24e] focus:px-4 focus:py-2 focus:font-semibold focus:text-black"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
