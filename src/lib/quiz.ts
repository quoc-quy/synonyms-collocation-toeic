import type {
  Collocation,
  GeneratedDeck,
  Group,
  Pos,
  Term,
} from "@/types/deck";
import type { AppState, ItemProgress } from "@/types/progress";
import { getAcceptedStringsForTerm } from "./normalize";
import { isCloseAnswer, makeClozeSentence } from "./text";

export type Rng = () => number;

export const COMPATIBLE_POS: Record<Pos, Pos[]> = {
  n: ["n"],
  v: ["v", "v/adj"],
  adj: ["adj", "adj/adv", "v/adj"],
  adv: ["adv", "adj/adv"],
  prep: ["prep", "conj"],
  conj: ["conj", "prep", "adv"],
  "adj/adv": ["adj", "adv"],
  "v/adj": ["v", "adj"],
};

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function collectGroupStrings(group: Group): Set<string> {
  const set = new Set<string>();
  for (const term of group.terms) {
    for (const s of getAcceptedStringsForTerm(term)) {
      set.add(s.toLowerCase());
    }
  }
  return set;
}

export function termOverlapsSet(term: Term, forbidden: Set<string>): boolean {
  for (const s of getAcceptedStringsForTerm(term)) {
    if (forbidden.has(s.toLowerCase())) return true;
  }
  return false;
}

export function getDistractorTerms(
  targetGroup: Group,
  allGroups: Group[],
  count: number,
  rng: Rng = Math.random
): string[] {
  const forbidden = collectGroupStrings(targetGroup);
  const allowedPos = new Set(COMPATIBLE_POS[targetGroup.pos]);

  const pool: string[] = [];
  const seen = new Set<string>();

  const candidates = shuffle(
    allGroups.filter((g) => g.id !== targetGroup.id && allowedPos.has(g.pos)),
    rng
  );

  for (const g of candidates) {
    // Pick at most 1 term per distractor group to avoid unintended synonym pairs
    const shuffledTerms = shuffle(g.terms, rng);
    for (const t of shuffledTerms) {
      if (termOverlapsSet(t, forbidden)) continue;
      const key = t.text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push(t.text);
      break;
    }
    if (pool.length >= count) break;
  }

  // Fallback across any POS if still short (only possible on tiny synthetic datasets)
  if (pool.length < count) {
    const rest = shuffle(
      allGroups.filter((g) => g.id !== targetGroup.id && !allowedPos.has(g.pos)),
      rng
    );
    for (const g of rest) {
      for (const t of g.terms) {
        if (termOverlapsSet(t, forbidden)) continue;
        const key = t.text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        pool.push(t.text);
        break;
      }
      if (pool.length >= count) break;
    }
  }

  return pool.slice(0, count);
}

export function getUnlockedTerms(group: Group, progress?: ItemProgress): Term[] {
  if (group.terms.length < 7) return group.terms;
  const limit = progress?.unlocked ?? group.coreCount;
  return group.terms.slice(0, Math.min(limit, group.terms.length));
}

export function pickSubLabelTerms(
  terms: Term[],
  rng: Rng = Math.random
): { terms: Term[]; subLabel?: string } {
  const hasSub = terms.some((t) => Boolean(t.subLabel));
  if (!hasSub) return { terms };

  const buckets = new Map<string, Term[]>();
  for (const t of terms) {
    const label = t.subLabel ?? "";
    const list = buckets.get(label) ?? [];
    list.push(t);
    buckets.set(label, list);
  }

  const eligible = [...buckets.entries()].filter(([, list]) => list.length >= 2);
  if (eligible.length === 0) return { terms };

  const [chosenLabel, chosenList] =
    eligible[Math.floor(rng() * eligible.length)];
  return { terms: chosenList, subLabel: chosenLabel };
}

export type ReviewQuestion =
  | {
      kind: "single-choice";
      itemId: string;
      itemType: "group" | "collocation";
      promptLabel: string;
      promptMain: string;
      promptSub?: string;
      sentence?: string;
      options: string[];
      correctAnswer: string;
      explanation: string;
      exampleEn?: string;
      exampleVi?: string;
    }
  | {
      kind: "multi-select";
      itemId: string;
      itemType: "group";
      promptLabel: string;
      promptMain: string;
      promptSub?: string;
      options: string[];
      correctAnswers: string[];
      explanation: string;
      exampleEn?: string;
      exampleVi?: string;
    }
  | {
      kind: "fill-blank";
      itemId: string;
      itemType: "group" | "collocation";
      promptLabel: string;
      sentence: string;
      hint: string;
      acceptedAnswers: string[];
      displayAnswer: string;
      explanation: string;
      fullSentence: string;
      exampleVi?: string;
    };

export function buildReviewQuestion(
  itemId: string,
  step: number,
  deck: GeneratedDeck,
  progress?: ItemProgress,
  rng: Rng = Math.random
): ReviewQuestion | null {
  const group = deck.groups.find((g) => g.id === itemId);
  if (group) {
    return buildGroupReviewQuestion(group, step, deck, progress, rng);
  }
  const col = deck.collocations.find((c) => c.id === itemId);
  if (col) {
    return buildCollocationReviewQuestion(col, step, deck, rng);
  }
  return null;
}

function buildGroupReviewQuestion(
  group: Group,
  step: number,
  deck: GeneratedDeck,
  progress?: ItemProgress,
  rng: Rng = Math.random
): ReviewQuestion {
  const unlocked = getUnlockedTerms(group, progress);
  const { terms: bucket, subLabel } = pickSubLabelTerms(unlocked, rng);
  const meaning = subLabel ?? group.vi;

  // Step >= 2: Context fill-in-the-blank if an example exists
  if (step >= 2) {
    const candidatesWithEx = bucket
      .map((term) => {
        const idx = group.terms.indexOf(term);
        const ex = deck.examples[`${group.id}#${idx}`];
        return ex ? { term, ex } : null;
      })
      .filter((x): x is { term: Term; ex: { en: string; surface: string; vi?: string } } =>
        Boolean(x)
      );

    if (candidatesWithEx.length > 0) {
      const picked =
        candidatesWithEx[Math.floor(rng() * candidatesWithEx.length)];
      const accepted = [
        picked.ex.surface,
        ...getAcceptedStringsForTerm(picked.term),
      ];
      return {
        kind: "fill-blank",
        itemId: group.id,
        itemType: "group",
        promptLabel: "Điền từ thích hợp vào câu",
        sentence: makeClozeSentence(picked.ex.en, picked.ex.surface),
        hint: `${meaning} (${group.pos}) — gợi ý: ${picked.ex.surface[0]}...`,
        acceptedAnswers: accepted,
        displayAnswer: picked.ex.surface,
        explanation: `${group.terms[0].text} = ${bucket.map((t) => t.text).join(" = ")} (${meaning})`,
        fullSentence: picked.ex.en,
        exampleVi: picked.ex.vi,
      };
    }
  }

  // Step 1: Cued multi-select (Vietnamese + POS + anchor initial -> select all synonyms out of 6)
  if (step === 1) {
    const anchor = bucket[0];
    const maxCorrect = Math.min(bucket.length, 4);
    const others = shuffle(bucket.slice(1), rng).slice(0, maxCorrect - 1);
    const correctTerms = [anchor, ...others].map((t) => t.text);
    const distractors = getDistractorTerms(
      group,
      deck.groups,
      6 - correctTerms.length,
      rng
    );
    const options = shuffle([...correctTerms, ...distractors], rng);
    const ex = deck.examples[`${group.id}#0`];

    return {
      kind: "multi-select",
      itemId: group.id,
      itemType: "group",
      promptLabel: "Chọn tất cả từ đồng nghĩa trong nhóm",
      promptMain: meaning,
      promptSub: `Từ loại: ${group.pos} · Từ chính bắt đầu bằng "${anchor.text[0].toUpperCase()}..."`,
      options,
      correctAnswers: correctTerms,
      explanation: `${bucket.map((t) => t.text).join(" = ")}`,
      exampleEn: ex?.en,
      exampleVi: ex?.vi,
    };
  }

  // Step 0: Recognition (Anchor -> synonym OR Meaning -> anchor)
  const useMeaningMode = bucket.length < 2 || rng() < 0.35;
  const ex0 = deck.examples[`${group.id}#0`];

  if (useMeaningMode) {
    const anchor = bucket[0];
    const distractors = getDistractorTerms(group, deck.groups, 3, rng);
    return {
      kind: "single-choice",
      itemId: group.id,
      itemType: "group",
      promptLabel: "Chọn từ chính tương ứng với nghĩa",
      promptMain: meaning,
      promptSub: `Từ loại: ${group.pos}`,
      options: shuffle([anchor.text, ...distractors], rng),
      correctAnswer: anchor.text,
      explanation: `${bucket.map((t) => t.text).join(" = ")}`,
      exampleEn: ex0?.en,
      exampleVi: ex0?.vi,
    };
  }

  const anchor = bucket[0];
  const synonymPool = bucket.slice(1);
  const chosenSyn = synonymPool[Math.floor(rng() * synonymPool.length)];
  const synIdx = group.terms.indexOf(chosenSyn);
  const exSyn = deck.examples[`${group.id}#${synIdx}`] ?? ex0;
  const distractors = getDistractorTerms(group, deck.groups, 3, rng);

  return {
    kind: "single-choice",
    itemId: group.id,
    itemType: "group",
    promptLabel: "Chọn từ đồng nghĩa",
    promptMain: anchor.text,
    promptSub: `${group.pos} · ${meaning}`,
    options: shuffle([chosenSyn.text, ...distractors], rng),
    correctAnswer: chosenSyn.text,
    explanation: `${anchor.text} = ${chosenSyn.text} (${meaning})`,
    exampleEn: exSyn?.en,
    exampleVi: exSyn?.vi,
  };
}

function buildCollocationReviewQuestion(
  col: Collocation,
  step: number,
  deck: GeneratedDeck,
  rng: Rng = Math.random
): ReviewQuestion {
  const content = deck.collocationContent[col.id];

  // Step >= 2: Cloze typing
  if (step >= 2 && content) {
    return {
      kind: "fill-blank",
      itemId: col.id,
      itemType: "collocation",
      promptLabel: "Điền từ còn thiếu để hoàn thành collocation",
      sentence: makeClozeSentence(content.sentence, content.answer),
      hint: `${col.vi} — gợi ý chữ đầu: ${content.answer[0]}...`,
      acceptedAnswers: [content.answer],
      displayAnswer: content.answer,
      explanation: `${col.phrase} — ${col.vi}`,
      fullSentence: content.sentence,
      exampleVi: content.sentenceVi,
    };
  }

  // Step 1: Cloze multiple choice
  if (step === 1 && content) {
    return {
      kind: "single-choice",
      itemId: col.id,
      itemType: "collocation",
      promptLabel: "Chọn từ hoàn thành collocation trong câu",
      promptMain: makeClozeSentence(content.sentence, content.answer),
      promptSub: `Nghĩa: ${col.vi}`,
      sentence: makeClozeSentence(content.sentence, content.answer),
      options: shuffle([content.answer, ...content.distractors], rng),
      correctAnswer: content.answer,
      explanation: `${col.phrase} — ${col.vi}`,
      exampleEn: content.sentence,
      exampleVi: content.sentenceVi,
    };
  }

  // Step 0: Vietnamese meaning -> pick collocation
  const otherCols = shuffle(
    deck.collocations.filter((c) => c.id !== col.id),
    rng
  )
    .slice(0, 3)
    .map((c) => c.phrase);

  return {
    kind: "single-choice",
    itemId: col.id,
    itemType: "collocation",
    promptLabel: "Chọn collocation đúng với nghĩa",
    promptMain: col.vi,
    options: shuffle([col.phrase, ...otherCols], rng),
    correctAnswer: col.phrase,
    explanation: `${col.phrase} — ${col.vi}`,
    exampleEn: content?.sentence,
    exampleVi: content?.sentenceVi,
  };
}

export function gradeReviewAnswer(
  question: ReviewQuestion,
  userAnswer: string | string[]
): boolean {
  if (question.kind === "single-choice") {
    return (
      typeof userAnswer === "string" &&
      userAnswer.toLowerCase() === question.correctAnswer.toLowerCase()
    );
  }
  if (question.kind === "multi-select") {
    if (!Array.isArray(userAnswer)) return false;
    const expected = new Set(question.correctAnswers.map((s) => s.toLowerCase()));
    const picked = new Set(userAnswer.map((s) => s.toLowerCase()));
    if (expected.size !== picked.size) return false;
    for (const s of expected) {
      if (!picked.has(s)) return false;
    }
    return true;
  }
  return (
    typeof userAnswer === "string" &&
    isCloseAnswer(userAnswer, question.acceptedAnswers)
  );
}

// --- Weighted Selection & Mini-Games ---

export function pickWeightedIds(
  candidateIds: string[],
  todayIds: Set<string>,
  items: Record<string, ItemProgress>,
  count: number,
  rng: Rng = Math.random
): string[] {
  const pool = candidateIds.map((id) => {
    let weight = 1;
    if (todayIds.has(id)) weight = 3;
    else if (items[id]?.weak) weight = 2;
    return { id, weight };
  });

  const selected: string[] = [];
  const remaining = [...pool];
  while (selected.length < count && remaining.length > 0) {
    const totalW = remaining.reduce((sum, x) => sum + x.weight, 0);
    let r = rng() * totalW;
    let idx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      r -= remaining[i].weight;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    selected.push(remaining[idx].id);
    remaining.splice(idx, 1);
  }
  return selected;
}

export interface MatchPair {
  groupId: string;
  anchor: string;
  synonym: string;
  vi: string;
}

export interface MatchRound {
  pairs: MatchPair[];
  leftItems: { groupId: string; text: string }[];
  rightItems: { groupId: string; text: string }[];
}

export function generateMatchRound(
  candidateGroups: Group[],
  items: Record<string, ItemProgress>,
  todayIds: Set<string>,
  rng: Rng = Math.random
): MatchRound | null {
  const eligible = candidateGroups.filter((g) => {
    const unlocked = getUnlockedTerms(g, items[g.id]);
    const { terms } = pickSubLabelTerms(unlocked, rng);
    return terms.length >= 2;
  });
  if (eligible.length < 5) return null;

  const orderedIds = pickWeightedIds(
    eligible.map((g) => g.id),
    todayIds,
    items,
    eligible.length,
    rng
  );
  const byId = new Map(eligible.map((g) => [g.id, g]));

  const chosen: Group[] = [];
  const usedWords = new Set<string>();

  for (const id of orderedIds) {
    const g = byId.get(id);
    if (!g) continue;
    const gWords = collectGroupStrings(g);
    let conflict = false;
    for (const w of gWords) {
      if (usedWords.has(w)) {
        conflict = true;
        break;
      }
    }
    if (conflict) continue;
    chosen.push(g);
    for (const w of gWords) usedWords.add(w);
    if (chosen.length === 5) break;
  }

  if (chosen.length < 5) return null;

  const pairs: MatchPair[] = chosen.map((g) => {
    const unlocked = getUnlockedTerms(g, items[g.id]);
    const { terms, subLabel } = pickSubLabelTerms(unlocked, rng);
    const anchor = terms[0];
    const synChoices = terms.slice(1);
    const syn = synChoices[Math.floor(rng() * synChoices.length)];
    return {
      groupId: g.id,
      anchor: anchor.text,
      synonym: syn.text,
      vi: subLabel ?? g.vi,
    };
  });

  return {
    pairs,
    leftItems: pairs.map((p) => ({ groupId: p.groupId, text: p.anchor })),
    rightItems: shuffle(
      pairs.map((p) => ({ groupId: p.groupId, text: p.synonym })),
      rng
    ),
  };
}

export interface OddOneOutRound {
  groupId: string;
  options: { text: string; isOdd: boolean }[];
  oddWord: string;
  groupSummary: string;
}

export function generateOddOneOutRound(
  candidateGroups: Group[],
  allGroups: Group[],
  items: Record<string, ItemProgress>,
  todayIds: Set<string>,
  rng: Rng = Math.random
): OddOneOutRound | null {
  const eligible = candidateGroups.filter((g) => {
    const unlocked = getUnlockedTerms(g, items[g.id]);
    const hasSub = unlocked.some((t) => Boolean(t.subLabel));
    if (!hasSub) return unlocked.length >= 3;
    const counts = new Map<string, number>();
    for (const t of unlocked) {
      const k = t.subLabel ?? "";
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [...counts.values()].some((c) => c >= 3);
  });

  if (eligible.length === 0) return null;

  const [pickedId] = pickWeightedIds(
    eligible.map((g) => g.id),
    todayIds,
    items,
    1,
    rng
  );
  const group = eligible.find((g) => g.id === pickedId) ?? eligible[0];
  const unlocked = getUnlockedTerms(group, items[group.id]);

  // Pick bucket with >= 3 terms
  let bucket = unlocked;
  let meaning = group.vi;
  if (unlocked.some((t) => Boolean(t.subLabel))) {
    const map = new Map<string, Term[]>();
    for (const t of unlocked) {
      const k = t.subLabel ?? "";
      map.set(k, [...(map.get(k) ?? []), t]);
    }
    const valid = [...map.entries()].filter(([, list]) => list.length >= 3);
    const [lbl, list] = valid[Math.floor(rng() * valid.length)];
    bucket = list;
    meaning = lbl || group.vi;
  }

  const sameThree = shuffle(bucket, rng)
    .slice(0, 3)
    .map((t) => t.text);
  const [oddWord] = getDistractorTerms(group, allGroups, 1, rng);
  if (!oddWord) return null;

  const options = shuffle(
    [
      ...sameThree.map((text) => ({ text, isOdd: false })),
      { text: oddWord, isOdd: true },
    ],
    rng
  );

  return {
    groupId: group.id,
    options,
    oddWord,
    groupSummary: `${sameThree.join(" = ")} (${meaning})`,
  };
}

export interface Part5ClozeRound {
  itemId: string;
  sentence: string;
  fullSentence: string;
  fullSentenceVi?: string;
  options: string[];
  answer: string;
  phrase: string;
  vi: string;
}

const GRAMMAR_CONTRAST_CLOZE: (Omit<Part5ClozeRound, "options"> & {
  distractors: [string, string, string];
})[] = [
  {
    itemId: "g28",
    sentence: "_____ the system upgrade is complete, staff can resume processing orders.",
    fullSentence: "Now that the system upgrade is complete, staff can resume processing orders.",
    fullSentenceVi: "Vì việc nâng cấp hệ thống đã hoàn tất, nhân viên có thể tiếp tục xử lý đơn hàng.",
    answer: "Now that",
    distractors: ["Due to", "Because of", "Despite"],
    phrase: "now that + mệnh đề",
    vi: "bởi vì (liên từ + mệnh đề)",
  },
  {
    itemId: "g29",
    sentence: "Flight departures were delayed _____ severe weather conditions at the hub.",
    fullSentence: "Flight departures were delayed due to severe weather conditions at the hub.",
    fullSentenceVi: "Các chuyến bay khởi hành bị hoãn do điều kiện thời tiết khắc nghiệt tại trung tâm trung chuyển.",
    answer: "due to",
    distractors: ["because", "since", "although"],
    phrase: "due to + cụm danh từ",
    vi: "do, vì (giới từ + cụm danh từ)",
  },
  {
    itemId: "g30",
    sentence: "_____ the budget was tightened, the marketing team exceeded its quarterly target.",
    fullSentence: "Although the budget was tightened, the marketing team exceeded its quarterly target.",
    fullSentenceVi: "Mặc dù ngân sách bị thắt chặt, đội ngũ tiếp thị vẫn vượt chỉ tiêu quý.",
    answer: "Although",
    distractors: ["Despite", "In spite of", "Because of"],
    phrase: "although + mệnh đề",
    vi: "mặc dù (liên từ + mệnh đề)",
  },
  {
    itemId: "g31",
    sentence: "_____ several shipping delays, the exhibition booth opened on schedule.",
    fullSentence: "Despite several shipping delays, the exhibition booth opened on schedule.",
    fullSentenceVi: "Mặc dù có vài sự chậm trễ khi vận chuyển, gian hàng triển lãm vẫn khai trương đúng lịch.",
    answer: "Despite",
    distractors: ["Although", "Even though", "While"],
    phrase: "despite + cụm danh từ",
    vi: "mặc dù (giới từ + cụm danh từ)",
  },
  {
    itemId: "g32",
    sentence: "All regional branches are open on Saturday _____ the downtown flagship office.",
    fullSentence: "All regional branches are open on Saturday except for the downtown flagship office.",
    fullSentenceVi: "Tất cả chi nhánh khu vực đều mở cửa vào thứ Bảy ngoại trừ văn phòng chính ở trung tâm.",
    answer: "except for",
    distractors: ["because", "although", "however"],
    phrase: "except for + cụm danh từ",
    vi: "ngoại trừ (giới từ)",
  },
  {
    itemId: "g139",
    sentence: "Initial prototypes passed safety testing; _____, manufacturing costs remained above forecast.",
    fullSentence: "Initial prototypes passed safety testing; however, manufacturing costs remained above forecast.",
    fullSentenceVi: "Các nguyên mẫu ban đầu đã vượt qua kiểm định an toàn; tuy nhiên, chi phí sản xuất vẫn cao hơn dự báo.",
    answer: "however",
    distractors: ["moreover", "therefore", "despite"],
    phrase: "however (trạng từ nối)",
    vi: "tuy nhiên (đối lập giữa hai mệnh đề)",
  },
  {
    itemId: "g140",
    sentence: "The new plan lowers monthly fees; _____, it includes free priority shipping.",
    fullSentence: "The new plan lowers monthly fees; moreover, it includes free priority shipping.",
    fullSentenceVi: "Gói mới giảm phí hàng tháng; hơn nữa, gói còn bao gồm giao hàng ưu tiên miễn phí.",
    answer: "moreover",
    distractors: ["however", "nonetheless", "although"],
    phrase: "moreover (trạng từ nối)",
    vi: "ngoài ra, hơn nữa (bổ sung thông tin)",
  },
  {
    itemId: "g141",
    sentence: "Several suppliers raised raw material prices; _____, we adjusted our retail pricing.",
    fullSentence: "Several suppliers raised raw material prices; therefore, we adjusted our retail pricing.",
    fullSentenceVi: "Một số nhà cung cấp đã tăng giá nguyên liệu thô; do đó, chúng tôi điều chỉnh giá bán lẻ.",
    answer: "therefore",
    distractors: ["nevertheless", "despite", "although"],
    phrase: "therefore (trạng từ nối)",
    vi: "do đó, vì thế (kết quả)",
  },
];

export function generatePart5ClozeRounds(
  candidateCollocations: Collocation[],
  learnedGroupIds: Set<string>,
  deck: GeneratedDeck,
  items: Record<string, ItemProgress>,
  todayIds: Set<string>,
  count = 10,
  rng: Rng = Math.random
): Part5ClozeRound[] {
  const pool: Part5ClozeRound[] = [];

  for (const col of candidateCollocations) {
    const content = deck.collocationContent[col.id];
    if (!content) continue;
    pool.push({
      itemId: col.id,
      sentence: makeClozeSentence(content.sentence, content.answer),
      fullSentence: content.sentence,
      fullSentenceVi: content.sentenceVi,
      options: shuffle([content.answer, ...content.distractors], rng),
      answer: content.answer,
      phrase: col.phrase,
      vi: col.vi,
    });
  }

  for (const gItem of GRAMMAR_CONTRAST_CLOZE) {
    if (learnedGroupIds.has(gItem.itemId)) {
      pool.push({
        itemId: gItem.itemId,
        sentence: gItem.sentence,
        fullSentence: gItem.fullSentence,
        fullSentenceVi: gItem.fullSentenceVi,
        options: shuffle([gItem.answer, ...gItem.distractors], rng),
        answer: gItem.answer,
        phrase: gItem.phrase,
        vi: gItem.vi,
      });
    }
  }

  if (pool.length === 0) return [];

  const pickedIds = pickWeightedIds(
    pool.map((p) => p.itemId),
    todayIds,
    items,
    Math.min(count, pool.length),
    rng
  );
  const byId = new Map(pool.map((p) => [p.itemId, p]));
  const result = pickedIds
    .map((id) => byId.get(id))
    .filter((x): x is Part5ClozeRound => Boolean(x));

  // If fewer than count unique items, pad with shuffled remaining or repeats
  while (result.length < count && pool.length > 0) {
    result.push(pool[Math.floor(rng() * pool.length)]);
  }
  return result.slice(0, count);
}

// --- Comprehensive Test Generator (/test) ---

export interface TestQuestionItem {
  question: ReviewQuestion;
  day: number;
  category: "group" | "collocation";
}

export function generateTestQuestions(
  count: number,
  deck: GeneratedDeck,
  state: AppState,
  rng: Rng = Math.random
): TestQuestionItem[] {
  const allItems: { id: string; day: number; type: "group" | "collocation" }[] = [
    ...deck.groups.map((g) => ({ id: g.id, day: g.day, type: "group" as const })),
    ...deck.collocations.map((c) => ({
      id: c.id,
      day: c.day,
      type: "collocation" as const,
    })),
  ];

  const learnedIds = Object.keys(state.items);
  const pool =
    learnedIds.length >= Math.min(count, 20)
      ? allItems.filter((x) => Boolean(state.items[x.id]))
      : allItems;

  const weakPool = pool
    .filter((x) => {
      const p = state.items[x.id];
      return p && (p.weak || p.lapses > 0);
    })
    .sort((a, b) => {
      const pa = state.items[a.id];
      const pb = state.items[b.id];
      const wa = (pa?.weak ? 10 : 0) + (pa?.lapses ?? 0);
      const wb = (pb?.weak ? 10 : 0) + (pb?.lapses ?? 0);
      return wb - wa;
    });

  const targetWeakCount = Math.min(Math.floor(count / 2), weakPool.length);
  const chosenWeak = shuffle(weakPool.slice(0, targetWeakCount * 2), rng).slice(
    0,
    targetWeakCount
  );
  const chosenSet = new Set(chosenWeak.map((x) => x.id));

  const remaining = shuffle(
    pool.filter((x) => !chosenSet.has(x.id)),
    rng
  );
  const restCount = Math.max(0, count - chosenWeak.length);
  const chosen = shuffle([...chosenWeak, ...remaining.slice(0, restCount)], rng);

  const questions: TestQuestionItem[] = [];
  for (const item of chosen) {
    const progress = state.items[item.id];
    // Mix recognition (0), multi-select/cloze (1), and typing cloze (2)
    const testStep =
      item.type === "collocation"
        ? rng() < 0.7
          ? 1
          : 0
        : rng() < 0.55
          ? 0
          : 1;
    const q = buildReviewQuestion(item.id, testStep, deck, progress, rng);
    if (q) {
      questions.push({
        question: q,
        day: item.day,
        category: item.type,
      });
    }
  }
  return questions;
}
