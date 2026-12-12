"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { DECK, getGroupById, getItemMeta } from "@/lib/deck";
import {
  buildReviewQueue,
  getDueItems,
  requeueWrongCard,
  reviewItem,
  type ReviewQueueEntry,
} from "@/lib/srs";
import {
  buildReviewQuestion,
  gradeReviewAnswer,
  type ReviewQuestion,
} from "@/lib/quiz";
import { appendSession, updateStore } from "@/lib/storage";
import { useAppState } from "./useAppState";
import { SpeakButton } from "./SpeakButton";
import { TranslationReveal } from "./TranslationReveal";

export function ReviewSessionClient() {
  const { state, hydrated, todayIso } = useAppState();

  // Initialize queue snapshot once when user starts or page hydrates
  const [queue, setQueue] = useState<ReviewQueueEntry[] | null>(null);
  const [cursor, setCursor] = useState(0);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0 });
  const [finished, setFinished] = useState(false);

  // Per-question interaction state
  const [selectedSingle, setSelectedSingle] = useState<string | null>(null);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [submitted, setSubmitted] = useState<boolean | null>(null); // null = pending, true/false = graded
  const [unlockedGroupId, setUnlockedGroupId] = useState<string | null>(null);

  const dueNow = useMemo(
    () => (hydrated ? getDueItems(state.items, todayIso) : []),
    [hydrated, state.items, todayIso]
  );

  // Freeze initial queue on hydration so mutating state.items doesn't shift active queue
  const activeQueue = useMemo(() => {
    if (queue !== null) return queue;
    if (!hydrated) return [];
    return buildReviewQueue(dueNow);
  }, [queue, hydrated, dueNow]);

  const currentEntry = activeQueue[cursor];

  const currentQuestion: ReviewQuestion | null = useMemo(() => {
    if (!currentEntry) return null;
    const progress = state.items[currentEntry.itemId];
    const step = currentEntry.isRetry ? 0 : (progress?.step ?? 0);
    return buildReviewQuestion(currentEntry.itemId, step, DECK, progress);
    // Intentionally rebuild only when cursor or entry changes, not when state.items updates right after grading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, currentEntry?.itemId, currentEntry?.isRetry]);

  const submitAnswer = useCallback(
    (explicitSingle?: string) => {
      if (!currentEntry || !currentQuestion || submitted !== null) return;

      let answer: string | string[];
      if (currentQuestion.kind === "single-choice") {
        const val = explicitSingle ?? selectedSingle;
        if (!val) return;
        answer = val;
        setSelectedSingle(val);
      } else if (currentQuestion.kind === "multi-select") {
        if (selectedMulti.length === 0) return;
        answer = selectedMulti;
      } else {
        if (!typedAnswer.trim()) return;
        answer = typedAnswer;
      }

      const isCorrect = gradeReviewAnswer(currentQuestion, answer);
      setSubmitted(isCorrect);

      // Freeze queue into state on first answer if not yet frozen
      const workingQueue = queue ?? activeQueue;

      if (!currentEntry.isRetry) {
        setSessionStats((s) => ({
          correct: s.correct + (isCorrect ? 1 : 0),
          total: s.total + 1,
        }));

        const meta = getItemMeta(currentEntry.itemId);
        let didUnlock = false;
        updateStore((prev) => {
          const existing = prev.items[currentEntry.itemId];
          if (!existing) return prev;
          const outcome = reviewItem(
            existing,
            isCorrect,
            todayIso,
            prev.startDate,
            meta?.totalTerms ?? 1
          );
          didUnlock = outcome.newlyUnlocked;
          return {
            ...prev,
            items: {
              ...prev.items,
              [currentEntry.itemId]: outcome.item,
            },
          };
        });

        if (didUnlock) {
          setUnlockedGroupId(currentEntry.itemId);
        }

        if (!isCorrect) {
          setQueue(
            requeueWrongCard(workingQueue, cursor, currentEntry.itemId, 4)
          );
        } else if (queue === null) {
          setQueue(workingQueue);
        }
      } else if (queue === null) {
        setQueue(workingQueue);
      }
    },
    [
      activeQueue,
      currentEntry,
      currentQuestion,
      cursor,
      queue,
      selectedMulti,
      selectedSingle,
      submitted,
      todayIso,
      typedAnswer,
    ]
  );

  const handleNext = useCallback(() => {
    if (unlockedGroupId) {
      setUnlockedGroupId(null);
      return;
    }

    const totalLen = (queue ?? activeQueue).length;
    if (cursor + 1 >= totalLen) {
      updateStore((prev) =>
        appendSession(prev, {
          date: todayIso,
          type: "review",
          correct: sessionStats.correct,
          total: sessionStats.total,
        })
      );
      setFinished(true);
      return;
    }

    setCursor((c) => c + 1);
    setSelectedSingle(null);
    setSelectedMulti([]);
    setTypedAnswer("");
    setSubmitted(null);
  }, [
    activeQueue,
    cursor,
    queue,
    sessionStats.correct,
    sessionStats.total,
    todayIso,
    unlockedGroupId,
  ]);

  // Keyboard shortcuts: 1-4 (or 1-6) select, Enter confirm, Space continue
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (unlockedGroupId) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleNext();
        }
        return;
      }

      if (!currentQuestion) return;

      if (submitted !== null) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleNext();
        }
        return;
      }

      if (isInput) {
        if (e.key === "Enter") {
          e.preventDefault();
          submitAnswer();
        }
        return;
      }

      if (
        currentQuestion.kind === "single-choice" &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options[idx];
        if (opt) {
          e.preventDefault();
          setSelectedSingle(opt);
        }
        return;
      }

      if (
        currentQuestion.kind === "multi-select" &&
        ["1", "2", "3", "4", "5", "6"].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options[idx];
        if (opt) {
          e.preventDefault();
          setSelectedMulti((prev) =>
            prev.includes(opt)
              ? prev.filter((x) => x !== opt)
              : [...prev, opt]
          );
        }
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        submitAnswer();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentQuestion, handleNext, submitAnswer, submitted, unlockedGroupId]);

  if (!hydrated) {
    return (
      <div className="max-w-[720px] space-y-4">
        <div className="h-8 w-44 rounded-[6px] bg-sheet" />
        <div className="sheet-surface h-64 p-6" />
      </div>
    );
  }

  // Newly unlocked terms celebration screen for large groups (>= 7 terms)
  if (unlockedGroupId) {
    const group = getGroupById(unlockedGroupId);
    if (group) {
      const newlyUnlocked = group.terms.slice(group.coreCount);
      return (
        <div className="max-w-[720px] space-y-5">
          <div className="sheet-surface space-y-5 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-biro">
              <Sparkles className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-[14px] font-semibold">
                Từ mới của nhóm này
              </span>
            </div>

            <div>
              <h1 className="text-[28px] font-bold tracking-tight text-ink">
                {group.terms[0]?.text} ({group.vi})
              </h1>
              <p className="mt-1 text-[15px] text-ink-2">
                Bạn đã nhớ chắc phần cốt lõi. Mở khóa thêm {newlyUnlocked.length}{" "}
                từ đồng nghĩa mở rộng cho các lần ôn tiếp theo:
              </p>
            </div>

            <div className="divide-y divide-rule border-t border-rule pt-2">
              {newlyUnlocked.map((term, i) => {
                const origIdx = group.coreCount + i;
                const ex = DECK.examples[`${group.id}#${origIdx}`];
                return (
                  <div
                    key={term.text}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[22px] font-bold text-biro">=</span>
                        <span className="text-[20px] font-semibold text-ink">
                          {term.text}
                        </span>
                      </div>
                      {ex && (
                        <>
                          <p className="font-reading mt-1 max-w-[68ch] pl-6 text-[17px] text-ink-2">
                            {ex.en}
                          </p>
                          <TranslationReveal vi={ex.vi} className="pl-6" />
                        </>
                      )}
                    </div>
                    <SpeakButton text={term.text} size="sm" />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Tiếp tục ôn tập
            </button>
          </div>
        </div>
      );
    }
  }

  // Empty queue
  if (activeQueue.length === 0) {
    return (
      <div className="max-w-[720px] space-y-5">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">Ôn tập</h1>
        <div className="sheet-surface space-y-4 p-6 sm:p-8">
          <p className="text-[16px] text-ink">
            Chưa có thẻ nào đến hạn. Học mục mới hoặc chơi một lượt để luyện thêm.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/learn/1/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Học mục mới
            </Link>
            <Link
              href="/games/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
            >
              Chơi một lượt
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink-2"
            >
              Về trang Hôm nay
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Session finished
  if (finished || !currentQuestion) {
    const pct =
      sessionStats.total > 0
        ? Math.round((sessionStats.correct / sessionStats.total) * 100)
        : 100;
    return (
      <div className="max-w-[720px] space-y-5">
        <div className="sheet-surface space-y-5 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-approved">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[14px] font-semibold">Hoàn thành phiên ôn</span>
          </div>
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink tabular-nums">
              Đúng {sessionStats.correct}/{sessionStats.total} thẻ ({pct}%)
            </h1>
            <p className="mt-1 text-[15px] text-ink-2">
              Các thẻ đúng đã được hẹn ôn theo lịch giãn cách. Thẻ sai sẽ quay
              lại vào ngày mai.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Về trang Hôm nay
            </Link>
            <Link
              href="/games/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
            >
              Chơi một lượt
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((cursor + 1) / activeQueue.length) * 100);

  return (
    <div className="max-w-[720px] space-y-5">
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[20px] font-bold text-ink">Ôn tập</h1>
            {currentEntry?.isRetry && (
              <span className="rounded-full bg-[var(--stamp-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-stamp">
                Ôn lại trong phiên
              </span>
            )}
          </div>
          <span className="text-[14px] text-ink-2 tabular-nums">
            Thẻ {cursor + 1}/{activeQueue.length}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-rule">
          <div
            className="h-full bg-biro transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <article className="sheet-surface space-y-5 p-6 sm:p-8">
        <div>
          <p className="text-[13px] font-medium text-ink-2">
            {currentQuestion.promptLabel}
          </p>

          {currentQuestion.kind === "fill-blank" ? (
            <>
              <p className="font-reading mt-3 max-w-[68ch] text-[20px] text-ink">
                {currentQuestion.sentence}
              </p>
              <p className="mt-2 text-[14px] text-ink-2">
                {currentQuestion.hint}
              </p>
            </>
          ) : (
            <>
              <h2
                className={clsx(
                  "mt-2 font-bold tracking-tight text-ink",
                  currentQuestion.kind === "single-choice" &&
                    currentQuestion.sentence
                    ? "font-reading text-[20px] font-medium"
                    : "text-[30px] sm:text-[36px]"
                )}
              >
                {currentQuestion.promptMain}
              </h2>
              {currentQuestion.promptSub && (
                <p className="mt-1.5 text-[14px] text-ink-2">
                  {currentQuestion.promptSub}
                </p>
              )}
            </>
          )}
        </div>

        {/* Single-choice options */}
        {currentQuestion.kind === "single-choice" && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedSingle === opt;
              const isAns =
                opt.toLowerCase() ===
                currentQuestion.correctAnswer.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={submitted !== null}
                  onClick={() => {
                    setSelectedSingle(opt);
                    submitAnswer(opt);
                  }}
                  className={clsx(
                    "flex min-h-12 items-center justify-between gap-2 rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                    submitted === null
                      ? isSelected
                        ? "border-biro bg-marker text-marker-ink font-semibold"
                        : "border-rule bg-sheet text-ink hover:border-biro"
                      : isAns
                        ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                        : isSelected
                          ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                          : "border-rule bg-paper text-ink-2 opacity-65"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-rule text-[12px] text-ink-2 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{opt}</span>
                  </span>
                  {submitted !== null && isAns && (
                    <Check className="h-4 w-4 shrink-0" strokeWidth={2} />
                  )}
                  {submitted !== null && isSelected && !isAns && (
                    <X className="h-4 w-4 shrink-0" strokeWidth={2} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Multi-select options (step 1) */}
        {currentQuestion.kind === "multi-select" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentQuestion.options.map((opt, idx) => {
                const picked = selectedMulti.includes(opt);
                const isAns = currentQuestion.correctAnswers.some(
                  (a) => a.toLowerCase() === opt.toLowerCase()
                );
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={submitted !== null}
                    onClick={() =>
                      setSelectedMulti((prev) =>
                        prev.includes(opt)
                          ? prev.filter((x) => x !== opt)
                          : [...prev, opt]
                      )
                    }
                    className={clsx(
                      "flex min-h-12 items-center justify-between gap-2 rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                      submitted === null
                        ? picked
                          ? "border-ink bg-marker text-marker-ink font-semibold"
                          : "border-rule bg-sheet text-ink hover:border-biro"
                        : isAns
                          ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                          : picked
                            ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                            : "border-rule bg-paper text-ink-2 opacity-65"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-rule text-[12px] text-ink-2 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{opt}</span>
                    </span>
                    {submitted !== null && isAns && (
                      <Check className="h-4 w-4 shrink-0" strokeWidth={2} />
                    )}
                    {submitted !== null && picked && !isAns && (
                      <X className="h-4 w-4 shrink-0" strokeWidth={2} />
                    )}
                  </button>
                );
              })}
            </div>

            {submitted === null && (
              <button
                type="button"
                disabled={selectedMulti.length === 0}
                onClick={() => submitAnswer()}
                className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink disabled:opacity-40"
              >
                Kiểm tra đáp án
              </button>
            )}
          </div>
        )}

        {/* Fill-in-the-blank (step >= 2) */}
        {currentQuestion.kind === "fill-blank" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={typedAnswer}
              disabled={submitted !== null}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Gõ từ còn thiếu..."
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label="Nhập từ còn thiếu"
              className="min-h-12 flex-1 rounded-[6px] border border-rule bg-paper px-4 text-[17px] text-ink placeholder:text-ink-2"
            />
            {submitted === null && (
              <button
                type="submit"
                disabled={!typedAnswer.trim()}
                className="inline-flex min-h-12 items-center justify-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink disabled:opacity-40"
              >
                Kiểm tra đáp án
              </button>
            )}
          </form>
        )}

        {/* Immediate feedback with aria-live */}
        {submitted !== null && (
          <div
            aria-live="polite"
            className={clsx(
              "space-y-2 rounded-[6px] border p-4",
              submitted
                ? "border-approved bg-[var(--approved-soft)]"
                : "border-stamp bg-[var(--stamp-soft)]"
            )}
          >
            <p className="text-[16px] font-bold text-ink">
              {submitted
                ? "Chính xác."
                : currentQuestion.kind === "single-choice"
                  ? `Chưa đúng. Đáp án là "${currentQuestion.correctAnswer}".`
                  : currentQuestion.kind === "multi-select"
                    ? `Chưa đủ hoặc chọn thừa. Đáp án gồm: ${currentQuestion.correctAnswers.join(", ")}.`
                    : `Chưa đúng. Đáp án là "${currentQuestion.displayAnswer}".`}
            </p>
            <p className="text-[14px] text-ink-2">
              {currentQuestion.explanation}
            </p>
            {currentQuestion.kind === "fill-blank" ? (
              <div>
                <p className="font-reading text-[17px] text-ink">
                  {currentQuestion.fullSentence}
                </p>
                <TranslationReveal vi={currentQuestion.exampleVi} />
              </div>
            ) : (
              currentQuestion.exampleEn && (
                <div>
                  <p className="font-reading text-[17px] text-ink">
                    {currentQuestion.exampleEn}
                  </p>
                  <TranslationReveal vi={currentQuestion.exampleVi} />
                </div>
              )
            )}
          </div>
        )}

        {/* Footer actions & shortcut hint */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          <p className="hidden text-[12px] text-ink-2 sm:block">
            Phím tắt: 1–4 chọn, Enter xác nhận, Space tiếp tục
          </p>
          {submitted !== null && (
            <button
              type="button"
              onClick={handleNext}
              className="ml-auto inline-flex min-h-11 items-center rounded-[6px] bg-biro px-6 text-[15px] font-semibold text-biro-ink"
            >
              {cursor + 1 < activeQueue.length ? "Thẻ tiếp theo" : "Xem kết quả phiên"}
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
