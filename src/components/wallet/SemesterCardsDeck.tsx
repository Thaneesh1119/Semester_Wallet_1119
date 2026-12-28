"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, CalendarCheck2, CheckCircle2, FileText, GraduationCap } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { calculateAttendanceStats, calculateSGPA } from "@/lib/calculations";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SemesterCardsDeckProps {
  totalSemesters?: number;
  isWalletOpen?: boolean;
  onSelectSemester?: (sem: number) => void;
}

export function SemesterCardsDeck({
  totalSemesters,
  isWalletOpen = true,
  onSelectSemester,
}: SemesterCardsDeckProps) {
  const { profile, preferences, subjects, resources, attendance, grades } = useApp();
  const { triggerWebNavigate } = useWebTransition();
  const [selected, setSelected] = useState<number>(profile?.currentSemester || 1);

  const count = totalSemesters || profile?.totalSemesters || preferences.totalSemesters || 8;
  const startYear = profile?.admissionYear || new Date().getFullYear();

  const cards = useMemo(() => {
    return Array.from({ length: count }, (_, idx) => {
      const semNum = idx + 1;
      const yearOffset = Math.floor(idx / 2);
      const academicYear = `${startYear + yearOffset}–${String((startYear + yearOffset + 1) % 100).padStart(2, "0")}`;

      const semSubjects = subjects.filter((s) => s.semesterNumber === semNum);
      const semResources = resources.filter((r) => r.semesterNumber === semNum && !r.isWithdrawn);
      const semAttendance = attendance.filter((a) => a.semesterNumber === semNum);
      const semGrades = grades.filter((g) => g.semesterNumber === semNum);

      const totalUnits = semSubjects.reduce((s, sub) => s + sub.units.length, 0);
      const doneUnits = semSubjects.reduce(
        (s, sub) => s + sub.units.filter((u) => u.completed).length,
        0
      );
      const progressPercent = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 0;

      const totalAttended = semAttendance.reduce((s, a) => s + a.attended, 0);
      const totalClasses = semAttendance.reduce((s, a) => s + a.total, 0);
      const attPct =
        totalClasses > 0
          ? calculateAttendanceStats(totalAttended, totalClasses, preferences.minAttendancePercent).percentage
          : null;

      const sgpa = semGrades.length > 0 ? calculateSGPA(semGrades) : null;
      const currentSem = profile?.currentSemester || 1;
      const status: "completed" | "active" | "upcoming" =
        semNum < currentSem ? "completed" : semNum === currentSem ? "active" : "upcoming";

      return {
        number: semNum,
        academicYear,
        subjectsCount: semSubjects.length,
        progressPercent,
        resourcesCount: semResources.length,
        pendingAssignments: 0,
        attendancePercent: attPct,
        sgpa,
        status,
      };
    });
  }, [count, startYear, subjects, resources, attendance, grades, preferences.minAttendancePercent, profile?.currentSemester]);

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card, i) => {
        const isActive = card.status === "active";
        const isSelected = selected === card.number;

        return (
          <motion.div
            key={card.number}
            initial={false}
            animate={
              isWalletOpen
                ? { opacity: 1, y: 0, scale: 1 }
                : { opacity: 0.45, y: 24, scale: 0.96 }
            }
            transition={{ duration: 0.35, delay: isWalletOpen ? i * 0.04 : 0 }}
            whileHover={{ y: -6 }}
            onClick={() => {
              setSelected(card.number);
              onSelectSemester?.(card.number);
            }}
            className={cn(
              "wallet-card group relative cursor-pointer overflow-hidden rounded-2xl p-5 transition-all duration-300",
              isActive
                ? "bg-gradient-to-br from-ivory-200 via-ivory-300 to-champagne text-burgundy-900"
                : "leather-surface text-ivory-200",
              isSelected && "ring-2 ring-champagne/80"
            )}
          >
            {/* Subtle silk watermark corner */}
            <svg
              viewBox="0 0 120 120"
              className={cn(
                "pointer-events-none absolute -right-5 -top-5 h-28 w-28 opacity-20",
                isActive ? "stroke-burgundy-700" : "stroke-ivory-200"
              )}
              fill="none"
              aria-hidden="true"
            >
              <circle cx="90" cy="30" r="24" strokeWidth="1" />
              <circle cx="90" cy="30" r="44" strokeWidth="0.8" />
              <line x1="90" y1="30" x2="20" y2="10" strokeWidth="0.8" />
              <line x1="90" y1="30" x2="40" y2="110" strokeWidth="0.8" />
            </svg>

            <div className="relative z-10 flex items-start justify-between">
              <div>
                <p
                  className={cn(
                    "text-[10px] font-medium uppercase tracking-[0.22em]",
                    isActive ? "text-burgundy-700" : "text-champagne/75"
                  )}
                >
                  AY {card.academicYear}
                </p>
                <h3 className="mt-1 font-display text-3xl tracking-wider">
                  SEM {String(card.number).padStart(2, "0")}
                </h3>
              </div>
              <Badge
                variant={isActive ? "default" : card.status === "completed" ? "success" : "champagne"}
                className="uppercase text-[10px] tracking-wider"
              >
                {card.status === "completed" && <CheckCircle2 className="h-3 w-3" />}
                {card.status}
              </Badge>
            </div>

            <div className="relative z-10 mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 opacity-70" />
                <span>{card.subjectsCount} Subjects</span>
              </div>
              <div className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 opacity-70" />
                <span>{card.resourcesCount} Resources</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarCheck2 className="h-3.5 w-3.5 opacity-70" />
                <span>{card.attendancePercent !== null ? `${card.attendancePercent}% Att.` : "No data"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 opacity-70" />
                <span>{card.sgpa !== null ? `SGPA ${card.sgpa.toFixed(2)}` : "No grades"}</span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="relative z-10 mt-4">
              <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider opacity-80">
                <span>Syllabus Progress</span>
                <span>{card.progressPercent}%</span>
              </div>
              <div
                className={cn(
                  "h-1.5 w-full overflow-hidden rounded-full",
                  isActive ? "bg-burgundy-800/15" : "bg-ivory-200/15"
                )}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    isActive ? "bg-burgundy-600" : "bg-champagne"
                  )}
                  style={{ width: `${card.progressPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerWebNavigate(`/library?semester=${card.number}`, { style: "card" });
              }}
              className={cn(
                "relative z-10 mt-4 flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                isActive
                  ? "bg-burgundy-600 text-ivory-200 hover:bg-burgundy-500"
                  : "bg-ivory-200/10 text-ivory-200 hover:bg-ivory-200/20"
              )}
            >
              <span>Open Semester</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </button>
          </motion.div>
        );
      })}
    </div>
  );
}
