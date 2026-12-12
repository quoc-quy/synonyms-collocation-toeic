"use client";

import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import type { Collocation } from "@/types/deck";
import { DECK } from "@/lib/deck";
import { makeClozeSentence } from "@/lib/text";
import { SpeakButton } from "./SpeakButton";
import { TranslationReveal } from "./TranslationReveal";

interface CollocationCardProps {
  collocation: Collocation;
  onClozeCompleted?: (correct: boolean) => void;
}

export function CollocationCard({
  collocation,
  onClozeCompleted,
}: CollocationCardProps) {
  const content = DECK.collocationContent[collocation.id];
  const [phase, setPhase] = useState<"study" | "cloze">("study");
  const [selected, setSelected] = useState<string | null>(null);

  const options = useMemo(() => {
    if (!content) return [];
    const list = [content.answer, ...content.distractors];
    // Deterministic stable shuffle by collocation id
    const seed = collocation.no * 37;
    return [...list].sort((a, b) => {
      const ha = (a.charCodeAt(0) * 13 + seed) % 97;
      const hb = (b.charCodeAt(0) * 13 + seed) % 97;
      return ha - hb;
    });
  }, [collocation.no, content]);

  const isCorrect =
    selected !== null &&
    content &&
    selected.toLowerCase() === content.answer.toLowerCase();

  function handleSelect(choice: string) {
    if (selected !== null || !content) return;
    setSelected(choice);
    const ok = choice.toLowerCase() === content.answer.toLowerCase();
    onClozeCompleted?.(ok);
  }

  return (
    <article className="sheet-surface p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[var(--biro-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-biro tabular-nums">
              Collocation #{collocation.no}
            </span>
            <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] text-ink-2">
              {phase === "study" ? "Học cụm từ" : "Điền nhanh"}
            </span>
          </div>

          {phase === "study" ? (
            <>
              <h2 className="mt-3 flex items-baseline gap-3 text-[36px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[48px]">
                <span className="select-none text-biro" aria-hidden="true">
                  +
                </span>
                <span>{collocation.phrase}</span>
              </h2>
              <p className="mt-2 text-[20px] font-medium text-ink-2">
                {collocation.vi}
              </p>
            </>
          ) : (
            <h2 className="mt-3 text-[22px] font-bold text-ink">
              Chọn từ hoàn thành collocation
            </h2>
          )}
        </div>

        {phase === "study" && (
          <SpeakButton text={collocation.phrase} label="Nghe" />
        )}
      </div>

      {phase === "study" && (
        <div className="mt-6 border-t border-rule pt-5">
          {content ? (
            <>
              <p className="text-[13px] font-medium text-ink-2">
                Trong ngữ cảnh công sở
              </p>
              <p className="font-reading mt-1.5 max-w-[68ch] text-[19px] text-ink">
                {content.sentence}
              </p>
              <TranslationReveal vi={content.sentenceVi} />
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setPhase("cloze")}
                  className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-4 py-2 text-[15px] font-semibold text-biro-ink hover:opacity-95"
                >
                  Thử điền chỗ trống ngay
                </button>
              </div>
            </>
          ) : (
            <p className="text-[14px] text-ink-2">
              Ghi nhớ cụm từ và nghĩa tiếng Việt, sau đó bấm tiếp tục.
            </p>
          )}
        </div>
      )}

      {phase === "cloze" && content && (
        <div className="mt-5 space-y-4">
          <p className="font-reading max-w-[68ch] text-[20px] text-ink">
            {makeClozeSentence(content.sentence, content.answer)}
          </p>
          <p className="text-[14px] text-ink-2">Nghĩa: {collocation.vi}</p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {options.map((opt) => {
              const isPicked = selected === opt;
              const isAns = opt.toLowerCase() === content.answer.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => handleSelect(opt)}
                  className={clsx(
                    "flex min-h-11 items-center justify-between rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                    selected === null
                      ? "border-rule bg-sheet text-ink hover:border-biro"
                      : isAns
                        ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                        : isPicked
                          ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                          : "border-rule bg-paper text-ink-2 opacity-70"
                  )}
                >
                  <span>{opt}</span>
                  {selected !== null && isAns && (
                    <Check className="h-4 w-4 shrink-0" strokeWidth={2} />
                  )}
                  {selected !== null && isPicked && !isAns && (
                    <X className="h-4 w-4 shrink-0" strokeWidth={2} />
                  )}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div
              aria-live="polite"
              className={clsx(
                "rounded-[6px] border px-4 py-3 text-[15px]",
                isCorrect
                  ? "border-approved bg-[var(--approved-soft)] text-ink"
                  : "border-stamp bg-[var(--stamp-soft)] text-ink"
              )}
            >
              <p className="font-semibold">
                {isCorrect ? "Chính xác." : `Đáp án đúng là "${content.answer}".`}
              </p>
              <p className="mt-1 text-[14px] text-ink-2">
                <span className="font-semibold text-biro">+</span>{" "}
                <strong className="text-ink">{collocation.phrase}</strong> —{" "}
                {collocation.vi}
              </p>
              <TranslationReveal vi={content.sentenceVi} />
            </div>
          )}
        </div>
      )}
    </article>
  );
}
