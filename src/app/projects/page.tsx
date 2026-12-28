"use client";

import React, { useState } from "react";
import { Plus, Printer, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { generateId } from "@/lib/utils";
import type { ProjectItem } from "@/lib/types";

export default function ProjectsPage() {
  const { projects, upsertItem, deleteItem, profile } = useApp();
  const [title, setTitle] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [type, setType] = useState<"group" | "individual">("group");
  const [memberInput, setMemberInput] = useState("");
  const [taskInput, setTaskInput] = useState("");

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: ProjectItem = {
      id: generateId(),
      title: title.trim(),
      description: "",
      semesterNumber: profile?.currentSemester || 1,
      subjectName: subjectName.trim() || "Capstone",
      type,
      deadline: deadline || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      status: "active",
      members: [
        {
          id: generateId(),
          name: profile?.fullName || "Project Lead",
          role: "Lead",
          peerRating: undefined,
          disputeStatus: "none",
        },
      ],
      tasks: [],
    };
    await upsertItem("projects", item);
    setTitle("");
    setSubjectName("");
    toast.success(`Created project "${item.title}".`);
  };

  const addMember = async (proj: ProjectItem) => {
    if (!memberInput.trim()) return;
    await upsertItem("projects", {
      ...proj,
      members: [
        ...proj.members,
        { id: generateId(), name: memberInput.trim(), role: "Member", disputeStatus: "none" },
      ],
    });
    setMemberInput("");
  };

  const addTask = async (proj: ProjectItem) => {
    if (!taskInput.trim()) return;
    await upsertItem("projects", {
      ...proj,
      tasks: [
        ...proj.tasks,
        {
          id: generateId(),
          title: taskInput.trim(),
          assigneeId: proj.members[0]?.id || "",
          dueDate: proj.deadline,
          status: "todo",
        },
      ],
    });
    setTaskInput("");
  };

  const setRating = async (proj: ProjectItem, memberId: string, rating: number) => {
    await upsertItem("projects", {
      ...proj,
      members: proj.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              peerRating: rating,
              ratingExplanation: `Rated ${rating}/10 based on task completion & submitted evidence.`,
            }
          : m
      ),
    });
  };

  const raiseDispute = async (proj: ProjectItem, memberId: string) => {
    await upsertItem("projects", {
      ...proj,
      members: proj.members.map((m) =>
        m.id === memberId ? { ...m, disputeStatus: "open", disputeNote: "Evaluation formally contested for review." } : m
      ),
    });
    toast.info("Dispute flagged transparently on the contribution report.");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Fair Contribution Scoring &amp; Evidence
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Projects &amp; Teams
            </h1>
          </div>
          <Button variant="outline" onClick={() => window.print()} disabled={projects.length === 0}>
            <Printer className="h-4 w-4" /> Print Contribution Report
          </Button>
        </div>

        <Card className="no-print">
          <CardHeader>
            <CardTitle>Create Project</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createProject} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4 space-y-1.5">
                <Label>Project Title</Label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Smart Library IoT System" />
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <Label>Subject</Label>
                <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="Mini Project" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Type</Label>
                <select value={type} onChange={(e) => setType(e.target.value as "group" | "individual")} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm">
                  <option value="group">Group</option>
                  <option value="individual">Individual</option>
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Deadline</Label>
                <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
              <div className="sm:col-span-1">
                <Button type="submit" variant="ivory" className="w-full h-11"><Plus className="h-4 w-4" /></Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-5">
          {projects.length > 0 ? (
            projects.map((proj) => (
              <Card key={proj.id} className="print-surface">
                <CardHeader className="flex flex-row items-start justify-between">
                  <div>
                    <div className="flex gap-2 mb-1.5">
                      <Badge variant="champagne" className="capitalize">{proj.type}</Badge>
                      <Badge variant="outline">Due {proj.deadline}</Badge>
                    </div>
                    <CardTitle className="text-2xl">{proj.title}</CardTitle>
                    <CardDescription>{proj.subjectName} • Semester {proj.semesterNumber}</CardDescription>
                  </div>
                  <button type="button" onClick={() => deleteItem("projects", proj.id)} className="no-print p-1.5 text-muted-foreground hover:text-rose-300">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </CardHeader>
                <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Members & Peer Evaluations */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-champagne flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" /> Team &amp; Peer Ratings (/10)
                    </h4>
                    <div className="space-y-2">
                      {proj.members.map((m) => (
                        <div key={m.id} className="rounded-xl border border-border bg-background/40 p-3 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-semibold text-foreground">{m.name}</span>{" "}
                              <span className="text-muted-foreground">({m.role})</span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step={0.5}
                              value={m.peerRating ?? ""}
                              placeholder="/10"
                              onChange={(e) => setRating(proj, m.id, Math.min(10, Math.max(0, Number(e.target.value))))}
                              className="h-7 w-16 rounded-md border border-input bg-card px-2 text-center text-xs"
                            />
                          </div>
                          {m.ratingExplanation && <p className="text-muted-foreground">{m.ratingExplanation}</p>}
                          <div className="flex items-center justify-between">
                            {m.disputeStatus === "open" ? (
                              <Badge variant="danger">Dispute Open</Badge>
                            ) : (
                              <button
                                type="button"
                                onClick={() => raiseDispute(proj, m.id)}
                                className="no-print text-[11px] text-champagne hover:underline"
                              >
                                Dispute rating
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 no-print">
                      <Input value={memberInput} onChange={(e) => setMemberInput(e.target.value)} placeholder="Add member name..." className="h-9 text-xs" />
                      <Button size="sm" variant="outline" onClick={() => addMember(proj)}>Add</Button>
                    </div>
                  </div>

                  {/* Tasks */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-champagne">Tasks &amp; Deliverables</h4>
                    <div className="space-y-2">
                      {proj.tasks.map((t) => (
                        <div key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2 text-xs">
                          <span>{t.title}</span>
                          <select
                            value={t.status}
                            onChange={(e) =>
                              upsertItem("projects", {
                                ...proj,
                                tasks: proj.tasks.map((item) =>
                                  item.id === t.id ? { ...item, status: e.target.value as typeof t.status } : item
                                ),
                              })
                            }
                            className="h-7 rounded-md border border-input bg-card px-2 text-[11px]"
                          >
                            <option value="todo">To Do</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 no-print">
                      <Input value={taskInput} onChange={(e) => setTaskInput(e.target.value)} placeholder="Add task..." className="h-9 text-xs" />
                      <Button size="sm" variant="outline" onClick={() => addTask(proj)}>Add</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No projects yet. Create an individual or group project to assign tasks and track transparent contribution scores.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
