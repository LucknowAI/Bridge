import { BRAND, theme, themeCss } from "@match-maker/brand";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata = {
  title: `${BRAND.name} · ${BRAND.pageTitle}`,
  description: `${BRAND.description} ${BRAND.poweredBy}.`,
};

export const viewport = {
  themeColor: theme.dark
    ? [{ media: "(prefers-color-scheme: light)", color: theme.light.bg }, { media: "(prefers-color-scheme: dark)", color: theme.dark.bg }]
    : theme.light.bg,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={figtree.variable}>
      <head><style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} /></head>
      <body>{children}</body>
    </html>
  );
}
