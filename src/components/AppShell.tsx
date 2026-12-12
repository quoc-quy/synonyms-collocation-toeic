"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  BookText,
  ClipboardCheck,
  Gamepad2,
  Home,
  Layers,
  Library,
  Menu,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import clsx from "clsx";
import { useAppState } from "./useAppState";
import { planDayNumber } from "@/lib/dates";
import { SCHEDULE } from "@/lib/deck";

function BrandLogo() {
  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-biro text-biro-ink"
      aria-hidden="true"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="2.5" y="5" width="13" height="2.6" rx="1" fill="currentColor" />
        <rect x="2.5" y="10.4" width="13" height="2.6" rx="1" fill="currentColor" />
      </svg>
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, hydrated, storageAvailable, todayIso } = useAppState();
  const [moreOpen, setMoreOpen] = useState(false);

  // Keep <html data-theme> synced with settings
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (state.settings.theme === "light" || state.settings.theme === "dark") {
      root.setAttribute("data-theme", state.settings.theme);
    } else {
      root.removeAttribute("data-theme");
    }
  }, [hydrated, state.settings.theme]);

  // Determine the next uncompleted new-item day for the "Học" nav link
  const currentPlanDay = hydrated
    ? Math.max(1, Math.min(14, planDayNumber(state.startDate, todayIso)))
    : 1;
  const nextNewDay =
    SCHEDULE.days.find(
      (d) =>
        d.kind === "new" &&
        !state.batchesCompleted.includes(d.day)
    )?.day ?? Math.min(10, currentPlanDay);

  const navItems = [
    { href: "/", label: "Hôm nay", icon: Home, match: (p: string) => p === "/" },
    {
      href: `/learn/${nextNewDay}/`,
      label: "Học mới",
      shortLabel: "Học",
      icon: Layers,
      match: (p: string) => p.startsWith("/learn"),
    },
    {
      href: "/review/",
      label: "Ôn tập",
      shortLabel: "Ôn",
      icon: RotateCcw,
      match: (p: string) => p.startsWith("/review"),
    },
    {
      href: "/games/",
      label: "Chơi",
      icon: Gamepad2,
      match: (p: string) => p.startsWith("/games"),
    },
    {
      href: `/story/${Math.max(1, Math.min(14, state.batchesCompleted.length > 0 ? Math.max(...state.batchesCompleted) : 1))}/`,
      label: "Truyện",
      icon: BookText,
      match: (p: string) => p.startsWith("/story"),
    },
    {
      href: "/test/",
      label: "Kiểm tra",
      icon: ClipboardCheck,
      match: (p: string) => p.startsWith("/test"),
    },
    {
      href: "/library/",
      label: "Thư viện",
      icon: Library,
      match: (p: string) => p.startsWith("/library"),
    },
    {
      href: "/progress/",
      label: "Tiến độ",
      icon: BarChart3,
      match: (p: string) => p.startsWith("/progress"),
    },
    {
      href: "/settings/",
      label: "Cài đặt",
      icon: Settings,
      match: (p: string) => p.startsWith("/settings"),
    },
  ];

  const mobilePrimary = navItems.slice(0, 4);
  const mobileSecondary = navItems.slice(4);
  const secondaryActive = mobileSecondary.some((item) => item.match(pathname));

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Desktop Left Navigation Rail (72px md..lg, 232px xl+) */}
      <aside
        aria-label="Điều hướng chính"
        className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-rule bg-sheet md:flex xl:w-[232px]"
      >
        <div className="flex h-16 items-center gap-3 px-4 xl:px-5">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-[6px] focus-visible:outline-2"
            aria-label="TOEIC 14 — Trang chủ"
          >
            <BrandLogo />
            <span className="hidden text-[18px] font-bold tracking-tight text-ink xl:inline">
              TOEIC 14
            </span>
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-2.5 py-2 xl:px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex min-h-11 items-center justify-center gap-3 rounded-[6px] px-2.5 text-[15px] font-medium transition-colors xl:justify-start xl:px-3",
                  active
                    ? "bg-[var(--biro-soft)] text-biro font-semibold"
                    : "text-ink-2 hover:bg-paper hover:text-ink"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                <span className="hidden truncate xl:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-rule px-5 py-3 text-[12px] text-ink-2 xl:block">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 text-biro" strokeWidth={1.75} />
            <span className="tabular-nums">
              Ngày {currentPlanDay} trong 14
            </span>
          </div>
        </div>
      </aside>

      {/* Main content container */}
      <div className="pb-20 md:pb-10 md:pl-[72px] xl:pl-[232px]">
        {/* Storage warning banner */}
        {hydrated && !storageAvailable && (
          <div
            role="alert"
            className="border-b border-stamp bg-[var(--stamp-soft)] px-4 py-3 text-[14px] text-ink"
          >
            <div className="mx-auto flex max-w-[960px] items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-stamp"
                strokeWidth={1.75}
              />
              <p>
                Trình duyệt đang chặn lưu dữ liệu. Tiến độ sẽ mất khi đóng trang.
                Hãy xuất bản sao dữ liệu.
              </p>
            </div>
          </div>
        )}

        {/* Mock date banner (Test mode) */}
        {hydrated &&
          state.settings.testModeEnabled &&
          state.settings.mockToday && (
            <div className="border-b border-rule bg-marker px-4 py-2 text-[14px] text-marker-ink">
              <div className="mx-auto flex max-w-[960px] items-center justify-between gap-4">
                <span className="tabular-nums font-medium">
                  Chế độ thử đang bật: giả lập ngày {state.settings.mockToday}
                </span>
                <Link
                  href="/settings/"
                  className="shrink-0 whitespace-nowrap font-semibold underline"
                >
                  Đổi trong Cài đặt
                </Link>
              </div>
            </div>
          )}

        <main className="mx-auto w-full max-w-[960px] px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (5 items) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-sheet md:hidden"
      >
        <div className="grid grid-cols-5">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[12px] font-medium",
                  active ? "text-biro font-semibold" : "text-ink-2"
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
                <span>{item.shortLabel ?? item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="Mở thêm mục điều hướng"
            className={clsx(
              "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[12px] font-medium",
              moreOpen || secondaryActive ? "text-biro font-semibold" : "text-ink-2"
            )}
          >
            {moreOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
            <span>Thêm</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Thêm" Overlay Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/40 md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-[16px] border-t border-rule bg-sheet p-4 pb-8 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo />
                <span className="text-[16px] font-bold">TOEIC 14</span>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Đóng trình đơn"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-ink-2 hover:bg-paper"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {mobileSecondary.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={clsx(
                      "flex min-h-11 items-center gap-3 rounded-[6px] px-3 text-[15px] font-medium",
                      active
                        ? "bg-[var(--biro-soft)] text-biro font-semibold"
                        : "text-ink hover:bg-paper"
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
