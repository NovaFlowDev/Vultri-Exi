import type { Metadata } from "next";
import "./globals.css";
import "./styles/workstation.css";
import "./styles/panels.css";
import "./styles/responsive.css";
import "./styles/research.css";

export const metadata: Metadata = {
  title: "Vult-Exi Aviation — AI Aviation Maintenance Intelligence",
  description: "Review aircraft maintenance reports, compare recurring descriptions and assess fleet patterns.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
