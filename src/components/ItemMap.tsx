"use client";

import { useState } from "react";
import clsx from "clsx";
import { DECK } from "@/lib/deck";
import { getVisualStatus } from "@/lib/srs";
import type { ItemProgress, ItemVisualStatus } from "@/types/progress";
import { ItemDetailModal } from "./ItemDetailModal";

interface ItemMapProps {
  items: Record<string, ItemProgress>;
}

const STATUS_META: Record<
  ItemVisualStatus,
  { label: string; cellClass: string; symbol?: string }
> = {
  unseen: {
    label: "Chưa học",
    cellClass: "border-rule bg-sheet text-ink-2",
  },
  learning: {
    label: "Đang học",
    cellClass: "border-biro/40 bg-[var(--biro-soft)] text-biro",
    symbol: "•",
  },
  remembering: {
    label: "Đang nhớ",
    cellClass: "border-biro/60 bg-[var(--biro-mid)] text-ink",
    symbol: "◐",
  },
  solid: {
    label: "Chắc",
    cellClass: "border-biro bg-biro text-biro-ink",
    symbol: "■",
  },
  mastered: {
    label: "Đã vững",
    cellClass: "border-approved bg-approved text-biro-ink",
    symbol: "✓",
  },
};

export function ItemMap({ items }: ItemMapProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allEntries = [
    ...DECK.groups.map((g) => ({
      id: g.id,
      label: `#${g.no} ${g.terms[0]?.text ?? g.raw} (${g.vi})`,
    })),
    ...DECK.collocations.map((c) => ({
      id: c.id,
      label: `Collocation #${c.no} ${c.phrase} (${c.vi})`,
    })),
  ];

  const counts: Record<ItemVisualStatus, number> = {
    unseen: 0,
    learning: 0,
    remembering: 0,
    solid: 0,
    mastered: 0,
  };
  for (const entry of allEntries) {
    counts[getVisualStatus(items[entry.id])]++;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[18px] font-semibold text-ink">
          Bản đồ {allEntries.length} mục
        </h2>
        <span className="text-[13px] text-ink-2 tabular-nums">
          Đã học {allEntries.length - counts.unseen}/{allEntries.length}
        </span>
      </div>

      {/* Legend with both color and shape/symbol */}
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-ink-2">
        {(Object.keys(STATUS_META) as ItemVisualStatus[]).map((status) => {
          const meta = STATUS_META[status];
          return (
            <span
              key={status}
              className="inline-flex items-center gap-1.5 tabular-nums"
            >
              <span
                aria-hidden="true"
                className={clsx(
                  "inline-flex h-4 w-4 items-center justify-center rounded-[3px] border text-[10px] leading-none font-bold",
                  meta.cellClass
                )}
              >
                {meta.symbol ?? ""}
              </span>
              <span>
                {meta.label} ({counts[status]})
              </span>
            </span>
          );
        })}
      </div>

      {/* 276-cell grid */}
      <div
        className="grid grid-cols-[repeat(auto-fill,minmax(18px,1fr))] gap-1.5"
        role="list"
        aria-label={`Bản đồ trạng thái ${allEntries.length} mục`}
      >
        {allEntries.map((entry) => {
          const prog = items[entry.id];
          const status = getVisualStatus(prog);
          const meta = STATUS_META[status];
          const isWeak = Boolean(prog?.weak);

          return (
            <button
              key={entry.id}
              type="button"
              role="listitem"
              onClick={() => setSelectedId(entry.id)}
              title={`${entry.label} — ${meta.label}${isWeak ? " (yếu)" : ""}`}
              aria-label={`${entry.label}, trạng thái ${meta.label}${isWeak ? ", mục yếu" : ""}`}
              className={clsx(
                "relative flex h-[20px] w-full items-center justify-center rounded-[3px] border text-[10px] font-bold leading-none transition-colors hover:border-ink",
                isWeak && status !== "mastered"
                  ? "border-stamp bg-[var(--stamp-soft)] text-stamp"
                  : meta.cellClass
              )}
            >
              <span aria-hidden="true">
                {isWeak && status !== "mastered" ? "!" : (meta.symbol ?? "")}
              </span>
            </button>
          );
        })}
      </div>

      <ItemDetailModal
        itemId={selectedId}
        progress={selectedId ? items[selectedId] : undefined}
        onClose={() => setSelectedId(null)}
        onSelectRelated={(id) => setSelectedId(id)}
      />
    </div>
  );
}
