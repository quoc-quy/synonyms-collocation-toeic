"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, CheckCircle2, X } from "lucide-react";
import clsx from "clsx";
import {
  DECK,
  getCollocationById,
  getDayPlan,
  getGroupById,
  getItemMeta,
} from "@/lib/deck";
import {
  createLearnedItem,
  type QuickAssessChoice,
} from "@/lib/srs";
import {
  buildReviewQuestion,
  gradeReviewAnswer,
  type ReviewQuestion,
} from "@/lib/quiz";
import { appendSession, updateStore } from "@/lib/storage";
import { useAppState } from "./useAppState";
import { GroupCard } from "./GroupCard";
import { CollocationCard } from "./CollocationCard";
import { ContrastCard } from "./ContrastCard";
import { Stamp } from "./Stamp";

interface LearnSessionClientProps {
  day: number;
}

type Stage = "assess" | "study" | "break" | "done";

const BATCH_SIZE = 7;

export function LearnSessionClient({ day }: LearnSessionClientProps) {
  const { state, hydrated, todayIso } = useAppState();
  const dayPlan = getDayPlan(day);

  const allDayIds = useMemo(() => dayPlan?.itemIds ?? [], [dayPlan]);
  const unlearnedIds = useMemo(
    () => allDayIds.filter((id) => !state.items[id]),
    [allDayIds, state.items]
  );

  // Quick assessment selections (default 'unknown')
  const [choices, setChoices] = useState<Record<string, QuickAssessChoice>>({});
  const [studyQueue, setStudyQueue] = useState<string[] | null>(null);
  const [cursor, setCursor] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);
  const [knownSkippedCount, setKnownSkippedCount] = useState(0);

  // Mid-batch break mini-check state
  const [breakQuestion, setBreakQuestion] = useState<ReviewQuestion | null>(null);
  const [breakPick, setBreakPick] = useState<string | null>(null);

  if (!dayPlan) {
    return (
      <div className="sheet-surface max-w-[720px] p-6">
        <h1 className="text-[22px] font-bold">Không tìm thấy lịch ngày {day}</h1>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center rounded-[6px] bg-biro px-4 text-[15px] font-semibold text-biro-ink"
        >
          Về trang Hôm nay
        </Link>
      </div>
    );
  }

  // Days 11-13 consolidate or Day 14 exam
  if (dayPlan.kind !== "new") {
    const isExam = dayPlan.kind === "exam";
    return (
      <div className="max-w-[720px] space-y-6">
        <header>
          <h1 className="text-[28px] font-bold tracking-tight tabular-nums">
            Ngày {day}: {isExam ? "Tổng kiểm tra" : "Củng cố"}
          </h1>
          <p className="mt-1 text-[16px] text-ink-2">
            {isExam
              ? "Ngày 14 không học mục mới. Hoàn thành bài kiểm tra tổng hợp để đánh dấu các mục đã vững."
              : "Ngày củng cố không thêm mục mới. Hãy tập trung ôn thẻ đến hạn, chơi luyện tập và đọc truyện tổng hợp."}
          </p>
        </header>

        <div className="sheet-surface flex flex-wrap gap-3 p-6">
          {isExam ? (
            <Link
              href="/test/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Bắt đầu tổng kiểm tra ngày 14
            </Link>
          ) : (
            <Link
              href="/review/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Ôn thẻ đến hạn
            </Link>
          )}
          <Link
            href="/games/"
            className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
          >
            Chơi một lượt
          </Link>
          <Link
            href={`/story/${day}/`}
            className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
          >
            Đọc truyện ngày {day}
          </Link>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="max-w-[720px] space-y-4">
        <div className="h-8 w-48 rounded-[6px] bg-sheet" />
        <div className="sheet-surface h-64 p-6" />
      </div>
    );
  }

  // Resolve initial stage once hydrated
  const effectiveStage: Stage =
    stage ??
    (unlearnedIds.length === 0
      ? "done"
      : state.settings.quickAssessEnabled
        ? "assess"
        : "study");

  const activeQueue = studyQueue ?? unlearnedIds;

  function finishBatch(learnedTotal: number) {
    updateStore((prev) => {
      const batchesCompleted = prev.batchesCompleted.includes(day)
        ? prev.batchesCompleted
        : [...prev.batchesCompleted, day].sort((a, b) => a - b);
      return appendSession(
        { ...prev, batchesCompleted },
        {
          date: todayIso,
          type: "learn",
          day,
          correct: learnedTotal,
          total: learnedTotal,
        }
      );
    });
    setStage("done");
  }

  function handleStartFromAssess(skipAllAssess = false) {
    const toStudy: string[] = [];
    const knownIds: string[] = [];

    for (const id of unlearnedIds) {
      const c = skipAllAssess ? "unknown" : (choices[id] ?? "unknown");
      if (c === "know") {
        knownIds.push(id);
      } else {
        toStudy.push(id);
      }
    }

    if (knownIds.length > 0) {
      updateStore((prev) => {
        const nextItems = { ...prev.items };
        for (const id of knownIds) {
          const meta = getItemMeta(id);
          nextItems[id] = createLearnedItem(
            id,
            todayIso,
            prev.startDate,
            "know",
            meta?.totalTerms ?? 1
          );
        }
        return { ...prev, items: nextItems };
      });
    }

    setKnownSkippedCount(knownIds.length);
    setStudyQueue(toStudy);
    setCursor(0);

    if (toStudy.length === 0) {
      finishBatch(knownIds.length);
    } else {
      setStage("study");
    }
  }

  function handleAdvanceCard() {
    const currentId = activeQueue[cursor];
    if (!currentId) return;

    const meta = getItemMeta(currentId);
    // Persist this card immediately as learned (step 0, due tomorrow)
    updateStore((prev) => {
      if (prev.items[currentId]) return prev;
      return {
        ...prev,
        items: {
          ...prev.items,
          [currentId]: createLearnedItem(
            currentId,
            todayIso,
            prev.startDate,
            "unknown",
            meta?.totalTerms ?? 1
          ),
        },
      };
    });

    const nextIdx = cursor + 1;
    if (nextIdx >= activeQueue.length) {
      finishBatch(activeQueue.length + knownSkippedCount);
      return;
    }

    // Trigger short break with 1 quick check after every BATCH_SIZE cards
    if (nextIdx % BATCH_SIZE === 0) {
      const batchSlice = activeQueue.slice(nextIdx - BATCH_SIZE, nextIdx);
      const pickedId =
        batchSlice[Math.floor(Math.random() * batchSlice.length)];
      const q = buildReviewQuestion(pickedId, 0, DECK);
      setBreakQuestion(q);
      setBreakPick(null);
      setCursor(nextIdx);
      setStage("break");
      return;
    }

    setCursor(nextIdx);
  }

  // --- STAGE 1: QUICK ASSESSMENT ---
  if (effectiveStage === "assess") {
    const knownCount = unlearnedIds.filter((id) => choices[id] === "know").length;

    return (
      <div className="max-w-[720px] space-y-6">
        <header className="space-y-1.5">
          <h1 className="text-[28px] font-bold tracking-tight tabular-nums">
            Đánh giá nhanh lô ngày {day}
          </h1>
          <p className="text-[15px] text-ink-2">
            Chọn mức độ quen thuộc cho {unlearnedIds.length} mục mới. Mục chọn{" "}
            <strong className="text-ink">Biết rõ</strong> sẽ bỏ qua phần học chi
            tiết và hẹn ôn sau 3 ngày.
          </p>
        </header>

        <div className="sheet-surface divide-y divide-rule">
          {unlearnedIds.map((id) => {
            const meta = getItemMeta(id);
            if (!meta) return null;
            const currentChoice = choices[id] ?? "unknown";
            return (
              <div
                key={id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold text-biro" aria-hidden="true">
                      {meta.type === "group" ? "=" : "+"}
                    </span>
                    <span className="text-[16px] font-semibold text-ink">
                      {meta.title}
                    </span>
                  </div>
                  <p className="pl-5 text-[14px] text-ink-2">{meta.vi}</p>
                </div>

                <div
                  role="radiogroup"
                  aria-label={`Mức độ biết mục ${meta.title}`}
                  className="grid shrink-0 grid-cols-3 gap-1.5"
                >
                  {(
                    [
                      { key: "know", label: "Biết rõ" },
                      { key: "vague", label: "Mơ hồ" },
                      { key: "unknown", label: "Chưa biết" },
                    ] as const
                  ).map((opt) => {
                    const active = currentChoice === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          setChoices((prev) => ({ ...prev, [id]: opt.key }))
                        }
                        className={clsx(
                          "min-h-11 rounded-[6px] border px-2.5 text-[13px] font-medium transition-colors",
                          active
                            ? opt.key === "know"
                              ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                              : "border-biro bg-[var(--biro-soft)] text-biro font-semibold"
                            : "border-rule bg-sheet text-ink-2 hover:border-ink"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleStartFromAssess(false)}
            className="inline-flex min-h-12 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink hover:opacity-95 tabular-nums"
          >
            {unlearnedIds.length - knownCount > 0
              ? `Bắt đầu học ${unlearnedIds.length - knownCount} mục`
              : "Hoàn thành lô ngày này"}
          </button>
          <button
            type="button"
            onClick={() => handleStartFromAssess(true)}
            className="inline-flex min-h-12 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink-2 hover:border-ink hover:text-ink"
          >
            Học đầy đủ tất cả
          </button>
        </div>
      </div>
    );
  }

  // --- STAGE 2: MID-BATCH BREAK WITH QUICK CHECK ---
  if (effectiveStage === "break" && breakQuestion && breakQuestion.kind === "single-choice") {
    const answered = breakPick !== null;
    const isCorrect =
      answered && gradeReviewAnswer(breakQuestion, breakPick);

    return (
      <div className="max-w-[720px] space-y-6">
        <header>
          <h1 className="text-[24px] font-bold">Nghỉ ngắn và kiểm tra nhanh</h1>
          <p className="mt-1 text-[15px] text-ink-2 tabular-nums">
            Bạn vừa hoàn thành {cursor}/{activeQueue.length} thẻ. Thử nhớ lại một
            mục vừa xem trước khi sang lô tiếp theo.
          </p>
        </header>

        <div className="sheet-surface space-y-5 p-6 sm:p-8">
          <div>
            <p className="text-[13px] font-medium text-ink-2">
              {breakQuestion.promptLabel}
            </p>
            <h2 className="mt-1.5 text-[28px] font-bold tracking-tight text-ink">
              {breakQuestion.promptMain}
            </h2>
            {breakQuestion.promptSub && (
              <p className="mt-1 text-[14px] text-ink-2">
                {breakQuestion.promptSub}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {breakQuestion.options.map((opt) => {
              const isPicked = breakPick === opt;
              const isAns =
                opt.toLowerCase() === breakQuestion.correctAnswer.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answered}
                  onClick={() => setBreakPick(opt)}
                  className={clsx(
                    "flex min-h-11 items-center justify-between rounded-[6px] border px-4 py-2.5 text-left text-[16px] font-medium transition-colors",
                    !answered
                      ? "border-rule bg-sheet text-ink hover:border-biro"
                      : isAns
                        ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                        : isPicked
                          ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                          : "border-rule bg-paper text-ink-2 opacity-70"
                  )}
                >
                  <span>{opt}</span>
                  {answered && isAns && <Check className="h-4 w-4" />}
                  {answered && isPicked && !isAns && <X className="h-4 w-4" />}
                </button>
              );
            })}
          </div>

          {answered && (
            <div
              aria-live="polite"
              className={clsx(
                "rounded-[6px] border px-4 py-3 text-[15px]",
                isCorrect
                  ? "border-approved bg-[var(--approved-soft)]"
                  : "border-stamp bg-[var(--stamp-soft)]"
              )}
            >
              <p className="font-semibold text-ink">
                {isCorrect ? "Chính xác." : `Đáp án đúng: ${breakQuestion.correctAnswer}`}
              </p>
              <p className="mt-1 text-[14px] text-ink-2">
                {breakQuestion.explanation}
              </p>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setStage("study")}
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              {answered ? "Học lô tiếp theo" : "Bỏ qua và học tiếp"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- STAGE 3: COMPLETED WITH STAMP ---
  if (effectiveStage === "done") {
    return (
      <div className="max-w-[720px] space-y-6">
        <div className="sheet-surface flex flex-col items-start gap-6 p-6 sm:p-8">
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-approved">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
                <span className="text-[14px] font-semibold">
                  Đã hoàn thành lô học
                </span>
              </div>
              <h1 className="mt-1.5 text-[28px] font-bold tracking-tight text-ink tabular-nums">
                Xong ngày {day}
              </h1>
              <p className="mt-1 text-[15px] text-ink-2 tabular-nums">
                {dayPlan.groupIds.length} nhóm từ đồng nghĩa và{" "}
                {dayPlan.collocationIds.length} collocation đã được đưa vào lịch
                ôn giãn cách.
              </p>
            </div>

            <Stamp day={day} />
          </div>

          <div className="flex flex-wrap gap-3 border-t border-rule pt-5 w-full">
            <Link
              href="/games/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Chơi một lượt để củng cố
            </Link>
            <Link
              href={`/story/${day}/`}
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
            >
              Đọc truyện ngày {day}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink-2 hover:text-ink"
            >
              Về trang Hôm nay
            </Link>
          </div>

          {/* Allow re-studying this day's cards */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setStudyQueue(allDayIds);
                setCursor(0);
                setStage("study");
              }}
              className="text-[14px] font-medium text-biro underline"
            >
              Xem lại toàn bộ {allDayIds.length} thẻ của ngày {day}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- STAGE 4: ACTIVE STUDY CARD ---
  const currentId = activeQueue[cursor];
  const group = currentId ? getGroupById(currentId) : undefined;
  const col = currentId ? getCollocationById(currentId) : undefined;
  const grammarNote = group ? DECK.grammarNotes[group.id] : undefined;
  const batchNumber = Math.floor(cursor / BATCH_SIZE) + 1;
  const totalBatches = Math.max(1, Math.ceil(activeQueue.length / BATCH_SIZE));
  const progressPct = Math.round(((cursor + 1) / Math.max(1, activeQueue.length)) * 100);

  return (
    <div className="max-w-[720px] space-y-5">
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[20px] font-bold text-ink tabular-nums">
            Học mới ngày {day}
          </h1>
          <span className="text-[14px] text-ink-2 tabular-nums">
            Thẻ {cursor + 1}/{activeQueue.length} (Lô {batchNumber}/{totalBatches})
          </span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-rule"
          role="progressbar"
          aria-valuenow={cursor + 1}
          aria-valuemin={1}
          aria-valuemax={activeQueue.length}
        >
          <div
            className="h-full bg-biro transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {group && (
        <div key={group.id}>
          <GroupCard
            group={group}
            maxTerms={group.coreCount}
            revealStepByStep
          />
          {grammarNote && <ContrastCard note={grammarNote} />}
        </div>
      )}

      {col && <CollocationCard key={col.id} collocation={col} />}

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={cursor === 0}
          onClick={() => setCursor((c) => Math.max(0, c - 1))}
          className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink-2 disabled:opacity-40"
        >
          Thẻ trước
        </button>

        <button
          type="button"
          onClick={handleAdvanceCard}
          className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-6 text-[15px] font-semibold text-biro-ink hover:opacity-95"
        >
          {cursor + 1 < activeQueue.length ? "Học tiếp" : "Hoàn thành lô ngày này"}
        </button>
      </div>
    </div>
  );
}
