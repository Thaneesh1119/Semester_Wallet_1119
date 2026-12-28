"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUp, CheckCircle2, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RESOURCE_CATEGORIES, type ResourceCategory } from "@/lib/constants";
import { formatDate, generateId } from "@/lib/utils";
import type { ResourceRequestItem } from "@/lib/types";

export default function RequestsPage() {
  const { requests, upsertItem, profile, pushNotification } = useApp();
  const [title, setTitle] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [semesterNumber, setSemesterNumber] = useState(profile?.currentSemester || 1);
  const [category, setCategory] = useState<ResourceCategory>("previous_paper");
  const [description, setDescription] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectName.trim()) return;
    const item: ResourceRequestItem = {
      id: generateId(),
      title: title.trim(),
      subjectName: subjectName.trim(),
      semesterNumber: Number(semesterNumber),
      branchName: profile?.branchName || "General",
      regulationCode: profile?.regulationCode || "R22",
      category,
      description: description.trim(),
      requesterName: profile?.fullName || "Student",
      upvotesCount: 1,
      upvotedByMe: true,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    await upsertItem("requests", item);
    setTitle("");
    setSubjectName("");
    setDescription("");
    toast.success("Resource request posted.");
  };

  const toggleUpvote = async (req: ResourceRequestItem) => {
    const nextUp = !req.upvotedByMe;
    await upsertItem("requests", {
      ...req,
      upvotedByMe: nextUp,
      upvotesCount: Math.max(0, req.upvotesCount + (nextUp ? 1 : -1)),
    });
  };

  const markFulfilled = async (req: ResourceRequestItem) => {
    await upsertItem("requests", { ...req, status: "fulfilled" });
    await pushNotification(
      "Request Fulfilled",
      `"${req.title}" has been marked fulfilled in Semester ${req.semesterNumber}.`,
      "request",
      "/library"
    );
    toast.success("Request marked fulfilled and requester notified.");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Peer-to-Peer Study Support
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Resource Requests
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Request Unavailable Material</CardTitle>
            <CardDescription>
              Ask classmates or seniors for missing notes, lab manuals, solved question papers, or viva sheets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="req-title">Needed Material Title</Label>
                <Input
                  id="req-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Engineering Chemistry Unit 3 Handwritten Notes"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-sub">Subject</Label>
                <Input
                  id="req-sub"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Engineering Chemistry"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-sem">Semester</Label>
                <Input
                  id="req-sem"
                  type="number"
                  min={1}
                  max={12}
                  value={semesterNumber}
                  onChange={(e) => setSemesterNumber(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-cat">Category</Label>
                <select
                  id="req-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                  className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {RESOURCE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="req-desc">Details (Optional)</Label>
                <Textarea
                  id="req-desc"
                  className="min-h-[44px] py-2"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Specify regulation, professor, or exam year..."
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" variant="ivory" className="w-full h-11">
                  <Plus className="h-4 w-4" /> Post Request
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {requests.length > 0 ? (
            requests.map((req) => (
              <Card key={req.id}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="champagne">Sem {req.semesterNumber}</Badge>
                      <Badge variant={req.status === "fulfilled" ? "success" : "warning"}>
                        {req.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg">{req.title}</CardTitle>
                    <CardDescription>
                      {req.subjectName} • Requested by {req.requesterName} • {formatDate(req.createdAt)}
                    </CardDescription>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleUpvote(req)}
                    className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      req.upvotedByMe
                        ? "border-champagne bg-primary text-ivory-200"
                        : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" />
                    <span>{req.upvotesCount}</span>
                  </button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {req.description && (
                    <p className="text-xs text-muted-foreground">{req.description}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Link href="/upload">
                      <Button size="sm" variant="outline">
                        <Upload className="h-3.5 w-3.5" /> Upload Material
                      </Button>
                    </Link>
                    {req.status === "open" && (
                      <Button size="sm" variant="ivory" onClick={() => markFulfilled(req)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Fulfilled
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card className="md:col-span-2 border-dashed">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No open requests yet. Use the form above whenever a resource is missing.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
