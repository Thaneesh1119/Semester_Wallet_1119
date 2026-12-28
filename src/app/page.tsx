"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CalendarCheck2,
  FileSearch,
  FileText,
  FlaskConical,
  FolderLock,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Moon,
  Sun,
} from "lucide-react";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { useApp } from "@/components/providers/AppProvider";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { Button } from "@/components/ui/button";

const LeatherWallet3D = dynamic(
  () => import("@/components/wallet/LeatherWallet3D").then((m) => m.LeatherWallet3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[360px] items-center justify-center">
        <div className="h-52 w-80 rounded-3xl leather-surface border border-ivory-200/20 animate-pulse" />
      </div>
    ),
  }
);

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Academic Inheritance",
    desc: "Graduating seniors pass down verified notes, regulation tags, and batch archives so knowledge never disappears.",
    href: "/library?tab=inheritance",
    tag: "Flagship",
  },
  {
    icon: Sparkles,
    title: "Semester AI Assistant",
    desc: "Gemini-powered academic tutor with line-by-line code explanations, viva mode, PDF analysis, and English voice chat.",
    href: "/ai",
    tag: "AI",
  },
  {
    icon: FileSearch,
    title: "Paper Intelligence",
    desc: "Parse previous question papers with OCR to uncover repeated concepts, unit weightage, and marks patterns.",
    href: "/papers",
    tag: "OCR",
  },
  {
    icon: Target,
    title: "Smart Exam Mode",
    desc: "Auto-built revision schedules, flashcards, spelling-tolerant answer checks, mock tests, and Pomodoro focus.",
    href: "/exam-mode",
    tag: "Focus",
  },
  {
    icon: FlaskConical,
    title: "Digital Lab Wallet",
    desc: "Structured records with aim, circuit diagrams, tables, read-only code, viva questions, and printable A4 output.",
    href: "/labs",
    tag: "Labs",
  },
  {
    icon: FileText,
    title: "Smart PDF & Print",
    desc: "Merge, split, rotate, extract diagrams, and auto-arrange sheets on A4 pages with exact print previews.",
    href: "/pdf-tools",
    tag: "Tools",
  },
  {
    icon: CalendarCheck2,
    title: "Attendance Math",
    desc: "Zero-class-safe targets showing exact classes needed or safely skippable, integrated with your calendar.",
    href: "/attendance",
    tag: "Tracker",
  },
  {
    icon: Calculator,
    title: "SGPA & CGPA Planner",
    desc: "University-specific grading scales, backlog tracking, required future SGPA planning, and printable reports.",
    href: "/gpa",
    tag: "Grades",
  },
  {
    icon: FolderLock,
    title: "Private Doc Vault",
    desc: "Owner-only RLS vault for certificates, marksheets, resumes, and expiring share links.",
    href: "/personal-wallet",
    tag: "Private",
  },
];

export default function LandingPage() {
  const { preferences, updatePreferences, profile } = useApp();
  const { triggerWebNavigate } = useWebTransition();
  const [walletOpen, setWalletOpen] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setParallax({ x: nx, y: ny });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const gloveSrc = preferences.customGloveArtDataUrl || "/assets/webshooter-glove.jpg";

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#260307] text-ivory-200">
      {/* Atmospheric Leather Texture Background */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-45"
        style={{
          backgroundImage: `url('/assets/leather-hero-bg.jpg')`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          transform: `scale(1.04) translate(${parallax.x * -8}px, ${parallax.y * -8}px)`,
          transition: "transform 0.25s ease-out",
        }}
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-[#1d0206]/70 via-[#2a0409]/55 to-[#1d0206]/95" />

      {/* Delicate Ambient Spider-Web SVG Backdrop */}
      <svg
        viewBox="0 0 1440 900"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-[0.09]"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g stroke="#FFF0DC" strokeWidth="1" fill="none">
          {[140, 260, 390, 540, 710].map((r) => (
            <circle key={r} cx="1320" cy="120" r={r} />
          ))}
          {[160, 195, 225, 250, 275].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1="1320"
                y1="120"
                x2={1320 + Math.cos(rad) * 820}
                y2={120 - Math.sin(rad) * 820}
              />
            );
          })}
        </g>
      </svg>

      {/* Minimal Floating Top Navigation */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link href="/">
          <SemesterWalletLogo size="md" showSubtitle />
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-xs font-medium uppercase tracking-[0.18em] text-ivory-200/80">
          <a href="#features" className="hover:text-ivory-100 transition-colors">
            Features
          </a>
          <a href="#inheritance" className="hover:text-ivory-100 transition-colors">
            Inheritance
          </a>
          <Link href="/library" className="hover:text-ivory-100 transition-colors">
            Library
          </Link>
          <Link href="/ai" className="hover:text-ivory-100 transition-colors">
            Semester AI
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              updatePreferences({ theme: preferences.theme === "dark" ? "light" : "dark" })
            }
            aria-label="Toggle theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ivory-200/20 bg-burgundy-950/55 text-champagne hover:bg-burgundy-800/70 transition-colors"
          >
            {preferences.theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full border-ivory-200/30 text-ivory-200 hover:bg-ivory-200/10"
            onClick={() => triggerWebNavigate(profile ? "/dashboard" : "/auth/login")}
          >
            {profile ? "Dashboard" : "Sign In"}
          </Button>
        </div>
      </header>

      {/* Full-Screen Cinematic Hero */}
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-92px)] max-w-7xl grid-cols-1 items-center gap-8 px-6 pb-16 pt-4 lg:grid-cols-12">
        {/* Supplied/Generated Crimson Glove Artwork bleeding from bottom-left */}
        <div
          className="pointer-events-none absolute -bottom-16 -left-16 z-0 hidden w-[460px] xl:w-[560px] lg:block opacity-75"
          style={{
            transform: `translate(${parallax.x * 16}px, ${parallax.y * 12}px)`,
            transition: "transform 0.3s ease-out",
          }}
          aria-hidden="true"
        >
          <img
            src={gloveSrc}
            alt=""
            className="w-full h-auto object-contain mix-blend-lighten drop-shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
            style={{
              WebkitMaskImage:
                "radial-gradient(ellipse 75% 75% at 38% 58%, black 42%, transparent 98%)",
              maskImage:
                "radial-gradient(ellipse 75% 75% at 38% 58%, black 42%, transparent 98%)",
            }}
          />
        </div>

        {/* Left Column: Oversized Cinematic Typography */}
        <div className="relative z-10 lg:col-span-6 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 rounded-full border border-champagne/35 bg-burgundy-900/60 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-champagne backdrop-blur-sm"
          >
            <Award className="h-3.5 w-3.5" />
            Academic Intelligence • English Only
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="font-display text-6xl sm:text-7xl xl:text-[6.2rem] leading-[0.93] tracking-wide uppercase embossed-text"
          >
            <span className="block text-ivory-200">SEMESTER</span>
            <span className="block metallic-champagne">WALLET</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16 }}
            className="font-serif text-2xl sm:text-3xl text-ivory-200/95 leading-snug"
          >
            Your Entire Degree. In One Wallet.
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.22 }}
            className="max-w-lg text-sm sm:text-base text-ivory-200/72 leading-relaxed"
          >
            Your semester ends. Your knowledge stays. Organise notes, previous question
            papers, laboratory records, attendance, GPA, certificates, and Gemini-powered
            academic intelligence across every semester from first day to graduation.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="flex flex-wrap items-center gap-4 pt-2"
          >
            <Button
              variant="ivory"
              size="xl"
              onClick={() => triggerWebNavigate("/wallet", { direction: "forward", style: "full" })}
              className="group shadow-[0_18px_40px_-10px_rgba(255,240,220,0.35)]"
            >
              <span>Open My Wallet</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Button>

            <a
              href="#features"
              className="inline-flex h-14 items-center rounded-2xl border border-ivory-200/30 bg-burgundy-950/50 px-8 text-sm font-medium tracking-wide text-ivory-200 hover:bg-ivory-200/10 transition-colors"
            >
              Explore Features
            </a>
          </motion.div>

          <p className="text-[11px] uppercase tracking-[0.2em] text-champagne/65 pt-2">
            Signature Web-Shooting Transitions • Offline-Ready PWA • Reduced-Motion Friendly
          </p>
        </div>

        {/* Right Column: Interactive 3D Burgundy Leather Wallet + Floating Academic Cards */}
        <div
          className="relative z-10 lg:col-span-6"
          style={{
            transform: `translate(${parallax.x * -10}px, ${parallax.y * -8}px)`,
            transition: "transform 0.3s ease-out",
          }}
        >
          {/* Floating decorative editorial cards */}
          <div className="pointer-events-none hidden sm:flex absolute -top-2 right-2 z-20 rotate-6 items-center gap-2 rounded-xl border border-ivory-200/25 bg-burgundy-900/85 px-3.5 py-2 text-[11px] shadow-leather animate-float-slow">
            <BookOpen className="h-3.5 w-3.5 text-champagne" />
            <span className="font-serif text-ivory-200">R22 Verified Notes</span>
          </div>
          <div
            className="pointer-events-none hidden sm:flex absolute bottom-12 -left-4 z-20 -rotate-6 items-center gap-2 rounded-xl border border-ivory-200/30 bg-ivory-200 px-3.5 py-2 text-[11px] text-burgundy-900 shadow-ivory animate-float-slow"
            style={{ animationDelay: "1.6s" }}
          >
            <Award className="h-3.5 w-3.5" />
            <span className="font-semibold">Batch Archive Ready</span>
          </div>

          <div className="rounded-3xl border border-ivory-200/15 bg-burgundy-950/35 p-4 backdrop-blur-sm shadow-leather">
            <LeatherWallet3D
              isOpen={walletOpen}
              onToggle={() => setWalletOpen((v) => !v)}
              semesterCount={8}
              currentSemester={profile?.currentSemester || 1}
            />
            <div className="mt-2 flex items-center justify-between px-3 pb-1 text-xs text-champagne/80">
              <span className="uppercase tracking-[0.18em]">
                {walletOpen ? "8 Semester Cards Fanning Out" : "Click the Leather Wallet to Open"}
              </span>
              <button
                type="button"
                onClick={() => setWalletOpen((v) => !v)}
                className="rounded-full border border-ivory-200/25 px-3 py-1 text-[11px] text-ivory-200 hover:bg-ivory-200/10"
              >
                {walletOpen ? "Close Flap" : "Open Flap"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Spotlight: Academic Inheritance */}
      <section id="inheritance" className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <div className="wallet-card leather-surface rounded-3xl p-8 md:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block rounded-full metallic-badge px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]">
              Flagship Feature
            </span>
            <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-ivory-200 embossed-text">
              Academic Inheritance
            </h2>
            <p className="font-serif text-xl text-champagne">
              Every graduating batch leaves behind verified, regulation-aware knowledge for the next.
            </p>
            <p className="text-sm sm:text-base text-ivory-200/75 leading-relaxed max-w-2xl">
              Seniors voluntarily archive handwritten notes, solved papers, lab records, and revision
              packs before graduation. Junior batches see contributor attribution, regulation
              compatibility badges, outdated syllabus alerts, and updated alternatives—while
              every student’s personal documents remain strictly private.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                variant="ivory"
                size="lg"
                onClick={() => triggerWebNavigate("/library?tab=inheritance", { style: "card" })}
              >
                Explore Batch Archives <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-ivory-200/30 text-ivory-200 hover:bg-ivory-200/10"
                onClick={() => triggerWebNavigate("/upload")}
              >
                Contribute Knowledge
              </Button>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            {[
              { title: "Batch Archives", desc: "Preserve verified academic trails across years.", icon: BookOpen },
              { title: "Regulation Fit", desc: "Automatic indicators for syllabus compatibility.", icon: ShieldCheck },
              { title: "Outdated Alerts", desc: "Flags superseded notes & links replacements.", icon: Target },
              { title: "Credit & Badges", desc: "Senior Mentor & Academic Legacy recognition.", icon: Users },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-ivory-200/15 bg-burgundy-950/60 p-4 space-y-2"
                >
                  <Icon className="h-5 w-5 text-champagne" />
                  <div className="font-serif text-base text-ivory-200">{item.title}</div>
                  <p className="text-xs text-ivory-200/65 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Complete Feature Ecosystem */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl px-6 pb-24 pt-6">
        <div className="mb-12 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-champagne">
              One Ecosystem • First Day to Graduation
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-6xl uppercase tracking-wide text-ivory-200 embossed-text">
              Built for Serious Scholars
            </h2>
          </div>
          <Button
            variant="ivory"
            onClick={() => triggerWebNavigate("/dashboard", { style: "full" })}
          >
            Enter Dashboard <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Link
                key={f.title}
                href={f.href}
                className="group rounded-2xl border border-ivory-200/15 bg-burgundy-900/45 p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-ivory-200/35 hover:bg-burgundy-800/60"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-champagne/25 bg-burgundy-950/70 text-champagne">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-ivory-200/20 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-champagne">
                    {f.tag}
                  </span>
                </div>
                <h3 className="mt-5 font-serif text-xl text-ivory-200 group-hover:text-ivory-100">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm text-ivory-200/70 leading-relaxed">{f.desc}</p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-champagne">
                  <span>Open module</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Editorial Footer */}
      <footer className="relative z-10 border-t border-ivory-200/15 bg-burgundy-950/85">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SemesterWalletLogo size="sm" showSubtitle />
            <p className="mt-2 text-xs text-ivory-200/60">
              Your semester ends. Your knowledge stays. • English-only application.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-ivory-200/70">
            <Link href="/dashboard" className="hover:text-ivory-100">Dashboard</Link>
            <Link href="/auth/login" className="hover:text-ivory-100">Authentication</Link>
            <Link href="/feedback" className="hover:text-ivory-100">Feedback &amp; Limitations</Link>
            <Link href="/settings" className="hover:text-ivory-100">Settings &amp; Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
