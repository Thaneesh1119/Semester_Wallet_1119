"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, LogOut, MonitorSmartphone, Moon, Sun, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getOfflineStorageSummary } from "@/lib/offline/db";
import { getPersistenceMode, setPersistenceMode } from "@/lib/supabase/client";
import { downloadText, formatBytes } from "@/lib/utils";

export default function SettingsPage() {
  const {
    profile,
    saveProfile,
    preferences,
    updatePreferences,
    signOut,
    attendance,
    grades,
    labs,
    calendar,
    resources,
    user,
  } = useApp();

  const [name, setName] = useState(profile?.fullName || "");
  const [uni, setUni] = useState(profile?.universityName || "");
  const [college, setCollege] = useState(profile?.collegeName || "");
  const [branch, setBranch] = useState(profile?.branchName || "");
  const [reg, setReg] = useState(profile?.regulationCode || "R22");
  const [sem, setSem] = useState(profile?.currentSemester || 1);
  const [storageInfo, setStorageInfo] = useState<{ estimatedUsageBytes: number; quotaBytes: number } | null>(null);
  const [persistMode, setPersistMode] = useState<"persistent" | "session">("persistent");

  useEffect(() => {
    setPersistMode(getPersistenceMode());
    getOfflineStorageSummary().then((s) =>
      setStorageInfo({ estimatedUsageBytes: s.estimatedUsageBytes, quotaBytes: s.quotaBytes })
    );
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfile({
      id: "current",
      email: profile?.email || user?.email || "",
      fullName: name.trim(),
      role: profile?.role || "student",
      universityName: uni.trim(),
      collegeName: college.trim(),
      degreeName: profile?.degreeName || "B.Tech",
      branchName: branch.trim(),
      regulationCode: reg.trim(),
      admissionYear: profile?.admissionYear || new Date().getFullYear(),
      currentSemester: Number(sem),
      totalSemesters: preferences.totalSemesters,
      onboardingCompleted: true,
      contributionPoints: profile?.contributionPoints || 0,
    });
    toast.success("Academic profile updated.");
  };

  const handleCustomGloveUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) {
      toast.error("Please pick an image smaller than 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updatePreferences({ customGloveArtDataUrl: String(reader.result) });
      toast.success("Updated web-shooter character artwork!");
    };
    reader.readAsDataURL(f);
  };

  const handleExportLocal = () => {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), profile, attendance, grades, labs, calendar, resourcesCount: resources.length },
      null,
      2
    );
    downloadText(payload, `semester-wallet-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json");
    toast.success("Downloaded JSON backup of your academic data.");
  };

  const handleDeleteAccount = async () => {
    const ok = window.confirm("Permanently delete your cloud account and clear private offline data? This cannot be undone.");
    if (!ok) return;
    const res = await fetch("/api/auth/delete-account", { method: "POST" });
    if (res.ok) {
      await signOut();
      toast.success("Account deleted.");
    } else {
      const data = await res.json();
      toast.error(data.error || "Unable to delete cloud account.");
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            Appearance, Privacy, Devices &amp; PWA
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Settings &amp; Profile
          </h1>
        </div>

        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle>Student Profile</CardTitle>
            <CardDescription>Personalises your dashboard greeting, regulation badges, and wallet cards.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>Full Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
              <div className="space-y-1.5"><Label>University</Label><Input value={uni} onChange={(e) => setUni(e.target.value)} placeholder="JNTU Hyderabad" /></div>
              <div className="space-y-1.5"><Label>College</Label><Input value={college} onChange={(e) => setCollege(e.target.value)} placeholder="College name" /></div>
              <div className="space-y-1.5"><Label>Branch</Label><Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="CSE" /></div>
              <div className="space-y-1.5"><Label>Regulation</Label><Input value={reg} onChange={(e) => setReg(e.target.value)} placeholder="R22" /></div>
              <div className="space-y-1.5"><Label>Current Semester</Label><Input type="number" min={1} max={12} value={sem} onChange={(e) => setSem(Number(e.target.value))} /></div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="ivory">Save Profile</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Visuals & Cinematic Web Transitions */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance &amp; Web-Shooting Motion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">Colour Theme</p>
                <p className="text-xs text-muted-foreground">Switch between Burgundy Dark Mode and Warm Ivory Light Mode.</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={preferences.theme === "dark" ? "ivory" : "outline"}
                  onClick={() => updatePreferences({ theme: "dark" })}
                >
                  <Moon className="h-3.5 w-3.5" /> Burgundy Dark
                </Button>
                <Button
                  size="sm"
                  variant={preferences.theme === "light" ? "ivory" : "outline"}
                  onClick={() => updatePreferences({ theme: "light" })}
                >
                  <Sun className="h-3.5 w-3.5" /> Warm Ivory
                </Button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 border-t border-border pt-4 cursor-pointer">
              <div>
                <p className="font-medium">Cinematic Web-Shooting Transitions</p>
                <p className="text-xs text-muted-foreground">Automatically respects OS reduced-motion preferences when disabled.</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.cinematicAnimations}
                onChange={(e) => updatePreferences({ cinematicAnimations: e.target.checked })}
                className="h-4 w-4 accent-[#790B13]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 border-t border-border pt-4 cursor-pointer">
              <div>
                <p className="font-medium">Interactive Web-Thread Desktop Cursor</p>
                <p className="text-xs text-muted-foreground">Adds a delicate ivory silk thread tethered subtly to the corner.</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.webCursorEnabled}
                onChange={(e) => updatePreferences({ webCursorEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#790B13]"
              />
            </label>

            <div className="border-t border-border pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-medium">Custom Character / Glove Artwork</p>
                <p className="text-xs text-muted-foreground">Supply your own PNG/JPG artwork for web-shooting transitions.</p>
              </div>
              <div className="flex gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-secondary">
                  <Upload className="h-3.5 w-3.5" /> Upload Artwork
                  <input type="file" accept="image/*" className="hidden" onChange={handleCustomGloveUpload} />
                </label>
                {preferences.customGloveArtDataUrl && (
                  <Button size="sm" variant="ghost" onClick={() => updatePreferences({ customGloveArtDataUrl: undefined })}>
                    Reset Default
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Manage Devices & Persistence */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MonitorSmartphone className="h-5 w-5 text-champagne" /> Manage Devices &amp; Persistent Login
            </CardTitle>
            <CardDescription>Control session persistence on this device without storing raw passwords.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-3.5">
              <div>
                <p className="font-medium">Current Browser Session</p>
                <p className="text-xs text-muted-foreground">
                  Persistence Mode: <strong className="text-champagne">{persistMode === "persistent" ? "Remember Me (Persistent)" : "Shared Device (Session Only)"}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={persistMode === "persistent" ? "ivory" : "outline"}
                  onClick={() => {
                    setPersistenceMode("persistent");
                    setPersistMode("persistent");
                    toast.success("Enabled persistent login for this personal device.");
                  }}
                >
                  Personal Device
                </Button>
                <Button
                  size="sm"
                  variant={persistMode === "session" ? "destructive" : "outline"}
                  onClick={() => {
                    setPersistenceMode("session");
                    setPersistMode("session");
                    toast.info("Switched to Shared Device mode — session ends when browser closes.");
                  }}
                >
                  Shared Device
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/auth/reset-password">
                <Button size="sm" variant="outline">Change Password</Button>
              </Link>
              <Button size="sm" variant="outline" onClick={handleExportLocal}>
                <Download className="h-3.5 w-3.5" /> Export Data (JSON)
              </Button>
              <Button size="sm" variant="outline" onClick={signOut}>
                <LogOut className="h-3.5 w-3.5" /> Log Out &amp; Clear Private Cache
              </Button>
              <Button size="sm" variant="destructive" onClick={handleDeleteAccount}>
                <Trash2 className="h-3.5 w-3.5" /> Delete Account
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Offline Storage & PWA Install */}
        <Card>
          <CardHeader>
            <CardTitle>Offline Storage &amp; Install App (PWA)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            {storageInfo && (
              <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 p-3">
                <span>Browser IndexedDB Estimated Usage</span>
                <Badge variant="champagne">
                  {formatBytes(storageInfo.estimatedUsageBytes)} used
                </Badge>
              </div>
            )}
            <p>
              <strong>Desktop (Chrome / Edge):</strong> Click the install icon in the address bar or use the Install App banner when shown.
            </p>
            <p>
              <strong>Android:</strong> Open browser menu (⋮) → <em>Add to Home screen / Install app</em>.
            </p>
            <p>
              <strong>iPhone / iPad (Safari):</strong> Tap the Share button → <em>Add to Home Screen</em>.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
