import type { Story } from "@/types/deck";

export async function loadStoryByDay(day: number): Promise<Story | null> {
  switch (day) {
    case 1:
      return (await import("../../data/content/stories/day-01.json")).default as unknown as Story;
    case 2:
      return (await import("../../data/content/stories/day-02.json")).default as unknown as Story;
    case 3:
      return (await import("../../data/content/stories/day-03.json")).default as unknown as Story;
    case 4:
      return (await import("../../data/content/stories/day-04.json")).default as unknown as Story;
    case 5:
      return (await import("../../data/content/stories/day-05.json")).default as unknown as Story;
    case 6:
      return (await import("../../data/content/stories/day-06.json")).default as unknown as Story;
    case 7:
      return (await import("../../data/content/stories/day-07.json")).default as unknown as Story;
    case 8:
      return (await import("../../data/content/stories/day-08.json")).default as unknown as Story;
    case 9:
      return (await import("../../data/content/stories/day-09.json")).default as unknown as Story;
    case 10:
      return (await import("../../data/content/stories/day-10.json")).default as unknown as Story;
    case 11:
      return (await import("../../data/content/stories/day-11.json")).default as unknown as Story;
    case 12:
      return (await import("../../data/content/stories/day-12.json")).default as unknown as Story;
    case 13:
      return (await import("../../data/content/stories/day-13.json")).default as unknown as Story;
    case 14:
      return (await import("../../data/content/stories/day-14.json")).default as unknown as Story;
    default:
      return null;
  }
}

export function isStoryUnlocked(day: number, batchesCompleted: number[]): boolean {
  const done = new Set(batchesCompleted);
  if (day >= 1 && day <= 10) {
    return done.has(day);
  }
  if (day === 11) return [1, 2, 3, 4].some((d) => done.has(d));
  if (day === 12) return [5, 6, 7, 8].some((d) => done.has(d));
  if (day === 13) return [9, 10].some((d) => done.has(d));
  if (day === 14) return done.size >= 10;
  return false;
}
