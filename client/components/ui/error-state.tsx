import * as React from "react"
import { AlertTriangle, RefreshCw, LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface ErrorStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  retryLabel?: string
  onRetry?: () => void
  isRetrying?: boolean
  className?: string
  source?: string
  lastUpdated?: string
}

export function ErrorState({
  icon: Icon = AlertTriangle,
  title,
  description,
  retryLabel = "Retry",
  onRetry,
  isRetrying = false,
  className,
  source,
  lastUpdated,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-8 sm:p-10 rounded-2xl border border-destructive/20 bg-destructive/5 backdrop-blur-sm",
        className
      )}
    >
      <div className="w-14 h-14 rounded-2xl bg-destructive/15 border border-destructive/30 flex items-center justify-center mb-4 text-destructive shadow-sm">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1.5">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground max-w-md mb-5 leading-relaxed">
          {description}
        </p>
      )}
      {(source || lastUpdated) && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-5 bg-background/50 px-3 py-1.5 rounded-full border border-border/40">
          {source && <span>Source: {source}</span>}
          {source && lastUpdated && <span>•</span>}
          {lastUpdated && <span>Status: {lastUpdated}</span>}
        </div>
      )}
      {onRetry && (
        <Button
          onClick={onRetry}
          disabled={isRetrying}
          variant="outline"
          size="default"
          className="min-h-[44px] gap-2 rounded-xl border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
        >
          <RefreshCw className={cn("w-4 h-4", isRetrying && "animate-spin")} />
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
