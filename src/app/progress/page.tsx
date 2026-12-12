"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DECK, getItemMeta } from "@/lib/deck";
import { forecastDueCounts, getVisualStatus } from "@/lib/srs";
import { updateStore } from "@/lib/storage";
import { useAppState } from "@/components/useAppState";
import { ItemDetailModal } from "@/components/ItemDetailModal";

export default function ProgressPage() {
  const router = useRouter();
  const { state, hydrated, todayIso } = useAppState();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const itemsList = Object.values(state.items);
  const learnedCount = itemsList.length;
  const masteredCount = itemsList.filter((i) => i.mastered).length;
  const weakItems = itemsList
    .filter((i) => i.weak)
    .sort((a, b) => b.lapses - a.lapses);

  // Accuracy by session type
  const sessionTypes = [
    { key: "review", label: "Ôn tập giãn cách" },
    { key: "game", label: "Trò chơi củng cố" },
    { key: "story", label: "Câu hỏi truyện ngắn" },
    { key: "test", label: "Bài kiểm tra tổng hợp" },
  ] as const;

  const typeAccuracy = sessionTypes.map((t) => {
    const matched = state.sessions.filter((s) => s.type === t.key);
    const correct = matched.reduce((sum, s) => sum + s.correct, 0);
    const total = matched.reduce((sum, s) => sum + s.total, 0);
    const pct = total > 0 ? Math.round((correct / total) * 100) : null;
    return { ...t, sessions: matched.length, correct, total, pct };
  });

  // 7-day forecast bar chart (pure SVG/CSS)
  const forecast = hydrated ? forecastDueCounts(state.items, todayIso, 7) : [];
  const maxForecast = Math.max(1, ...forecast.map((f) => f.count));

  function handleReviewWeak() {
    updateStore((prev) => {
      const next = { ...prev.items };
      for (const w of weakItems) {
        if (next[w.id]) {
          next[w.id] = { ...next[w.id], due: todayIso };
        }
      }
      return { ...prev, items: next };
    });
    router.push("/review/");
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          Tiến độ học tập
        </h1>
        <p className="text-[14px] text-ink-2">
          Tổng hợp chuỗi ngày học, độ chính xác theo hoạt động và dự báo thẻ đến
          hạn 7 ngày tới.
        </p>
      </header>

      {/* Top KPI row */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="sheet-surface p-4">
          <p className="text-[13px] text-ink-2">Chuỗi hiện tại</p>
          <p className="mt-1 text-[28px] font-bold text-ink tabular-nums">
            {state.streak.current} ngày
          </p>
          <p className="text-[12px] text-ink-2 tabular-nums">
            Dài nhất: {state.streak.longest} ngày
          </p>
        </div>

        <div className="sheet-surface p-4">
          <p className="text-[13px] text-ink-2">Đã học</p>
          <p className="mt-1 text-[28px] font-bold text-ink tabular-nums">
            {learnedCount}/{DECK.meta.totalItems}
          </p>
          <p className="text-[12px] text-ink-2 tabular-nums">
            {Math.round((learnedCount / DECK.meta.totalItems) * 100)}% giáo trình
          </p>
        </div>

        <div className="sheet-surface p-4">
          <p className="text-[13px] text-ink-2">Đã vững</p>
          <p className="mt-1 text-[28px] font-bold text-approved tabular-nums">
            {masteredCount}
          </p>
          <p className="text-[12px] text-ink-2 tabular-nums">
            Hoàn thành {state.batchesCompleted.length}/14 ngày
          </p>
        </div>

        <div className="sheet-surface p-4">
          <p className="text-[13px] text-ink-2">Mục yếu</p>
          <p className="mt-1 text-[28px] font-bold text-stamp tabular-nums">
            {weakItems.length}
          </p>
          <p className="text-[12px] text-ink-2">Cần ưu tiên ôn lại</p>
        </div>
      </section>

      {/* 7-day due forecast (SVG bar chart) */}
      <section className="sheet-surface space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-ink">
            Dự báo thẻ đến hạn 7 ngày tới
          </h2>
          <span className="text-[13px] text-ink-2 tabular-nums">
            {hydrated ? `Tính từ ${todayIso}` : ""}
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            role="img"
            aria-label="Biểu đồ cột dự báo số thẻ đến hạn trong 7 ngày tới"
            viewBox="0 0 560 190"
            className="h-[190px] w-full min-w-[320px]"
          >
            {forecast.map((bar, idx) => {
              const colW = 560 / 7;
              const x = idx * colW + 18;
              const barW = colW - 36;
              const maxH = 115;
              const h = bar.count > 0 ? Math.max(8, (bar.count / maxForecast) * maxH) : 2;
              const y = 142 - h;
              const shortLabel =
                idx === 0 ? "Hôm nay" : bar.date.slice(5);

              return (
                <g key={bar.date}>
                  <text
                    x={x + barW / 2}
                    y={y - 8}
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="13"
                    fontWeight="600"
                    className="tabular-nums"
                  >
                    {bar.count}
                  </text>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx="4"
                    fill={idx === 0 ? "var(--biro)" : "var(--biro-mid)"}
                  />
                  <text
                    x={x + barW / 2}
                    y={166}
                    textAnchor="middle"
                    fill="var(--ink-2)"
                    fontSize="12"
                    className="tabular-nums"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
            <line
              x1="0"
              y1="143"
              x2="560"
              y2="143"
              stroke="var(--rule)"
              strokeWidth="1"
            />
          </svg>
        </div>
      </section>

      {/* Accuracy by activity */}
      <section className="sheet-surface space-y-4 p-5 sm:p-6">
        <h2 className="text-[18px] font-semibold text-ink">
          Độ chính xác theo hoạt động
        </h2>
        <div className="divide-y divide-rule">
          {typeAccuracy.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="text-[15px] font-medium text-ink">{row.label}</p>
                <p className="text-[13px] text-ink-2 tabular-nums">
                  {row.sessions > 0
                    ? `${row.sessions} phiên (${row.correct}/${row.total} câu đúng)`
                    : "Chưa có dữ liệu"}
                </p>
              </div>
              <span className="text-[18px] font-bold text-ink tabular-nums">
                {row.pct !== null ? `${row.pct}%` : "—"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Weak items list */}
      <section className="sheet-surface space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold text-ink tabular-nums">
            Danh sách mục yếu ({weakItems.length})
          </h2>
          {weakItems.length > 0 && (
            <button
              type="button"
              onClick={handleReviewWeak}
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-4 text-[14px] font-semibold text-biro-ink"
            >
              Ôn ngay các mục yếu
            </button>
          )}
        </div>

        {weakItems.length === 0 ? (
          <p className="text-[15px] text-ink-2">
            Chưa có mục nào bị đánh dấu yếu. Các mục sai nhiều lần trong ôn tập,
            trò chơi hoặc bài kiểm tra sẽ xuất hiện ở đây.
          </p>
        ) : (
          <div className="divide-y divide-rule">
            {weakItems.map((prog) => {
              const meta = getItemMeta(prog.id);
              if (!meta) return null;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => setSelectedId(prog.id)}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left hover:bg-paper"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">
                      <span className="mr-1.5 text-biro">
                        {meta.type === "group" ? "=" : "+"}
                      </span>
                      {meta.title}
                    </p>
                    <p className="pl-4 text-[13px] text-ink-2">{meta.vi}</p>
                  </div>
                  <div className="shrink-0 text-right text-[12px] text-ink-2 tabular-nums">
                    <p className="font-semibold text-stamp">
                      Sai {prog.lapses} lần
                    </p>
                    <p>Hạn: {prog.due} ({getVisualStatus(prog)})</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ItemDetailModal
        itemId={selectedId}
        progress={selectedId ? state.items[selectedId] : undefined}
        onClose={() => setSelectedId(null)}
        onSelectRelated={(id) => setSelectedId(id)}
      />
    </div>
  );
}
