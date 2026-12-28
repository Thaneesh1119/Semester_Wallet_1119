"use client";

import React, { useState } from "react";
import { AlertTriangle, FileSearch, Sparkles, Upload } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface PaperEntry {
  title: string;
  year: string;
  text: string;
}

interface AnalysisResult {
  analyzedPaperCount: number;
  topConcepts: { term: string; count: number }[];
  repeatedQuestions: { question: string; occurrences: number; paperSources: string[] }[];
  aiSummary: string | null;
  geminiEnabled: boolean;
  disclaimer: string;
}

export default function PapersPage() {
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [rawText, setRawText] = useState("");
  const [papers, setPapers] = useState<PaperEntry[]>([]);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const handleImageOcr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type.startsWith("text/")) {
      setRawText(await f.text());
      setTitle(title || f.name);
      return;
    }
    setOcrRunning(true);
    toast.info("Running client-side OCR (Tesseract.js)...");
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      const { data } = await worker.recognize(f);
      await worker.terminate();
      setRawText(data.text || "");
      setTitle(title || f.name);
      toast.success("Extracted text from scanned question paper.");
    } catch {
      toast.error("OCR could not read this file. Upload a clear JPG/PNG scan or paste text directly.");
    } finally {
      setOcrRunning(false);
    }
  };

  const addPaper = () => {
    if (!rawText.trim() || rawText.trim().length < 15) {
      toast.error("Paste or OCR extract at least 15 characters of question paper text.");
      return;
    }
    setPapers((p) => [
      ...p,
      { title: title.trim() || `Paper ${p.length + 1}`, year: year.trim(), text: rawText.trim() },
    ]);
    setTitle("");
    setRawText("");
    toast.success("Added paper to analysis queue.");
  };

  const runAnalysis = async () => {
    if (papers.length === 0) {
      toast.error("Add at least one previous question paper first.");
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze-paper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ papers, subject }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Analysis failed.");
        return;
      }
      setResult(data);
      toast.success("Historical paper analysis complete.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            OCR + Concept Frequency + Historical Trends
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Question Paper Intelligence
          </h1>
        </div>

        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100 flex gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>Important Academic Notice:</strong> This tool analyses <em>historical</em>{" "}
            occurrences across papers you supply. It never guarantees or predicts future
            examination questions.
          </span>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Add Authorised Previous Paper</CardTitle>
            <CardDescription>
              Upload a clear JPG/PNG scan for Tesseract.js OCR, a .txt file, or paste extracted paper text.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Subject (Optional)</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Engineering Chemistry" />
              </div>
              <div className="space-y-1.5">
                <Label>Paper Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="End-Sem Nov 2024" />
              </div>
              <div className="space-y-1.5">
                <Label>Year</Label>
                <Input value={year} onChange={(e) => setYear(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Scan / Text File Upload (OCR)</Label>
              <Input type="file" accept="image/png,image/jpeg,.txt" onChange={handleImageOcr} disabled={ocrRunning} />
              {ocrRunning && <p className="text-xs text-champagne animate-pulse">Running English OCR...</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Extracted Question Text</Label>
              <Textarea
                className="min-h-[130px]"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste questions from a previous paper here..."
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={addPaper}>
                <Upload className="h-4 w-4" /> Add Paper to Queue ({papers.length})
              </Button>
              <Button variant="ivory" onClick={runAnalysis} disabled={analyzing || papers.length === 0}>
                <FileSearch className="h-4 w-4" /> {analyzing ? "Analysing..." : "Analyse Historical Patterns"}
              </Button>
            </div>

            {papers.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {papers.map((p, i) => (
                  <Badge key={i} variant="champagne">
                    {p.title} ({p.year})
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Top Recurring Concepts</CardTitle>
                <CardDescription>Frequency counts across {result.analyzedPaperCount} uploaded paper(s).</CardDescription>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.topConcepts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(232,213,183,0.12)" />
                    <XAxis dataKey="term" stroke="#E8D5B7" fontSize={11} />
                    <YAxis stroke="#E8D5B7" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: "#2D0409",
                        border: "1px solid rgba(232,213,183,0.3)",
                        borderRadius: "12px",
                        color: "#FFF0DC",
                      }}
                    />
                    <Bar dataKey="count" fill="#E8D5B7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Repeated Questions</CardTitle>
                <CardDescription>Questions or phrasing appearing more than once.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 max-h-[280px] overflow-y-auto">
                {result.repeatedQuestions.length > 0 ? (
                  result.repeatedQuestions.map((q, i) => (
                    <div key={i} className="rounded-xl border border-border bg-background/40 p-3 text-xs space-y-1">
                      <p className="font-medium text-foreground">{q.question}</p>
                      <p className="text-champagne">
                        Appeared {q.occurrences}× • {q.paperSources.join(", ")}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Add 2 or more previous papers to detect cross-year repeated questions.
                  </p>
                )}
              </CardContent>
            </Card>

            {result.aiSummary && (
              <Card className="lg:col-span-12">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-champagne" /> Gemini Analytical Synthesis
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm whitespace-pre-wrap leading-relaxed">
                  {result.aiSummary}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
