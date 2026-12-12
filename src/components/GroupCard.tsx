"use client";

import { useState } from "react";
import { Eye, Languages } from "lucide-react";
import type { Group, Term } from "@/types/deck";
import { DECK } from "@/lib/deck";
import { SpeakButton } from "./SpeakButton";
import { TranslationReveal } from "./TranslationReveal";

interface GroupCardProps {
  group: Group;
  /** Limit displayed terms (for large groups on first study) */
  maxTerms?: number;
  /** Whether all synonyms start revealed or reveal one by one on click */
  revealStepByStep?: boolean;
  onAllRevealed?: () => void;
}

export function GroupCard({
  group,
  maxTerms,
  revealStepByStep = true,
  onAllRevealed,
}: GroupCardProps) {
  const visiblePool =
    maxTerms && maxTerms < group.terms.length
      ? group.terms.slice(0, maxTerms)
      : group.terms;
  const hiddenLaterCount = group.terms.length - visiblePool.length;

  const anchor = visiblePool[0];
  const rest = visiblePool.slice(1);

  const [revealedCount, setRevealedCount] = useState(
    revealStepByStep ? 0 : rest.length
  );
  const [showAllTranslations, setShowAllTranslations] = useState(false);

  const allRevealed = revealedCount >= rest.length;

  function revealNext() {
    if (allRevealed) return;
    const next = revealedCount + 1;
    setRevealedCount(next);
    if (next >= rest.length) {
      onAllRevealed?.();
    }
  }

  function revealAll() {
    setRevealedCount(rest.length);
    onAllRevealed?.();
  }

  const anchorExample = DECK.examples[`${group.id}#0`];
  const hasSubLabels = visiblePool.some((t) => Boolean(t.subLabel));

  // Build sub-blocks for #129 or flat list for normal groups
  const revealedRest = rest.slice(0, revealedCount);

  function renderTermRow(term: Term, originalIndex: number) {
    const ex = DECK.examples[`${group.id}#${originalIndex}`];
    return (
      <div
        key={`${group.id}-term-${originalIndex}`}
        className="animate-term-reveal flex items-start justify-between gap-3 py-3"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span
              className="select-none text-[26px] font-bold leading-none text-biro"
              aria-hidden="true"
            >
              =
            </span>
            <span className="text-[22px] font-semibold tracking-tight text-ink">
              {term.text}
            </span>
            {term.variants && term.variants.length > 1 && (
              <span className="text-[14px] text-ink-2">
                ({term.variants.join(" / ")})
              </span>
            )}
          </div>
          {term.note && (
            <p className="mt-1 pl-7 text-[13px] text-ink-2">
              Ghi chú: {term.note}
            </p>
          )}
          {ex && (
            <>
              <p className="font-reading mt-1.5 max-w-[68ch] pl-7 text-[18px] text-ink-2">
                {ex.en}
              </p>
              <TranslationReveal
                vi={ex.vi}
                forceOpen={showAllTranslations}
                className="pl-7"
              />
            </>
          )}
        </div>
        <SpeakButton text={term.text} size="sm" />
      </div>
    );
  }

  // Group revealed terms by subLabel when group uses subLabels (#129)
  const subLabelBlocks: { label: string; items: { term: Term; idx: number }[] }[] = [];
  if (hasSubLabels) {
    const map = new Map<string, { term: Term; idx: number }[]>();
    const anchorLbl = anchor.subLabel ?? group.vi;
    map.set(anchorLbl, []);
    for (let i = 0; i < revealedRest.length; i++) {
      const t = revealedRest[i];
      const lbl = t.subLabel ?? group.vi;
      const list = map.get(lbl) ?? [];
      list.push({ term: t, idx: i + 1 });
      map.set(lbl, list);
    }
    for (const [label, items] of map.entries()) {
      subLabelBlocks.push({ label, items });
    }
  }

  return (
    <article className="sheet-surface p-6 sm:p-8">
      {/* Header: Anchor word + POS + Vietnamese meaning */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[var(--biro-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-biro tabular-nums">
              Nhóm #{group.no}
            </span>
            <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] font-medium text-ink-2">
              {group.pos}
            </span>
            {hiddenLaterCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-rule px-2.5 py-0.5 text-[12px] text-ink-2 tabular-nums">
                Mở trước {visiblePool.length}/{group.terms.length} từ
              </span>
            )}
          </div>

          <h2 className="mt-3 text-[40px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[52px]">
            {anchor.text}
          </h2>
          {anchor.variants && anchor.variants.length > 1 && (
            <p className="mt-1 text-[14px] text-ink-2">
              Biến thể: {anchor.variants.join(" / ")}
            </p>
          )}
          <p className="mt-2 text-[20px] font-medium text-ink-2">
            {anchor.subLabel ? `${anchor.subLabel} (nhóm 2 nghĩa)` : group.vi}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllTranslations((v) => !v)}
            aria-pressed={showAllTranslations}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border border-rule bg-sheet px-3 text-[14px] font-medium text-ink-2 transition-colors hover:border-biro hover:text-biro"
          >
            <Languages className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{showAllTranslations ? "Ẩn tất cả dịch" : "Dịch cả thẻ"}</span>
          </button>
          <SpeakButton text={anchor.text} label="Nghe" />
        </div>
      </div>

      {/* Anchor example */}
      {anchorExample && (
        <div className="mt-4">
          <p className="font-reading max-w-[68ch] text-[19px] text-ink">
            {anchorExample.en}
          </p>
          <TranslationReveal
            vi={anchorExample.vi}
            forceOpen={showAllTranslations}
          />
        </div>
      )}

      {group.note && (
        <p className="mt-4 rounded-[6px] border border-rule bg-paper px-3.5 py-2.5 text-[14px] text-ink-2">
          {group.note}
        </p>
      )}

      {/* Synonyms list */}
      <div className="mt-6 border-t border-rule pt-2">
        {!hasSubLabels ? (
          <div className="divide-y divide-rule">
            {revealedRest.map((term, i) => renderTermRow(term, i + 1))}
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {subLabelBlocks.map((block, bIdx) => (
              <div
                key={block.label}
                className={bIdx > 0 ? "border-t border-rule pt-4" : ""}
              >
                <p className="mb-1 text-[13px] font-semibold text-biro">
                  Nghĩa {bIdx + 1}: {block.label}
                </p>
                {block.items.length === 0 && bIdx === 0 ? (
                  <p className="text-[14px] text-ink-2">
                    Bấm bên dưới để mở các từ đồng nghĩa cùng nghĩa này.
                  </p>
                ) : (
                  <div className="divide-y divide-rule">
                    {block.items.map(({ term, idx }) =>
                      renderTermRow(term, idx)
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Reveal controls */}
        {!allRevealed && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={revealNext}
              className="inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-biro bg-[var(--biro-soft)] px-4 py-2 text-[15px] font-semibold text-biro transition-colors hover:bg-biro hover:text-biro-ink"
            >
              <span className="text-[18px] font-bold leading-none">=</span>
              <span className="tabular-nums">
                Hiện từ đồng nghĩa tiếp ({revealedCount + 1}/{rest.length})
              </span>
            </button>
            {rest.length - revealedCount > 1 && (
              <button
                type="button"
                onClick={revealAll}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border border-rule bg-sheet px-3.5 py-2 text-[14px] font-medium text-ink-2 hover:border-ink hover:text-ink"
              >
                <Eye className="h-4 w-4" strokeWidth={1.75} />
                <span>Hiện tất cả</span>
              </button>
            )}
          </div>
        )}

        {hiddenLaterCount > 0 && allRevealed && (
          <p className="mt-3 text-[13px] text-ink-2">
            Còn {hiddenLaterCount} từ mở rộng trong nhóm này sẽ tự mở ở lần ôn tập đúng đầu tiên.
          </p>
        )}
      </div>
    </article>
  );
}
