"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Leaf,
  LayoutDashboard,
  Users,
  UserCheck,
  MessageSquare,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  ChevronRight,
  Globe,
  Stethoscope,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { useLanguage } from "@/lib/language-context"
import { LOCALES, Language } from "@/lib/i18n"
import { apiClient } from "@/lib/api-client"
import { clearAuthSession } from "@/lib/auth-utils"

interface AdminLayoutProps {
  children: React.ReactNode
}

function LanguageSwitcher({
  language,
  setLanguage,
}: {
  language: Language
  setLanguage: (l: Language) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs font-semibold rounded-lg border-primary/20 bg-background/80 hover:bg-primary/10"
        >
          <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
          <span>{LOCALES[language]?.name || "English"}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        {(Object.keys(LOCALES) as Language[]).map((l) => (
          <DropdownMenuItem
            key={l}
            onClick={() => setLanguage(l)}
            className={cn("text-xs font-medium cursor-pointer", language === l && "bg-primary/10 font-bold text-primary")}
          >
            <span>{LOCALES[l].name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { t, language, setLanguage } = useLanguage()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [counts, setCounts] = useState<{
    farmers_count?: number
    total_officers?: number
    pending_tickets?: number
    advisories_active_count?: number
  } | null>(null)

  const refreshSidebarCounts = useCallback(async () => {
    try {
      const ov = await apiClient.getAdminOverview()
      if (ov?.counts) {
        setCounts(ov.counts)
      }
    } catch {}
  }, [])

  useEffect(() => {
    let active = true
    const syncAdmin = () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const stored = localStorage.getItem("krishimitra_user")
      if (!token || !stored) {
        if (!active) return
        clearAuthSession()
        router.replace("/login?next=%2Fadmin")
        return
      }
      try {
        const parsed = JSON.parse(stored)
        if (!active) return
        if (parsed?.role !== "admin") {
          router.replace("/dashboard")
          return
        }
        setCurrentUser(parsed)
      } catch {
        clearAuthSession()
        router.replace("/login?next=%2Fadmin")
      }
    }

    syncAdmin()
    refreshSidebarCounts()

    window.addEventListener("profileUpdated", syncAdmin)
    window.addEventListener("authExpired", syncAdmin)
    window.addEventListener("storage", syncAdmin)
    window.addEventListener("adminUpdated", refreshSidebarCounts)
    return () => {
      active = false
      window.removeEventListener("profileUpdated", syncAdmin)
      window.removeEventListener("authExpired", syncAdmin)
      window.removeEventListener("storage", syncAdmin)
      window.removeEventListener("adminUpdated", refreshSidebarCounts)
    }
  }, [router, refreshSidebarCounts])

  const adminSidebarLinks = [
    {
      href: "/admin",
      label: t("admin.title"),
      icon: LayoutDashboard,
      description: t("admin.overviewDesc"),
    },
    {
      href: "/admin/farmers",
      label: t("admin.farmersLink"),
      icon: Users,
      description: t("admin.farmersDesc"),
      badge: typeof counts?.farmers_count === "number" ? String(counts.farmers_count) : undefined,
    },
    {
      href: "/admin/officers",
      label: t("admin.officersLink", "Agricultural Officers"),
      icon: UserCheck,
      description: t("admin.officersDesc", "Add & manage field officers"),
      badge: typeof counts?.total_officers === "number" ? String(counts.total_officers) : undefined,
    },
    {
      href: "/admin/queries",
      label: t("admin.queriesLink"),
      icon: MessageSquare,
      description: t("admin.queriesDesc"),
      badge:
        typeof counts?.pending_tickets === "number" && counts.pending_tickets > 0
          ? String(counts.pending_tickets)
          : undefined,
    },
    {
      href: "/admin/advisories",
      label: t("admin.advisoriesLink"),
      icon: FileText,
      description: t("admin.advisoriesDesc"),
      badge:
        typeof counts?.advisories_active_count === "number" && counts.advisories_active_count > 0
          ? String(counts.advisories_active_count)
          : undefined,
    },
    {
      href: "/admin/reports",
      label: t("admin.reportsLink"),
      icon: BarChart3,
      description: t("admin.reportsDesc"),
    },
    {
      href: "/admin/settings",
      label: t("admin.settingsLink"),
      icon: Settings,
      description: t("admin.settingsDesc"),
    },
  ]

  const handleLogout = () => {
    clearAuthSession()
    router.replace("/login")
  }

  const cleanName = currentUser?.name?.replace(/\s*\([^)]*\)/g, "") || t("roles.admin")
  const userInitials = cleanName
    ? cleanName.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
    : "AD"

  const renderSidebar = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Brand Header matching Farmer Portal */}
      <div className="p-4 border-b border-sidebar-border flex items-center justify-between gap-2 shrink-0">
        <Link href="/admin" className="hover:opacity-90 transition-opacity min-w-0">
          <BrandLogo size="sm" />
        </Link>
        <LanguageSwitcher language={language} setLanguage={setLanguage} />
      </div>

      {/* Navigation */}
      <div className="flex-1 min-h-0 overflow-y-auto py-3">
        <nav className="px-3 space-y-1 pb-2">
          {adminSidebarLinks.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group",
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                )}
              >
                <link.icon
                  className={cn(
                    "w-5 h-5 flex-shrink-0",
                    isActive
                      ? "text-sidebar-primary-foreground"
                      : "text-muted-foreground group-hover:text-sidebar-foreground"
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate">{link.label}</span>
                    {link.badge !== undefined && (
                      <Badge
                        variant={isActive ? "secondary" : "outline"}
                        className={cn(
                          "text-[10px] px-1.5 py-0 font-semibold",
                          isActive && "bg-sidebar-primary-foreground/20 text-sidebar-primary-foreground border-0"
                        )}
                      >
                        {link.badge}
                      </Badge>
                    )}
                  </div>
                  <p
                    className={cn(
                      "text-xs truncate",
                      isActive ? "text-sidebar-primary-foreground/75" : "text-muted-foreground"
                    )}
                  >
                    {link.description}
                  </p>
                </div>
                <ChevronRight
                  className={cn(
                    "w-4 h-4 opacity-0 -translate-x-2 transition-all shrink-0",
                    isActive && "opacity-100 translate-x-0"
                  )}
                />
              </Link>
            )
          })}
        </nav>

        {/* Connected Portals Quick Switch */}
        <div className="px-3 pt-3 mt-2 border-t border-sidebar-border/70 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {language === "mr" ? "इतर विभाग" : language === "hi" ? "अन्य पोर्टल" : "Quick Switch"}
          </p>
          <Link
            href="/officer"
            onClick={onNavigate}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          >
            <Stethoscope className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">
              {language === "mr" ? "अधिकारी पोर्टल" : language === "hi" ? "अधिकारी पोर्टल" : "Officer Portal"}
            </span>
          </Link>
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          >
            <Leaf className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">{t("sidebar.dashboard")}</span>
          </Link>
        </div>
      </div>

      {/* Admin User Profile Section */}
      <div className="p-4 border-t border-sidebar-border shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start gap-3 px-3 py-6 h-auto hover:bg-sidebar-accent">
              <Avatar className="w-10 h-10 border border-primary/20">
                <AvatarFallback className="bg-primary/10 text-primary font-bold">{userInitials}</AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left min-w-0">
                <p className="text-sm font-semibold text-sidebar-foreground truncate">{cleanName}</p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="outline" className="text-[10px] py-0 px-1 border-primary/30 text-primary">
                    {t("roles.admin")}
                  </Badge>
                  <span className="truncate">{currentUser?.email || currentUser?.phone || ""}</span>
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="font-semibold text-xs">{cleanName}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {currentUser?.email || currentUser?.phone || ""}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/officer")}>
              <Stethoscope className="mr-2 h-4 w-4" />
              {language === "mr" ? "अधिकारी पोर्टल" : language === "hi" ? "अधिकारी पोर्टल" : "Officer Portal"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/dashboard")}>
              <Leaf className="mr-2 h-4 w-4" />
              {t("sidebar.dashboard")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive font-medium cursor-pointer" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              {t("nav.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-72 lg:flex-col bg-sidebar border-r border-sidebar-border print:hidden">
        {renderSidebar()}
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 h-16 bg-background/85 backdrop-blur-xl border-b border-border flex items-center justify-between px-3 sm:px-4 gap-2 print:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open admin navigation sidebar" className="-ml-1 shrink-0">
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 bg-sidebar border-r border-sidebar-border">
              <SheetTitle className="sr-only">Admin Navigation Menu</SheetTitle>
              <SheetDescription className="sr-only">Platform administration and analytics</SheetDescription>
              {renderSidebar(() => setIsMobileOpen(false))}
            </SheetContent>
          </Sheet>

          <Link href="/admin" className="hover:opacity-90 transition-opacity shrink-0">
            <BrandLogo size="sm" badge="Admin" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <LanguageSwitcher language={language} setLanguage={setLanguage} />
        </div>
      </header>

      {/* Main Content */}
      <main className="lg:pl-72 pt-16 lg:pt-0 pb-16 min-h-screen min-w-0 overflow-x-hidden">
        {children}
      </main>
    </div>
  )
}
