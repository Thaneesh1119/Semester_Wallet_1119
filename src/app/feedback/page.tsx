"use client";

import React, { useState } from "react";
import { AlertCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SYSTEM_LIMITATIONS } from "@/lib/constants";

export default function FeedbackPage() {
  const [category, setCategory] = useState("feature");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, title, description, pagePath: "/feedback" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Please complete all fields.");
        return;
      }
      toast.success(data.message || "Feedback received. Thank you!");
      setTitle("");
      setDescription("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Transparent Engineering &amp; Student Support
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Feedback &amp; Limitations
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Submit Feedback</CardTitle>
            <CardDescription>Report bugs, suggest features, flag incorrect academic notes, or request materials.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm">
                    <option value="bug">Bug Report</option>
                    <option value="feature">Feature Suggestion</option>
                    <option value="material_request">Academic Material Request</option>
                    <option value="incorrect_info">Incorrect Information</option>
                    <option value="broken_doc">Broken Document</option>
                    <option value="usability">Usability Feedback</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label>Title</Label>
                  <Input required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short summary of your feedback" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Share steps to reproduce, links, or suggestions..." />
              </div>
              <Button type="submit" variant="ivory" disabled={submitting}>
                <Send className="h-4 w-4" /> {submitting ? "Submitting..." : "Submit Feedback"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-champagne" /> Honest Application Limitations
            </CardTitle>
            <CardDescription>Clear disclosures on dependencies, AI accuracy, and offline capabilities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SYSTEM_LIMITATIONS.map((lim) => (
              <div key={lim.title} className="rounded-xl border border-border bg-background/40 p-4 space-y-1">
                <h3 className="font-serif text-base text-ivory-200">{lim.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{lim.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
