"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import clsx from "clsx";

interface DayStripProps {
  currentPlanDay: number;
  completedDays: number[];
}

export function DayStrip({ currentPlanDay, completedDays }: DayStripProps) {
  const completedSet = new Set(completedDays);

  return (
    <div aria-label="Tiến độ 14 ngày" className="w-full">
      <div className="grid grid-cols-7 gap-2 sm:grid-cols-14">
        {Array.from({ length: 14 }, (_, idx) => {
          const day = idx + 1;
          const isCompleted = completedSet.has(day);
          const isToday = day === currentPlanDay;
          const isMissed = day < currentPlanDay && !isCompleted && day <= 10;
          const href = day === 14 ? "/test/" : `/learn/${day}/`;

          const statusText = isCompleted
            ? "đã hoàn thành"
            : isToday
              ? "hôm nay"
              : isMissed
                ? "bỏ lỡ"
                : "chưa tới";

          return (
            <Link
              key={day}
              href={href}
              title={`Ngày ${day} (${statusText})`}
              aria-label={`Ngày ${day}, ${statusText}`}
              className={clsx(
                "relative flex min-h-11 flex-col items-center justify-center rounded-[6px] border text-[14px] font-semibold tabular-nums transition-colors",
                isCompleted
                  ? "border-approved bg-[var(--approved-soft)] text-approved"
                  : isToday
                    ? "border-biro bg-biro text-biro-ink"
                    : isMissed
                      ? "border-stamp bg-[var(--stamp-soft)] text-stamp"
                      : "border-rule bg-sheet text-ink-2 hover:border-biro hover:text-ink"
              )}
            >
              <span>{day}</span>
              {isCompleted && (
                <Check
                  className="h-3 w-3"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              )}
              {isMissed && !isCompleted && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-stamp"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-approved" />
          Đã hoàn thành
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-biro" />
          Hôm nay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-stamp" />
          Bỏ lỡ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-rule bg-sheet" />
          Chưa tới
        </span>
      </div>
    </div>
  );
}
