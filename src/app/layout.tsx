import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  // Every tab shows just "digitnes" (page-level titles are replaced by the template).
  title: { default: "digitnes", template: "digitnes" },
  description: "Open your course with a QR code and password, then study directly in your browser.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b1f4b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("cdn-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
