"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import clsx from "clsx";
import type { MatchRound } from "@/lib/quiz";

interface MatchGameProps {
  round: MatchRound;
  roundNumber: number;
  totalRounds: number;
  onRoundComplete: (results: { itemId: string; correct: boolean }[]) => void;
}

export function MatchGame({
  round,
  roundNumber,
  totalRounds,
  onRoundComplete,
}: MatchGameProps) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<{
    left: string;
    right: string;
  } | null>(null);

  function attemptPair(leftId: string, rightId: string) {
    if (leftId === rightId) {
      const nextMatched = new Set(matchedIds);
      nextMatched.add(leftId);
      setMatchedIds(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);
      setWrongFlash(null);

      if (nextMatched.size === round.pairs.length) {
        const results = round.pairs.map((p) => ({
          itemId: p.groupId,
          correct: !failedIds.has(p.groupId),
        }));
        setTimeout(() => onRoundComplete(results), 260);
      }
    } else {
      const nextFailed = new Set(failedIds);
      nextFailed.add(leftId);
      nextFailed.add(rightId);
      setFailedIds(nextFailed);
      setWrongFlash({ left: leftId, right: rightId });
      setSelectedLeft(null);
      setSelectedRight(null);
      setTimeout(() => setWrongFlash(null), 500);
    }
  }

  function handleLeftClick(groupId: string) {
    if (matchedIds.has(groupId)) return;
    if (selectedRight) {
      attemptPair(groupId, selectedRight);
    } else {
      setSelectedLeft(selectedLeft === groupId ? null : groupId);
    }
  }

  function handleRightClick(groupId: string) {
    if (matchedIds.has(groupId)) return;
    if (selectedLeft) {
      attemptPair(selectedLeft, groupId);
    } else {
      setSelectedRight(selectedRight === groupId ? null : groupId);
    }
  }

  return (
    <div className="sheet-surface space-y-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14px] text-ink-2">
          Chạm một từ chính bên trái rồi chạm từ đồng nghĩa bên phải để ghép.
        </p>
        <span className="text-[13px] font-semibold text-biro tabular-nums">
          Vòng {roundNumber}/{totalRounds}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {/* Left column: Anchors */}
        <div className="space-y-2.5">
          <p className="text-[13px] font-semibold text-ink-2">Từ chính</p>
          {round.leftItems.map((item) => {
            const isMatched = matchedIds.has(item.groupId);
            const isSelected = selectedLeft === item.groupId;
            const isWrong = wrongFlash?.left === item.groupId;
            return (
              <button
                key={`L-${item.groupId}`}
                type="button"
                disabled={isMatched}
                onClick={() => handleLeftClick(item.groupId)}
                className={clsx(
                  "flex min-h-12 w-full items-center justify-between gap-2 rounded-[6px] border px-3.5 py-2 text-left text-[15px] font-semibold transition-colors",
                  isMatched
                    ? "border-approved bg-[var(--approved-soft)] text-approved"
                    : isWrong
                      ? "border-stamp bg-[var(--stamp-soft)] text-stamp"
                      : isSelected
                        ? "border-ink bg-marker text-marker-ink"
                        : "border-rule bg-sheet text-ink hover:border-biro"
                )}
              >
                <span className="break-words">{item.text}</span>
                {isMatched && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Right column: Shuffled synonyms */}
        <div className="space-y-2.5">
          <p className="text-[13px] font-semibold text-ink-2">Từ đồng nghĩa</p>
          {round.rightItems.map((item) => {
            const isMatched = matchedIds.has(item.groupId);
            const isSelected = selectedRight === item.groupId;
            const isWrong = wrongFlash?.right === item.groupId;
            return (
              <button
                key={`R-${item.groupId}`}
                type="button"
                disabled={isMatched}
                onClick={() => handleRightClick(item.groupId)}
                className={clsx(
                  "flex min-h-12 w-full items-center justify-between gap-2 rounded-[6px] border px-3.5 py-2 text-left text-[15px] font-medium transition-colors",
                  isMatched
                    ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                    : isWrong
                      ? "border-stamp bg-[var(--stamp-soft)] text-stamp"
                      : isSelected
                        ? "border-ink bg-marker text-marker-ink font-semibold"
                        : "border-rule bg-sheet text-ink hover:border-biro"
                )}
              >
                <span className="flex items-baseline gap-2 break-words">
                  <span className="font-bold text-biro" aria-hidden="true">
                    =
                  </span>
                  <span>{item.text}</span>
                </span>
                {isMatched && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div aria-live="polite" className="min-h-6 text-[14px]">
        {wrongFlash && (
          <span className="font-medium text-stamp">
            Hai từ này không cùng nhóm. Hãy thử cặp khác.
          </span>
        )}
      </div>
    </div>
  );
}
