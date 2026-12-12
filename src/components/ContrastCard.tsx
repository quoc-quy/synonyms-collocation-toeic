"use client";

import type { GrammarNote } from "@/types/deck";
import { TranslationReveal } from "./TranslationReveal";

interface ContrastCardProps {
  note: GrammarNote;
}

export function ContrastCard({ note }: ContrastCardProps) {
  return (
    <section
      aria-label="Thẻ đối chiếu ngữ pháp"
      className="mt-4 rounded-[12px] border border-rule bg-sheet p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-[var(--biro-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-biro">
          Đối chiếu
        </span>
        <h3 className="text-[16px] font-semibold text-ink">{note.title}</h3>
      </div>

      <p className="mt-2.5 rounded-[6px] bg-paper px-3.5 py-2 text-[14px] font-semibold text-biro">
        {note.pattern}
      </p>

      {note.nuance && (
        <p className="mt-3 text-[14px] leading-relaxed text-ink-2">
          {note.nuance}
        </p>
      )}

      {note.examples.length > 0 && (
        <div className="mt-3 space-y-3 border-t border-rule pt-3">
          {note.examples.map((ex, i) => (
            <div key={i}>
              <p className="font-reading max-w-[68ch] text-[17px] text-ink">
                {ex}
              </p>
              <TranslationReveal vi={note.examplesVi?.[i]} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
