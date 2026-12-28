import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, sanitizeText } from "@/lib/security";

const AnalyzeSchema = z.object({
  papers: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        year: z.string().max(20).optional(),
        text: z.string().min(10).max(25000),
      })
    )
    .min(1)
    .max(8),
  subject: z.string().max(150).optional(),
});

export async function POST(req: NextRequest) {
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`ai-paper:${clientIp}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many paper analyses requested. Please wait a minute." }, { status: 429 });
  }

  let parsed;
  try {
    parsed = AnalyzeSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Provide at least one extracted paper text (minimum 10 characters)." }, { status: 400 });
  }

  // Deterministic local frequency analysis (works with or without Gemini!)
  const stopWords = new Set([
    "the", "and", "for", "that", "with", "from", "this", "what", "explain", "define",
    "write", "brief", "short", "notes", "marks", "unit", "part", "question", "answer",
    "which", "into", "using", "about", "state", "derive", "prove", "discuss", "describe",
    "differentiate", "between", "following", "neat", "diagram", "example", "examples",
    "are", "was", "were", "have", "has", "will", "would", "could", "should", "each",
    "any", "all", "one", "two", "three", "four", "five", "page", "time", "hours", "max",
  ]);

  const termCounts = new Map<string, number>();
  const normalizedLines = new Map<string, { text: string; count: number; papers: Set<string> }>();

  for (const paper of parsed.papers) {
    const clean = sanitizeText(paper.text, 25000);
    const words = clean.toLowerCase().match(/[a-z]{4,}/g) || [];
    for (const w of words) {
      if (!stopWords.has(w)) {
        termCounts.set(w, (termCounts.get(w) || 0) + 1);
      }
    }
    const lines = clean
      .split(/\r?\n|(?<=[?.])\s+/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 22 && l.length <= 240);
    for (const line of lines) {
      const key = line.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
      if (key.length < 15) continue;
      const existing = normalizedLines.get(key) || { text: line, count: 0, papers: new Set<string>() };
      existing.count += 1;
      existing.papers.add(paper.title);
      normalizedLines.set(key, existing);
    }
  }

  const topConcepts = Array.from(termCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term, count]) => ({ term, count }));

  const repeatedQuestions = Array.from(normalizedLines.values())
    .filter((item) => item.count >= 2 || item.papers.size >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((item) => ({
      question: item.text,
      occurrences: item.count,
      paperSources: Array.from(item.papers),
    }));

  // Optional Gemini deeper narrative analysis when GEMINI_API_KEY is configured
  let aiSummary: string | null = null;
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey.length > 10) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const snippet = parsed.papers
        .map((p) => `### ${p.title} (${p.year || "Year unspecified"})\n${sanitizeText(p.text, 5000)}`)
        .join("\n\n");
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: "You are an academic exam-paper analyst. Respond in English only. Distinguish historical trends strictly from future predictions. NEVER guarantee any question will appear in an exam.",
                },
              ],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Analyse these historical exam papers for ${parsed.subject || "this course"}. Summarise recurring themes, unit-wise emphasis, marks patterns (if visible), and recommended study priorities:\n\n${snippet}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (resp.ok) {
        const d = await resp.json();
        aiSummary =
          d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || null;
      }
    } catch {
      aiSummary = null;
    }
  }

  return NextResponse.json({
    analyzedPaperCount: parsed.papers.length,
    topConcepts,
    repeatedQuestions,
    aiSummary,
    geminiEnabled: Boolean(apiKey && apiKey.length > 10),
    disclaimer:
      "Historical analysis reflects only the text found in the uploaded previous papers. It does not predict or guarantee future examination questions.",
  });
}
