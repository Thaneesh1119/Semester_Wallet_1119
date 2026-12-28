import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !url.startsWith("http")) {
    return supabaseResponse;
  }

  const isSessionOnly = request.cookies.get("sw_session_only")?.value === "1";

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>
      ) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...(options || {}),
            sameSite: "lax",
            secure: request.nextUrl.protocol === "https:",
            ...(isSessionOnly ? { maxAge: undefined, expires: undefined } : { maxAge: 60 * 60 * 24 * 365 }),
          })
        );
      },
    },
  });

  // Automatically refreshes valid sessions on every request so persistent logins never drop unexpectedly
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect already authenticated users on auth landing straight to their personalized dashboard
  const path = request.nextUrl.pathname;
  if (user && (path === "/auth" || path === "/auth/login" || path === "/auth/register")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.json|icons/|assets/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mjs)$).*)",
  ],
};
