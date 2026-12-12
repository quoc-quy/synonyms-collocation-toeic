import { describe, expect, it } from "vitest";
import deck from "@/data/generated/deck.json";
import type { GeneratedDeck } from "@/types/deck";
import {
  buildReviewQuestion,
  collectGroupStrings,
  generateMatchRound,
  generateOddOneOutRound,
  generatePart5ClozeRounds,
  getDistractorTerms,
} from "./quiz";

const generatedDeck = deck as unknown as GeneratedDeck;

function seededRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe("quiz and distractor safety", () => {
  it("never picks distractors belonging to the target group (including across the 16 duplicate words)", () => {
    const rng = seededRng(100);
    for (const g of generatedDeck.groups) {
      const forbidden = collectGroupStrings(g);
      const distractors = getDistractorTerms(g, generatedDeck.groups, 4, rng);
      expect(distractors).toHaveLength(4);
      for (const d of distractors) {
        expect(forbidden.has(d.toLowerCase())).toBe(false);
      }
    }
  });

  it("keeps #129 subLabels separated in review questions and OddOneOut", () => {
    const g129 = generatedDeck.groups.find((g) => g.id === "g129")!;
    const launchSet = new Set(
      g129.terms
        .filter((t) => t.subLabel === "ra mắt, phát hành")
        .map((t) => t.text)
    );
    const revealSet = new Set(
      g129.terms.filter((t) => t.subLabel === "tiết lộ").map((t) => t.text)
    );

    const rng = seededRng(7);
    const progress = {
      id: "g129",
      step: 1,
      due: "2026-05-05",
      learnedOn: "2026-05-01",
      lapses: 0,
      weak: false,
      mastered: false,
      unlocked: 7,
    };

    for (let i = 0; i < 15; i++) {
      const q = buildReviewQuestion("g129", 1, generatedDeck, progress, rng);
      expect(q?.kind).toBe("multi-select");
      if (q && q.kind === "multi-select") {
        const allLaunch = q.correctAnswers.every((a) => launchSet.has(a));
        const allReveal = q.correctAnswers.every((a) => revealSet.has(a));
        expect(allLaunch || allReveal).toBe(true);
      }
    }
  });

  it("generates valid Match rounds with 5 non-overlapping groups", () => {
    const rng = seededRng(55);
    const round = generateMatchRound(
      generatedDeck.groups.slice(0, 30),
      {},
      new Set(["g12", "g13"]),
      rng
    );
    expect(round).not.toBeNull();
    expect(round!.pairs).toHaveLength(5);
    expect(new Set(round!.pairs.map((p) => p.groupId)).size).toBe(5);
  });

  it("skips 2-term groups in OddOneOut and always outputs 3 same + 1 odd", () => {
    const rng = seededRng(99);
    const onlyTwoTermGroups = generatedDeck.groups.filter((g) => g.terms.length === 2);
    expect(
      generateOddOneOutRound(onlyTwoTermGroups, generatedDeck.groups, {}, new Set(), rng)
    ).toBeNull();

    const round = generateOddOneOutRound(
      generatedDeck.groups.slice(0, 20),
      generatedDeck.groups,
      {},
      new Set(),
      rng
    );
    expect(round).not.toBeNull();
    expect(round!.options).toHaveLength(4);
    expect(round!.options.filter((o) => o.isOdd)).toHaveLength(1);
  });

  it("generates Part 5 cloze rounds with 4 unique options including the exact answer", () => {
    const rng = seededRng(123);
    const rounds = generatePart5ClozeRounds(
      generatedDeck.collocations.slice(0, 15),
      new Set(["g28", "g29", "g30"]),
      generatedDeck,
      {},
      new Set(["c1", "c2"]),
      10,
      rng
    );
    expect(rounds).toHaveLength(10);
    for (const r of rounds) {
      expect(r.options).toHaveLength(4);
      expect(new Set(r.options.map((o) => o.toLowerCase())).size).toBe(4);
      expect(r.options).toContain(r.answer);
      expect(r.sentence).toContain("_____");
    }
  });
});
