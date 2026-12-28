"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Download,
  Eye,
  Flag,
  Maximize2,
  MessageSquare,
  ShieldCheck,
  Star,
  ThumbsDown,
  ThumbsUp,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RESOURCE_CATEGORIES } from "@/lib/constants";
import { getFileBlob } from "@/lib/offline/db";
import { downloadBlob, formatBytes, formatDate, generateId } from "@/lib/utils";
import type { LibraryResource } from "@/lib/types";

export default function LibraryPage() {
  const { resources, upsertItem, profile } = useApp();
  const { triggerWebPulse } = useWebTransition();

  const [tab, setTab] = useState<"all" | "inheritance" | "saved">("all");
  const [query, setQuery] = useState("");
  const [semFilter, setSemFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [regFilter, setRegFilter] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "rating" | "downloads">("recent");
  const [previewItem, setPreviewItem] = useState<LibraryResource | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources
      .filter((r) => !r.isWithdrawn)
      .filter((r) => (tab === "inheritance" ? r.isInheritance : tab === "saved" ? r.bookmarked : true))
      .filter((r) => (semFilter === "all" ? true : String(r.semesterNumber) === semFilter))
      .filter((r) => (catFilter === "all" ? true : r.category === catFilter))
      .filter((r) =>
        regFilter.trim() ? r.regulationCode.toLowerCase().includes(regFilter.trim().toLowerCase()) : true
      )
      .filter((r) =>
        q
          ? `${r.title} ${r.subjectName} ${r.description} ${r.contributorName} ${r.textContent || ""}`
              .toLowerCase()
              .includes(q)
          : true
      )
      .sort((a, b) => {
        if (sortBy === "rating") return b.ratingAvg - a.ratingAvg;
        if (sortBy === "downloads") return b.downloadsCount - a.downloadsCount;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [resources, tab, semFilter, catFilter, regFilter, query, sortBy]);

  const openPreview = async (item: LibraryResource) => {
    setPreviewItem(item);
    setPreviewUrl(null);
    setPreviewText(null);

    if (item.fileBlobId) {
      const record = await getFileBlob(item.fileBlobId);
      if (record) {
        if (record.type.startsWith("text/") || /\.(c|cpp|py|java|txt)$/i.test(record.name)) {
          setPreviewText(await record.blob.text());
        } else {
          setPreviewUrl(URL.createObjectURL(record.blob));
        }
      }
    } else if (item.fileUrl) {
      setPreviewUrl(item.fileUrl);
    } else if (item.textContent) {
      setPreviewText(item.textContent);
    }

    await upsertItem("resources", { ...item, viewsCount: item.viewsCount + 1 });
  };

  const handleDownload = async (item: LibraryResource) => {
    triggerWebPulse(`Downloading ${item.fileName}`, "download");
    if (item.fileBlobId) {
      const record = await getFileBlob(item.fileBlobId);
      if (record) {
        downloadBlob(record.blob, item.fileName);
        await upsertItem("resources", { ...item, downloadsCount: item.downloadsCount + 1 });
        toast.success(`Downloaded ${item.fileName}`);
        return;
      }
    }
    if (item.fileUrl) {
      window.open(item.fileUrl, "_blank", "noopener,noreferrer");
      await upsertItem("resources", { ...item, downloadsCount: item.downloadsCount + 1 });
      return;
    }
    toast.error("File binary not found locally. Re-upload or connect Supabase Storage.");
  };

  const toggleBookmark = async (item: LibraryResource) => {
    await upsertItem("resources", { ...item, bookmarked: !item.bookmarked });
    toast.success(item.bookmarked ? "Removed from saved documents." : "Saved for quick offline reading.");
  };

  const voteHelpful = async (item: LibraryResource, helpful: boolean) => {
    await upsertItem("resources", {
      ...item,
      helpfulCount: helpful ? item.helpfulCount + 1 : item.helpfulCount,
      unhelpfulCount: !helpful ? item.unhelpfulCount + 1 : item.unhelpfulCount,
    });
    toast.success("Thanks for rating resource usefulness.");
  };

  const rateResource = async (item: LibraryResource, stars: number) => {
    const newCount = item.ratingCount + 1;
    const newAvg = Number(((item.ratingAvg * item.ratingCount + stars) / newCount).toFixed(2));
    await upsertItem("resources", { ...item, ratingAvg: newAvg, ratingCount: newCount });
    if (previewItem?.id === item.id) {
      setPreviewItem({ ...item, ratingAvg: newAvg, ratingCount: newCount });
    }
    toast.success(`Rated ${stars}/5 stars.`);
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewItem || !commentText.trim()) return;
    const updated: LibraryResource = {
      ...previewItem,
      comments: [
        ...previewItem.comments,
        {
          id: generateId(),
          author: profile?.fullName || "Student",
          body: commentText.trim(),
          createdAt: new Date().toISOString(),
        },
      ],
    };
    await upsertItem("resources", updated);
    setPreviewItem(updated);
    setCommentText("");
  };

  const toggleOutdated = async (item: LibraryResource) => {
    await upsertItem("resources", { ...item, isOutdated: !item.isOutdated });
    toast.success(item.isOutdated ? "Cleared outdated syllabus flag." : "Marked as outdated syllabus content.");
  };

  const reportIssue = (item: LibraryResource) => {
    toast.info(`Report queued for "${item.title}". Moderators review incorrect or copyright claims in the Admin Console.`);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Organised Knowledge &amp; Batch Archives
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Academic Library
            </h1>
          </div>
          <Link href="/upload">
            <Button variant="ivory">
              <Upload className="h-4 w-4" /> Upload Material
            </Button>
          </Link>
        </div>

        {/* Flagship Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `All Library (${resources.filter((r) => !r.isWithdrawn).length})` },
            {
              id: "inheritance",
              label: `Academic Inheritance (${resources.filter((r) => r.isInheritance && !r.isWithdrawn).length})`,
            },
            {
              id: "saved",
              label: `Saved Documents (${resources.filter((r) => r.bookmarked && !r.isWithdrawn).length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-xl px-4 py-2 text-xs font-medium tracking-wide transition-all border ${
                tab === t.id
                  ? "bg-primary text-ivory-200 border-ivory-200/25 shadow-card"
                  : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "inheritance" && (
          <div className="wallet-card leather-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-champagne">
                <ShieldCheck className="h-4 w-4" /> Flagship Academic Inheritance Archives
              </div>
              <p className="text-sm text-ivory-200/80 max-w-2xl">
                Resources voluntarily preserved by senior batches. Check regulation compatibility
                badges and outdated syllabus indicators before exam prep.
              </p>
            </div>
            <Link href="/upload?inheritance=1">
              <Button variant="ivory" size="sm">Pass Down Knowledge</Button>
            </Link>
          </div>
        )}

        {/* Filter Bar */}
        <Card>
          <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, subject, unit, text..."
            />
            <select
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
              className="h-11 rounded-xl border border-input bg-card px-3 text-sm"
            >
              <option value="all">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={String(n)}>
                  Semester {n}
                </option>
              ))}
            </select>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-11 rounded-xl border border-input bg-card px-3 text-sm"
            >
              <option value="all">All Categories</option>
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <Input
              value={regFilter}
              onChange={(e) => setRegFilter(e.target.value)}
              placeholder="Regulation (e.g., R22)"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-11 rounded-xl border border-input bg-card px-3 text-sm"
            >
              <option value="recent">Sort: Most Recent</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="downloads">Sort: Most Downloaded</option>
            </select>
          </CardContent>
        </Card>

        {/* Results */}
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((item) => {
              const catLabel =
                RESOURCE_CATEGORIES.find((c) => c.value === item.category)?.label || item.category;
              const compat =
                profile?.regulationCode &&
                item.regulationCode &&
                profile.regulationCode.toLowerCase() === item.regulationCode.toLowerCase();

              return (
                <Card key={item.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      <Badge variant="champagne">Sem {item.semesterNumber}</Badge>
                      <Badge variant="outline">{catLabel}</Badge>
                      {item.isInheritance && <Badge variant="success">Inheritance</Badge>}
                      {item.isVerified && <Badge variant="ivory">Verified</Badge>}
                      {item.isOutdated && (
                        <Badge variant="danger">
                          <AlertTriangle className="h-3 w-3" /> Outdated Syllabus
                        </Badge>
                      )}
                      {compat && <Badge variant="success">Matches {profile?.regulationCode}</Badge>}
                    </div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                    <CardDescription>
                      {item.subjectName}
                      {item.unitNumber ? ` • Unit ${item.unitNumber}` : ""} •{" "}
                      {item.regulationCode || "General"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {item.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground border-t border-border pt-3">
                      <span>
                        By <strong className="text-foreground">{item.contributorName}</strong>{" "}
                        {item.batchYear ? `(Batch ${item.batchYear})` : ""}
                      </span>
                      <span>{formatBytes(item.fileSizeBytes)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 text-champagne" />
                        {item.ratingCount > 0 ? `${item.ratingAvg} (${item.ratingCount})` : "Unrated"}
                      </span>
                      <span>{item.downloadsCount} downloads • {item.viewsCount} views</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="ivory" onClick={() => openPreview(item)} className="flex-1">
                        <Eye className="h-3.5 w-3.5" /> Read
                      </Button>
                      <Button size="sm" variant="default" onClick={() => handleDownload(item)}>
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant={item.bookmarked ? "champagne" : "outline"}
                        onClick={() => toggleBookmark(item)}
                        aria-label="Bookmark resource"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => voteHelpful(item, true)}
                        aria-label="Mark helpful"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> {item.helpfulCount}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toggleOutdated(item)}
                        title="Toggle outdated syllabus flag"
                        aria-label="Flag outdated syllabus"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => reportIssue(item)}
                        aria-label="Report resource"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="p-12 text-center space-y-3">
              <p className="font-serif text-xl text-foreground">No matching resources yet</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Upload your notes, PDFs, previous papers, lab records, or source code files to
                start building your permanent academic library.
              </p>
              <Link href="/upload">
                <Button variant="ivory" className="mt-2">
                  <Upload className="h-4 w-4" /> Upload First Resource
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Document Reader & Discussion Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
          <div
            className={`bg-card border border-ivory-200/25 rounded-2xl shadow-leather flex flex-col overflow-hidden ${
              fullscreen ? "w-full h-full" : "w-full max-w-5xl max-h-[90vh]"
            }`}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
              <div className="min-w-0">
                <h2 className="font-serif text-lg truncate">{previewItem.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {previewItem.fileName} • {formatDate(previewItem.createdAt)} • v{previewItem.versions.length || 1}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={() => setFullscreen((f) => !f)}>
                  <Maximize2 className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ivory" onClick={() => handleDownload(previewItem)}>
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-2 rounded-lg hover:bg-secondary"
                  aria-label="Close reader"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 p-4 bg-background/50 min-h-[360px]">
                {previewText !== null ? (
                  <pre className="code-viewer whitespace-pre-wrap rounded-xl border border-border bg-burgundy-950/75 p-4 text-ivory-200 overflow-x-auto max-h-[65vh]">
                    {previewText}
                  </pre>
                ) : previewUrl && previewItem.fileType.includes("pdf") ? (
                  <iframe
                    src={previewUrl}
                    title={previewItem.title}
                    className="w-full h-[65vh] rounded-xl border border-border bg-white"
                  />
                ) : previewUrl && previewItem.fileType.startsWith("image/") ? (
                  <img
                    src={previewUrl}
                    alt={previewItem.title}
                    className="max-h-[65vh] mx-auto rounded-xl object-contain"
                  />
                ) : (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center p-8 text-sm text-muted-foreground">
                    <p>Preview unavailable inline for this binary format ({previewItem.fileName}).</p>
                    <Button variant="ivory" size="sm" className="mt-4" onClick={() => handleDownload(previewItem)}>
                      Download to Open
                    </Button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-border p-4 space-y-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-champagne mb-2">
                    Rate Resource
                  </h3>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => rateResource(previewItem, s)}
                        className="p-1 text-champagne hover:scale-110 transition-transform"
                        aria-label={`Rate ${s} stars`}
                      >
                        <Star className="h-5 w-5" />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" onClick={() => voteHelpful(previewItem, true)}>
                      <ThumbsUp className="h-3.5 w-3.5" /> Helpful ({previewItem.helpfulCount})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => voteHelpful(previewItem, false)}>
                      <ThumbsDown className="h-3.5 w-3.5" /> ({previewItem.unhelpfulCount})
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-champagne flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5" /> Discussion ({previewItem.comments.length})
                  </h3>
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {previewItem.comments.map((c) => (
                      <div key={c.id} className="rounded-xl border border-border bg-background/50 p-2.5 text-xs">
                        <div className="font-medium text-foreground">{c.author}</div>
                        <p className="text-muted-foreground mt-0.5">{c.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={addComment} className="flex gap-2">
                    <Input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a helpful note or question..."
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm" variant="ivory">
                      Post
                    </Button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
