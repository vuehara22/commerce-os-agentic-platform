import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CommerceOS AI | Shopify Operations Command Center", template: "%s | CommerceOS AI" },
  description: "Connect commerce data, surface revenue leakage, and prioritize operational decisions with CommerceOS AI."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
