// ============================================================
// SEMESTER WALLET 2.0 — SUPABASE EDGE FUNCTION: ai-proxy
// Secure server-side Gemini proxy (GEMINI_API_KEY never leaves server).
//
// Features:
//   • Validates authenticated Supabase JWT before calling Gemini.
//   • Enforces per-user daily usage limit via public.check_and_increment_ai_usage.
//   • Uses currently supported model: gemini-2.5-flash (configurable via GEMINI_MODEL secret).
//   • Supports text, math, code, PDF/image inlineData multimodal analysis,
//     and academic tool modes (quiz, flashcards, viva, revision plan, eval).
//   • Handles quota (429), timeout, and missing-key errors gracefully.
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy ai-proxy
// ============================================================

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const MODE_INSTRUCTIONS: Record<string, string> = {
  general: "Give clear, accurate, step-by-step academic explanations in English.",
  math: "Solve mathematics problems step-by-step, stating formulas, substitutions, intermediate steps, and final verified answer clearly.",
  code: "Explain programming logic and code line-by-line, noting time/space complexity and edge cases.",
  quiz: "Generate focused practice questions (MCQs, short answer, fill-in-the-blanks) with an answer key and brief explanations.",
  flashcards: "Generate concise Question / Answer flashcard pairs separated clearly for quick revision.",
  viva: "Act as an academic viva examiner: ask likely viva questions and provide concise model answers.",
  plan: "Produce a practical, day-by-day revision schedule prioritizing high-weightage and weak topics.",
  evaluate: "Evaluate the student's answer constructively: score out of 10, highlight accurate points, point out mistakes, and show an improved answer."
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResp({ error: "Method not allowed" }, 405);
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
    const dailyLimit = Number(Deno.env.get("AI_DAILY_LIMIT") || "40");

    if (!apiKey) {
      return jsonResp({ error: "AI service is not configured yet (missing server GEMINI_API_KEY)." }, 503);
    }

    // 1. Require authenticated Supabase user JWT
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonResp({ error: "Authentication required. Please sign in to use Semester AI." }, 401);
    }

    let remainingHint = "";
    if (supabaseUrl && supabaseAnonKey) {
      const sb = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } }
      });

      const { data: userData, error: userErr } = await sb.auth.getUser();
      if (userErr || !userData?.user) {
        return jsonResp({ error: "Invalid or expired session. Please sign in again." }, 401);
      }

      // Check account status (suspended users cannot invoke AI)
      const { data: prof } = await sb
        .from("profiles")
        .select("status")
        .eq("id", userData.user.id)
        .maybeSingle();
      if (prof && prof.status === "suspended") {
        return jsonResp({ error: "Account is currently suspended." }, 403);
      }

      // 2. Enforce daily rate limit (fails open only if Migration 002 RPC not yet run)
      const { data: usage, error: usageErr } = await sb.rpc("check_and_increment_ai_usage", {
        p_daily_limit: dailyLimit
      });
      if (!usageErr && usage && usage.allowed === false) {
        return jsonResp({
          error: usage.reason || "Daily AI usage limit reached. Please try again tomorrow.",
          usage
        }, 429);
      }
      if (!usageErr && usage?.count !== undefined) {
        remainingHint = `${usage.count}/${usage.limit}`;
      }
    }

    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
    const ctx = body.context || {};
    const mode = typeof body.mode === "string" && MODE_INSTRUCTIONS[body.mode] ? body.mode : "general";
    const attachment = body.attachment && body.attachment.dataBase64 && body.attachment.mimeType
      ? body.attachment
      : null;

    if (!messages.length) {
      return jsonResp({ error: "Empty message list." }, 400);
    }

    const systemText =
      "You are Semester AI, an English-only academic assistant inside Semester Wallet. " +
      `Student context: ${String(ctx.degree || "").slice(0, 60)} ${String(ctx.branch || "").slice(0, 60)} Semester ${String(ctx.semester || "").slice(0, 6)}. ` +
      MODE_INSTRUCTIONS[mode] +
      " Never fabricate citations or guarantee future exam questions.";

    const contents = messages.map((m: { role: string; text: string }, idx: number) => {
      const parts: Array<Record<string, unknown>> = [
        { text: String(m.text || "").slice(0, 6000) }
      ];
      // Attach optional image/PDF to the most recent user message
      if (attachment && idx === messages.length - 1 && m.role === "user") {
        parts.push({
          inlineData: {
            mimeType: String(attachment.mimeType).slice(0, 80),
            data: String(attachment.dataBase64)
          }
        });
      }
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts
      };
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    let resp: Response;
    try {
      resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: {
              temperature: mode === "math" || mode === "code" ? 0.25 : 0.6,
              maxOutputTokens: 2048
            }
          })
        }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (resp.status === 429) {
      return jsonResp({ error: "AI API quota reached temporarily. Please wait a moment and retry." }, 429);
    }
    if (!resp.ok) {
      const errTxt = await resp.text();
      return jsonResp({ error: "Upstream Gemini API error (" + resp.status + ").", detail: errTxt.slice(0, 240) }, 502);
    }

    const data = await resp.json();
    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || "")
      .join("")
      .trim() || "No response generated.";

    return jsonResp({ reply, model, usageToday: remainingHint }, 200);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    return jsonResp({
      error: isAbort ? "AI request timed out after 30s. Please retry." : (err instanceof Error ? err.message : "Request failed")
    }, isAbort ? 504 : 400);
  }
});

function jsonResp(payload: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
  });
}
