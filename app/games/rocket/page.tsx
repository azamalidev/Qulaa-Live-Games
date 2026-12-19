import AppShell from "@/components/AppShell";
import GameGate from "@/components/game/GameGate";
import RocketCrashGame from "@/components/RocketCrashGame";

export default function RocketPage() {
  return (
    <AppShell title="Rocket Crash" hideTabs>
      <GameGate id="rocket">
        <RocketCrashGame />
      </GameGate>
    </AppShell>
  );
}
