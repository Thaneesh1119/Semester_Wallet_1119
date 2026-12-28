// ============================================================================
// Pure, zero-bug Academic Calculations & Intelligence Helpers
// All calculations handle zero-class, empty-credit, and edge cases cleanly.
// ============================================================================

export interface AttendanceStats {
  total: number;
  attended: number;
  missed: number;
  percentage: number;
  targetPercent: number;
  isAtRisk: boolean;
  classesNeededToReachTarget: number;
  classesCanSafelyMiss: number;
}

export function calculateAttendanceStats(
  attended: number,
  total: number,
  targetPercent = 75
): AttendanceStats {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeAttended = Math.max(0, Math.min(Math.floor(attended), safeTotal));
  const safeTarget = Math.max(0, Math.min(targetPercent, 100));
  const missed = safeTotal - safeAttended;

  if (safeTotal === 0) {
    return {
      total: 0,
      attended: 0,
      missed: 0,
      percentage: 0,
      targetPercent: safeTarget,
      isAtRisk: false,
      classesNeededToReachTarget: 0,
      classesCanSafelyMiss: 0,
    };
  }

  const percentage = (safeAttended / safeTotal) * 100;
  const targetRatio = safeTarget / 100;

  let classesNeeded = 0;
  let classesCanMiss = 0;

  if (targetRatio === 1) {
    classesNeeded = missed > 0 ? Infinity : 0;
    classesCanMiss = 0;
  } else if (percentage < safeTarget) {
    // Solve (attended + x) / (total + x) >= r => x >= (r*total - attended) / (1 - r)
    classesNeeded = Math.max(
      0,
      Math.ceil((targetRatio * safeTotal - safeAttended) / (1 - targetRatio) - 1e-9)
    );
  } else if (targetRatio > 0) {
    // Solve attended / (total + y) >= r => y <= (attended - r*total) / r
    classesCanMiss = Math.max(
      0,
      Math.floor((safeAttended - targetRatio * safeTotal) / targetRatio + 1e-9)
    );
  } else {
    classesCanMiss = Infinity;
  }

  return {
    total: safeTotal,
    attended: safeAttended,
    missed,
    percentage: Number(percentage.toFixed(2)),
    targetPercent: safeTarget,
    isAtRisk: percentage < safeTarget,
    classesNeededToReachTarget: Number.isFinite(classesNeeded) ? classesNeeded : -1,
    classesCanSafelyMiss: Number.isFinite(classesCanMiss) ? classesCanMiss : -1,
  };
}

export interface GradeEntry {
  semesterNumber: number;
  subjectName: string;
  credits: number;
  gradePoints: number;
  isBacklog?: boolean;
  backlogCleared?: boolean;
}

export function calculateSGPA(entries: GradeEntry[]): number {
  const valid = entries.filter(
    (e) => Number.isFinite(e.credits) && e.credits > 0 && Number.isFinite(e.gradePoints) && e.gradePoints >= 0
  );
  if (valid.length === 0) return 0;
  const totalCredits = valid.reduce((sum, e) => sum + e.credits, 0);
  const weighted = valid.reduce((sum, e) => sum + e.credits * e.gradePoints, 0);
  return totalCredits === 0 ? 0 : Number((weighted / totalCredits).toFixed(2));
}

export function calculateCGPA(entries: GradeEntry[]): {
  cgpa: number;
  totalCredits: number;
  earnedCredits: number;
  activeBacklogs: number;
  semesterBreakdown: { semester: number; sgpa: number; credits: number }[];
} {
  const activeBacklogs = entries.filter((e) => e.isBacklog && !e.backlogCleared).length;
  const bySem = new Map<number, GradeEntry[]>();
  for (const e of entries) {
    const arr = bySem.get(e.semesterNumber) || [];
    arr.push(e);
    bySem.set(e.semesterNumber, arr);
  }

  const semesterBreakdown = Array.from(bySem.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([semester, list]) => ({
      semester,
      sgpa: calculateSGPA(list),
      credits: Number(list.reduce((s, e) => s + Math.max(0, e.credits), 0).toFixed(1)),
    }));

  const valid = entries.filter((e) => e.credits > 0 && e.gradePoints >= 0);
  const totalCredits = Number(valid.reduce((s, e) => s + e.credits, 0).toFixed(1));
  const earnedCredits = Number(
    valid
      .filter((e) => e.gradePoints > 0 && (!e.isBacklog || e.backlogCleared))
      .reduce((s, e) => s + e.credits, 0)
      .toFixed(1)
  );
  const cgpa = calculateSGPA(valid);

  return { cgpa, totalCredits, earnedCredits, activeBacklogs, semesterBreakdown };
}

export function calculateRequiredFutureSGPA(
  currentCGPA: number,
  completedCredits: number,
  remainingCredits: number,
  targetCGPA: number,
  maxScale = 10
): { requiredSGPA: number; achievable: boolean; message: string } {
  if (remainingCredits <= 0) {
    return {
      requiredSGPA: 0,
      achievable: currentCGPA >= targetCGPA,
      message: "Enter remaining credits greater than zero to plan future grades.",
    };
  }
  const required =
    (targetCGPA * (completedCredits + remainingCredits) - currentCGPA * completedCredits) /
    remainingCredits;
  const rounded = Number(required.toFixed(2));
  if (rounded > maxScale) {
    return {
      requiredSGPA: rounded,
      achievable: false,
      message: `Target exceeds the ${maxScale.toFixed(1)} scale ceiling (requires ${rounded}). Consider adjusting your target.`,
    };
  }
  if (rounded <= 0) {
    return {
      requiredSGPA: 0,
      achievable: true,
      message: `You have already surpassed this target based on completed credits.`,
    };
  }
  return {
    requiredSGPA: rounded,
    achievable: true,
    message: `Average ${rounded.toFixed(2)} SGPA across the remaining ${remainingCredits} credits to reach ${targetCGPA.toFixed(2)} CGPA.`,
  };
}

// Levenshtein distance for spelling correction & fuzzy answer evaluation
export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase().trim();
  const t = b.toLowerCase().trim();
  if (s === t) return 0;
  if (s.length === 0) return t.length;
  if (t.length === 0) return s.length;

  const prev = new Array<number>(t.length + 1);
  const curr = new Array<number>(t.length + 1);
  for (let j = 0; j <= t.length; j++) prev[j] = j;

  for (let i = 1; i <= s.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j++) prev[j] = curr[j];
  }
  return prev[t.length];
}

export function similarityScore(a: string, b: string): number {
  const s = a.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const t = b.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  if (!s && !t) return 1;
  if (!s || !t) return 0;
  const maxLen = Math.max(s.length, t.length);
  const dist = levenshteinDistance(s, t);
  return Number(((maxLen - dist) / maxLen).toFixed(3));
}

export interface EvaluatedAnswer {
  correct: boolean;
  score: number;
  matchedBy: "exact" | "equivalent" | "spelling_tolerance" | "partial" | "incorrect";
  feedback: string;
}

export function evaluateStudentAnswer(
  userAnswer: string,
  expectedAnswer: string,
  equivalents: string[] = []
): EvaluatedAnswer {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
  const u = norm(userAnswer);
  const e = norm(expectedAnswer);
  if (!u) {
    return {
      correct: false,
      score: 0,
      matchedBy: "incorrect",
      feedback: `No answer provided. Expected: "${expectedAnswer}".`,
    };
  }
  if (u === e) {
    return { correct: true, score: 1, matchedBy: "exact", feedback: "Exact match. Well done!" };
  }
  for (const eq of equivalents) {
    if (u === norm(eq)) {
      return {
        correct: true,
        score: 1,
        matchedBy: "equivalent",
        feedback: `Accepted as an equivalent answer to "${expectedAnswer}".`,
      };
    }
  }
  const sim = Math.max(similarityScore(u, e), ...equivalents.map((eq) => similarityScore(u, eq)));
  if (sim >= 0.82) {
    return {
      correct: true,
      score: 0.9,
      matchedBy: "spelling_tolerance",
      feedback: `Accepted with minor spelling difference. Standard spelling: "${expectedAnswer}".`,
    };
  }
  // Token overlap for longer conceptual answers
  const eTokens = new Set(e.split(" ").filter((w) => w.length > 2));
  const uTokens = new Set(u.split(" ").filter((w) => w.length > 2));
  if (eTokens.size >= 3) {
    let overlap = 0;
    eTokens.forEach((tok) => {
      if (uTokens.has(tok)) overlap++;
    });
    const ratio = overlap / eTokens.size;
    if (ratio >= 0.65) {
      return {
        correct: true,
        score: Number(ratio.toFixed(2)),
        matchedBy: "partial",
        feedback: `Strong conceptual match (${Math.round(ratio * 100)}% key terms covered). Reference answer: "${expectedAnswer}".`,
      };
    }
  }
  return {
    correct: false,
    score: sim,
    matchedBy: "incorrect",
    feedback: `Not quite right. Review this concept — expected: "${expectedAnswer}".`,
  };
}

export interface RevisionDay {
  dayIndex: number;
  dateLabel: string;
  topics: string[];
  targetHours: number;
  focus: "learn" | "practice" | "mock_revision";
}

export function generateRevisionSchedule(
  examDateIso: string,
  remainingTopics: string[],
  hoursPerDay: number
): RevisionDay[] {
  const topics = remainingTopics.map((t) => t.trim()).filter(Boolean);
  const now = new Date();
  const exam = new Date(examDateIso);
  const diffDays = Math.max(1, Math.ceil((exam.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const totalDays = Math.min(diffDays, 30);
  const safeHours = Math.max(0.5, Math.min(hoursPerDay, 14));

  const schedule: RevisionDay[] = [];
  if (topics.length === 0) {
    return Array.from({ length: Math.min(totalDays, 7) }, (_, i) => {
      const d = new Date(now.getTime() + i * 86400000);
      return {
        dayIndex: i + 1,
        dateLabel: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
        topics: [i === totalDays - 1 ? "Final Full Mock & Formula Review" : "Consolidation & Previous Paper Practice"],
        targetHours: safeHours,
        focus: i === totalDays - 1 ? "mock_revision" : "practice",
      };
    });
  }

  const learningDays = totalDays >= 3 ? totalDays - 1 : totalDays;
  const perDay = Math.max(1, Math.ceil(topics.length / learningDays));

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    if (i === totalDays - 1 && totalDays >= 3) {
      schedule.push({
        dayIndex: i + 1,
        dateLabel: label,
        topics: ["Full Mock Test", "Weak-Topic Review & Formula Sheet"],
        targetHours: safeHours,
        focus: "mock_revision",
      });
    } else {
      const start = i * perDay;
      const chunk = topics.slice(start, start + perDay);
      schedule.push({
        dayIndex: i + 1,
        dateLabel: label,
        topics: chunk.length > 0 ? chunk : ["Revision & Timed Previous-Paper Questions"],
        targetHours: safeHours,
        focus: chunk.length > 0 ? "learn" : "practice",
      });
    }
  }
  return schedule;
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "";
}
