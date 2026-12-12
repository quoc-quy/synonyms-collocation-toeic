"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import type { OddOneOutRound } from "@/lib/quiz";

interface OddOneOutGameProps {
  round: OddOneOutRound;
  roundNumber: number;
  totalRounds: number;
  onNext: (result: { itemId: string; correct: boolean }) => void;
}

export function OddOneOutGame({
  round,
  roundNumber,
  totalRounds,
  onNext,
}: OddOneOutGameProps) {
  const [picked, setPicked] = useState<string | null>(null);

  const isCorrect =
    picked !== null &&
    round.options.find((o) => o.text === picked)?.isOdd === true;

  return (
    <div className="sheet-surface space-y-5 p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink">
          Chọn từ không cùng nhóm đồng nghĩa
        </h2>
        <span className="text-[13px] font-semibold text-biro tabular-nums">
          Vòng {roundNumber}/{totalRounds}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {round.options.map((opt) => {
          const isSelected = picked === opt.text;
          return (
            <button
              key={opt.text}
              type="button"
              disabled={picked !== null}
              onClick={() => setPicked(opt.text)}
              className={clsx(
                "flex min-h-12 items-center justify-between rounded-[6px] border px-4 py-3 text-left text-[17px] font-medium transition-colors",
                picked === null
                  ? "border-rule bg-sheet text-ink hover:border-biro"
                  : opt.isOdd
                    ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                    : isSelected
                      ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                      : "border-rule bg-paper text-ink-2 opacity-70"
              )}
            >
              <span>{opt.text}</span>
              {picked !== null && opt.isOdd && <Check className="h-4 w-4" />}
              {picked !== null && isSelected && !opt.isOdd && (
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
              ? `Chính xác. "${round.oddWord}" là từ lạc nhóm.`
              : `Chưa đúng. Từ lạc nhóm là "${round.oddWord}".`}
          </p>
          <p className="text-[14px] text-ink-2">
            Ba từ cùng nhóm: <strong className="text-ink">{round.groupSummary}</strong>
          </p>
        </div>
      )}

      {picked !== null && (
        <button
          type="button"
          onClick={() =>
            onNext({ itemId: round.groupId, correct: Boolean(isCorrect) })
          }
          className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-6 text-[15px] font-semibold text-biro-ink"
        >
          {roundNumber < totalRounds ? "Vòng tiếp theo" : "Xem tổng kết"}
        </button>
      )}
    </div>
  );
}
