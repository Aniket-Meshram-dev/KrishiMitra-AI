import * as React from "react"
import { LucideIcon, Inbox } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  actionHref?: string
  actionIcon?: LucideIcon
  className?: string
  children?: React.ReactNode
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  actionIcon: ActionIcon,
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-2xl border border-dashed border-border/80 bg-muted/20 backdrop-blur-sm",
        className
      )}
    >
      <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary shadow-sm">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1.5">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground max-w-md mb-6 leading-relaxed">
          {description}
        </p>
      )}
      {children}
      {actionLabel && (
        <div>
          {actionHref ? (
            <Button asChild size="default" className="min-h-[44px] gap-2 rounded-xl">
              <a href={actionHref}>
                {ActionIcon && <ActionIcon className="w-4 h-4" />}
                {actionLabel}
              </a>
            </Button>
          ) : (
            <Button
              onClick={onAction}
              size="default"
              className="min-h-[44px] gap-2 rounded-xl"
            >
              {ActionIcon && <ActionIcon className="w-4 h-4" />}
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
