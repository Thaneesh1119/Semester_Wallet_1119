"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Shield, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface HealthPayload {
  status: string;
  timestamp: string;
  integrations: {
    supabase: { configured: boolean; message: string };
    gemini: { configured: boolean; model: string; message: string };
    accountDeletion: { configured: boolean };
  };
}

export default function AdminPage() {
  const { resources, upsertItem, profile } = useApp();
  const [health, setHealth] = useState<HealthPayload | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => {});
  }, []);

  const verifyResource = async (id: string, current: boolean) => {
    const target = resources.find((r) => r.id === id);
    if (!target) return;
    await upsertItem("resources", { ...target, isVerified: !current });
    toast.success(current ? "Verification badge removed." : "Resource marked as Verified.");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" /> Role-Scoped Moderation &amp; Platform Health
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Admin &amp; Moderation Console
          </h1>
        </div>

        <div className="rounded-2xl border border-champagne/30 bg-primary/25 p-4 text-xs text-ivory-200/90 leading-relaxed">
          <strong>Privacy Guarantee:</strong> Row Level Security in{" "}
          <code className="font-mono">supabase/migrations/002_rls_policies.sql</code> strictly
          blocks administrators and moderators from reading students’ private document wallets,
          personal grades, or private AI conversations. Current role:{" "}
          <Badge variant="champagne" className="ml-1 uppercase">{profile?.role || "student"}</Badge>
        </div>

        {/* Backend & External Integration Connectivity */}
        <Card>
          <CardHeader>
            <CardTitle>Live Integration Status</CardTitle>
            <CardDescription>Real-time check from <code className="font-mono">GET /api/health</code>.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-border bg-background/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between font-semibold">
                <span>Supabase Cloud</span>
                {health?.integrations.supabase.configured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-300" />
                )}
              </div>
              <p className="text-muted-foreground">{health?.integrations.supabase.message || "Checking..."}</p>
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between font-semibold">
                <span>Gemini AI API</span>
                {health?.integrations.gemini.configured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-300" />
                )}
              </div>
              <p className="text-muted-foreground">{health?.integrations.gemini.message || "Checking..."}</p>
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between font-semibold">
                <span>Admin Account Deletion</span>
                {health?.integrations.accountDeletion.configured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-300" />
                )}
              </div>
              <p className="text-muted-foreground">
                Requires <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> on the server.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Verification Queue */}
        <Card>
          <CardHeader>
            <CardTitle>Resource Verification Queue</CardTitle>
            <CardDescription>Verify accurate student notes and Academic Inheritance contributions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {resources.length > 0 ? (
              resources.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-3.5 text-sm"
                >
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Sem {r.semesterNumber} • {r.subjectName} • By {r.contributorName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={r.isVerified ? "success" : "warning"}>
                      {r.isVerified ? "Verified" : "Unverified"}
                    </Badge>
                    <Button size="sm" variant="ivory" onClick={() => verifyResource(r.id, r.isVerified)}>
                      {r.isVerified ? "Revoke" : "Approve & Verify"}
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No community resources awaiting review.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
