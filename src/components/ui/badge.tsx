import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-ivory-200/20 bg-primary/85 text-primary-foreground",
        ivory: "border-ivory-300/60 bg-ivory-200 text-burgundy-900",
        champagne: "border-champagne/40 bg-champagne/15 text-champagne",
        outline: "border-border text-foreground",
        success: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
        warning: "border-amber-400/30 bg-amber-500/15 text-amber-200",
        danger: "border-rose-400/35 bg-rose-500/20 text-rose-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
