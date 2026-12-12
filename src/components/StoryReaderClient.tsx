"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Lock, Minus, Plus, X } from "lucide-react";
import clsx from "clsx";
import type { Story } from "@/types/deck";
import { getCollocationById, getGroupById } from "@/lib/deck";
import { isStoryUnlocked, loadStoryByDay } from "@/lib/stories";
import { parseStoryBody } from "@/lib/text";
import { appendSession, updateStore } from "@/lib/storage";
import { useAppState } from "./useAppState";
import { SpeakButton } from "./SpeakButton";

export function StoryReaderClient({ day }: { day: number }) {
  const { state, hydrated, todayIso } = useAppState();
  const [story, setStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);

  const [fontSize, setFontSize] = useState<number>(19);
  const [showSummary, setShowSummary] = useState(false);
  const [activeRef, setActiveRef] = useState<{
    refId: string;
    surface: string;
  } | null>(null);

  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [recorded, setRecorded] = useState(false);

  useEffect(() => {
    let alive = true;
    loadStoryByDay(day)
      .then((data) => {
        if (!alive) return;
        setStory(data);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [day]);

  const tokens = useMemo(
    () => (story ? parseStoryBody(story.body) : []),
    [story]
  );

  const unlocked = hydrated
    ? isStoryUnlocked(day, state.batchesCompleted)
    : false;

  function resolveRefCard(refId: string) {
    if (refId.startsWith("g")) {
      const [gid] = refId.split("#");
      const g = getGroupById(gid);
      if (!g) return null;
      return {
        kind: "group" as const,
        title: g.terms[0]?.text ?? g.raw,
        pos: g.pos,
        vi: g.vi,
        synonyms: g.terms.map((t) => t.text),
      };
    }
    const c = getCollocationById(refId);
    if (!c) return null;
    return {
      kind: "collocation" as const,
      title: c.phrase,
      vi: c.vi,
    };
  }

  function handleAnswerQuestion(qIdx: number, optIdx: number) {
    if (answers[qIdx] !== undefined || !story) return;
    const nextAnswers = { ...answers, [qIdx]: optIdx };
    setAnswers(nextAnswers);

    if (
      !recorded &&
      Object.keys(nextAnswers).length === story.questions.length
    ) {
      const correct = story.questions.filter(
        (q, i) => nextAnswers[i] === q.answerIndex
      ).length;
      setRecorded(true);
      updateStore((prev) => {
        const storiesCompleted = prev.storiesCompleted.includes(day)
          ? prev.storiesCompleted
          : [...prev.storiesCompleted, day].sort((a, b) => a - b);
        return appendSession(
          { ...prev, storiesCompleted },
          {
            date: todayIso,
            type: "story",
            day,
            correct,
            total: story.questions.length,
          }
        );
      });
    }
  }

  const refDetails = activeRef ? resolveRefCard(activeRef.refId) : null;

  return (
    <div className="max-w-[720px] space-y-6">
      {/* Day switcher */}
      <nav aria-label="Chọn truyện theo ngày" className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[28px] font-bold tracking-tight text-ink tabular-nums">
            Truyện ngày {day}
          </h1>
          <span className="text-[13px] text-ink-2 tabular-nums">
            Đã đọc {state.storiesCompleted.length}/14
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 14 }, (_, i) => {
            const d = i + 1;
            const isCurrent = d === day;
            const isRead = state.storiesCompleted.includes(d);
            const isOpen = hydrated && isStoryUnlocked(d, state.batchesCompleted);
            return (
              <Link
                key={d}
                href={`/story/${d}/`}
                className={clsx(
                  "inline-flex h-10 min-w-10 items-center justify-center rounded-[6px] border px-2 text-[14px] font-semibold tabular-nums transition-colors",
                  isCurrent
                    ? "border-biro bg-biro text-biro-ink"
                    : isRead
                      ? "border-approved bg-[var(--approved-soft)] text-approved"
                      : isOpen
                        ? "border-rule bg-sheet text-ink hover:border-biro"
                        : "border-rule bg-paper text-ink-2 opacity-60"
                )}
              >
                {d}
              </Link>
            );
          })}
        </div>
      </nav>

      {!hydrated || loading ? (
        <div className="sheet-surface h-64 p-6" />
      ) : !unlocked ? (
        <div className="sheet-surface space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-ink">
            <Lock className="h-5 w-5 text-biro" strokeWidth={1.75} />
            <h2 className="text-[20px] font-semibold">
              Truyện ngày {day} mở sau khi hoàn thành lô học tương ứng
            </h2>
          </div>
          <p className="text-[15px] text-ink-2">
            {day <= 10
              ? `Hãy hoàn thành lô học ngày ${day} trước để đọc truyện và gặp lại các từ vựng vừa học trong ngữ cảnh.`
              : "Hãy hoàn thành các lô học mới trước đó để mở truyện tổng hợp này."}
          </p>
          <Link
            href={`/learn/${Math.min(10, day)}/`}
            className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
          >
            Đi tới lô học ngày {Math.min(10, day)}
          </Link>
        </div>
      ) : !story ? (
        <div className="sheet-surface p-6">
          <p className="text-[15px] text-ink-2">Không tìm thấy truyện ngày {day}.</p>
        </div>
      ) : (
        <>
          {/* Reader controls + Story sheet */}
          <article className="sheet-surface space-y-5 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
              <div>
                <h2 className="text-[24px] font-bold tracking-tight text-ink">
                  {story.title}
                </h2>
                <p className="mt-1 text-[13px] text-ink-2">
                  Bấm vào từ được đánh dấu bút dạ quang để xem nghĩa, nhóm từ và
                  nghe phát âm.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(16, s - 2))}
                  aria-label="Giảm cỡ chữ"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-rule bg-sheet text-ink-2 hover:border-biro hover:text-ink"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <span className="min-w-10 text-center text-[13px] text-ink-2 tabular-nums">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(26, s + 2))}
                  aria-label="Tăng cỡ chữ"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-rule bg-sheet text-ink-2 hover:border-biro hover:text-ink"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSummary((v) => !v)}
                  className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-3.5 text-[14px] font-medium text-ink hover:border-biro"
                >
                  {showSummary ? "Ẩn tóm tắt" : "Tóm tắt tiếng Việt"}
                </button>
              </div>
            </div>

            {showSummary && (
              <div className="rounded-[6px] border border-rule bg-paper px-4 py-3 text-[15px] text-ink-2">
                {story.summaryVi}
              </div>
            )}

            {/* Story body */}
            <div
              className="font-reading max-w-[68ch] text-ink"
              style={{ fontSize: `${fontSize}px`, lineHeight: 1.65 }}
            >
              {tokens.map((tok, i) => {
                if (tok.type === "text") {
                  return <span key={i}>{tok.value}</span>;
                }
                const isSelected = activeRef?.refId === tok.refId && activeRef?.surface === tok.surface;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      setActiveRef({ refId: tok.refId, surface: tok.surface })
                    }
                    className={clsx(
                      "mx-0.5 inline rounded-[4px] bg-marker px-1.5 py-0.5 font-medium text-marker-ink transition-opacity hover:opacity-90",
                      isSelected && "ring-2 ring-biro"
                    )}
                  >
                    {tok.surface}
                  </button>
                );
              })}
            </div>

            {/* Inline vocabulary popover card */}
            {activeRef && refDetails && (
              <div
                role="region"
                aria-label="Giải nghĩa từ được chọn"
                className="rounded-[10px] border border-biro bg-paper p-4 shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold text-biro">
                      {refDetails.kind === "group"
                        ? `Nhóm đồng nghĩa (${refDetails.pos})`
                        : "Collocation"}
                    </p>
                    <p className="mt-0.5 text-[20px] font-bold text-ink">
                      {refDetails.title}
                    </p>
                    <p className="text-[15px] text-ink-2">{refDetails.vi}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SpeakButton text={activeRef.surface} size="sm" />
                    <button
                      type="button"
                      onClick={() => setActiveRef(null)}
                      aria-label="Đóng thẻ giải nghĩa"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-rule bg-sheet text-ink-2"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {refDetails.kind === "group" && (
                  <p className="mt-2.5 border-t border-rule pt-2 text-[14px] text-ink-2">
                    {refDetails.synonyms.join(" = ")}
                  </p>
                )}
              </div>
            )}
          </article>

          {/* 3 Comprehension & Vocabulary Questions */}
          <section className="space-y-4">
            <h2 className="text-[20px] font-bold text-ink">
              Câu hỏi cuối truyện (3 câu)
            </h2>

            {story.questions.map((q, qIdx) => {
              const picked = answers[qIdx];
              const answered = picked !== undefined;
              const isCorrect = answered && picked === q.answerIndex;

              return (
                <div key={qIdx} className="sheet-surface space-y-4 p-5 sm:p-6">
                  <p className="text-[16px] font-semibold text-ink">
                    {qIdx + 1}. {q.prompt}
                  </p>

                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isChoice = picked === optIdx;
                      const isAns = optIdx === q.answerIndex;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleAnswerQuestion(qIdx, optIdx)}
                          className={clsx(
                            "flex min-h-11 w-full items-center justify-between gap-2 rounded-[6px] border px-4 py-2.5 text-left text-[15px] transition-colors",
                            !answered
                              ? "border-rule bg-sheet text-ink hover:border-biro"
                              : isAns
                                ? "border-approved bg-[var(--approved-soft)] text-approved font-semibold"
                                : isChoice
                                  ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                                  : "border-rule bg-paper text-ink-2 opacity-70"
                          )}
                        >
                          <span>{opt}</span>
                          {answered && isAns && <Check className="h-4 w-4 shrink-0" />}
                          {answered && isChoice && !isAns && (
                            <X className="h-4 w-4 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {answered && (
                    <div
                      aria-live="polite"
                      className={clsx(
                        "rounded-[6px] border px-4 py-3 text-[14px]",
                        isCorrect
                          ? "border-approved bg-[var(--approved-soft)]"
                          : "border-stamp bg-[var(--stamp-soft)]"
                      )}
                    >
                      <p className="font-semibold text-ink">
                        {isCorrect ? "Chính xác." : "Chưa đúng."}
                      </p>
                      <p className="mt-0.5 text-ink-2">{q.explanationVi}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
