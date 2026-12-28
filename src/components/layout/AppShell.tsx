"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Bell,
  Calculator,
  Calendar,
  CalendarCheck2,
  FileSearch,
  FileText,
  FlaskConical,
  FolderLock,
  Home,
  Library,
  Menu,
  MessageSquarePlus,
  Moon,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Target,
  Upload,
  User,
  Users,
  Wallet,
  X,
  MessageSquareHeart,
} from "lucide-react";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { useApp } from "@/components/providers/AppProvider";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Semester Wallet", href: "/wallet", icon: Wallet },
  { label: "Academic Library", href: "/library", icon: Library },
  { label: "Question Papers", href: "/papers", icon: FileSearch },
  { label: "Lab Wallet", href: "/labs", icon: FlaskConical },
  { label: "Exam Mode", href: "/exam-mode", icon: Target },
  { label: "Resource Requests", href: "/requests", icon: MessageSquarePlus },
  { label: "Attendance", href: "/attendance", icon: CalendarCheck2 },
  { label: "GPA Calculator", href: "/gpa", icon: Calculator },
  { label: "Calendar", href: "/calendar", icon: Calendar },
  { label: "Semester AI", href: "/ai", icon: Sparkles },
  { label: "Personal Wallet", href: "/personal-wallet", icon: FolderLock },
  { label: "Projects", href: "/projects", icon: Users },
  { label: "PDF Tools", href: "/pdf-tools", icon: FileText },
  { label: "Contributions", href: "/contributions", icon: Award },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Admin Console", href: "/admin", icon: Shield },
  { label: "Feedback", href: "/feedback", icon: MessageSquareHeart },
  { label: "Settings", href: "/settings", icon: Settings },
];

const MOBILE_TABS = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Wallet", href: "/wallet", icon: Wallet },
  { label: "Upload", href: "/upload", icon: Upload },
  { label: "Library", href: "/library", icon: Library },
  { label: "Profile", href: "/settings", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, preferences, updatePreferences, notifications } = useApp();
  const { triggerWebNavigate } = useWebTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      router.push("/search");
      return;
    }
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 xl:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-card/85 backdrop-blur-md z-30">
        <div className="flex h-16 items-center px-5 border-b border-border">
          <Link href="/" className="hover:opacity-90 transition-opacity">
            <SemesterWalletLogo size="sm" showSubtitle />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (item.href === "/wallet" && pathname !== "/wallet") {
                    e.preventDefault();
                    triggerWebNavigate(item.href, { style: "card" });
                  }
                }}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-primary text-ivory-200 border border-ivory-200/20 shadow-card"
                    : "text-muted-foreground hover:bg-secondary/65 hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="rounded-full bg-ivory-200 px-1.5 py-0.5 text-[10px] font-bold text-burgundy-900">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <Link
            href="/upload"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ivory-200 py-2.5 text-xs font-semibold text-burgundy-900 hover:bg-ivory-100 transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            Quick Upload Material
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 xl:pl-72 flex flex-col min-w-0">
        {/* Global Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 md:px-6 backdrop-blur-md">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/80"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/">
              <SemesterWalletLogo size="sm" />
            </Link>
          </div>

          <form onSubmit={handleSearch} className="hidden sm:flex flex-1 max-w-xl items-center relative">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, C programs, Unit 3, previous papers..."
              className="h-10 w-full rounded-xl border border-input bg-card/75 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:ring-2 focus:ring-ring/50"
            />
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updatePreferences({ theme: preferences.theme === "dark" ? "light" : "dark" })
              }
              aria-label="Toggle burgundy dark or ivory light theme"
              title={preferences.theme === "dark" ? "Switch to Warm Ivory Light Mode" : "Switch to Burgundy Dark Mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/80 hover:bg-secondary/70 transition-colors"
            >
              {preferences.theme === "dark" ? (
                <Sun className="h-4 w-4 text-champagne" />
              ) : (
                <Moon className="h-4 w-4 text-burgundy-600" />
              )}
            </button>

            <Link
              href="/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/80 hover:bg-secondary/70 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-ivory-200">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              href={profile ? "/settings" : "/auth/login"}
              className="flex items-center gap-2 rounded-xl border border-border bg-card/80 px-2.5 py-1.5 text-xs font-medium hover:bg-secondary/70 transition-colors"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-ivory-200 font-semibold text-[11px]">
                {profile?.fullName ? profile.fullName[0].toUpperCase() : <User className="h-3.5 w-3.5" />}
              </div>
              <span className="hidden md:inline max-w-[120px] truncate">
                {profile?.fullName || "Sign In"}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 pb-24 md:px-6 lg:px-8 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-card/95 backdrop-blur-md px-2 py-2 lg:hidden">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition-colors",
                active ? "text-ivory-200 bg-primary/80" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMoreOpen(false)} />
          <div className="absolute left-0 inset-y-0 w-72 bg-card border-r border-border flex flex-col p-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <SemesterWalletLogo size="sm" showSubtitle />
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg hover:bg-secondary"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      active ? "bg-primary text-ivory-200" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
