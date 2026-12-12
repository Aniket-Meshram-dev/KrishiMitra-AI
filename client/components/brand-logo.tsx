import { cn } from "@/lib/utils"

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl"
  showWordmark?: boolean
  inverted?: boolean
  badge?: string
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "w-8 h-8 rounded-lg",
  md: "w-10 h-10 rounded-xl",
  lg: "w-12 h-12 rounded-2xl",
  xl: "w-14 h-14 rounded-2xl",
}

const TEXT_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "text-base font-bold",
  md: "text-lg font-bold",
  lg: "text-xl font-bold",
  xl: "text-2xl sm:text-3xl font-bold",
}

export function BrandLogo({
  size = "md",
  showWordmark = true,
  inverted = false,
  badge,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <img
        src="/brand/krishimitra-logo.png"
        alt="KrishiMitra AI Logo"
        width={56}
        height={56}
        className={cn(
          SIZE_CLASSES[size],
          "object-cover shrink-0 shadow-sm ring-1",
          inverted ? "ring-white/25" : "ring-primary/15"
        )}
      />
      {showWordmark && (
        <span className="inline-flex items-center gap-1.5 leading-none">
          <span
            className={cn(
              TEXT_CLASSES[size],
              "tracking-tight",
              inverted ? "text-white" : "text-foreground"
            )}
          >
            Krishi
            <span className={inverted ? "text-emerald-200" : "text-primary"}>Mitra</span>
            <span className={cn("ml-1 font-semibold opacity-90", size === "sm" ? "text-xs" : "text-sm")}>
              AI
            </span>
          </span>
          {badge && (
            <span
              className={cn(
                "px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider",
                inverted
                  ? "bg-white/20 text-white"
                  : "bg-primary/10 text-primary border border-primary/20"
              )}
            >
              {badge}
            </span>
          )}
        </span>
      )}
    </span>
  )
}
