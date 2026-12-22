import type { Metadata } from "next";
import { Hanken_Grotesk, Montserrat } from "next/font/google";
import "./globals.css";

/** Close to the heavy geometric letters of the OH MEDIA wordmark. */
const displayFont = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

/** Text, forms, and tables. */
const bodyFont = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OH MEDIA Self-Portrait Studio",
  description: "Book and run self-portrait sessions at OH MEDIA in Cebu City.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
