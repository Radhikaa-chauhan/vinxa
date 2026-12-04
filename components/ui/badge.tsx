import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-zinc-500/40 bg-zinc-100/10 text-zinc-100",
        success: "border-zinc-500/40 bg-zinc-100/10 text-zinc-100",
        warning: "border-zinc-600 bg-zinc-800 text-zinc-200",
        destructive: "border-zinc-500 bg-zinc-800 text-zinc-100",
        outline: "border-zinc-700 bg-zinc-900 text-zinc-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
