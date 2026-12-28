import { createBrowserClient } from "@supabase/ssr";
import { isSupabaseConfigured } from "./config";

const REMEMBER_KEY = "sw_persistence_mode";

export type PersistenceMode = "persistent" | "session";

export function getPersistenceMode(): PersistenceMode {
  if (typeof window === "undefined") return "persistent";
  const val = window.localStorage.getItem(REMEMBER_KEY);
  return val === "session" ? "session" : "persistent";
}

export function setPersistenceMode(mode: PersistenceMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REMEMBER_KEY, mode);
  if (mode === "session") {
    document.cookie = "sw_session_only=1; Path=/; SameSite=Lax";
  } else {
    document.cookie = "sw_session_only=; Path=/; Max-Age=0; SameSite=Lax";
  }
}

export function createClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        sameSite: "lax",
        secure: typeof window !== "undefined" && window.location.protocol === "https:",
        // When user explicitly picks "Shared Device", omit long maxAge so cookies expire with browser session
        ...(getPersistenceMode() === "persistent" ? { maxAge: 60 * 60 * 24 * 365 } : {}),
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }
  );
}
