"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, X } from "lucide-react";
import clsx from "clsx";
import { DECK, getItemMeta } from "@/lib/deck";
import { planDayNumber } from "@/lib/dates";
import {
  generateTestQuestions,
  gradeReviewAnswer,
  type TestQuestionItem,
} from "@/lib/quiz";
import { applyFinalExamResult, createLearnedItem } from "@/lib/srs";
import { appendSession, updateStore } from "@/lib/storage";
import { useAppState } from "@/components/useAppState";
import { Stamp } from "@/components/Stamp";
import { TranslationReveal } from "@/components/TranslationReveal";

type TestLength = 20 | 50 | 100;

interface GradedEntry {
  itemId: string;
  day: number;
  category: "group" | "collocation";
  correct: boolean;
}

export default function TestPage() {
  const router = useRouter();
  const { state, hydrated, todayIso } = useAppState();

  const [length, setLength] = useState<TestLength>(20);
  const [useTimer, setUseTimer] = useState(true);
  const [phase, setPhase] = useState<"setup" | "running" | "done">("setup");

  const [questions, setQuestions] = useState<TestQuestionItem[]>([]);
  const [cursor, setCursor] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [results, setResults] = useState<GradedEntry[]>([]);

  const [selectedSingle, setSelectedSingle] = useState<string | null>(null);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [submitted, setSubmitted] = useState<boolean | null>(null);

  const isDay14 = hydrated && planDayNumber(state.startDate, todayIso) >= 14;

  useEffect(() => {
    if (phase !== "running" || !useTimer) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase, useTimer]);

  function startTest() {
    const generated = generateTestQuestions(length, DECK, state);
    setQuestions(generated);
    setCursor(0);
    setElapsedSec(0);
    setResults([]);
    setSelectedSingle(null);
    setSelectedMulti([]);
    setTypedAnswer("");
    setSubmitted(null);
    setPhase("running");
  }

  function finishTest(finalResults: GradedEntry[]) {
    const correctCount = finalResults.filter((r) => r.correct).length;
    updateStore((prev) => {
      const nextItems = { ...prev.items };
      const applyDay14Rules = planDayNumber(prev.startDate, todayIso) >= 14;

      for (const entry of finalResults) {
        const meta = getItemMeta(entry.itemId);
        const totalTerms = meta?.totalTerms ?? 1;
        const existing =
          nextItems[entry.itemId] ??
          createLearnedItem(
            entry.itemId,
            todayIso,
            prev.startDate,
            "unknown",
            totalTerms
          );

        if (applyDay14Rules) {
          nextItems[entry.itemId] = applyFinalExamResult(
            existing,
            entry.correct,
            todayIso,
            totalTerms
          );
        } else if (!entry.correct) {
          nextItems[entry.itemId] = {
            ...existing,
            weak: true,
            lapses: existing.lapses + 1,
          };
        }
      }

      const batchesCompleted =
        applyDay14Rules && !prev.batchesCompleted.includes(14)
          ? [...prev.batchesCompleted, 14].sort((a, b) => a - b)
          : prev.batchesCompleted;

      return appendSession(
        {
          ...prev,
          items: nextItems,
          batchesCompleted,
        },
        {
          date: todayIso,
          type: "test",
          day: applyDay14Rules ? 14 : undefined,
          correct: correctCount,
          total: finalResults.length,
          durationSec: elapsedSec,
        }
      );
    });
    setPhase("done");
  }

  function submitCurrent(explicitSingle?: string) {
    const item = questions[cursor];
    if (!item || submitted !== null) return;
    const q = item.question;

    let ans: string | string[];
    if (q.kind === "single-choice") {
      const val = explicitSingle ?? selectedSingle;
      if (!val) return;
      ans = val;
      setSelectedSingle(val);
    } else if (q.kind === "multi-select") {
      if (selectedMulti.length === 0) return;
      ans = selectedMulti;
    } else {
      if (!typedAnswer.trim()) return;
      ans = typedAnswer;
    }

    const ok = gradeReviewAnswer(q, ans);
    setSubmitted(ok);
    setResults((prev) => [
      ...prev,
      {
        itemId: q.itemId,
        day: item.day,
        category: item.category,
        correct: ok,
      },
    ]);
  }

  function handleNext() {
    if (cursor + 1 >= questions.length) {
      finishTest(results);
      return;
    }
    setCursor((c) => c + 1);
    setSelectedSingle(null);
    setSelectedMulti([]);
    setTypedAnswer("");
    setSubmitted(null);
  }

  function handleReviewWeakNow(weakIds: string[]) {
    updateStore((prev) => {
      const nextItems = { ...prev.items };
      for (const id of weakIds) {
        const meta = getItemMeta(id);
        const existing =
          nextItems[id] ??
          createLearnedItem(
            id,
            todayIso,
            prev.startDate,
            "unknown",
            meta?.totalTerms ?? 1
          );
        nextItems[id] = {
          ...existing,
          weak: true,
          due: todayIso,
        };
      }
      return { ...prev, items: nextItems };
    });
    router.push("/review/");
  }

  function formatClock(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // --- SETUP SCREEN ---
  if (phase === "setup") {
    const learnedCount = Object.keys(state.items).length;
    const weakCount = Object.values(state.items).filter((i) => i.weak).length;

    return (
      <div className="max-w-[720px] space-y-6">
        <header className="space-y-1.5">
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            {isDay14 ? "Tổng kiểm tra ngày 14" : "Kiểm tra tổng hợp"}
          </h1>
          <p className="text-[15px] text-ink-2">
            Khoảng một nửa số câu ưu tiên các mục yếu và mục hay sai, phần còn
            lại phân bổ đều theo các ngày đã học.
          </p>
        </header>

        <div className="sheet-surface space-y-6 p-6 sm:p-8">
          <div className="space-y-2.5">
            <p className="text-[14px] font-semibold text-ink">Số lượng câu hỏi</p>
            <div className="grid grid-cols-3 gap-2.5">
              {([20, 50, 100] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLength(n)}
                  className={clsx(
                    "min-h-12 rounded-[6px] border text-[16px] font-semibold tabular-nums transition-colors",
                    length === n
                      ? "border-biro bg-biro text-biro-ink"
                      : "border-rule bg-sheet text-ink hover:border-biro"
                  )}
                >
                  {n} câu
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-rule pt-4">
            <div>
              <p className="text-[15px] font-medium text-ink">Hiển thị đồng hồ</p>
              <p className="text-[13px] text-ink-2">
                Đếm thời gian hoàn thành bài kiểm tra
              </p>
            </div>
            <input
              type="checkbox"
              checked={useTimer}
              onChange={(e) => setUseTimer(e.target.checked)}
              className="h-5 w-5 accent-[var(--biro)]"
            />
          </label>

          <div className="rounded-[6px] border border-rule bg-paper px-4 py-3 text-[14px] text-ink-2 tabular-nums">
            Hiện có <strong className="text-ink">{learnedCount}</strong> mục đã
            học và <strong className="text-ink">{weakCount}</strong> mục yếu.
            {isDay14 &&
              " Hoàn thành bài kiểm tra hôm nay sẽ đánh dấu các câu đúng là Đã vững."}
          </div>

          <button
            type="button"
            onClick={startTest}
            className="inline-flex min-h-12 items-center rounded-[6px] bg-biro px-6 text-[16px] font-semibold text-biro-ink hover:opacity-95"
          >
            Bắt đầu bài kiểm tra {length} câu
          </button>
        </div>
      </div>
    );
  }

  // --- DONE SCREEN ---
  if (phase === "done") {
    const correct = results.filter((r) => r.correct).length;
    const total = results.length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

    const groupRes = results.filter((r) => r.category === "group");
    const colRes = results.filter((r) => r.category === "collocation");
    const groupPct =
      groupRes.length > 0
        ? Math.round(
            (groupRes.filter((r) => r.correct).length / groupRes.length) * 100
          )
        : 0;
    const colPct =
      colRes.length > 0
        ? Math.round(
            (colRes.filter((r) => r.correct).length / colRes.length) * 100
          )
        : 0;

    // By day stats
    const byDay = Array.from({ length: 10 }, (_, i) => {
      const d = i + 1;
      const slice = results.filter((r) => r.day === d);
      const ok = slice.filter((r) => r.correct).length;
      return { day: d, ok, total: slice.length };
    }).filter((x) => x.total > 0);

    const missedIds = Array.from(
      new Set(results.filter((r) => !r.correct).map((r) => r.itemId))
    );

    return (
      <div className="max-w-[720px] space-y-6">
        <div className="sheet-surface space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-approved">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
                <span className="text-[14px] font-semibold">
                  Kết quả kiểm tra
                </span>
              </div>
              <h1 className="mt-1 text-[32px] font-bold tracking-tight text-ink tabular-nums">
                {correct}/{total} câu đúng ({pct}%)
              </h1>
              {useTimer && (
                <p className="mt-1 text-[14px] text-ink-2 tabular-nums">
                  Thời gian làm bài: {formatClock(elapsedSec)}
                </p>
              )}
            </div>
            {isDay14 && <Stamp day={14} label="Tổng kiểm tra" />}
          </div>

          {/* Breakdown by type */}
          <div className="grid grid-cols-1 gap-3 border-t border-rule pt-5 sm:grid-cols-2">
            <div className="rounded-[6px] border border-rule bg-paper p-4">
              <p className="text-[13px] text-ink-2">Nhóm từ đồng nghĩa</p>
              <p className="mt-1 text-[24px] font-bold text-ink tabular-nums">
                {groupPct}%{" "}
                <span className="text-[14px] font-normal text-ink-2">
                  ({groupRes.filter((r) => r.correct).length}/{groupRes.length})
                </span>
              </p>
            </div>
            <div className="rounded-[6px] border border-rule bg-paper p-4">
              <p className="text-[13px] text-ink-2">Collocation</p>
              <p className="mt-1 text-[24px] font-bold text-ink tabular-nums">
                {colPct}%{" "}
                <span className="text-[14px] font-normal text-ink-2">
                  ({colRes.filter((r) => r.correct).length}/{colRes.length})
                </span>
              </p>
            </div>
          </div>

          {/* Breakdown by day */}
          {byDay.length > 0 && (
            <div className="space-y-2 border-t border-rule pt-5">
              <h2 className="text-[16px] font-semibold text-ink">
                Tỉ lệ đúng theo ngày học
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {byDay.map((row) => (
                  <div
                    key={row.day}
                    className="rounded-[6px] border border-rule bg-paper px-3 py-2 tabular-nums"
                  >
                    <p className="text-[12px] text-ink-2">Ngày {row.day}</p>
                    <p className="text-[15px] font-semibold text-ink">
                      {row.ok}/{row.total} (
                      {Math.round((row.ok / row.total) * 100)}%)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Weak / missed items */}
          {missedIds.length > 0 && (
            <div className="space-y-3 border-t border-rule pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-ink tabular-nums">
                  Các mục làm sai ({missedIds.length})
                </h2>
                <button
                  type="button"
                  onClick={() => handleReviewWeakNow(missedIds)}
                  className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-4 text-[14px] font-semibold text-biro-ink"
                >
                  Ôn ngay các mục yếu
                </button>
              </div>
              <ul className="divide-y divide-rule rounded-[6px] border border-rule">
                {missedIds.map((id) => {
                  const meta = getItemMeta(id);
                  if (!meta) return null;
                  return (
                    <li
                      key={id}
                      className="flex items-baseline justify-between gap-3 px-3.5 py-2.5 text-[14px]"
                    >
                      <span className="font-semibold text-ink">
                        <span className="mr-1.5 text-biro">
                          {meta.type === "group" ? "=" : "+"}
                        </span>
                        {meta.title}
                      </span>
                      <span className="text-ink-2">{meta.vi}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-3 border-t border-rule pt-4">
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
            >
              Làm bài kiểm tra mới
            </button>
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

  // --- RUNNING SCREEN ---
  const item = questions[cursor];
  if (!item) return null;
  const q = item.question;
  const pct = Math.round(((cursor + 1) / questions.length) * 100);

  return (
    <div className="max-w-[720px] space-y-5">
      <header className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold text-ink tabular-nums">
            Câu {cursor + 1}/{questions.length}
          </h1>
          <div className="flex items-center gap-4">
            {useTimer && (
              <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2 tabular-nums">
                <Clock className="h-4 w-4" strokeWidth={1.75} />
                {formatClock(elapsedSec)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="text-[14px] text-ink-2 hover:text-ink"
            >
              Dừng bài
            </button>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-rule">
          <div
            className="h-full bg-biro transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      <article className="sheet-surface space-y-5 p-6 sm:p-8">
        <div>
          <p className="text-[13px] font-medium text-ink-2">{q.promptLabel}</p>
          {q.kind === "fill-blank" ? (
            <>
              <p className="font-reading mt-3 text-[20px] text-ink">
                {q.sentence}
              </p>
              <p className="mt-1.5 text-[14px] text-ink-2">{q.hint}</p>
            </>
          ) : (
            <>
              <h2
                className={clsx(
                  "mt-2 font-bold tracking-tight text-ink",
                  q.kind === "single-choice" && q.sentence
                    ? "font-reading text-[20px] font-medium"
                    : "text-[28px] sm:text-[34px]"
                )}
              >
                {q.promptMain}
              </h2>
              {q.promptSub && (
                <p className="mt-1 text-[14px] text-ink-2">{q.promptSub}</p>
              )}
            </>
          )}
        </div>

        {q.kind === "single-choice" && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {q.options.map((opt) => {
              const isSelected = selectedSingle === opt;
              const isAns =
                opt.toLowerCase() === q.correctAnswer.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={submitted !== null}
                  onClick={() => submitCurrent(opt)}
                  className={clsx(
                    "flex min-h-12 items-center justify-between rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                    submitted === null
                      ? "border-rule bg-sheet text-ink hover:border-biro"
                      : isAns
                        ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                        : isSelected
                          ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                          : "border-rule bg-paper text-ink-2 opacity-65"
                  )}
                >
                  <span>{opt}</span>
                  {submitted !== null && isAns && <Check className="h-4 w-4" />}
                  {submitted !== null && isSelected && !isAns && (
                    <X className="h-4 w-4" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {q.kind === "multi-select" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {q.options.map((opt) => {
                const picked = selectedMulti.includes(opt);
                const isAns = q.correctAnswers.some(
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
                      "flex min-h-12 items-center justify-between rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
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
                    <span>{opt}</span>
                    {submitted !== null && isAns && <Check className="h-4 w-4" />}
                    {submitted !== null && picked && !isAns && (
                      <X className="h-4 w-4" />
                    )}
                  </button>
                );
              })}
            </div>
            {submitted === null && (
              <button
                type="button"
                disabled={selectedMulti.length === 0}
                onClick={() => submitCurrent()}
                className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink disabled:opacity-40"
              >
                Kiểm tra đáp án
              </button>
            )}
          </div>
        )}

        {q.kind === "fill-blank" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCurrent();
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={typedAnswer}
              disabled={submitted !== null}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Gõ từ còn thiếu..."
              className="min-h-12 flex-1 rounded-[6px] border border-rule bg-paper px-4 text-[17px] text-ink"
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

        {submitted !== null && (
          <div
            aria-live="polite"
            className={clsx(
              "space-y-1.5 rounded-[6px] border p-4",
              submitted
                ? "border-approved bg-[var(--approved-soft)]"
                : "border-stamp bg-[var(--stamp-soft)]"
            )}
          >
            <p className="font-semibold text-ink">
              {submitted ? "Chính xác." : "Chưa đúng."}
            </p>
            <p className="text-[14px] text-ink-2">{q.explanation}</p>
            {q.kind === "fill-blank" ? (
              <div>
                <p className="font-reading text-[16px] text-ink">
                  {q.fullSentence}
                </p>
                <TranslationReveal vi={q.exampleVi} />
              </div>
            ) : (
              q.exampleEn && (
                <div>
                  <p className="font-reading text-[16px] text-ink">
                    {q.exampleEn}
                  </p>
                  <TranslationReveal vi={q.exampleVi} />
                </div>
              )
            )}
          </div>
        )}

        {submitted !== null && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-6 text-[15px] font-semibold text-biro-ink"
            >
              {cursor + 1 < questions.length ? "Câu tiếp theo" : "Nộp bài và xem kết quả"}
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
