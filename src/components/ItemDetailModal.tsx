"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { DECK, getCollocationById, getGroupById } from "@/lib/deck";
import { getVisualStatus } from "@/lib/srs";
import type { ItemProgress, ItemVisualStatus } from "@/types/progress";
import { SpeakButton } from "./SpeakButton";
import { TranslationReveal } from "./TranslationReveal";

const STATUS_LABELS: Record<ItemVisualStatus, string> = {
  unseen: "Chưa học",
  learning: "Đang học",
  remembering: "Đang nhớ",
  solid: "Chắc",
  mastered: "Đã vững",
};

interface ItemDetailModalProps {
  itemId: string | null;
  progress?: ItemProgress;
  onClose: () => void;
  onSelectRelated?: (id: string) => void;
}

export function ItemDetailModal({
  itemId,
  progress,
  onClose,
  onSelectRelated,
}: ItemDetailModalProps) {
  useEffect(() => {
    if (!itemId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [itemId, onClose]);

  if (!itemId) return null;

  const group = getGroupById(itemId);
  const col = getCollocationById(itemId);
  if (!group && !col) return null;

  const visualStatus = getVisualStatus(progress);
  const grammarNote = group ? DECK.grammarNotes[group.id] : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết mục từ vựng"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-[680px] overflow-y-auto rounded-t-[16px] border border-rule bg-sheet p-6 shadow-xl sm:rounded-[16px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[var(--biro-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-biro tabular-nums">
                {group ? `Nhóm #${group.no}` : `Collocation #${col!.no}`}
              </span>
              {group && (
                <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] font-medium text-ink-2">
                  {group.pos}
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] font-medium text-ink-2 tabular-nums">
                Ngày {group ? group.day : col!.day}
              </span>
              <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] font-medium text-ink">
                {STATUS_LABELS[visualStatus]}
              </span>
              {progress?.weak && (
                <span className="inline-flex items-center rounded-full bg-[var(--stamp-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-stamp">
                  Mục yếu
                </span>
              )}
            </div>

            <h2 className="mt-2.5 flex items-baseline gap-2.5 text-[28px] font-bold tracking-[-0.02em] text-ink">
              {col && (
                <span className="text-biro font-bold" aria-hidden="true">
                  +
                </span>
              )}
              <span>{group ? group.terms[0]?.text : col!.phrase}</span>
            </h2>
            <p className="mt-1 text-[16px] text-ink-2">
              {group ? group.vi : col!.vi}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <SpeakButton
              text={group ? group.terms[0]?.text ?? "" : col!.phrase}
              size="sm"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-rule text-ink-2 hover:border-biro hover:text-ink"
            >
              <X className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="mt-5 space-y-5">
          {group && (
            <div>
              {group.note && (
                <p className="mb-3 rounded-[6px] border border-rule bg-paper px-3.5 py-2.5 text-[14px] text-ink-2">
                  {group.note}
                </p>
              )}

              <ul className="divide-y divide-rule">
                {group.terms.map((term, idx) => {
                  const ex = DECK.examples[`${group.id}#${idx}`];
                  return (
                    <li key={`${group.id}-${idx}`} className="py-3 first:pt-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            {idx > 0 && (
                              <span
                                className="text-[20px] font-bold leading-none text-biro"
                                aria-hidden="true"
                              >
                                =
                              </span>
                            )}
                            <span className="text-[18px] font-semibold text-ink">
                              {term.text}
                            </span>
                            {term.variants && term.variants.length > 1 && (
                              <span className="text-[13px] text-ink-2">
                                ({term.variants.join(" / ")})
                              </span>
                            )}
                            {term.subLabel && (
                              <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] text-ink-2">
                                {term.subLabel}
                              </span>
                            )}
                          </div>
                          {term.note && (
                            <p className="mt-0.5 text-[13px] text-ink-2">
                              Ghi chú: {term.note}
                            </p>
                          )}
                          {ex && (
                            <>
                              <p className="font-reading mt-1 max-w-[68ch] text-[17px] text-ink-2">
                                {ex.en}
                              </p>
                              <TranslationReveal vi={ex.vi} />
                            </>
                          )}
                        </div>
                        <SpeakButton text={term.text} size="sm" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {col && (
            <div className="space-y-3">
              {DECK.collocationContent[col.id] && (
                <div>
                  <p className="text-[13px] font-medium text-ink-2">
                    Câu ví dụ
                  </p>
                  <p className="font-reading mt-1 max-w-[68ch] text-[19px] text-ink">
                    {DECK.collocationContent[col.id].sentence}
                  </p>
                  <TranslationReveal
                    vi={DECK.collocationContent[col.id].sentenceVi}
                  />
                </div>
              )}
            </div>
          )}

          {grammarNote && (
            <div className="rounded-[6px] border border-rule bg-paper p-4">
              <p className="text-[15px] font-semibold text-ink">
                {grammarNote.title}
              </p>
              <p className="mt-1 text-[14px] text-biro font-medium">
                {grammarNote.pattern}
              </p>
              {grammarNote.nuance && (
                <p className="mt-2 text-[14px] text-ink-2">
                  {grammarNote.nuance}
                </p>
              )}
              {grammarNote.examples.length > 0 && (
                <ul className="mt-2 space-y-2.5">
                  {grammarNote.examples.map((ex, i) => (
                    <li
                      key={i}
                      className="font-reading text-[16px] text-ink"
                    >
                      <p>{ex}</p>
                      <TranslationReveal vi={grammarNote.examplesVi?.[i]} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Cross-links */}
          {group && group.relatedCollocationIds.length > 0 && (
            <div className="border-t border-rule pt-4">
              <p className="text-[13px] font-medium text-ink-2">
                Collocation liên quan
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {group.relatedCollocationIds.map((cid) => {
                  const rc = getCollocationById(cid);
                  if (!rc) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onSelectRelated?.(cid)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[6px] border border-rule bg-paper px-3 py-1.5 text-[14px] font-medium text-ink hover:border-biro hover:text-biro"
                    >
                      <span className="font-bold text-biro">+</span>
                      <span>{rc.phrase}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {col && col.relatedGroupIds.length > 0 && (
            <div className="border-t border-rule pt-4">
              <p className="text-[13px] font-medium text-ink-2">
                Nhóm từ đồng nghĩa liên quan
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {col.relatedGroupIds.map((gid) => {
                  const rg = getGroupById(gid);
                  if (!rg) return null;
                  return (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => onSelectRelated?.(gid)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[6px] border border-rule bg-paper px-3 py-1.5 text-[14px] font-medium text-ink hover:border-biro hover:text-biro"
                    >
                      <span className="font-bold text-biro">=</span>
                      <span>
                        {rg.terms[0]?.text} ({rg.vi})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SRS info */}
          {progress && (
            <div className="flex flex-wrap gap-4 border-t border-rule pt-4 text-[13px] text-ink-2 tabular-nums">
              <span>Đã học ngày: {progress.learnedOn}</span>
              <span>Hạn ôn tiếp: {progress.due}</span>
              <span>Mức nhớ: bước {progress.step}</span>
              <span>Số lần sai: {progress.lapses}</span>
            </div>
          )}

          <p className="border-t border-rule pt-3 text-[12px] text-ink-2">
            Câu ví dụ do AI soạn, chưa được giáo viên duyệt.
          </p>
        </div>
      </div>
    </div>
  );
}
