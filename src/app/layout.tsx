import type { Metadata } from "next";
import "@fontsource/bricolage-grotesque/latin-400.css";
import "@fontsource/bricolage-grotesque/latin-500.css";
import "@fontsource/bricolage-grotesque/latin-600.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "@fontsource/bricolage-grotesque/vietnamese-400.css";
import "@fontsource/bricolage-grotesque/vietnamese-500.css";
import "@fontsource/bricolage-grotesque/vietnamese-600.css";
import "@fontsource/bricolage-grotesque/vietnamese-700.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "@fontsource/newsreader/latin-600.css";
import "@fontsource/newsreader/latin-400-italic.css";
import "@fontsource/newsreader/vietnamese-400.css";
import "@fontsource/newsreader/vietnamese-500.css";
import "@fontsource/newsreader/vietnamese-600.css";
import "@fontsource/newsreader/vietnamese-400-italic.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "TOEIC 14 — Ôn từ đồng nghĩa và collocation trong 14 ngày",
  description:
    "Lộ trình 14 ngày ôn 276 mục từ đồng nghĩa và collocation TOEIC theo lịch giãn cách, ngữ cảnh công sở và trò chơi củng cố.",
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem('toeic14:v1');
    if (!raw) return;
    var parsed = JSON.parse(raw);
    var theme = parsed && parsed.settings && parsed.settings.theme;
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.setAttribute('data-theme', theme);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-paper text-ink antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
