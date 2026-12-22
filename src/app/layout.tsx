import type { Metadata } from "next";

import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND} — ремонт техники`, template: `%s · ${BRAND}` },
  description: "Сервис заказа ремонта техники: клиенты, мастера, логисты, администратор и директор.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("fov-theme");var d=t==="dark";if(d)document.documentElement.dataset.theme="dark";if(window.Fovorit&&Fovorit.setChrome)Fovorit.setChrome(d?"dark":"light")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
