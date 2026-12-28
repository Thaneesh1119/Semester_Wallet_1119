"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function NotificationsPage() {
  const { notifications, upsertItem, deleteItem } = useApp();

  const markAllRead = async () => {
    for (const n of notifications) {
      if (!n.read) await upsertItem("notifications", { ...n, read: true });
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne">Silk-Thread Updates</p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Notifications
            </h1>
          </div>
          {notifications.some((n) => !n.read) && (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {notifications.length > 0 ? (
            notifications.map((n, i) => (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
              >
                <Card className={n.read ? "opacity-75" : "border-champagne/40"}>
                  <CardContent className="p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="champagne" className="capitalize">{n.category}</Badge>
                        {!n.read && <span className="h-2 w-2 rounded-full bg-champagne" />}
                        <span className="text-[11px] text-muted-foreground">{formatDate(n.createdAt)}</span>
                      </div>
                      <p className="font-medium text-sm">{n.title}</p>
                      <p className="text-xs text-muted-foreground">{n.body}</p>
                      {n.link && (
                        <Link href={n.link} className="text-xs text-champagne hover:underline inline-block pt-1">
                          Open →
                        </Link>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem("notifications", n.id)}
                      className="p-1.5 text-muted-foreground hover:text-rose-300"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          ) : (
            <Card className="border-dashed">
              <CardContent className="p-12 text-center space-y-2 text-muted-foreground">
                <Bell className="mx-auto h-7 w-7 text-champagne/60" />
                <p className="text-sm">You are completely caught up.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
