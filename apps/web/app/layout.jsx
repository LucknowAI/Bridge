import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata = {
  title: "Bridge · Meet the right people at your event",
  description: "Bridge shows you who is worth meeting at your event, why, and how to start the conversation. Powered by UPAI Labs Foundation.",
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f8f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1710" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
