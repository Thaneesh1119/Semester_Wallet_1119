import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length > 10);
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  return NextResponse.json({
    status: "ok",
    app: "SEMESTER WALLET – Academic Intelligence",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase: {
        configured: supabaseConfigured,
        message: supabaseConfigured
          ? "Supabase URL & anon key detected."
          : "Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. Cloud auth & sync await configuration.",
      },
      gemini: {
        configured: geminiConfigured,
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        message: geminiConfigured
          ? "Server-side Gemini API key detected."
          : "Missing GEMINI_API_KEY. Semester AI endpoints return HTTP 503 until configured.",
      },
      accountDeletion: {
        configured: serviceRoleConfigured,
      },
    },
  });
}
