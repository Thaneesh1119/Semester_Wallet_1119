"use client";

import React, { useMemo, useState } from "react";
import { Bell, CheckCircle2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, generateId } from "@/lib/utils";
import type { CalendarEventItem } from "@/lib/types";

const EVENT_TYPES: CalendarEventItem["type"][] = [
  "class",
  "exam",
  "assignment",
  "lab",
  "project_review",
  "workshop",
  "hackathon",
  "competition",
  "internship",
  "holiday",
  "reminder",
];

export default function CalendarPage() {
  const { calendar, upsertItem, deleteItem, preferences, updatePreferences } = useApp();
  const [view, setView] = useState<"agenda" | "week" | "month">("agenda");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<CalendarEventItem["type"]>("exam");
  const [startAt, setStartAt] = useState(new Date().toISOString().slice(0, 16));
  const [location, setLocation] = useState("");

  const overdue = useMemo(
    () => calendar.filter((e) => !e.completed && new Date(e.startAt).getTime() < Date.now()),
    [calendar]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertItem("calendar", {
      id: generateId(),
      title: title.trim(),
      type,
      description: "",
      startAt: new Date(startAt).toISOString(),
      location: location.trim(),
      completed: false,
    });
    setTitle("");
    setLocation("");
    toast.success("Added event to Academic Calendar.");
  };

  const rescheduleToTomorrow = async (ev: CalendarEventItem) => {
    const tomorrow = new Date(Date.now() + 86400000);
    await upsertItem("calendar", { ...ev, startAt: tomorrow.toISOString() });
    toast.success(`Rescheduled "${ev.title}" to tomorrow.`);
  };

  const enableBrowserAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("Browser notifications are not supported on this device.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      await updatePreferences({ browserNotifications: true });
      toast.success("Browser notifications enabled.");
    } else {
      toast.error("Notification permission was denied.");
    }
  };

  const filtered = useMemo(() => {
    const now = Date.now();
    if (view === "week") return calendar.filter((e) => Math.abs(new Date(e.startAt).getTime() - now) <= 7 * 86400000);
    if (view === "month") return calendar.filter((e) => Math.abs(new Date(e.startAt).getTime() - now) <= 31 * 86400000);
    return calendar;
  }, [calendar, view]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">
              Timetables, Exams, Hackathons &amp; Deadlines
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Academic Calendar
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["agenda", "week", "month"] as const).map((v) => (
              <Button
                key={v}
                size="sm"
                variant={view === v ? "ivory" : "outline"}
                onClick={() => setView(v)}
                className="capitalize"
              >
                {v}
              </Button>
            ))}
            {!preferences.browserNotifications && (
              <Button size="sm" variant="champagne" onClick={enableBrowserAlerts}>
                <Bell className="h-3.5 w-3.5" /> Enable Alerts
              </Button>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Add Event or Reminder</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4 space-y-1.5">
                <Label>Title</Label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="DBMS Mid-Semester Exam" />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Type</Label>
                <select value={type} onChange={(e) => setType(e.target.value as CalendarEventItem["type"])} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm capitalize">
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t.replace("_", " ")}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <Label>Date &amp; Time</Label>
                <Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Venue</Label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Hall B" />
              </div>
              <div className="sm:col-span-1">
                <Button type="submit" variant="ivory" className="w-full h-11">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {overdue.length > 0 && (
          <Card className="border-amber-400/35 bg-amber-500/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-amber-200">
                Smart Rescheduling Suggestions ({overdue.length} unfinished)
              </CardTitle>
              <CardDescription className="text-amber-100/75">
                Move overdue reminders cleanly to tomorrow to keep your schedule accurate.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {overdue.slice(0, 4).map((ev) => (
                <Button key={ev.id} size="sm" variant="outline" onClick={() => rescheduleToTomorrow(ev)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Reschedule &ldquo;{ev.title}&rdquo;
                </Button>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {filtered.length > 0 ? (
            filtered.map((ev) => (
              <Card key={ev.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => upsertItem("calendar", { ...ev, completed: !ev.completed })}
                      className={`mt-0.5 ${ev.completed ? "text-emerald-300" : "text-muted-foreground"}`}
                      aria-label="Toggle completed"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                    </button>
                    <div>
                      <p className={`font-medium ${ev.completed ? "line-through opacity-60" : ""}`}>{ev.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(ev.startAt)} {ev.location ? `• ${ev.location}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={ev.type === "exam" ? "danger" : "champagne"} className="capitalize">
                      {ev.type.replace("_", " ")}
                    </Badge>
                    <button type="button" onClick={() => deleteItem("calendar", ev.id)} className="p-1.5 text-muted-foreground hover:text-rose-300">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center text-sm text-muted-foreground">
                No events scheduled in this view. Add classes, exams, hackathons, or deadlines above.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
