"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck2,
  FileSearch,
  FlaskConical,
  GraduationCap,
  Library,
  Sparkles,
  Target,
  Upload,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { calculateAttendanceStats, calculateCGPA } from "@/lib/calculations";
import { formatDate } from "@/lib/utils";

export default function DashboardPage() {
  const {
    profile,
    preferences,
    resources,
    attendance,
    grades,
    calendar,
    requests,
    labs,
    supabaseConfigured,
  } = useApp();
  const { triggerWebNavigate } = useWebTransition();

  const stats = useMemo(() => {
    const totalAtt = attendance.reduce((s, a) => s + a.attended, 0);
    const totalCls = attendance.reduce((s, a) => s + a.total, 0);
    const overallAtt =
      totalCls > 0
        ? calculateAttendanceStats(totalAtt, totalCls, preferences.minAttendancePercent)
        : null;
    const gpa = calculateCGPA(grades);
    const saved = resources.filter((r) => r.bookmarked && !r.isWithdrawn);
    const upcomingExams = calendar
      .filter((e) => e.type === "exam" && !e.completed && new Date(e.startAt) >= new Date())
      .slice(0, 4);
    const pendingDeadlines = calendar
      .filter((e) => !e.completed && ["assignment", "lab", "project_review"].includes(e.type))
      .slice(0, 5);
    const openRequests = requests.filter((r) => r.status === "open").slice(0, 4);

    return { overallAtt, gpa, saved, upcomingExams, pendingDeadlines, openRequests };
  }, [attendance, calendar, grades, preferences.minAttendancePercent, requests, resources]);

  const greetingHour = new Date().getHours();
  const greeting =
    greetingHour < 12 ? "Good morning" : greetingHour < 17 ? "Good afternoon" : "Good evening";

  const chartData = stats.gpa.semesterBreakdown.map((s) => ({
    name: `Sem ${s.semester}`,
    SGPA: s.sgpa,
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Personalized Greeting Hero Banner */}
        <section className="wallet-card leather-surface rounded-3xl p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="champagne">
                Semester {profile?.currentSemester || 1} of {profile?.totalSemesters || preferences.totalSemesters}
              </Badge>
              {profile?.regulationCode && <Badge variant="outline">{profile.regulationCode}</Badge>}
              {profile?.branchName && <Badge variant="outline">{profile.branchName}</Badge>}
              {!supabaseConfigured && (
                <Badge variant="warning">Local Offline Mode (Supabase Unconfigured)</Badge>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl uppercase tracking-wide text-ivory-200 embossed-text">
              {greeting}, {profile?.fullName?.split(" ")[0] || "Scholar"}
            </h1>
            <p className="font-serif text-base text-ivory-200/80">
              {profile?.collegeName || profile?.universityName
                ? `${profile.degreeName || "Degree"} • ${profile.collegeName || profile.universityName}`
                : "Personalise your university, branch, and regulation in Settings for tailored resources."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button
              variant="ivory"
              onClick={() => triggerWebNavigate("/wallet", { style: "card" })}
            >
              <Wallet className="h-4 w-4" /> Open 3D Wallet
            </Button>
            <Button
              variant="outline"
              className="border-ivory-200/30 text-ivory-200 hover:bg-ivory-200/10"
              onClick={() => triggerWebNavigate("/upload")}
            >
              <Upload className="h-4 w-4" /> Quick Upload
            </Button>
          </div>
        </section>

        {/* Honest KPI Overview (zero fabricated numbers!) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Overall Attendance</span>
                <CalendarCheck2 className="h-4 w-4 text-champagne" />
              </CardDescription>
              <CardTitle className="font-display text-3xl tracking-wider">
                {stats.overallAtt ? `${stats.overallAtt.percentage}%` : "No classes yet"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {stats.overallAtt ? (
                stats.overallAtt.isAtRisk ? (
                  <span className="text-rose-300">
                    Attend next {stats.overallAtt.classesNeededToReachTarget} classes to reach{" "}
                    {preferences.minAttendancePercent}%.
                  </span>
                ) : (
                  <span className="text-emerald-300">
                    Above {preferences.minAttendancePercent}% target ({stats.overallAtt.attended}/
                    {stats.overallAtt.total}).
                  </span>
                )
              ) : (
                <Link href="/attendance" className="text-champagne hover:underline">
                  Add subjects in Attendance →
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Current CGPA</span>
                <GraduationCap className="h-4 w-4 text-champagne" />
              </CardDescription>
              <CardTitle className="font-display text-3xl tracking-wider">
                {stats.gpa.totalCredits > 0 ? stats.gpa.cgpa.toFixed(2) : "No grades yet"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {stats.gpa.totalCredits > 0 ? (
                <span>
                  {stats.gpa.earnedCredits}/{stats.gpa.totalCredits} credits earned •{" "}
                  {stats.gpa.activeBacklogs} active backlog(s)
                </span>
              ) : (
                <Link href="/gpa" className="text-champagne hover:underline">
                  Log grades in GPA Calculator →
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Library &amp; Saved</span>
                <Library className="h-4 w-4 text-champagne" />
              </CardDescription>
              <CardTitle className="font-display text-3xl tracking-wider">
                {resources.length} / {stats.saved.length}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Total uploaded resources / Bookmarked offline
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Lab Experiments</span>
                <FlaskConical className="h-4 w-4 text-champagne" />
              </CardDescription>
              <CardTitle className="font-display text-3xl tracking-wider">
                {labs.filter((l) => l.status === "signed").length} / {labs.length}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Signed experiments / Total logged
            </CardContent>
          </Card>
        </section>

        {/* Quick-Access 3-Click Shortcuts */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Library", href: "/library", icon: BookOpen },
            { label: "Semester AI", href: "/ai", icon: Sparkles },
            { label: "Exam Mode", href: "/exam-mode", icon: Target },
            { label: "Paper Intel", href: "/papers", icon: FileSearch },
            { label: "Lab Wallet", href: "/labs", icon: FlaskConical },
            { label: "Calendar", href: "/calendar", icon: Calendar },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.href}
                href={s.href}
                className="flex items-center gap-2.5 rounded-2xl border border-border bg-card/85 px-4 py-3 text-sm font-medium hover:border-ivory-200/35 hover:bg-secondary/60 transition-all"
              >
                <Icon className="h-4 w-4 text-champagne shrink-0" />
                <span className="truncate">{s.label}</span>
              </Link>
            );
          })}
        </section>

        {/* Charts & Deadlines Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Academic Performance Trend</CardTitle>
              <CardDescription>
                Credit-weighted SGPA progression calculated directly from your entered grades.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(232,213,183,0.12)" />
                    <XAxis dataKey="name" stroke="#E8D5B7" fontSize={12} />
                    <YAxis domain={[0, 10]} stroke="#E8D5B7" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: "#2D0409",
                        border: "1px solid rgba(232,213,183,0.3)",
                        borderRadius: "12px",
                        color: "#FFF0DC",
                      }}
                    />
                    <Bar dataKey="SGPA" fill="#E8D5B7" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-border text-center px-6">
                  <GraduationCap className="h-8 w-8 text-champagne/60 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No semester grades recorded yet. Add your subjects to unlock your real SGPA chart.
                  </p>
                  <Link href="/gpa" className="mt-3">
                    <Button size="sm" variant="outline">Open GPA Calculator</Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Upcoming Exams &amp; Deadlines</CardTitle>
                <CardDescription>Synced with your Academic Calendar.</CardDescription>
              </div>
              <Link href="/calendar" className="text-xs text-champagne hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {[...stats.upcomingExams, ...stats.pendingDeadlines].slice(0, 5).length > 0 ? (
                [...stats.upcomingExams, ...stats.pendingDeadlines].slice(0, 5).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/40 px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{ev.title}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {ev.type.replace("_", " ")} • {formatDate(ev.startAt)}
                      </p>
                    </div>
                    <Badge variant={ev.type === "exam" ? "danger" : "champagne"}>
                      {ev.type === "exam" ? "Exam" : "Due"}
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Your upcoming exam and assignment schedule is clear. Add dates in the{" "}
                  <Link href="/calendar" className="text-champagne hover:underline">
                    Academic Calendar
                  </Link>
                  .
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Recently Uploaded & Open Requests */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Academic Materials</CardTitle>
                <CardDescription>Latest notes, papers &amp; inheritance archives.</CardDescription>
              </div>
              <Link href="/library" className="text-xs text-champagne hover:underline">
                Open Library
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {resources.slice(0, 4).length > 0 ? (
                resources.slice(0, 4).map((r) => (
                  <Link
                    key={r.id}
                    href={`/library?semester=${r.semesterNumber}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-background/35 px-3.5 py-2.5 hover:bg-secondary/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{r.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Sem {r.semesterNumber} • {r.subjectName}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-champagne shrink-0" />
                  </Link>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No documents uploaded yet.{" "}
                  <Link href="/upload" className="text-champagne hover:underline">
                    Upload your first note or syllabus →
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Open Resource Requests</CardTitle>
                <CardDescription>Help peers or request missing materials.</CardDescription>
              </div>
              <Link href="/requests" className="text-xs text-champagne hover:underline">
                Browse requests
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {stats.openRequests.length > 0 ? (
                stats.openRequests.map((req) => (
                  <Link
                    key={req.id}
                    href="/requests"
                    className="flex items-center justify-between rounded-xl border border-border bg-background/35 px-3.5 py-2.5 hover:bg-secondary/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{req.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Sem {req.semesterNumber} • {req.subjectName}
                      </p>
                    </div>
                    <Badge variant="champagne">▲ {req.upvotesCount}</Badge>
                  </Link>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No open resource requests right now.{" "}
                  <Link href="/requests" className="text-champagne hover:underline">
                    Create a request →
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
