"use client";

import React, { useMemo } from "react";
import { Award, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BADGE_DEFINITIONS } from "@/lib/constants";

export default function ContributionsPage() {
  const { resources, requests } = useApp();

  const stats = useMemo(() => {
    const uploads = resources.filter((r) => !r.isWithdrawn).length;
    const inheritance = resources.filter((r) => r.isInheritance && !r.isWithdrawn).length;
    const labManuals = resources.filter((r) => r.category === "lab_manual").length;
    const helpfulVotes = resources.reduce((s, r) => s + r.helpfulCount, 0);
    const fulfilled = requests.filter((r) => r.status === "fulfilled").length;
    const highRated = resources.filter((r) => r.ratingCount >= 1 && r.ratingAvg >= 4.5).length;

    const earned = new Set<string>();
    if (uploads >= 1) earned.add("first-contributor");
    if (uploads >= 5) earned.add("knowledge-sharer");
    if (highRated >= 3) earned.add("subject-specialist");
    if (labManuals >= 3) earned.add("laboratory-expert");
    if (inheritance >= 3) earned.add("senior-mentor");
    if (fulfilled >= 3) earned.add("semester-hero");
    if (uploads >= 10 && helpfulVotes >= 50) earned.add("academic-legacy");

    return { uploads, inheritance, helpfulVotes, fulfilled, earned };
  }, [resources, requests]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Academic Recognition &amp; Anti-Gaming Integrity
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Contributions &amp; Badges
          </h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card><CardHeader className="pb-2"><CardDescription>Resources Shared</CardDescription><CardTitle className="font-display text-3xl">{stats.uploads}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Inheritance Archives</CardDescription><CardTitle className="font-display text-3xl">{stats.inheritance}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Helpful Votes</CardDescription><CardTitle className="font-display text-3xl">{stats.helpfulVotes}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Requests Fulfilled</CardDescription><CardTitle className="font-display text-3xl">{stats.fulfilled}</CardTitle></CardHeader></Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_DEFINITIONS.map((b) => {
            const unlocked = stats.earned.has(b.slug);
            return (
              <Card key={b.slug} className={unlocked ? "border-champagne/55" : "opacity-80"}>
                <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/80 text-champagne border border-ivory-200/20">
                    <Award className="h-5 w-5" />
                  </div>
                  <Badge variant={unlocked ? "success" : "outline"}>
                    {unlocked ? <><CheckCircle2 className="h-3 w-3" /> Earned</> : <><Lock className="h-3 w-3" /> Locked</>}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <h3 className="font-serif text-lg">{b.name}</h3>
                  <p className="text-xs text-muted-foreground">{b.description}</p>
                  <p className="text-[11px] text-champagne pt-1">Criteria: {b.criteria}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardContent className="p-5 flex gap-3 text-xs text-muted-foreground">
            <ShieldCheck className="h-5 w-5 text-champagne shrink-0 mt-0.5" />
            <p>
              <strong>Anti-manipulation safeguards:</strong> Duplicate files are detected via SHA-256
              fingerprinting, ratings require unique authenticated accounts in Supabase, and college
              leaderboards display verified community contributions only once connected to cloud moderation.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
