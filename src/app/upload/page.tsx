"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileUp, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  RESOURCE_CATEGORIES,
  SUPPORTED_UPLOAD_ACCEPT,
  type ResourceCategory,
} from "@/lib/constants";
import { sha256Hex } from "@/lib/calculations";
import { validateUploadFile } from "@/lib/security";
import { saveFileBlob } from "@/lib/offline/db";
import { formatBytes, generateId } from "@/lib/utils";
import type { LibraryResource } from "@/lib/types";

export default function UploadPage() {
  const router = useRouter();
  const { profile, resources, upsertItem, pushNotification } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [sha256, setSha256] = useState("");
  const [duplicate, setDuplicate] = useState<LibraryResource | null>(null);
  const [textPreview, setTextPreview] = useState("");
  const [suggestionNote, setSuggestionNote] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "digital_notes" as ResourceCategory,
    semesterNumber: profile?.currentSemester || 1,
    subjectName: "",
    unitNumber: "",
    regulationCode: profile?.regulationCode || "R22",
    branchName: profile?.branchName || "",
    academicYear: `${new Date().getFullYear()}–${String((new Date().getFullYear() + 1) % 100).padStart(2, "0")}`,
    batchYear: String(profile?.admissionYear || new Date().getFullYear()),
    isInheritance: false,
    confirmPublish: false,
  });

  const processSelectedFile = async (selected: File) => {
    const check = validateUploadFile(selected);
    if (!check.valid) {
      toast.error(check.error);
      return;
    }
    setFile(selected);
    setProgress(25);

    const buffer = await selected.arrayBuffer();
    const hash = await sha256Hex(buffer);
    setSha256(hash);
    const existingDup = hash ? resources.find((r) => r.sha256Hash === hash) || null : null;
    setDuplicate(existingDup);

    let snippet = "";
    if (
      selected.type.startsWith("text/") ||
      /\.(txt|c|cpp|py|java)$/i.test(selected.name)
    ) {
      snippet = await selected.text();
      setTextPreview(snippet.slice(0, 15000));
    } else {
      setTextPreview("");
    }
    setProgress(55);

    setForm((prev) => ({
      ...prev,
      title: prev.title || selected.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "),
    }));

    // Call real AI-assisted categorization route
    try {
      const resp = await fetch("/api/resources/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: selected.name, snippet: snippet.slice(0, 2000) }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setForm((prev) => ({
          ...prev,
          category: (data.suggestedCategory as ResourceCategory) || prev.category,
          semesterNumber: data.suggestedSemester || prev.semesterNumber,
          unitNumber: data.suggestedUnit ? String(data.suggestedUnit) : prev.unitNumber,
        }));
        setSuggestionNote(
          `Auto-suggested "${data.suggestedCategory.replace(/_/g, " ")}" — ${data.reason} Please confirm before publishing.`
        );
      }
    } catch {
      // Ignore network failure gracefully
    }
    setProgress(100);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please attach a file to upload.");
      return;
    }
    if (!form.confirmPublish) {
      toast.error("Please confirm the resource details and copyright permission before publishing.");
      return;
    }

    const blobId = `blob-${generateId()}`;
    await saveFileBlob(blobId, file, file.name, file.type || "application/octet-stream");

    const now = new Date().toISOString();
    const record: LibraryResource = {
      id: generateId(),
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      universityName: profile?.universityName || "",
      collegeName: profile?.collegeName || "",
      regulationCode: form.regulationCode.trim(),
      branchName: form.branchName.trim(),
      semesterNumber: Number(form.semesterNumber),
      subjectName: form.subjectName.trim() || "General",
      unitNumber: form.unitNumber ? Number(form.unitNumber) : undefined,
      academicYear: form.academicYear.trim(),
      batchYear: Number(form.batchYear) || undefined,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSizeBytes: file.size,
      sha256Hash: sha256,
      fileBlobId: blobId,
      textContent: textPreview || undefined,
      contributorName: profile?.fullName || "Student Contributor",
      isInheritance: form.isInheritance,
      isOutdated: false,
      isVerified: false,
      isWithdrawn: false,
      ratingAvg: 0,
      ratingCount: 0,
      helpfulCount: 0,
      unhelpfulCount: 0,
      downloadsCount: 0,
      viewsCount: 0,
      bookmarked: false,
      versions: [{ version: 1, note: "Initial upload", createdAt: now, fileName: file.name }],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };

    await upsertItem("resources", record);
    await pushNotification(
      "Resource Published",
      `"${record.title}" is now stored in Semester ${record.semesterNumber} (${record.isInheritance ? "Academic Inheritance Archive" : "Library"}).`,
      record.isInheritance ? "inheritance" : "system",
      "/library"
    );
    toast.success("Resource published and cached offline!");
    router.push("/library");
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Community Uploads &amp; Academic Inheritance
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Upload Material
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Attach Document</CardTitle>
            <CardDescription>
              Supports PDF, DOCX, PPTX, XLSX, JPG, PNG, TXT, C, C++, Python, and Java (max 25 MB).
              Source code files are stored read-only and are never executed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) processSelectedFile(dropped);
              }}
              onClick={() => fileRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
                dragging
                  ? "border-champagne bg-primary/25"
                  : "border-border bg-background/35 hover:border-ivory-200/35"
              }`}
            >
              <FileUp className="mx-auto h-9 w-9 text-champagne mb-3" />
              {file ? (
                <div className="space-y-1">
                  <p className="font-medium text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(file.size)} • Ready to publish
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-medium text-foreground">
                    Drag &amp; drop your file here, or click to browse
                  </p>
                  <p className="text-xs text-muted-foreground">
                    SHA-256 duplicate detection runs automatically inside your browser.
                  </p>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={SUPPORTED_UPLOAD_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) processSelectedFile(f);
                }}
              />
            </div>

            {progress > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Processing &amp; fingerprinting file</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-champagne transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {duplicate && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100 flex gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong>Duplicate detected:</strong> An identical file already exists as{" "}
                  <em>&ldquo;{duplicate.title}&rdquo;</em> (Semester {duplicate.semesterNumber}).
                </span>
              </div>
            )}

            {suggestionNote && (
              <div className="rounded-xl border border-champagne/30 bg-primary/25 p-3 text-xs text-ivory-200 flex gap-2">
                <Sparkles className="h-4 w-4 text-champagne shrink-0 mt-0.5" />
                <span>{suggestionNote}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resource Details &amp; Confirmation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="up-title">Title</Label>
                  <Input
                    id="up-title"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Singly Linked List Complete C Program"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-cat">Category</Label>
                  <select
                    id="up-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ResourceCategory })}
                    className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                  >
                    {RESOURCE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-sem">Semester</Label>
                  <Input
                    id="up-sem"
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={form.semesterNumber}
                    onChange={(e) => setForm({ ...form, semesterNumber: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-sub">Subject</Label>
                  <Input
                    id="up-sub"
                    required
                    value={form.subjectName}
                    onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                    placeholder="Data Structures"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-unit">Unit (optional)</Label>
                  <Input
                    id="up-unit"
                    type="number"
                    min={1}
                    max={10}
                    value={form.unitNumber}
                    onChange={(e) => setForm({ ...form, unitNumber: e.target.value })}
                    placeholder="3"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-reg">Academic Regulation</Label>
                  <Input
                    id="up-reg"
                    value={form.regulationCode}
                    onChange={(e) => setForm({ ...form, regulationCode: e.target.value })}
                    placeholder="R22"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="up-batch">Batch Year</Label>
                  <Input
                    id="up-batch"
                    value={form.batchYear}
                    onChange={(e) => setForm({ ...form, batchYear: e.target.value })}
                    placeholder="2026"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="up-desc">Description / Context</Label>
                  <Textarea
                    id="up-desc"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Explain what topics are covered, syllabus compatibility, or exam tips..."
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/40 p-4 space-y-3 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isInheritance}
                    onChange={(e) => setForm({ ...form, isInheritance: e.target.checked })}
                    className="mt-0.5 accent-[#790B13]"
                  />
                  <span>
                    <strong className="text-foreground">Add to Academic Inheritance Archive</strong>
                    <span className="block text-muted-foreground">
                      Preserve this resource for junior batches with contributor attribution.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-border/60">
                  <input
                    type="checkbox"
                    checked={form.confirmPublish}
                    onChange={(e) => setForm({ ...form, confirmPublish: e.target.checked })}
                    className="mt-0.5 accent-[#A61020]"
                  />
                  <span>
                    <strong className="text-foreground">Confirm Before Publishing</strong>
                    <span className="block text-muted-foreground">
                      I verify the metadata is accurate and I have permission to share this material
                      without infringing copyright.
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Badge variant="outline">Stored in IndexedDB (syncs with Supabase when connected)</Badge>
                <Button type="submit" variant="ivory" size="lg">
                  <CheckCircle2 className="h-4 w-4" /> Publish Resource
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
