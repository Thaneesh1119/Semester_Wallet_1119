"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles, Target } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  evaluateStudentAnswer,
  generateRevisionSchedule,
  type EvaluatedAnswer,
  type RevisionDay,
} from "@/lib/calculations";

export default function ExamModePage() {
  const [subject, setSubject] = useState("");
  const [examDate, setExamDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [hoursPerDay, setHoursPerDay] = useState("3");
  const [remainingText, setRemainingText] = useState("");
  const [schedule, setSchedule] = useState<RevisionDay[]>([]);

  // Pomodoro timer
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  // Spelling-tolerant answer evaluator
  const [expected, setExpected] = useState("");
  const [equivalents, setEquivalents] = useState("");
  const [attempt, setAttempt] = useState("");
  const [evaluation, setEvaluation] = useState<EvaluatedAnswer | null>(null);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const buildPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const topics = remainingText
      .split(/\r?\n|,/)
      .map((t) => t.trim())
      .filter(Boolean);
    setSchedule(generateRevisionSchedule(examDate, topics, Number(hoursPerDay) || 2));
  };

  const checkAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const eqList = equivalents.split(",").map((s) => s.trim()).filter(Boolean);
    setEvaluation(evaluateStudentAnswer(attempt, expected, eqList));
  };

  const daysRemaining = Math.max(
    0,
    Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000)
  );
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Distraction-Free Revision &amp; Evaluation
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Smart Exam Mode
            </h1>
          </div>
          <Badge variant="champagne" className="text-sm px-4 py-1.5">
            {daysRemaining} day(s) until exam
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Revision Schedule Generator */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-champagne" /> Revision Schedule Builder
              </CardTitle>
              <CardDescription>
                Enter your exam date, daily study hours, and remaining syllabus topics (comma or line separated).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={buildPlan} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Subject</Label>
                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Data Structures" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Exam Date</Label>
                    <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Hours / Day</Label>
                    <Input type="number" step="0.5" min="0.5" max="14" value={hoursPerDay} onChange={(e) => setHoursPerDay(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Remaining Topics</Label>
                  <Textarea
                    value={remainingText}
                    onChange={(e) => setRemainingText(e.target.value)}
                    placeholder="Singly Linked List, Circular Linked List, Binary Trees, Graph BFS/DFS, Hashing"
                  />
                </div>
                <Button type="submit" variant="ivory">
                  Generate Revision Schedule
                </Button>
              </form>

              {schedule.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                  {schedule.map((day) => (
                    <div key={day.dayIndex} className="rounded-xl border border-border bg-background/40 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-champagne">Day {day.dayIndex} • {day.dateLabel}</span>
                        <Badge variant="outline">{day.targetHours}h</Badge>
                      </div>
                      <ul className="text-xs text-muted-foreground space-y-1">
                        {day.topics.map((t, idx) => (
                          <li key={idx}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pomodoro Focus Timer */}
          <Card className="lg:col-span-5 flex flex-col justify-between">
            <CardHeader>
              <CardTitle>Pomodoro Focus Timer</CardTitle>
              <CardDescription>Stay locked in for 25-minute deep study sprints.</CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-6">
              <div className="font-display text-7xl tracking-wider text-ivory-200 embossed-text">
                {mm}:{ss}
              </div>
              <div className="flex justify-center gap-3">
                <Button variant="ivory" onClick={() => setRunning((r) => !r)}>
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {running ? "Pause" : "Start Sprint"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(25 * 60);
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Reset
                </Button>
              </div>
              <div className="flex justify-center gap-2 text-xs">
                {[15, 25, 50].map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRunning(false);
                      setSecondsLeft(m * 60);
                    }}
                  >
                    {m}m
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Spelling-Tolerant Self-Test Answer Evaluator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-champagne" /> Smart Answer Self-Check
            </CardTitle>
            <CardDescription>
              Recognises exact matches, equivalent phrasing, and minor spelling mistakes automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={checkAnswer} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Reference / Correct Answer</Label>
                <Input required value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="First In First Out" />
              </div>
              <div className="space-y-1.5">
                <Label>Equivalent Answers (comma separated)</Label>
                <Input value={equivalents} onChange={(e) => setEquivalents(e.target.value)} placeholder="FIFO, queue order" />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <Label>Your Practice Answer</Label>
                <Input required value={attempt} onChange={(e) => setAttempt(e.target.value)} placeholder="Type your answer to test recall..." />
              </div>
              <div className="md:col-span-2">
                <Button type="submit" variant="ivory">Evaluate Answer</Button>
              </div>
            </form>
            {evaluation && (
              <div
                className={`rounded-xl border p-4 text-sm ${
                  evaluation.correct
                    ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
                    : "border-rose-400/35 bg-rose-500/10 text-rose-100"
                }`}
              >
                <strong className="uppercase tracking-wider text-xs">
                  {evaluation.correct ? `Accepted (${evaluation.matchedBy.replace("_", " ")})` : "Needs Review"} • Score {Math.round(evaluation.score * 100)}%
                </strong>
                <p className="mt-1">{evaluation.feedback}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
