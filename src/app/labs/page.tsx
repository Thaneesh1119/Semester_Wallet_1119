"use client";

import React, { useState } from "react";
import { Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LAB_STATUSES, type LabStatus } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import type { LabExperimentItem } from "@/lib/types";

export default function LabsPage() {
  const { labs, upsertItem, deleteItem, profile } = useApp();
  const [editing, setEditing] = useState<LabExperimentItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const openBlank = () => {
    setEditing({
      id: generateId(),
      semesterNumber: profile?.currentSemester || 1,
      labName: "",
      experimentNumber: labs.length + 1,
      title: "",
      aim: "",
      apparatus: "",
      theory: "",
      observationTable: [{ colA: "", colB: "", colC: "" }],
      calculations: "",
      procedure: "",
      codeLanguage: "c",
      codeSnippet: "",
      sampleOutput: "",
      result: "",
      vivaQuestions: [{ question: "", answer: "" }],
      status: "not_started",
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDiagramUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !editing) return;
    const reader = new FileReader();
    reader.onload = () => {
      setEditing({ ...editing, circuitDiagramDataUrl: String(reader.result) });
    };
    reader.readAsDataURL(f);
  };

  const saveExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const item = { ...editing, updatedAt: new Date().toISOString() };
    await upsertItem("labs", item);
    setSelectedId(item.id);
    setEditing(null);
    toast.success(`Saved Experiment #${item.experimentNumber}.`);
  };

  const selected = labs.find((l) => l.id === selectedId) || labs[0] || null;
  const signedCount = labs.filter((l) => l.status === "signed").length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Structured Printable Lab Records
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Digital Lab Wallet
            </h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.print()} disabled={!selected}>
              <Printer className="h-4 w-4" /> Print A4 Record
            </Button>
            <Button variant="ivory" onClick={openBlank}>
              <Plus className="h-4 w-4" /> New Experiment
            </Button>
          </div>
        </div>

        {/* Status Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Experiments</CardDescription>
              <CardTitle className="font-display text-3xl">{labs.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Signed Records</CardDescription>
              <CardTitle className="font-display text-3xl text-emerald-300">{signedCount}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Submitted</CardDescription>
              <CardTitle className="font-display text-3xl text-sky-300">
                {labs.filter((l) => l.status === "submitted").length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending Correction</CardDescription>
              <CardTitle className="font-display text-3xl text-rose-300">
                {labs.filter((l) => l.status === "pending_correction").length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {editing ? (
          <Card className="no-print">
            <CardHeader>
              <CardTitle>Experiment Record Editor</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveExperiment} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label>Exp. No</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editing.experimentNumber}
                      onChange={(e) => setEditing({ ...editing, experimentNumber: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Lab Subject Name</Label>
                    <Input
                      required
                      value={editing.labName}
                      onChange={(e) => setEditing({ ...editing, labName: e.target.value })}
                      placeholder="Electronics / Data Structures Lab"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Status</Label>
                    <select
                      value={editing.status}
                      onChange={(e) => setEditing({ ...editing, status: e.target.value as LabStatus })}
                      className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                    >
                      {LAB_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Experiment Title</Label>
                  <Input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5"><Label>Aim</Label><Textarea value={editing.aim} onChange={(e) => setEditing({ ...editing, aim: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Apparatus / Requirements</Label><Textarea value={editing.apparatus} onChange={(e) => setEditing({ ...editing, apparatus: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Theory</Label><Textarea value={editing.theory} onChange={(e) => setEditing({ ...editing, theory: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Procedure</Label><Textarea value={editing.procedure} onChange={(e) => setEditing({ ...editing, procedure: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Calculations</Label><Textarea value={editing.calculations} onChange={(e) => setEditing({ ...editing, calculations: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Result</Label><Textarea value={editing.result} onChange={(e) => setEditing({ ...editing, result: e.target.value })} /></div>
                </div>

                <div className="space-y-2">
                  <Label>Circuit Diagram / Screenshot (Optional)</Label>
                  <Input type="file" accept="image/*" onChange={handleDiagramUpload} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Programming Code (stored read-only — never executed)</Label>
                    <Textarea
                      className="font-mono text-xs min-h-[140px]"
                      value={editing.codeSnippet}
                      onChange={(e) => setEditing({ ...editing, codeSnippet: e.target.value })}
                      placeholder="Paste C, C++, Python, or Java source code..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Sample Output</Label>
                    <Textarea
                      className="font-mono text-xs min-h-[140px]"
                      value={editing.sampleOutput}
                      onChange={(e) => setEditing({ ...editing, sampleOutput: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button type="submit" variant="ivory">Save Experiment</Button>
                  <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-2 no-print">
              {labs.length > 0 ? (
                labs.map((lab) => {
                  const st = LAB_STATUSES.find((s) => s.value === lab.status);
                  return (
                    <button
                      key={lab.id}
                      type="button"
                      onClick={() => setSelectedId(lab.id)}
                      className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                        selected?.id === lab.id
                          ? "border-champagne bg-primary/40"
                          : "border-border bg-card/70 hover:bg-secondary/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wider text-champagne">
                          Exp {lab.experimentNumber} • {lab.labName}
                        </span>
                        <Badge className={st?.color}>{st?.label}</Badge>
                      </div>
                      <p className="mt-1 font-serif text-base">{lab.title}</p>
                    </button>
                  );
                })
              ) : (
                <Card className="border-dashed">
                  <CardContent className="p-8 text-center text-sm text-muted-foreground">
                    No laboratory experiments added yet. Click &ldquo;New Experiment&rdquo; to start your record.
                  </CardContent>
                </Card>
              )}
            </div>

            {selected && (
              <Card className="lg:col-span-8 print-surface">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-champagne">
                      {selected.labName} • Experiment {selected.experimentNumber}
                    </p>
                    <CardTitle className="mt-1 text-2xl">{selected.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        upsertItem("labs", { ...selected, status: e.target.value as LabStatus })
                      }
                      className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
                    >
                      {LAB_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                    <Button size="sm" variant="outline" onClick={() => setEditing(selected)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteItem("labs", selected.id)}>
                      <Trash2 className="h-4 w-4 text-rose-300" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 text-sm leading-relaxed">
                  {selected.aim && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Aim</h4><p>{selected.aim}</p></div>}
                  {selected.apparatus && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Apparatus</h4><p>{selected.apparatus}</p></div>}
                  {selected.theory && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Theory</h4><p className="whitespace-pre-wrap">{selected.theory}</p></div>}
                  {selected.circuitDiagramDataUrl && (
                    <div>
                      <h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-2">Circuit Diagram</h4>
                      <img src={selected.circuitDiagramDataUrl} alt="Circuit diagram" className="max-h-72 rounded-xl border border-border bg-white p-2" />
                    </div>
                  )}
                  {selected.procedure && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Procedure</h4><p className="whitespace-pre-wrap">{selected.procedure}</p></div>}
                  {selected.codeSnippet && (
                    <div>
                      <h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Source Code (Read-Only)</h4>
                      <pre className="code-viewer rounded-xl border border-border bg-burgundy-950 p-4 text-ivory-200 overflow-x-auto">
                        {selected.codeSnippet}
                      </pre>
                    </div>
                  )}
                  {selected.sampleOutput && (
                    <div>
                      <h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Sample Output</h4>
                      <pre className="code-viewer rounded-xl border border-border bg-background/60 p-3 overflow-x-auto">
                        {selected.sampleOutput}
                      </pre>
                    </div>
                  )}
                  {selected.calculations && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Calculations</h4><p className="whitespace-pre-wrap">{selected.calculations}</p></div>}
                  {selected.result && <div><h4 className="font-semibold text-champagne uppercase text-xs tracking-wider mb-1">Result</h4><p>{selected.result}</p></div>}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
