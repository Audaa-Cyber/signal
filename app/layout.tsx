import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Signal | Threat intelligence, connected",
  description: "Community-powered cyber threat intelligence. See the pattern. Stop the spread.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}