import { LearnSessionClient } from "@/components/LearnSessionClient";

export function generateStaticParams() {
  return Array.from({ length: 14 }, (_, i) => ({ day: String(i + 1) }));
}

export default async function LearnDayPage({
  params,
}: {
  params: Promise<{ day: string }>;
}) {
  const { day } = await params;
  const dayNum = Number(day);
  return <LearnSessionClient day={Number.isFinite(dayNum) ? dayNum : 1} />;
}
