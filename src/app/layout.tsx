import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Career Match — Find your next role",
  description: "A transparent job-search and resume matching workspace for opportunities across India.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
