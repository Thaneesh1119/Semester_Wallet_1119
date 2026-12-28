import { describe, expect, it } from "vitest";
import {
  calculateAttendanceStats,
  calculateCGPA,
  calculateRequiredFutureSGPA,
  calculateSGPA,
  evaluateStudentAnswer,
  generateRevisionSchedule,
  levenshteinDistance,
} from "./calculations";
import { validateUploadFile } from "./security";

describe("Attendance Intelligence", () => {
  it("handles zero classes gracefully without NaN", () => {
    const res = calculateAttendanceStats(0, 0, 75);
    expect(res.percentage).toBe(0);
    expect(res.isAtRisk).toBe(false);
    expect(res.classesNeededToReachTarget).toBe(0);
    expect(res.classesCanSafelyMiss).toBe(0);
  });

  it("computes exact classes needed to reach 75% target", () => {
    // 12 / 20 = 60%. Need (12 + x) / (20 + x) >= 0.75 => 12 + x >= 15 + 0.75x => 0.25x >= 3 => x = 12
    const res = calculateAttendanceStats(12, 20, 75);
    expect(res.percentage).toBe(60);
    expect(res.isAtRisk).toBe(true);
    expect(res.classesNeededToReachTarget).toBe(12);
  });

  it("computes safe classes that can be missed when above target", () => {
    // 18 / 20 = 90%. Max y: 18 / (20 + y) >= 0.75 => 24 >= 20 + y => y = 4
    const res = calculateAttendanceStats(18, 20, 75);
    expect(res.percentage).toBe(90);
    expect(res.isAtRisk).toBe(false);
    expect(res.classesCanSafelyMiss).toBe(4);
  });

  it("handles 100% target edge case", () => {
    const res = calculateAttendanceStats(9, 10, 100);
    expect(res.isAtRisk).toBe(true);
    expect(res.classesNeededToReachTarget).toBe(-1); // unreachable
  });
});

describe("SGPA & CGPA Calculator", () => {
  it("computes credit-weighted SGPA accurately", () => {
    const sgpa = calculateSGPA([
      { semesterNumber: 1, subjectName: "Math", credits: 4, gradePoints: 9 },
      { semesterNumber: 1, subjectName: "Physics", credits: 3, gradePoints: 8 },
      { semesterNumber: 1, subjectName: "Lab", credits: 1, gradePoints: 10 },
    ]);
    // (36 + 24 + 10) / 8 = 70 / 8 = 8.75
    expect(sgpa).toBe(8.75);
  });

  it("computes CGPA and active backlogs correctly", () => {
    const res = calculateCGPA([
      { semesterNumber: 1, subjectName: "Math", credits: 4, gradePoints: 9 },
      { semesterNumber: 2, subjectName: "DSA", credits: 4, gradePoints: 0, isBacklog: true, backlogCleared: false },
    ]);
    expect(res.totalCredits).toBe(8);
    expect(res.earnedCredits).toBe(4);
    expect(res.activeBacklogs).toBe(1);
    expect(res.cgpa).toBe(4.5);
  });

  it("calculates required future SGPA for target CGPA", () => {
    const plan = calculateRequiredFutureSGPA(8.0, 40, 20, 8.5, 10);
    expect(plan.achievable).toBe(true);
    expect(plan.requiredSGPA).toBe(9.5);
  });

  it("flags unachievable target CGPA", () => {
    const plan = calculateRequiredFutureSGPA(6.0, 60, 10, 9.5, 10);
    expect(plan.achievable).toBe(false);
  });
});

describe("Answer Evaluation & Revision Planner", () => {
  it("tolerates minor spelling errors and accepts equivalents", () => {
    expect(levenshteinDistance("superconductor", "superconducter")).toBe(1);
    const exact = evaluateStudentAnswer("Ohm's Law", "Ohm's Law");
    expect(exact.correct).toBe(true);
    const eq = evaluateStudentAnswer("FIFO", "First In First Out", ["FIFO"]);
    expect(eq.correct).toBe(true);
    expect(eq.matchedBy).toBe("equivalent");
    const typo = evaluateStudentAnswer("Superconductvity", "Superconductivity");
    expect(typo.correct).toBe(true);
    expect(typo.matchedBy).toBe("spelling_tolerance");
  });

  it("builds revision schedule with mock revision on final day", () => {
    const future = new Date(Date.now() + 5 * 86400000).toISOString();
    const days = generateRevisionSchedule(future, ["Linked Lists", "Stacks", "Queues", "Trees"], 3);
    expect(days.length).toBeGreaterThanOrEqual(4);
    expect(days[days.length - 1].focus).toBe("mock_revision");
  });
});

describe("Upload File Security Validation", () => {
  it("allows academic document and source formats", () => {
    expect(validateUploadFile({ name: "notes.pdf", size: 1024 }).valid).toBe(true);
    expect(validateUploadFile({ name: "linked_list.c", size: 512 }).valid).toBe(true);
    expect(validateUploadFile({ name: "model.py", size: 800 }).valid).toBe(true);
  });

  it("rejects executable and oversized files", () => {
    expect(validateUploadFile({ name: "malware.exe", size: 100 }).valid).toBe(false);
    expect(validateUploadFile({ name: "script.sh", size: 100 }).valid).toBe(false);
    expect(validateUploadFile({ name: "huge.pdf", size: 40 * 1024 * 1024 }).valid).toBe(false);
  });
});
