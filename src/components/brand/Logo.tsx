import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  stacked?: boolean;
}

export function SemesterWalletLogo({
  className,
  size = "md",
  showSubtitle = false,
  stacked = false,
}: LogoProps) {
  const iconSize = size === "lg" ? 48 : size === "sm" ? 28 : 36;
  const textSize =
    size === "lg"
      ? "text-2xl tracking-[0.14em]"
      : size === "sm"
        ? "text-sm tracking-[0.12em]"
        : "text-lg tracking-[0.13em]";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-3 select-none",
        stacked && "flex-col text-center gap-2",
        className
      )}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_6px_14px_rgba(20,2,4,0.6)]"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="60" height="60" rx="16" fill="#45060D" stroke="#E8D5B7" strokeOpacity="0.45" strokeWidth="1.5" />
        <rect x="6" y="6" width="52" height="52" rx="12" stroke="#FFF0DC" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="3 3" />
        <path d="M12 24C12 19.58 15.58 16 20 16H44C48.42 16 52 19.58 52 24V42C52 46.42 48.42 50 44 50H20C15.58 50 12 46.42 12 42V24Z" fill="#790B13" stroke="#FFF0DC" strokeWidth="1.8" />
        <path d="M12 24C12 19.58 15.58 16 20 16H44C48.42 16 52 19.58 52 24V27H12V24Z" fill="#A61020" />
        <rect x="37" y="29" width="16" height="10" rx="5" fill="#E8D5B7" stroke="#2D0409" strokeWidth="1.5" />
        <circle cx="42" cy="34" r="2" fill="#45060D" />
        <path d="M20 35H31M20 40.5H27" stroke="#FFF0DC" strokeOpacity="0.72" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M20 13L32 8L44 13" stroke="#E8D5B7" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className={cn("flex flex-col leading-none", stacked && "items-center")}>
        <span className={cn("font-display uppercase embossed-text text-foreground", textSize)}>
          SEMESTER <span className="text-champagne">WALLET</span>
        </span>
        {showSubtitle && (
          <span className="mt-1 text-[10px] font-sans uppercase tracking-[0.26em] text-muted-foreground">
            Academic Intelligence
          </span>
        )}
      </div>
    </div>
  );
}
