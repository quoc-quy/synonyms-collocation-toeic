"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { DECK } from "@/lib/deck";
import {
  generateMatchRound,
  generateOddOneOutRound,
  generatePart5ClozeRounds,
  type MatchRound,
  type OddOneOutRound,
  type Part5ClozeRound,
} from "@/lib/quiz";
import { recordGameOutcome, updateStore } from "@/lib/storage";
import { useAppState } from "./useAppState";
import { MatchGame } from "./MatchGame";
import { OddOneOutGame } from "./OddOneOutGame";
import { Part5ClozeGame } from "./Part5ClozeGame";

export type GameType = "match" | "odd-one-out" | "cloze";

const GAME_TITLES: Record<GameType, string> = {
  match: "Ghép đồng nghĩa",
  "odd-one-out": "Tìm từ lạc nhóm",
  cloze: "Điền chỗ trống kiểu Part 5",
};

const TOTAL_ROUNDS = 10;

export function GameSessionClient({ gameType }: { gameType: GameType }) {
  const { state, hydrated, todayIso } = useAppState();
  const [seedNonce, setSeedNonce] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [collectedResults, setCollectedResults] = useState<
    { itemId: string; correct: boolean }[]
  >([]);
  const [finished, setFinished] = useState(false);

  const learnedCount = Object.keys(state.items).length;

  const sessionData = useMemo(() => {
    // Re-generate cleanly on hydration or replay (seedNonce)
    void seedNonce;
    if (!hydrated || learnedCount < 8) return null;

    const todayIds = new Set(
      Object.values(state.items)
        .filter((it) => it.learnedOn === todayIso)
        .map((it) => it.id)
    );

    const learnedGroups = DECK.groups.filter((g) => Boolean(state.items[g.id]));
    const learnedCols = DECK.collocations.filter((c) =>
      Boolean(state.items[c.id])
    );

    if (gameType === "match") {
      const rounds: MatchRound[] = [];
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const r = generateMatchRound(learnedGroups, state.items, todayIds);
        if (r) rounds.push(r);
      }
      return { kind: "match" as const, rounds };
    }

    if (gameType === "odd-one-out") {
      const rounds: OddOneOutRound[] = [];
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const r = generateOddOneOutRound(
          learnedGroups,
          DECK.groups,
          state.items,
          todayIds
        );
        if (r) rounds.push(r);
      }
      return { kind: "odd-one-out" as const, rounds };
    }

    const learnedGroupIdSet = new Set(learnedGroups.map((g) => g.id));
    const rounds: Part5ClozeRound[] = generatePart5ClozeRounds(
      learnedCols,
      learnedGroupIdSet,
      DECK,
      state.items,
      todayIds,
      TOTAL_ROUNDS
    );
    return { kind: "cloze" as const, rounds };
    // Freeze session rounds once hydrated until user clicks "Chơi lại"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, gameType, seedNonce]);

  if (!hydrated) {
    return (
      <div className="max-w-[720px] space-y-4">
        <div className="h-8 w-48 rounded-[6px] bg-sheet" />
        <div className="sheet-surface h-64 p-6" />
      </div>
    );
  }

  if (learnedCount < 8 || !sessionData || sessionData.rounds.length === 0) {
    return (
      <div className="max-w-[720px] space-y-5">
        <h1 className="text-[28px] font-bold">{GAME_TITLES[gameType]}</h1>
        <div className="sheet-surface space-y-4 p-6">
          <p className="text-[15px] text-ink-2">
            Chưa đủ mục đã học để tạo lượt chơi (cần ít nhất 8 mục, gồm tối
            thiểu 5 nhóm đồng nghĩa cho trò ghép/tìm từ lạc).
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/learn/1/"
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Học mục mới
            </Link>
            <Link
              href="/games/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink"
            >
              Quay lại danh sách trò chơi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function advanceWithResults(newResults: { itemId: string; correct: boolean }[]) {
    const merged = [...collectedResults, ...newResults];
    setCollectedResults(merged);

    if (roundIdx + 1 >= sessionData!.rounds.length) {
      updateStore((prev) =>
        recordGameOutcome(prev, gameType, merged, todayIso)
      );
      setFinished(true);
    } else {
      setRoundIdx((i) => i + 1);
    }
  }

  if (finished) {
    const correct = collectedResults.filter((r) => r.correct).length;
    const total = collectedResults.length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

    return (
      <div className="max-w-[720px] space-y-5">
        <div className="sheet-surface space-y-5 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-approved">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[14px] font-semibold">
              Hoàn thành lượt chơi
            </span>
          </div>
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink tabular-nums">
              {GAME_TITLES[gameType]}: {correct}/{total} ({pct}%)
            </h1>
            <p className="mt-1 text-[15px] text-ink-2">
              Thống kê đã được lưu. Các mục sai nhiều lần sẽ tự đánh dấu là mục
              yếu để ưu tiên xuất hiện lại.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setSeedNonce((n) => n + 1);
                setRoundIdx(0);
                setCollectedResults([]);
                setFinished(false);
              }}
              className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-5 text-[15px] font-semibold text-biro-ink"
            >
              Chơi lượt mới
            </button>
            <Link
              href="/games/"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[15px] font-medium text-ink hover:border-biro"
            >
              Chọn trò khác
            </Link>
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

  const totalRounds = sessionData.rounds.length;
  const pct = Math.round(((roundIdx + 1) / totalRounds) * 100);

  return (
    <div className="max-w-[720px] space-y-5">
      <header className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-[22px] font-bold text-ink">
            {GAME_TITLES[gameType]}
          </h1>
          <Link
            href="/games/"
            className="text-[14px] font-medium text-ink-2 hover:text-ink"
          >
            Thoát trò chơi
          </Link>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-rule">
          <div
            className="h-full bg-biro transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      {sessionData.kind === "match" && (
        <MatchGame
          key={`match-${seedNonce}-${roundIdx}`}
          round={sessionData.rounds[roundIdx]}
          roundNumber={roundIdx + 1}
          totalRounds={totalRounds}
          onRoundComplete={advanceWithResults}
        />
      )}

      {sessionData.kind === "odd-one-out" && (
        <OddOneOutGame
          key={`odd-${seedNonce}-${roundIdx}`}
          round={sessionData.rounds[roundIdx]}
          roundNumber={roundIdx + 1}
          totalRounds={totalRounds}
          onNext={(res) => advanceWithResults([res])}
        />
      )}

      {sessionData.kind === "cloze" && (
        <Part5ClozeGame
          key={`cloze-${seedNonce}-${roundIdx}`}
          round={sessionData.rounds[roundIdx]}
          roundNumber={roundIdx + 1}
          totalRounds={totalRounds}
          onNext={(res) => advanceWithResults([res])}
        />
      )}
    </div>
  );
}
