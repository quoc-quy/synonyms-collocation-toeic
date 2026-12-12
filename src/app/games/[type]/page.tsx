import {
  GameSessionClient,
  type GameType,
} from "@/components/GameSessionClient";

export function generateStaticParams() {
  return [{ type: "match" }, { type: "odd-one-out" }, { type: "cloze" }];
}

export default async function GameTypePage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;
  const safeType: GameType =
    type === "match" || type === "odd-one-out" || type === "cloze"
      ? type
      : "match";
  return <GameSessionClient gameType={safeType} />;
}
