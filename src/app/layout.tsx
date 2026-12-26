import type { Metadata } from "next";
import Providers from "./providers";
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
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
