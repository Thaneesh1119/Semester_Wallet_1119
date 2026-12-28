"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, Download } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaManager() {
  const { isOnline } = useApp();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border border-ivory-200/30 bg-burgundy-950/95 px-4 py-2 text-xs font-medium text-ivory-200 shadow-leather backdrop-blur-md"
        >
          <WifiOff className="h-3.5 w-3.5 text-amber-300" />
          Offline Mode — Using cached resources &amp; IndexedDB. Changes will sync when reconnected.
        </div>
      )}

      {deferredPrompt && !dismissed && (
        <div className="no-print fixed bottom-20 md:bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-ivory-200/25 bg-card/95 px-4 py-3 text-xs shadow-leather backdrop-blur-md">
          <Download className="h-4 w-4 text-champagne shrink-0" />
          <div className="leading-snug">
            <div className="font-semibold text-foreground">Install Semester Wallet</div>
            <div className="text-muted-foreground">Faster offline access as an app.</div>
          </div>
          <button
            type="button"
            onClick={installApp}
            className="rounded-lg bg-ivory-200 px-3 py-1.5 text-xs font-semibold text-burgundy-900 hover:bg-ivory-100"
          >
            Install
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-muted-foreground hover:text-foreground px-1"
            aria-label="Dismiss install banner"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
