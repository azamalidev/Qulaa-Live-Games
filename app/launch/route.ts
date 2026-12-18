import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer, supabaseService } from "@/lib/supabase/server";

/**
 * The mobile app opens /launch?code=… with a code from
 * public.game_create_launch_code(). The code works once, for 60 seconds.
 * We use it up, look up whose it was and sign that player in here.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code") ?? "";
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));

  if (!/^[0-9a-f]{48}$/.test(code)) return fail("link");

  const service = supabaseService();
  const { data: userId, error } = await service.rpc("game_redeem_launch_code", {
    p_code: code,
  });
  if (error || !userId) return fail("link");

  const { data: found } = await service.auth.admin.getUserById(userId);
  const email = found?.user?.email;
  if (!email) return fail("account");

  // A sign-in token made on the server; it is used right away, never emailed.
  const { data: link, error: linkError } =
    await service.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !link?.properties?.hashed_token) return fail("account");

  const supabase = supabaseServer();
  await supabase.auth.signOut({ scope: "local" });
  const { error: verifyError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  });
  if (verifyError) return fail("account");

  return NextResponse.redirect(new URL("/games/rocket", request.url));
}
