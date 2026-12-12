export function stripVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[’']/g, "'")
    .replace(/[.,!?;:"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

export function isCloseAnswer(userInput: string, accepted: string[]): boolean {
  const norm = normalizeAnswer(userInput);
  if (!norm) return false;
  for (const rawTarget of accepted) {
    const target = normalizeAnswer(rawTarget);
    if (!target) continue;
    if (norm === target) return true;
    // Allow 1-character typo for words of length >= 5
    if (target.length >= 5 && levenshtein(norm, target) <= 1) {
      return true;
    }
  }
  return false;
}

export type StoryToken =
  | { type: "text"; value: string }
  | { type: "ref"; surface: string; refId: string };

const STORY_REF_RE = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;

export function parseStoryBody(body: string): StoryToken[] {
  const tokens: StoryToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  STORY_REF_RE.lastIndex = 0;
  while ((match = STORY_REF_RE.exec(body)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", value: body.slice(lastIndex, match.index) });
    }
    tokens.push({
      type: "ref",
      surface: match[1],
      refId: match[2].trim(),
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < body.length) {
    tokens.push({ type: "text", value: body.slice(lastIndex) });
  }
  return tokens;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  const re = new RegExp(`(?<![a-zA-Z])${escapeRegExp(needle)}(?![a-zA-Z])`, "gi");
  const matches = haystack.match(re);
  return matches ? matches.length : 0;
}

export function makeClozeSentence(sentence: string, answer: string): string {
  const re = new RegExp(`(?<![a-zA-Z])${escapeRegExp(answer)}(?![a-zA-Z])`, "i");
  return sentence.replace(re, "_____");
}
