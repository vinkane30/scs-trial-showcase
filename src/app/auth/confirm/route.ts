import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowedEmail, syncAdminAllowlist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Login link target. Supports:
 *  - ?token_hash=...&type=email  (recommended email template; works in any browser / in-app browser)
 *  - ?code=...                   (default PKCE link; works when opened in the same browser)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") as EmailOtpType | null) ?? "email";
  const code = searchParams.get("code");
  const supabase = await createClient();

  let ok = false;
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (ok) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && isAllowedEmail(user.email)) {
      await syncAdminAllowlist();
      return NextResponse.redirect(new URL("/admin", origin));
    }
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
