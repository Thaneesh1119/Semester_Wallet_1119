import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase not configured. Export your offline IndexedDB records directly from Settings -> Export Data." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const [profile, attendance, grades, labs, calendar, requests, conversations] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("attendance_subjects").select("*").eq("user_id", user.id),
    supabase.from("grades").select("*").eq("user_id", user.id),
    supabase.from("lab_experiments").select("*").eq("user_id", user.id),
    supabase.from("calendar_events").select("*").eq("user_id", user.id),
    supabase.from("resource_requests").select("*").eq("requester_id", user.id),
    supabase.from("ai_conversations").select("*, ai_messages(*)").eq("user_id", user.id),
  ]);

  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile: profile.data,
        attendance: attendance.data || [],
        grades: grades.data || [],
        labs: labs.data || [],
        calendar: calendar.data || [],
        requests: requests.data || [],
        aiConversations: conversations.data || [],
      },
      null,
      2
    ),
    {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="semester-wallet-export-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    }
  );
}
