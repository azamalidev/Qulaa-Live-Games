import { redirect } from "next/navigation";

/**
 * Old app links used /?gameId=1&code=…; send them to /launch.
 * Everyone else goes to the lobby (the middleware asks for a login first).
 */
export default function Home({
  searchParams,
}: {
  searchParams: Record<string, string | undefined>;
}) {
  if (searchParams.code) {
    redirect(`/launch?code=${encodeURIComponent(searchParams.code)}`);
  }
  redirect("/games");
}
