"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Check, Plus, Trash2, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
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
import { calculateAttendanceStats } from "@/lib/calculations";
import { generateId } from "@/lib/utils";
import type { AttendanceSubjectItem } from "@/lib/types";

export default function AttendancePage() {
  const { attendance, preferences, updatePreferences, upsertItem, deleteItem, profile } = useApp();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [attended, setAttended] = useState("0");
  const [total, setTotal] = useState("0");

  const overall = useMemo(() => {
    const a = attendance.reduce((s, item) => s + item.attended, 0);
    const t = attendance.reduce((s, item) => s + item.total, 0);
    return calculateAttendanceStats(a, t, preferences.minAttendancePercent);
  }, [attendance, preferences.minAttendancePercent]);

  const chartData = attendance.map((sub) => {
    const st = calculateAttendanceStats(sub.attended, sub.total, preferences.minAttendancePercent);
    return {
      name: sub.code || sub.name.slice(0, 8),
      Percentage: st.percentage,
    };
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const t = Math.max(0, Math.floor(Number(total) || 0));
    const a = Math.max(0, Math.min(Math.floor(Number(attended) || 0), t));
    const item: AttendanceSubjectItem = {
      id: generateId(),
      name: name.trim(),
      code: code.trim() || name.trim().slice(0, 6).toUpperCase(),
      semesterNumber: profile?.currentSemester || 1,
      attended: a,
      total: t,
      minTargetPercent: preferences.minAttendancePercent,
      weeklyDays: [],
      history: [],
    };
    await upsertItem("attendance", item);
    setName("");
    setCode("");
    setAttended("0");
    setTotal("0");
    toast.success(`Added ${item.name} to Attendance Tracker.`);
  };

  const markClass = async (sub: AttendanceSubjectItem, status: "present" | "absent") => {
    const next: AttendanceSubjectItem = {
      ...sub,
      total: sub.total + 1,
      attended: status === "present" ? sub.attended + 1 : sub.attended,
      history: [
        {
          id: generateId(),
          date: new Date().toISOString().slice(0, 10),
          status,
        },
        ...sub.history,
      ].slice(0, 60),
    };
    await upsertItem("attendance", next);
  };

  const adjustManual = async (sub: AttendanceSubjectItem, field: "attended" | "total", delta: number) => {
    const nextTotal = field === "total" ? Math.max(0, sub.total + delta) : sub.total;
    const nextAttended =
      field === "attended"
        ? Math.max(0, Math.min(sub.attended + delta, nextTotal))
        : Math.min(sub.attended, nextTotal);
    await upsertItem("attendance", { ...sub, total: nextTotal, attended: nextAttended });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Zero-Class-Safe Attendance Math
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Attendance Intelligence
            </h1>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Minimum Target %:</span>
            <Input
              type="number"
              min={1}
              max={100}
              value={preferences.minAttendancePercent}
              onChange={(e) =>
                updatePreferences({
                  minAttendancePercent: Math.min(100, Math.max(1, Number(e.target.value) || 75)),
                })
              }
              className="h-9 w-20 text-center"
            />
          </label>
        </div>

        {/* Summary KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Overall Percentage</CardDescription>
              <CardTitle className="font-display text-3xl">
                {overall.total === 0 ? "—" : `${overall.percentage}%`}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {overall.attended} / {overall.total} classes attended
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Classes Missed</CardDescription>
              <CardTitle className="font-display text-3xl">{overall.missed}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {attendance.length} tracked subjects
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Classes Needed for {preferences.minAttendancePercent}%</CardDescription>
              <CardTitle className="font-display text-3xl text-rose-300">
                {overall.classesNeededToReachTarget === -1
                  ? "N/A"
                  : overall.classesNeededToReachTarget}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {overall.classesNeededToReachTarget === -1
                ? "100% target cannot be recovered after an absence"
                : overall.isAtRisk
                  ? "Attend consecutively to recover target"
                  : "Target currently met"}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Safe Buffer Classes</CardDescription>
              <CardTitle className="font-display text-3xl text-emerald-300">
                {overall.classesCanSafelyMiss === -1 ? "∞" : overall.classesCanSafelyMiss}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Classes you could miss and stay ≥ {preferences.minAttendancePercent}%
            </CardContent>
          </Card>
        </div>

        {/* Add Subject Form */}
        <Card>
          <CardHeader>
            <CardTitle>Add Subject</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4 space-y-1.5">
                <Label htmlFor="att-name">Subject Name</Label>
                <Input id="att-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Operating Systems" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="att-code">Code</Label>
                <Input id="att-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS302" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="att-att">Attended</Label>
                <Input id="att-att" type="number" min={0} value={attended} onChange={(e) => setAttended(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="att-tot">Total Held</Label>
                <Input id="att-tot" type="number" min={0} value={total} onChange={(e) => setTotal(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="ivory" className="w-full h-11">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Subject Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {attendance.map((sub) => {
            const st = calculateAttendanceStats(sub.attended, sub.total, preferences.minAttendancePercent);
            return (
              <Card key={sub.id}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{sub.code}</Badge>
                      {st.total > 0 && (
                        <Badge variant={st.isAtRisk ? "danger" : "success"}>
                          {st.isAtRisk && <AlertTriangle className="h-3 w-3" />}
                          {st.percentage}%
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2 text-lg">{sub.name}</CardTitle>
                    <CardDescription>
                      {st.attended} attended • {st.missed} missed • {st.total} conducted
                    </CardDescription>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteItem("attendance", sub.id)}
                    className="p-1.5 text-muted-foreground hover:text-rose-300"
                    aria-label={`Delete ${sub.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${st.isAtRisk ? "bg-rose-400" : "bg-champagne"}`}
                      style={{ width: `${Math.min(100, st.percentage)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {st.total === 0
                      ? "No classes recorded yet."
                      : st.isAtRisk
                        ? st.classesNeededToReachTarget === -1
                          ? "Target of 100% is unreachable after an absence."
                          : `Attend the next ${st.classesNeededToReachTarget} class(es) continuously to hit ${st.targetPercent}%.`
                        : `On track! You can safely miss ${st.classesCanSafelyMiss === -1 ? "any" : st.classesCanSafelyMiss} class(es) and stay ≥ ${st.targetPercent}%.`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ivory" onClick={() => markClass(sub, "present")}>
                      <Check className="h-3.5 w-3.5" /> Present
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => markClass(sub, "absent")}>
                      <X className="h-3.5 w-3.5" /> Absent
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => adjustManual(sub, "attended", -1)}>
                      Att -1
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => adjustManual(sub, "total", -1)}>
                      Total -1
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Chart */}
        {chartData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Subject-Wise Attendance Overview</CardTitle>
              <CardDescription>Dashed line marks your {preferences.minAttendancePercent}% minimum requirement.</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(232,213,183,0.12)" />
                  <XAxis dataKey="name" stroke="#E8D5B7" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#E8D5B7" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: "#2D0409",
                      border: "1px solid rgba(232,213,183,0.3)",
                      borderRadius: "12px",
                      color: "#FFF0DC",
                    }}
                  />
                  <ReferenceLine y={preferences.minAttendancePercent} stroke="#A61020" strokeDasharray="5 5" />
                  <Bar dataKey="Percentage" fill="#E8D5B7" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
