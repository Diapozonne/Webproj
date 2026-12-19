import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const sans = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
});

const display = Unbounded({
  subsets: ["latin", "cyrillic"],
  variable: "--font-unbounded",
});

export const metadata: Metadata = {
  title: { default: `${BRAND} — ремонт техники`, template: `%s · ${BRAND}` },
  description: "Сервис заказа ремонта техники: клиенты, мастера, логисты, администратор и директор.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${sans.variable} ${display.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("fov-theme");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.dataset.theme="dark";if(window.Fovorit&&Fovorit.setChrome)Fovorit.setChrome(d?"dark":"light")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
