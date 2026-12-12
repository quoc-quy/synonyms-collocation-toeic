"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import type { Part5ClozeRound } from "@/lib/quiz";
import { TranslationReveal } from "./TranslationReveal";

interface Part5ClozeGameProps {
  round: Part5ClozeRound;
  roundNumber: number;
  totalRounds: number;
  onNext: (result: { itemId: string; correct: boolean }) => void;
}

export function Part5ClozeGame({
  round,
  roundNumber,
  totalRounds,
  onNext,
}: Part5ClozeGameProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const isCorrect =
    picked !== null && picked.toLowerCase() === round.answer.toLowerCase();

  return (
    <div className="sheet-surface space-y-5 p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[13px] font-medium text-ink-2">
          Chọn đáp án đúng hoàn thành câu kiểu TOEIC Part 5
        </p>
        <span className="text-[13px] font-semibold text-biro tabular-nums">
          Câu {roundNumber}/{totalRounds}
        </span>
      </div>

      <p className="font-reading max-w-[68ch] text-[20px] text-ink">
        {picked === null ? round.sentence : round.fullSentence}
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {round.options.map((opt) => {
          const isSelected = picked === opt;
          const isAns = opt.toLowerCase() === round.answer.toLowerCase();
          return (
            <button
              key={opt}
              type="button"
              disabled={picked !== null}
              onClick={() => setPicked(opt)}
              className={clsx(
                "flex min-h-12 items-center justify-between rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                picked === null
                  ? "border-rule bg-sheet text-ink hover:border-biro"
                  : isAns
                    ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                    : isSelected
                      ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                      : "border-rule bg-paper text-ink-2 opacity-70"
              )}
            >
              <span>{opt}</span>
              {picked !== null && isAns && <Check className="h-4 w-4" />}
              {picked !== null && isSelected && !isAns && (
                <X className="h-4 w-4" />
              )}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div
          aria-live="polite"
          className={clsx(
            "space-y-1.5 rounded-[6px] border p-4",
            isCorrect
              ? "border-approved bg-[var(--approved-soft)]"
              : "border-stamp bg-[var(--stamp-soft)]"
          )}
        >
          <p className="text-[15px] font-semibold text-ink">
            {isCorrect
              ? "Chính xác."
              : `Chưa đúng. Đáp án là "${round.answer}".`}
          </p>
          <p className="text-[14px] text-ink-2">
            <span className="font-bold text-biro">+</span>{" "}
            <strong className="text-ink">{round.phrase}</strong> — {round.vi}
          </p>
          <TranslationReveal vi={round.fullSentenceVi} />
        </div>
      )}

      {picked !== null && (
        <button
          type="button"
          onClick={() => onNext({ itemId: round.itemId, correct: isCorrect })}
          className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-6 text-[15px] font-semibold text-biro-ink"
        >
          {roundNumber < totalRounds ? "Câu tiếp theo" : "Xem tổng kết"}
        </button>
      )}
    </div>
  );
}
