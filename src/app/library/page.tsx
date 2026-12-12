"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import clsx from "clsx";
import { DECK } from "@/lib/deck";
import { getVisualStatus } from "@/lib/srs";
import { stripVietnamese } from "@/lib/text";
import type { Pos } from "@/types/deck";
import type { ItemVisualStatus } from "@/types/progress";
import { useAppState } from "@/components/useAppState";
import { ItemDetailModal } from "@/components/ItemDetailModal";

const STATUS_LABELS: Record<ItemVisualStatus, string> = {
  unseen: "Chưa học",
  learning: "Đang học",
  remembering: "Đang nhớ",
  solid: "Chắc",
  mastered: "Đã vững",
};

const ALL_POS: Pos[] = ["n", "v", "adj", "adv", "prep", "conj", "adj/adv", "v/adj"];

interface UnifiedEntry {
  id: string;
  kind: "group" | "collocation";
  no: number;
  day: number;
  title: string;
  subtitle: string;
  vi: string;
  pos?: Pos;
  searchHaystack: string;
}

export default function LibraryPage() {
  const { state } = useAppState();

  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "group" | "collocation">("all");
  const [posFilter, setPosFilter] = useState<string>("all");
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [weakOnly, setWeakOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allEntries = useMemo<UnifiedEntry[]>(() => {
    const groups: UnifiedEntry[] = DECK.groups.map((g) => {
      const termsText = g.terms
        .flatMap((t) => [t.text, ...(t.variants ?? [])])
        .join(" ");
      return {
        id: g.id,
        kind: "group",
        no: g.no,
        day: g.day,
        title: g.terms[0]?.text ?? g.raw,
        subtitle: g.terms
          .slice(1)
          .map((t) => t.text)
          .join(" = "),
        vi: g.vi,
        pos: g.pos,
        searchHaystack: stripVietnamese(`${g.no} ${termsText} ${g.vi}`),
      };
    });

    const cols: UnifiedEntry[] = DECK.collocations.map((c) => ({
      id: c.id,
      kind: "collocation",
      no: c.no,
      day: c.day,
      title: c.phrase,
      subtitle: "",
      vi: c.vi,
      searchHaystack: stripVietnamese(`${c.no} ${c.phrase} ${c.vi}`),
    }));

    return [...groups, ...cols];
  }, []);

  const filtered = useMemo(() => {
    const normQ = stripVietnamese(query);
    return allEntries.filter((e) => {
      if (kindFilter !== "all" && e.kind !== kindFilter) return false;
      if (posFilter !== "all" && e.pos !== posFilter) return false;
      if (dayFilter !== "all" && String(e.day) !== dayFilter) return false;

      const prog = state.items[e.id];
      const st = getVisualStatus(prog);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (weakOnly && !prog?.weak) return false;

      if (normQ && !e.searchHaystack.includes(normQ)) return false;
      return true;
    });
  }, [
    allEntries,
    dayFilter,
    kindFilter,
    posFilter,
    query,
    state.items,
    statusFilter,
    weakOnly,
  ]);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Thư viện từ vựng
          </h1>
          <span className="text-[14px] text-ink-2 tabular-nums">
            Hiển thị {filtered.length}/{allEntries.length} mục
          </span>
        </div>
        <p className="text-[14px] text-ink-2">
          Tìm tiếng Anh hoặc tiếng Việt không cần dấu. Câu ví dụ do AI soạn,
          chưa được giáo viên duyệt.
        </p>
      </header>

      {/* Search & Filters */}
      <div className="sheet-surface space-y-4 p-4 sm:p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-2"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm từ tiếng Anh, đồng nghĩa, collocation hoặc nghĩa tiếng Việt..."
            aria-label="Tìm kiếm từ vựng"
            className="min-h-11 w-full rounded-[6px] border border-rule bg-paper pr-4 pl-10 text-[15px] text-ink placeholder:text-ink-2"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <select
            aria-label="Lọc theo loại mục"
            value={kindFilter}
            onChange={(e) =>
              setKindFilter(e.target.value as "all" | "group" | "collocation")
            }
            className="min-h-11 rounded-[6px] border border-rule bg-sheet px-3 text-[14px] text-ink"
          >
            <option value="all">Tất cả loại</option>
            <option value="group">Nhóm đồng nghĩa</option>
            <option value="collocation">Collocation</option>
          </select>

          <select
            aria-label="Lọc theo từ loại"
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="min-h-11 rounded-[6px] border border-rule bg-sheet px-3 text-[14px] text-ink"
          >
            <option value="all">Mọi từ loại</option>
            {ALL_POS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo ngày học"
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            className="min-h-11 rounded-[6px] border border-rule bg-sheet px-3 text-[14px] text-ink"
          >
            <option value="all">Mọi ngày</option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={String(d)}>
                Ngày {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-11 rounded-[6px] border border-rule bg-sheet px-3 text-[14px] text-ink"
          >
            <option value="all">Mọi trạng thái</option>
            {(Object.keys(STATUS_LABELS) as ItemVisualStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setWeakOnly((v) => !v)}
            aria-pressed={weakOnly}
            className={clsx(
              "min-h-11 rounded-[6px] border px-3 text-[14px] font-medium transition-colors",
              weakOnly
                ? "border-stamp bg-[var(--stamp-soft)] text-stamp font-semibold"
                : "border-rule bg-sheet text-ink-2 hover:border-ink"
            )}
          >
            Chỉ mục yếu
          </button>
        </div>
      </div>

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="sheet-surface p-6 text-[15px] text-ink-2">
          Không có mục nào khớp bộ lọc hiện tại. Hãy thử xóa từ khóa hoặc đổi
          điều kiện lọc.
        </div>
      ) : (
        <div className="sheet-surface divide-y divide-rule">
          {filtered.map((entry) => {
            const prog = state.items[entry.id];
            const status = getVisualStatus(prog);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedId(entry.id)}
                className="flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-paper sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-bold text-biro" aria-hidden="true">
                      {entry.kind === "group" ? "=" : "+"}
                    </span>
                    <span className="text-[16px] font-semibold text-ink">
                      {entry.title}
                    </span>
                    {entry.pos && (
                      <span className="rounded-full border border-rule px-2 py-0.5 text-[12px] text-ink-2">
                        {entry.pos}
                      </span>
                    )}
                    {prog?.weak && (
                      <span className="rounded-full bg-[var(--stamp-soft)] px-2 py-0.5 text-[12px] font-semibold text-stamp">
                        Yếu
                      </span>
                    )}
                  </div>
                  {entry.subtitle && (
                    <p className="mt-0.5 truncate pl-5 text-[13px] text-ink-2">
                      = {entry.subtitle}
                    </p>
                  )}
                  <p className="mt-0.5 pl-5 text-[14px] text-ink-2">
                    {entry.vi}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="block text-[12px] font-medium text-ink">
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="block text-[12px] text-ink-2 tabular-nums">
                    Ngày {entry.day}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ItemDetailModal
        itemId={selectedId}
        progress={selectedId ? state.items[selectedId] : undefined}
        onClose={() => setSelectedId(null)}
        onSelectRelated={(id) => setSelectedId(id)}
      />
    </div>
  );
}
