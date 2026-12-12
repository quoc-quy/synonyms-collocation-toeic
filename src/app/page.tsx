"use client";

import Link from "next/link";
import { BookText, ClipboardCheck, Gamepad2, Layers, RotateCcw } from "lucide-react";
import { useAppState } from "@/components/useAppState";
import { DayStrip } from "@/components/DayStrip";
import { ItemMap } from "@/components/ItemMap";
import { DECK, SCHEDULE } from "@/lib/deck";
import { planDayNumber } from "@/lib/dates";
import { getDueItems } from "@/lib/srs";

export default function TodayPage() {
  const { state, hydrated, todayIso } = useAppState();

  const rawPlanDay = hydrated ? planDayNumber(state.startDate, todayIso) : 1;
  const currentPlanDay = Math.max(1, Math.min(14, rawPlanDay));

  const dueItems = hydrated ? getDueItems(state.items, todayIso) : [];
  const dueCount = dueItems.length;
  const learnedCount = Object.keys(state.items).length;

  // Find earliest uncompleted new-item batch up to currentPlanDay (supports catch-up)
  const pendingNewDayPlan = SCHEDULE.days.find(
    (d) =>
      d.kind === "new" &&
      d.day <= Math.max(currentPlanDay, 1) &&
      !state.batchesCompleted.includes(d.day)
  );
  // Or next future new-item batch if caught up
  const nextFutureNewPlan = SCHEDULE.days.find(
    (d) => d.kind === "new" && !state.batchesCompleted.includes(d.day)
  );
  const targetLearnPlan = pendingNewDayPlan ?? nextFutureNewPlan;
  const newItemsLeft = targetLearnPlan
    ? targetLearnPlan.itemIds.filter((id) => !state.items[id]).length
    : 0;

  const isDay14 = currentPlanDay === 14;
  const canPlayGames = learnedCount >= 8;

  // Single primary CTA changes by top priority
  let primaryCta: { href: string; label: string; sub: string };
  if (isDay14 && !state.batchesCompleted.includes(14)) {
    primaryCta = {
      href: "/test/",
      label: "Bắt đầu tổng kiểm tra ngày 14",
      sub: "Đánh giá toàn bộ 276 mục và chốt các mục đã vững",
    };
  } else if (dueCount > 0) {
    primaryCta = {
      href: "/review/",
      label: `Bắt đầu ôn ${dueCount} thẻ`,
      sub: `Ước tính khoảng ${Math.max(1, Math.ceil((dueCount * 8) / 60))} phút`,
    };
  } else if (pendingNewDayPlan) {
    const count = newItemsLeft || pendingNewDayPlan.itemIds.length;
    primaryCta = {
      href: `/learn/${pendingNewDayPlan.day}/`,
      label: `Học ${count} mục mới (Ngày ${pendingNewDayPlan.day})`,
      sub:
        pendingNewDayPlan.day < currentPlanDay
          ? "Học bù lô chưa hoàn thành trước đó"
          : "Ước tính 20–30 phút",
    };
  } else if (canPlayGames) {
    primaryCta = {
      href: "/games/",
      label: "Chơi một lượt luyện tập",
      sub: "Ước tính 5–8 phút để củng cố từ đã học",
    };
  } else {
    primaryCta = {
      href: `/learn/${targetLearnPlan?.day ?? 1}/`,
      label: `Học ${targetLearnPlan?.itemIds.length ?? 28} mục mới`,
      sub: "Bắt đầu hành trình 14 ngày TOEIC 14",
    };
  }

  // Story suggestion for latest completed day
  const latestCompletedDay =
    state.batchesCompleted.length > 0
      ? Math.max(...state.batchesCompleted)
      : null;

  const dueMinutes = Math.max(1, Math.ceil((dueCount * 8) / 60));

  return (
    <div className="space-y-8">
      {/* Header + 14-day strip */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[28px] font-bold tracking-tight text-ink sm:text-[36px] tabular-nums">
            Ngày {currentPlanDay} trong 14
          </h1>
          <p className="text-[14px] text-ink-2 tabular-nums">
            Chuỗi học: <strong className="text-ink">{state.streak.current} ngày</strong>
          </p>
        </div>
        <DayStrip
          currentPlanDay={currentPlanDay}
          completedDays={state.batchesCompleted}
        />
      </header>

      {/* Main 2-column layout: Today tasks (left) + 276-item map (right) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Today's tasks */}
        <section className="space-y-5 lg:col-span-5">
          <div>
            <h2 className="text-[18px] font-semibold text-ink">Việc hôm nay</h2>
            <p className="mt-1 text-[14px] text-ink-2">
              {dueCount === 0 && !pendingNewDayPlan
                ? "Chưa có thẻ nào đến hạn. Học mục mới hoặc chơi một lượt để luyện thêm."
                : "Ưu tiên ôn thẻ đến hạn trước, sau đó học lô mới và chơi củng cố."}
            </p>
          </div>

          <div className="sheet-surface divide-y divide-rule">
            {/* Task 1: Review due */}
            <Link
              href="/review/"
              className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper"
            >
              <div className="flex items-center gap-3">
                <RotateCcw
                  className="h-5 w-5 shrink-0 text-biro"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="text-[15px] font-semibold text-ink tabular-nums">
                    {dueCount > 0 ? `Ôn ${dueCount} thẻ đến hạn` : "Ôn thẻ đến hạn"}
                  </p>
                  <p className="text-[13px] text-ink-2">
                    {dueCount > 0
                      ? "Cần hoàn thành trước khi học mới"
                      : "Chưa có thẻ đến hạn"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[13px] text-ink-2 tabular-nums">
                {dueCount > 0 ? `~${dueMinutes} ph` : "0 thẻ"}
              </span>
            </Link>

            {/* Task 2: Learn new */}
            {targetLearnPlan ? (
              <Link
                href={`/learn/${targetLearnPlan.day}/`}
                className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper"
              >
                <div className="flex items-center gap-3">
                  <Layers
                    className="h-5 w-5 shrink-0 text-biro"
                    strokeWidth={1.75}
                  />
                  <div>
                    <p className="text-[15px] font-semibold text-ink tabular-nums">
                      Học {newItemsLeft || targetLearnPlan.itemIds.length} mục mới (Ngày{" "}
                      {targetLearnPlan.day})
                    </p>
                    <p className="text-[13px] text-ink-2 tabular-nums">
                      {targetLearnPlan.groupIds.length} nhóm và{" "}
                      {targetLearnPlan.collocationIds.length} collocation
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[13px] text-ink-2">20–30 ph</span>
              </Link>
            ) : (
              <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 text-ink-2">
                <div className="flex items-center gap-3">
                  <Layers className="h-5 w-5 shrink-0 text-approved" strokeWidth={1.75} />
                  <div>
                    <p className="text-[15px] font-semibold text-ink">
                      Đã học hết 10 lô mục mới
                    </p>
                    <p className="text-[13px] text-ink-2">
                      Tập trung ôn tập, chơi và làm bài kiểm tra
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Task 3: Games */}
            <Link
              href="/games/"
              className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper"
            >
              <div className="flex items-center gap-3">
                <Gamepad2
                  className="h-5 w-5 shrink-0 text-biro"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="text-[15px] font-semibold text-ink">
                    Chơi một lượt
                  </p>
                  <p className="text-[13px] text-ink-2">
                    {canPlayGames
                      ? "Ghép đồng nghĩa, tìm từ lạc, điền Part 5"
                      : `Mở khoá sau khi học 8 mục (${learnedCount}/8)`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[13px] text-ink-2">5–8 ph</span>
            </Link>

            {/* Task 4: Story */}
            <Link
              href={`/story/${latestCompletedDay ?? 1}/`}
              className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper"
            >
              <div className="flex items-center gap-3">
                <BookText
                  className="h-5 w-5 shrink-0 text-biro"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="text-[15px] font-semibold text-ink">
                    {latestCompletedDay
                      ? `Đọc truyện ngày ${latestCompletedDay}`
                      : "Đọc truyện ngày 1"}
                  </p>
                  <p className="text-[13px] text-ink-2">
                    {latestCompletedDay
                      ? "Đọc ngữ cảnh công sở và trả lời 3 câu hỏi"
                      : "Mở sau khi hoàn thành lô học ngày 1"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[13px] text-ink-2">3–5 ph</span>
            </Link>

            {/* Task 5 (Day 14): Comprehensive Test */}
            {currentPlanDay >= 11 && (
              <Link
                href="/test/"
                className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-paper"
              >
                <div className="flex items-center gap-3">
                  <ClipboardCheck
                    className="h-5 w-5 shrink-0 text-biro"
                    strokeWidth={1.75}
                  />
                  <div>
                    <p className="text-[15px] font-semibold text-ink">
                      Kiểm tra tổng hợp
                    </p>
                    <p className="text-[13px] text-ink-2">
                      20, 50 hoặc 100 câu tập trung mục yếu
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[13px] text-ink-2">15–30 ph</span>
              </Link>
            )}
          </div>

          {/* Single Primary CTA */}
          <div>
            <Link
              href={primaryCta.href}
              className="flex min-h-12 w-full items-center justify-center rounded-[6px] bg-biro px-5 py-3 text-[16px] font-semibold text-biro-ink transition-opacity hover:opacity-95"
            >
              {primaryCta.label}
            </Link>
            <p className="mt-2 text-[13px] text-ink-2">{primaryCta.sub}</p>
          </div>
        </section>

        {/* 276-item map */}
        <section className="lg:col-span-7">
          <div className="sheet-surface p-5">
            <ItemMap items={state.items} />
            <p className="mt-3 text-[12px] text-ink-2 tabular-nums">
              Bấm vào từng ô để xem nhóm từ hoặc collocation ({DECK.meta.groupCount}{" "}
              nhóm đồng nghĩa và {DECK.meta.collocationCount} collocation).
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
