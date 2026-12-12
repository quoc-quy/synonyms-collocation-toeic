"use client";

import clsx from "clsx";

interface StampProps {
  day: number;
  label?: string;
  className?: string;
}

export function Stamp({ day, label, className }: StampProps) {
  return (
    <div
      className={clsx(
        "animate-stamp-drop inline-flex flex-col items-center justify-center rounded-[8px] border-2 border-approved px-5 py-2.5 text-approved",
        className
      )}
      style={{ boxShadow: "inset 0 0 0 2px var(--sheet), inset 0 0 0 3px var(--approved)" }}
      aria-label={`Đã đóng dấu hoàn thành ngày ${day}`}
    >
      <span className="text-[12px] font-semibold tracking-wide">
        {label ?? "Hoàn thành"}
      </span>
      <span className="tabular-nums text-[22px] font-bold leading-tight">
        Ngày {day}
      </span>
    </div>
  );
}
