"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { SemesterCardsDeck } from "@/components/wallet/SemesterCardsDeck";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { generateId } from "@/lib/utils";
import type { SubjectItem } from "@/lib/types";

const LeatherWallet3D = dynamic(
  () => import("@/components/wallet/LeatherWallet3D").then((m) => m.LeatherWallet3D),
  { ssr: false }
);

export default function WalletPage() {
  const { profile, preferences, updatePreferences, subjects, upsertItem, deleteItem } = useApp();
  const [walletOpen, setWalletOpen] = useState(true);
  const [selectedSem, setSelectedSem] = useState<number>(profile?.currentSemester || 1);
  const [newSubName, setNewSubName] = useState("");
  const [newSubCode, setNewSubCode] = useState("");
  const [newSubCredits, setNewSubCredits] = useState("3");
  const [unitCount, setUnitCount] = useState("5");

  const semCount = profile?.totalSemesters || preferences.totalSemesters || 8;
  const semSubjects = subjects.filter((s) => s.semesterNumber === selectedSem);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    const count = Math.min(Math.max(Number(unitCount) || 5, 1), 10);
    const subject: SubjectItem = {
      id: generateId(),
      semesterNumber: selectedSem,
      code: newSubCode.trim() || `SEM${selectedSem}-${semSubjects.length + 1}`,
      name: newSubName.trim(),
      credits: Number(newSubCredits) || 3,
      isLab: newSubName.toLowerCase().includes("lab"),
      units: Array.from({ length: count }, (_, i) => ({
        number: i + 1,
        title: `Unit ${i + 1}`,
        completed: false,
      })),
    };
    await upsertItem("subjects", subject);
    setNewSubName("");
    setNewSubCode("");
    toast.success(`Added ${subject.name} to Semester ${selectedSem}.`);
  };

  const toggleUnit = async (sub: SubjectItem, unitNumber: number) => {
    const updated: SubjectItem = {
      ...sub,
      units: sub.units.map((u) =>
        u.number === unitNumber ? { ...u, completed: !u.completed } : u
      ),
    };
    await upsertItem("subjects", updated);
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Interactive 3D Burgundy Leather Vault
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Semester Wallet
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Programme Semesters:</span>
              <select
                value={semCount}
                onChange={(e) => updatePreferences({ totalSemesters: Number(e.target.value) })}
                className="h-9 rounded-xl border border-input bg-card px-3 text-xs text-foreground"
              >
                {[4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} Semesters
                  </option>
                ))}
              </select>
            </label>
            <Button variant="ivory" size="sm" onClick={() => setWalletOpen((v) => !v)}>
              {walletOpen ? "Close Leather Wallet" : "Open Leather Wallet"}
            </Button>
          </div>
        </div>

        {/* 3D Interactive Leather Wallet */}
        <div className="wallet-card leather-surface rounded-3xl p-4 sm:p-6">
          <LeatherWallet3D
            isOpen={walletOpen}
            onToggle={() => setWalletOpen((v) => !v)}
            semesterCount={Math.min(semCount, 8)}
            currentSemester={selectedSem}
          />
          <p className="text-center text-xs text-champagne/75 mt-1">
            Move cursor to tilt • Click wallet flap to open or close and reveal your semester cards.
          </p>
        </div>

        {/* Luxury Membership Semester Cards */}
        <section className="space-y-4">
          <h2 className="font-serif text-2xl">Your {semCount} Semester Cards</h2>
          <SemesterCardsDeck
            totalSemesters={semCount}
            isWalletOpen={walletOpen}
            onSelectSemester={(n) => setSelectedSem(n)}
          />
        </section>

        {/* Selected Semester Subject & Syllabus Tracker */}
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-2xl uppercase tracking-wider">
              Semester {String(selectedSem).padStart(2, "0")} Subjects &amp; Unit Checklists
            </CardTitle>
            <CardDescription>
              Add your real subjects to track unit-by-unit syllabus completion inside your wallet cards.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={handleAddSubject} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 space-y-1.5">
                <Label htmlFor="sub-name">Subject Name</Label>
                <Input
                  id="sub-name"
                  required
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="e.g., Data Structures & Algorithms"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="sub-code">Code</Label>
                <Input
                  id="sub-code"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  placeholder="CS201"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="sub-cred">Credits</Label>
                <Input
                  id="sub-cred"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="10"
                  value={newSubCredits}
                  onChange={(e) => setNewSubCredits(e.target.value)}
                />
              </div>
              <div className="sm:col-span-1 space-y-1.5">
                <Label htmlFor="sub-units">Units</Label>
                <Input
                  id="sub-units"
                  type="number"
                  min="1"
                  max="10"
                  value={unitCount}
                  onChange={(e) => setUnitCount(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="ivory" className="w-full">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </form>

            {semSubjects.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {semSubjects.map((sub) => {
                  const done = sub.units.filter((u) => u.completed).length;
                  return (
                    <div
                      key={sub.id}
                      className="rounded-2xl border border-border bg-background/40 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] uppercase tracking-wider text-champagne">
                            {sub.code} • {sub.credits} Credits
                          </div>
                          <h3 className="font-serif text-lg">{sub.name}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteItem("subjects", sub.id)}
                          className="text-muted-foreground hover:text-rose-300 p-1"
                          aria-label={`Remove ${sub.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sub.units.map((u) => (
                          <button
                            key={u.number}
                            type="button"
                            onClick={() => toggleUnit(sub, u.number)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                              u.completed
                                ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                                : "border-border bg-card text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {u.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                            Unit {u.number}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {done} of {sub.units.length} units completed (
                        {sub.units.length > 0 ? Math.round((done / sub.units.length) * 100) : 0}%)
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-6 text-center">
                No subjects added for Semester {selectedSem} yet. Use the form above to track your courses.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
