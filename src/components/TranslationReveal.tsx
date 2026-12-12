"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
import clsx from "clsx";

interface TranslationRevealProps {
  vi?: string;
  /** Optional external override to force open (e.g. card-level "Hiện tất cả dịch") */
  forceOpen?: boolean;
  className?: string;
  buttonLabel?: string;
}

export function TranslationReveal({
  vi,
  forceOpen = false,
  className,
  buttonLabel = "Xem bản dịch",
}: TranslationRevealProps) {
  const [localOpen, setLocalOpen] = useState(false);

  if (!vi) return null;

  const isOpen = forceOpen || localOpen;

  return (
    <div className={clsx("mt-1.5", className)}>
      {!forceOpen && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLocalOpen((v) => !v);
          }}
          aria-expanded={isOpen}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-[6px] border border-rule bg-paper px-2.5 py-1 text-[13px] font-medium text-ink-2 transition-colors hover:border-biro hover:text-biro"
        >
          <Languages className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>{isOpen ? "Ẩn bản dịch" : buttonLabel}</span>
        </button>
      )}
      {isOpen && (
        <p className="animate-term-reveal mt-1.5 max-w-[68ch] text-[14px] leading-relaxed text-ink-2">
          {vi}
        </p>
      )}
    </div>
  );
}
