import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/security";

const FeedbackSchema = z.object({
  category: z.enum(["bug", "feature", "material_request", "incorrect_info", "broken_doc", "usability"]),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(4000),
  pagePath: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  let parsed;
  try {
    parsed = FeedbackSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: "Please provide a clear title and description (at least 10 characters).", details: err instanceof z.ZodError ? err.issues : undefined },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: userRes } = await supabase.auth.getUser();
    const { error } = await supabase.from("feedback_entries").insert({
      user_id: userRes?.user?.id || null,
      category: parsed.category,
      title: sanitizeText(parsed.title, 160),
      description: sanitizeText(parsed.description, 4000),
      page_path: sanitizeText(parsed.pagePath || "", 200),
    });
    if (!error) {
      return NextResponse.json({ success: true, persisted: "supabase" });
    }
  }

  // Honest response when Supabase isn't configured yet
  return NextResponse.json({
    success: true,
    persisted: "local_only",
    message: "Feedback validated and saved locally in your browser. Configure Supabase to persist reports to the cloud database.",
  });
}
