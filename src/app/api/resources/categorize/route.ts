import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeText } from "@/lib/security";

const CategorizeSchema = z.object({
  fileName: z.string().min(1).max(200),
  snippet: z.string().max(4000).optional().default(""),
});

export async function POST(req: NextRequest) {
  let parsed;
  try {
    parsed = CategorizeSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid categorization payload." }, { status: 400 });
  }

  const hay = `${parsed.fileName} ${sanitizeText(parsed.snippet, 2000)}`.toLowerCase();

  let suggestedCategory = "digital_notes";
  let reason = "Default academic notes classification.";
  const ext = parsed.fileName.toLowerCase().slice(parsed.fileName.lastIndexOf("."));

  if ([".c", ".cpp", ".py", ".java"].includes(ext)) {
    suggestedCategory = "programming_code";
    reason = `Detected source code extension (${ext}).`;
  } else if (hay.includes("previous") || hay.includes("question paper") || hay.includes("mid-") || hay.includes("end sem")) {
    suggestedCategory = "previous_paper";
    reason = "Matched examination paper keywords.";
  } else if (hay.includes("lab") || hay.includes("experiment") || hay.includes("viva") && hay.includes("manual")) {
    suggestedCategory = "lab_manual";
    reason = "Matched laboratory manual terminology.";
  } else if (hay.includes("viva")) {
    suggestedCategory = "viva_questions";
    reason = "Matched viva questions keyword.";
  } else if (hay.includes("formula")) {
    suggestedCategory = "formula_sheet";
    reason = "Matched formula sheet keyword.";
  } else if (hay.includes("syllabus")) {
    suggestedCategory = "syllabus";
    reason = "Matched syllabus document keyword.";
  } else if (hay.includes("assignment")) {
    suggestedCategory = "assignment";
    reason = "Matched assignment keyword.";
  } else if (hay.includes("handwritten") || hay.includes("scan")) {
    suggestedCategory = "handwritten_notes";
    reason = "Matched handwritten/scanned notes indicator.";
  } else if (ext === ".pptx") {
    suggestedCategory = "presentation";
    reason = "Detected PowerPoint presentation format.";
  } else if (hay.includes("important") && hay.includes("question")) {
    suggestedCategory = "important_questions";
    reason = "Matched important questions keyword.";
  } else if (hay.includes("revision")) {
    suggestedCategory = "revision_notes";
    reason = "Matched revision notes keyword.";
  }

  const semMatch = hay.match(/(?:sem(?:ester)?\s*[-_]?\s*)([1-8])/i);
  const unitMatch = hay.match(/(?:unit\s*[-_]?\s*)([1-6])/i);

  return NextResponse.json({
    suggestedCategory,
    suggestedSemester: semMatch ? Number(semMatch[1]) : null,
    suggestedUnit: unitMatch ? Number(unitMatch[1]) : null,
    reason,
    requiresUserConfirmation: true,
  });
}
