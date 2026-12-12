"use client";

import Link from "next/link";
import { Columns2, FilePenLine, Lock, SearchX } from "lucide-react";
import { useAppState } from "@/components/useAppState";
import { DECK } from "@/lib/deck";

const GAMES = [
  {
    type: "match",
    title: "Ghép đồng nghĩa",
    desc: "Nối 5 từ chính ở cột trái với 5 từ đồng nghĩa tương ứng ở cột phải trong 10 vòng.",
    icon: Columns2,
  },
  {
    type: "odd-one-out",
    title: "Tìm từ lạc nhóm",
    desc: "Trong 4 từ cùng từ loại, tìm 1 từ không cùng nhóm đồng nghĩa với 3 từ còn lại.",
    icon: SearchX,
  },
  {
    type: "cloze",
    title: "Điền chỗ trống kiểu Part 5",
    desc: "Chọn từ hoàn thành collocation và câu đối chiếu ngữ pháp trong ngữ cảnh công sở.",
    icon: FilePenLine,
  },
] as const;

export default function GamesHubPage() {
  const { state, hydrated } = useAppState();
  const learnedCount = Object.keys(state.items).length;
  const unlocked = learnedCount >= 8;

  const learnedGroupsCount = DECK.groups.filter((g) => Boolean(state.items[g.id])).length;
  const learnedColsCount = DECK.collocations.filter((c) => Boolean(state.items[c.id])).length;

  return (
    <div className="max-w-[720px] space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">Chơi củng cố</h1>
        <p className="text-[15px] text-ink-2">
          Mỗi lượt gồm 10 vòng, ưu tiên mục vừa học hôm nay và các mục yếu. Kết
          quả trò chơi ghi vào thống kê và gắn cờ mục yếu, không thay đổi lịch
          ôn giãn cách.
        </p>
      </header>

      {hydrated && !unlocked && (
        <div className="sheet-surface space-y-4 p-6">
          <div className="flex items-center gap-2.5 text-ink">
            <Lock className="h-5 w-5 text-biro" strokeWidth={1.75} />
            <h2 className="text-[18px] font-semibold">
              Cần học ít nhất 8 mục để mở trò chơi
            </h2>
          </div>
          <p className="text-[15px] text-ink-2 tabular-nums">
            Bạn đã học {learnedCount}/8 mục. Hãy hoàn thành một phần lô học mới
            để bắt đầu chơi.
          </p>
          <Link
            href="/learn/1/"
            className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
          >
            Bắt đầu học ngày 1
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {GAMES.map((game) => {
          const Icon = game.icon;
          const bucket = state.gameStats.byGame[game.type];
          const acc =
            bucket.total > 0
              ? Math.round((bucket.correct / bucket.total) * 100)
              : null;

          const canPlayThis =
            unlocked &&
            (game.type === "cloze"
              ? learnedColsCount >= 1 || learnedGroupsCount >= 5
              : learnedGroupsCount >= 5);

          return (
            <div
              key={game.type}
              className="sheet-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-biro" strokeWidth={1.75} />
                  <h2 className="text-[18px] font-semibold text-ink">
                    {game.title}
                  </h2>
                </div>
                <p className="text-[14px] text-ink-2">{game.desc}</p>
                {bucket.played > 0 && (
                  <p className="text-[13px] text-ink-2 tabular-nums">
                    Đã chơi {bucket.played} lượt, tỉ lệ đúng {acc}%
                  </p>
                )}
              </div>

              {canPlayThis ? (
                <Link
                  href={`/games/${game.type}/`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink hover:opacity-95"
                >
                  Chơi ngay
                </Link>
              ) : (
                <span className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[6px] border border-rule bg-paper px-4 text-[14px] font-medium text-ink-2">
                  Chưa đủ mục
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
