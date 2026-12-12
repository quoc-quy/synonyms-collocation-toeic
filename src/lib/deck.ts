import deckJson from "@/data/generated/deck.json";
import scheduleJson from "@/data/generated/schedule.json";
import type {
  Collocation,
  DayPlan,
  GeneratedDeck,
  GeneratedSchedule,
  Group,
} from "@/types/deck";

export const DECK = deckJson as unknown as GeneratedDeck;
export const SCHEDULE = scheduleJson as unknown as GeneratedSchedule;

const groupMap = new Map<string, Group>(DECK.groups.map((g) => [g.id, g]));
const collocationMap = new Map<string, Collocation>(
  DECK.collocations.map((c) => [c.id, c])
);

export function getGroupById(id: string): Group | undefined {
  return groupMap.get(id);
}

export function getCollocationById(id: string): Collocation | undefined {
  return collocationMap.get(id);
}

export function getDayPlan(day: number): DayPlan | undefined {
  return SCHEDULE.days.find((d) => d.day === day);
}

export function getItemMeta(id: string): {
  id: string;
  type: "group" | "collocation";
  no: number;
  title: string;
  vi: string;
  day: number;
  totalTerms: number;
} | null {
  const g = groupMap.get(id);
  if (g) {
    return {
      id: g.id,
      type: "group",
      no: g.no,
      title: g.terms[0]?.text ?? g.raw,
      vi: g.vi,
      day: g.day,
      totalTerms: g.terms.length,
    };
  }
  const c = collocationMap.get(id);
  if (c) {
    return {
      id: c.id,
      type: "collocation",
      no: c.no,
      title: c.phrase,
      vi: c.vi,
      day: c.day,
      totalTerms: 1,
    };
  }
  return null;
}

export const CONTRAST_GROUP_IDS = new Set([
  "g15",
  "g16",
  "g28",
  "g29",
  "g30",
  "g31",
  "g32",
  "g110",
  "g111",
  "g139",
  "g140",
  "g141",
  "g173",
  "g174",
  "g175",
  "g178",
  "g179",
]);
