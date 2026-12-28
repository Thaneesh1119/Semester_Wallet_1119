"use client";

import React, { useMemo, useState } from "react";
import { Download, Plus, Printer, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GRADING_SCALES } from "@/lib/constants";
import { calculateCGPA, calculateRequiredFutureSGPA } from "@/lib/calculations";
import { downloadText, generateId } from "@/lib/utils";
import type { GradeRecord } from "@/lib/types";

export default function GpaPage() {
  const { grades, upsertItem, deleteItem, profile } = useApp();
  const [scaleId, setScaleId] = useState(GRADING_SCALES[0].id);
  const scale = GRADING_SCALES.find((s) => s.id === scaleId) || GRADING_SCALES[0];

  const [sem, setSem] = useState(profile?.currentSemester || 1);
  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [credits, setCredits] = useState("4");
  const [gradeLabel, setGradeLabel] = useState(scale.grades[0].label);
  const [isBacklog, setIsBacklog] = useState(false);

  const [targetCgpa, setTargetCgpa] = useState("8.5");
  const [remainingCredits, setRemainingCredits] = useState("24");

  const stats = useMemo(() => calculateCGPA(grades), [grades]);
  const planner = useMemo(
    () =>
      calculateRequiredFutureSGPA(
        stats.cgpa,
        stats.totalCredits,
        Number(remainingCredits) || 0,
        Number(targetCgpa) || 0,
        scale.scale
      ),
    [remainingCredits, scale.scale, stats.cgpa, stats.totalCredits, targetCgpa]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    const preset = scale.grades.find((g) => g.label === gradeLabel) || scale.grades[0];
    const record: GradeRecord = {
      id: generateId(),
      semesterNumber: Number(sem),
      subjectName: subName.trim(),
      subjectCode: subCode.trim(),
      credits: Number(credits) || 3,
      gradeLabel: preset.label,
      gradePoints: isBacklog ? 0 : preset.points,
      isBacklog: isBacklog || preset.points === 0,
      backlogCleared: false,
    };
    await upsertItem("grades", record);
    setSubName("");
    setSubCode("");
    setIsBacklog(false);
    toast.success(`Added ${record.subjectName} to Semester ${record.semesterNumber}.`);
  };

  const toggleCleared = async (g: GradeRecord) => {
    await upsertItem("grades", {
      ...g,
      backlogCleared: !g.backlogCleared,
      gradePoints: !g.backlogCleared ? Math.max(g.gradePoints, scale.scale === 4 ? 2 : 5) : 0,
    });
  };

  const exportCsv = () => {
    const header = "Semester,Code,Subject,Credits,Grade,Points,Backlog,Cleared\n";
    const rows = grades
      .map(
        (g) =>
          `${g.semesterNumber},"${g.subjectCode}","${g.subjectName}",${g.credits},${g.gradeLabel},${g.gradePoints},${g.isBacklog},${g.backlogCleared}`
      )
      .join("\n");
    downloadText(header + rows, "semester-wallet-gpa-report.csv", "text/csv");
    toast.success("Downloaded CSV performance report.");
  };

  const chartData = stats.semesterBreakdown.map((s) => ({
    name: `Sem ${s.semester}`,
    SGPA: s.sgpa,
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Credit-Weighted Academic Performance
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              SGPA &amp; CGPA Calculator
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={grades.length === 0}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="ivory" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Report
            </Button>
          </div>
        </div>

        {/* University Grading System Selector */}
        <Card className="no-print">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <Label htmlFor="scale-sel" className="shrink-0">Grading System:</Label>
            <select
              id="scale-sel"
              value={scaleId}
              onChange={(e) => {
                setScaleId(e.target.value);
                const nextScale = GRADING_SCALES.find((s) => s.id === e.target.value);
                if (nextScale) setGradeLabel(nextScale.grades[0].label);
              }}
              className="h-10 flex-1 rounded-xl border border-input bg-card px-3 text-sm"
            >
              {GRADING_SCALES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </CardContent>
        </Card>

        {/* Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-surface">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Overall CGPA</CardDescription>
              <CardTitle className="font-display text-4xl">
                {stats.totalCredits > 0 ? stats.cgpa.toFixed(2) : "—"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">Out of {scale.scale}.0 scale</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Credits Attempted</CardDescription>
              <CardTitle className="font-display text-4xl">{stats.totalCredits}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">{stats.earnedCredits} earned</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Semesters Logged</CardDescription>
              <CardTitle className="font-display text-4xl">{stats.semesterBreakdown.length}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">{grades.length} subject entries</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Backlogs</CardDescription>
              <CardTitle className={`font-display text-4xl ${stats.activeBacklogs > 0 ? "text-rose-300" : "text-emerald-300"}`}>
                {stats.activeBacklogs}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">Unresolved zero-point subjects</CardContent>
          </Card>
        </div>

        {/* Add Grade Form */}
        <Card className="no-print">
          <CardHeader>
            <CardTitle>Add Subject Grade</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-1 space-y-1.5">
                <Label htmlFor="g-sem">Sem</Label>
                <Input id="g-sem" type="number" min={1} max={12} value={sem} onChange={(e) => setSem(Number(e.target.value))} />
              </div>
              <div className="sm:col-span-4 space-y-1.5">
                <Label htmlFor="g-sub">Subject Name</Label>
                <Input id="g-sub" required value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Engineering Mathematics" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="g-code">Code</Label>
                <Input id="g-code" value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="MA101" />
              </div>
              <div className="sm:col-span-1 space-y-1.5">
                <Label htmlFor="g-cred">Credits</Label>
                <Input id="g-cred" type="number" step="0.5" min="0.5" max="12" value={credits} onChange={(e) => setCredits(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="g-grade">Grade</Label>
                <select
                  id="g-grade"
                  value={gradeLabel}
                  onChange={(e) => setGradeLabel(e.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {scale.grades.map((g) => (
                    <option key={g.label} value={g.label}>
                      {g.label} ({g.points})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="ivory" className="w-full h-11">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
              <label className="sm:col-span-12 flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <input type="checkbox" checked={isBacklog} onChange={(e) => setIsBacklog(e.target.checked)} className="accent-[#A61020]" />
                Mark as active backlog
              </label>
            </form>
          </CardContent>
        </Card>

        {/* Target CGPA Planner & Trend Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Target CGPA Planner</CardTitle>
              <CardDescription>Calculate the average SGPA required across remaining credits.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="t-cgpa">Target CGPA</Label>
                  <Input id="t-cgpa" type="number" step="0.1" value={targetCgpa} onChange={(e) => setTargetCgpa(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-rem">Remaining Credits</Label>
                  <Input id="t-rem" type="number" min="1" value={remainingCredits} onChange={(e) => setRemainingCredits(e.target.value)} />
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-background/45 p-4 space-y-1">
                <div className="text-xs uppercase tracking-wider text-champagne">Required Average SGPA</div>
                <div className={`font-display text-4xl ${planner.achievable ? "text-ivory-200" : "text-rose-300"}`}>
                  {planner.requiredSGPA.toFixed(2)}
                </div>
                <p className="text-xs text-muted-foreground">{planner.message}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Semester-Wise SGPA Curve</CardTitle>
            </CardHeader>
            <CardContent className="h-[240px]">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(232,213,183,0.12)" />
                    <XAxis dataKey="name" stroke="#E8D5B7" fontSize={12} />
                    <YAxis domain={[0, scale.scale]} stroke="#E8D5B7" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: "#2D0409",
                        border: "1px solid rgba(232,213,183,0.3)",
                        borderRadius: "12px",
                        color: "#FFF0DC",
                      }}
                    />
                    <Line type="monotone" dataKey="SGPA" stroke="#E8D5B7" strokeWidth={3} dot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
                  Add subject grades above to see your progression graph.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Grade Table */}
        {grades.length > 0 && (
          <Card className="print-surface">
            <CardHeader>
              <CardTitle>Recorded Grades</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 pr-3">Sem</th>
                    <th className="py-2.5 pr-3">Subject</th>
                    <th className="py-2.5 pr-3">Credits</th>
                    <th className="py-2.5 pr-3">Grade</th>
                    <th className="py-2.5 pr-3">Points</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right no-print">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {grades
                    .slice()
                    .sort((a, b) => a.semesterNumber - b.semesterNumber)
                    .map((g) => (
                      <tr key={g.id} className="border-b border-border/50">
                        <td className="py-2.5 pr-3">{g.semesterNumber}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium">{g.subjectName}</div>
                          {g.subjectCode && <div className="text-[11px] text-muted-foreground">{g.subjectCode}</div>}
                        </td>
                        <td className="py-2.5 pr-3">{g.credits}</td>
                        <td className="py-2.5 pr-3">{g.gradeLabel}</td>
                        <td className="py-2.5 pr-3">{g.gradePoints}</td>
                        <td className="py-2.5 pr-3">
                          {g.isBacklog && !g.backlogCleared ? (
                            <button type="button" onClick={() => toggleCleared(g)}>
                              <Badge variant="danger">Backlog (Click to clear)</Badge>
                            </button>
                          ) : (
                            <Badge variant="success">Passed</Badge>
                          )}
                        </td>
                        <td className="py-2.5 text-right no-print">
                          <button
                            type="button"
                            onClick={() => deleteItem("grades", g.id)}
                            className="p-1 text-muted-foreground hover:text-rose-300"
                            aria-label={`Remove ${g.subjectName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
