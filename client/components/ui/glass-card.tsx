import * as React from "react"
import { cn } from "@/lib/utils"

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean
  glowColor?: "primary" | "amber" | "emerald" | "sky"
}

export function GlassCard({
  className,
  glow = false,
  glowColor = "primary",
  children,
  ...props
}: GlassCardProps) {
  const glowClasses = {
    primary: "shadow-primary/10 hover:shadow-primary/20",
    amber: "shadow-amber-500/10 hover:shadow-amber-500/20",
    emerald: "shadow-emerald-500/10 hover:shadow-emerald-500/20",
    sky: "shadow-sky-500/10 hover:shadow-sky-500/20",
  }

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-border/60 bg-card/80 backdrop-blur-xl shadow-lg transition-all duration-300",
        glow && cn("shadow-xl", glowClasses[glowColor]),
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
