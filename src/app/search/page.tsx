"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, FlaskConical, FolderLock, MessageSquarePlus, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { similarityScore } from "@/lib/calculations";

const SUGGESTED = [
  "Singly Linked List C program",
  "Circular Linked List insertion",
  "Engineering Chemistry Unit 3",
  "Superconductivity important questions",
  "Shape Memory Alloys",
  "Partial derivatives previous papers",
  "Electronics laboratory experiment 4",
];

export default function SearchPage() {
  const { resources, labs, requests, privateDocs } = useApp();
  const [query, setQuery] = useState("");
  const [semFilter, setSemFilter] = useState("all");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);

    const score = (hay: string) => {
      const low = hay.toLowerCase();
      if (low.includes(q)) return 100;
      let s = 0;
      for (const tok of tokens) {
        if (low.includes(tok)) s += 25;
        else {
          const words = low.split(/\W+/);
          const best = words.reduce((mx, w) => Math.max(mx, similarityScore(tok, w)), 0);
          if (best >= 0.78) s += 15;
        }
      }
      return s;
    };

    const hits: {
      id: string;
      kind: "Library" | "Lab" | "Request" | "Private Vault";
      title: string;
      subtitle: string;
      href: string;
      semester?: number;
      rank: number;
    }[] = [];

    resources.forEach((r) => {
      if (r.isWithdrawn) return;
      const rank = score(`${r.title} ${r.subjectName} ${r.description} ${r.fileName} ${r.textContent || ""}`);
      if (rank > 0) {
        hits.push({
          id: r.id,
          kind: "Library",
          title: r.title,
          subtitle: `Sem ${r.semesterNumber} • ${r.subjectName} • ${r.fileName}`,
          href: `/library?semester=${r.semesterNumber}`,
          semester: r.semesterNumber,
          rank,
        });
      }
    });

    labs.forEach((l) => {
      const rank = score(`${l.title} ${l.labName} ${l.aim} ${l.theory} ${l.codeSnippet}`);
      if (rank > 0) {
        hits.push({
          id: l.id,
          kind: "Lab",
          title: `Exp ${l.experimentNumber}: ${l.title}`,
          subtitle: `${l.labName} • Sem ${l.semesterNumber}`,
          href: "/labs",
          semester: l.semesterNumber,
          rank,
        });
      }
    });

    requests.forEach((req) => {
      const rank = score(`${req.title} ${req.subjectName} ${req.description}`);
      if (rank > 0) {
        hits.push({
          id: req.id,
          kind: "Request",
          title: req.title,
          subtitle: `Sem ${req.semesterNumber} • ${req.subjectName} • ${req.status}`,
          href: "/requests",
          semester: req.semesterNumber,
          rank,
        });
      }
    });

    privateDocs.forEach((d) => {
      const rank = score(`${d.title} ${d.fileName} ${d.docType}`);
      if (rank > 0) {
        hits.push({
          id: d.id,
          kind: "Private Vault",
          title: d.title,
          subtitle: `${d.docType} • ${d.fileName}`,
          href: "/personal-wallet",
          rank,
        });
      }
    });

    return hits
      .filter((h) => (semFilter === "all" ? true : String(h.semester) === semFilter))
      .sort((a, b) => b.rank - a.rank);
  }, [query, resources, labs, requests, privateDocs, semFilter]);

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Fuzzy • Full-Text • Spelling Tolerant
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Universal Search
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes, C programs, Unit 3, previous papers, lab experiments..."
              className="pl-11 h-12 text-base"
            />
          </div>
          <select
            value={semFilter}
            onChange={(e) => setSemFilter(e.target.value)}
            className="h-12 rounded-xl border border-input bg-card px-4 text-sm"
          >
            <option value="all">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={String(n)}>Semester {n}</option>
            ))}
          </select>
        </div>

        {!query.trim() && (
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Example Searches</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="rounded-full border border-border bg-card/70 px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-ivory-200/35 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {query.trim() && results.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No matches found for &ldquo;{query}&rdquo;. Try uploading the material or posting a{" "}
                <Link href="/requests" className="text-champagne hover:underline">
                  Resource Request
                </Link>
                .
              </CardContent>
            </Card>
          )}
          {results.map((hit) => {
            const Icon =
              hit.kind === "Lab"
                ? FlaskConical
                : hit.kind === "Request"
                  ? MessageSquarePlus
                  : hit.kind === "Private Vault"
                    ? FolderLock
                    : FileText;
            return (
              <Link key={`${hit.kind}-${hit.id}`} href={hit.href}>
                <Card className="hover:border-ivory-200/35 transition-colors mb-2.5">
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="h-5 w-5 text-champagne shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium truncate">{hit.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{hit.subtitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline">{hit.kind}</Badge>
                      <ArrowRight className="h-4 w-4 text-champagne" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
