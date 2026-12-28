"use client";

import React from "react";
import { motion } from "framer-motion";
import { SemesterWalletLogo } from "@/components/brand/Logo";

export function WebLoadingCrest({ label = "Weaving your academic wallet..." }: { label?: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-6 px-6 py-12 text-center">
      <div className="relative flex h-44 w-44 items-center justify-center">
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-0 h-full w-full"
          fill="none"
          aria-hidden="true"
        >
          {[32, 56, 80, 96].map((r, i) => (
            <motion.circle
              key={r}
              cx="100"
              cy="100"
              r={r}
              stroke="#FFF0DC"
              strokeOpacity={0.3 - i * 0.05}
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.1, delay: i * 0.14, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" }}
            />
          ))}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => {
            const rad = (deg * Math.PI) / 180;
            const x2 = 100 + Math.cos(rad) * 96;
            const y2 = 100 + Math.sin(rad) * 96;
            return (
              <motion.line
                key={deg}
                x1="100"
                y1="100"
                x2={x2}
                y2={y2}
                stroke="#E8D5B7"
                strokeOpacity="0.22"
                strokeWidth="0.9"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: i * 0.05, ease: "easeOut" }}
              />
            );
          })}
        </svg>
        <div className="relative z-10 scale-110">
          <SemesterWalletLogo size="lg" stacked />
        </div>
      </div>
      <p className="font-serif text-sm tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
