import AppShell from "@/components/AppShell";
import RocketCrashGame from "@/components/RocketCrashGame";

export default function RocketPage() {
  return (
    <AppShell title="Rocket Crash" hideTabs>
      <RocketCrashGame />
    </AppShell>
  );
}
