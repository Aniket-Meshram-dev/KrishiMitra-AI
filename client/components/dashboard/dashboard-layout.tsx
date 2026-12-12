"use client"

import { useState, useEffect } from "react"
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
  Camera,
  Cloud,
  TrendingUp,
  LogOut,
  Menu,
  ChevronRight,
  Sprout,
  FileSpreadsheet,
  Globe,
  History,
  Bot,
  Award,
  Stethoscope,
  User as UserIcon,
  HelpCircle,
  Loader2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { useLanguage } from "@/lib/language-context"
import { LOCALES, Language } from "@/lib/i18n"
import { apiClient } from "@/lib/api-client"
import { clearAuthSession } from "@/lib/auth-utils"

// Core Agricultural Pillars + Query History & AI Assistant
const sidebarItems = [
  {
    href: "/dashboard",
    id: "dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/dashboard/disease-detection",
    id: "diseaseDetection",
    icon: Camera,
    badge: "AI",
  },
  {
    href: "/dashboard/crop-recommendation",
    id: "cropRecommendation",
    icon: Sprout,
    badge: "ML",
  },
  {
    href: "/dashboard/soil-health",
    id: "soilHealth",
    icon: FileSpreadsheet,
    badge: "OCR",
  },
  {
    href: "/dashboard/weather",
    id: "weather",
    icon: Cloud,
  },
  {
    href: "/dashboard/mandi",
    id: "mandi",
    icon: TrendingUp,
    badge: "APMC",
  },
  {
    href: "/dashboard/chatbot",
    id: "chatbot",
    icon: Bot,
  },
  {
    href: "/dashboard/queries",
    id: "queries",
    icon: History,
  },
  {
    href: "/dashboard/expert-consult",
    id: "expertConsult",
    icon: Stethoscope,
  },
  {
    href: "/dashboard/schemes",
    id: "schemes",
    icon: Award,
  },
  {
    href: "/dashboard/profile",
    id: "profile",
    icon: UserIcon,
  },
  {
    href: "/dashboard/help",
    id: "help",
    icon: HelpCircle,
  },
]

interface DashboardLayoutProps {
  children: React.ReactNode
}

function LanguageSwitcher({
  lang,
  setLang,
}: {
  lang: Language
  setLang: (l: Language) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs font-semibold rounded-lg border-primary/20 bg-background/80 hover:bg-primary/10">
          <Globe className="w-3.5 h-3.5 text-primary" />
          <span>{LOCALES[lang]?.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        {(Object.keys(LOCALES) as Language[]).map((l) => (
          <DropdownMenuItem
            key={l}
            onClick={() => setLang(l)}
            className={cn("text-xs font-medium cursor-pointer", lang === l && "bg-primary/10 font-bold text-primary")}
          >
            <span>{LOCALES[l].name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SidebarContent({
  pathname,
  lang,
  setLang,
  t,
  currentUser,
  cleanName,
  userInitials,
  roleLabel,
  getPillarLabel,
  getPillarDesc,
  onNavigate,
  onLogout,
}: {
  pathname: string
  lang: Language
  setLang: (l: Language) => void
  t: (key: string, fallback?: string) => string
  currentUser: any
  cleanName: string
  userInitials: string
  roleLabel: string
  getPillarLabel: (id: string) => string
  getPillarDesc: (id: string) => string
  onNavigate: () => void
  onLogout: () => void
}) {
  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Logo & Language Switcher */}
      <div className="p-4 border-b border-sidebar-border flex items-center justify-between shrink-0">
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <BrandLogo size="md" badge="AI" />
        </Link>
        <LanguageSwitcher lang={lang} setLang={setLang} />
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 min-h-0 overflow-y-auto py-3">
        <nav className="px-3 space-y-1 pb-2">
          {sidebarItems.map((link) => {
            const basePath = link.href.split("?")[0]
            const isActive = pathname === basePath
            const label = getPillarLabel(link.id)
            const desc = getPillarDesc(link.id)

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
                    <span className="truncate">{label}</span>
                    {link.badge && (
                      <Badge
                        variant={isActive ? "secondary" : "outline"}
                        className={cn(
                          "text-[10px] px-1.5 py-0",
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
                    {desc}
                  </p>
                </div>
                <ChevronRight
                  className={cn(
                    "w-4 h-4 opacity-0 -translate-x-2 transition-all",
                    isActive && "opacity-100 translate-x-0"
                  )}
                />
              </Link>
            )
          })}
        </nav>
      </div>

      {/* User Section */}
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
                  <Badge variant="outline" className="text-[10px] py-0 px-1 capitalize">
                    <span>{roleLabel}</span>
                  </Badge>
                  <span className="truncate">
                    {currentUser?.district ? t(`districts.${currentUser.district}`, currentUser.district) : t("districts.Nashik")}
                  </span>
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="font-semibold text-xs">{cleanName}</p>
                {currentUser?.phone && <p className="text-[11px] text-muted-foreground">{currentUser.phone}</p>}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer font-medium">
              <Link href="/dashboard/profile" onClick={onNavigate}>
                <UserIcon className="mr-2 h-4 w-4 text-primary" />
                <span>{t("nav.profile")}</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive font-medium cursor-pointer" onClick={onLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>{t("nav.signOut")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { lang, setLang, t } = useLanguage()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [authStatus, setAuthStatus] = useState<"checking" | "authorized" | "unauthorized">("checking")

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const redirectToLogin = () => {
      if (!active) return
      clearAuthSession()
      setAuthStatus("unauthorized")
      const nextTarget = pathname && pathname.startsWith("/dashboard") ? pathname : "/dashboard"
      router.replace(`/login?next=${encodeURIComponent(nextTarget)}`)
    }

    const verifyAuth = async () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const storedRaw = localStorage.getItem("krishimitra_user")
      if (!token || !storedRaw) {
        redirectToLogin()
        return
      }

      try {
        const parsed = JSON.parse(storedRaw)
        setCurrentUser(parsed)
      } catch {
        redirectToLogin()
        return
      }

      try {
        const me = await apiClient.getMe(controller.signal)
        if (!active || controller.signal.aborted) return
        if (!me) {
          redirectToLogin()
          return
        }
        setCurrentUser((prev: any) => {
          const merged = { ...(prev || {}), ...me }
          try {
            localStorage.setItem("krishimitra_user", JSON.stringify(merged))
          } catch {}
          return merged
        })
        setAuthStatus("authorized")
      } catch (err: any) {
        if (!active || controller.signal.aborted || err?.name === "AbortError") return
        setAuthStatus("authorized")
      }
    }

    const syncUser = () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const stored = localStorage.getItem("krishimitra_user")
      if (!token || !stored) {
        redirectToLogin()
        return
      }
      try {
        setCurrentUser(JSON.parse(stored))
      } catch {}
    }

    verifyAuth()
    window.addEventListener("profileUpdated", syncUser)
    window.addEventListener("authExpired", redirectToLogin)
    window.addEventListener("storage", syncUser)
    return () => {
      active = false
      controller.abort()
      window.removeEventListener("profileUpdated", syncUser)
      window.removeEventListener("authExpired", redirectToLogin)
      window.removeEventListener("storage", syncUser)
    }
  }, [pathname, router])

  const handleLogout = () => {
    clearAuthSession()
    router.replace("/login")
  }

  const cleanName = currentUser?.name?.replace(/\s*\([^)]*\)/g, "") || t("roles.farmer")
  const userInitials = cleanName
    ? cleanName.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
    : "KM"
  const roleLabel = t(`roles.${currentUser?.role || "farmer"}`)

  const getPillarLabel = (id: string) => {
    if (id === "weather") {
      return lang === "mr" ? "हवामान अंदाज" : lang === "hi" ? "मौसम पूर्वानुमान" : "Weather Forecast"
    }
    if (id === "mandi") {
      return lang === "mr" ? "APMC बाजारभाव" : lang === "hi" ? "APMC मंडी भाव" : "Mandi Prices"
    }
    return t(`sidebar.${id}`)
  }

  const getPillarDesc = (id: string) => {
    if (id === "weather") {
      return lang === "mr" ? "७ दिवसांचा अंदाज व फवारणी सल्ला" : lang === "hi" ? "7-दिन पूर्वानुमान व छिड़काव सलाह" : "7-day forecast & spray window"
    }
    if (id === "mandi") {
      return lang === "mr" ? "थेट बाजारभाव व दर चार्ट" : lang === "hi" ? "लाइव मंडी दरें और रुझान" : "Live APMC rates & price trends"
    }
    return t(`sidebar.${id}Desc`)
  }

  if (authStatus !== "authorized") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 gap-4">
        <BrandLogo size="lg" badge="AI" />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>
            {lang === "mr"
              ? "खाते सुरक्षितपणे तपासत आहे..."
              : lang === "hi"
                ? "खाता सुरक्षित रूप से सत्यापित किया जा रहा है..."
                : "Verifying authenticated session..."}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-72 lg:flex-col bg-sidebar border-r border-sidebar-border print:hidden">
        <SidebarContent
          pathname={pathname}
          lang={lang}
          setLang={setLang}
          t={t}
          currentUser={currentUser}
          cleanName={cleanName}
          userInitials={userInitials}
          roleLabel={roleLabel}
          getPillarLabel={getPillarLabel}
          getPillarDesc={getPillarDesc}
          onNavigate={() => setIsMobileOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-4 print:hidden">
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <BrandLogo size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          <LanguageSwitcher lang={lang} setLang={setLang} />
          <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetTitle className="sr-only">Dashboard Menu</SheetTitle>
              <SheetDescription className="sr-only">Navigation sidebar</SheetDescription>
              <SidebarContent
                pathname={pathname}
                lang={lang}
                setLang={setLang}
                t={t}
                currentUser={currentUser}
                cleanName={cleanName}
                userInitials={userInitials}
                roleLabel={roleLabel}
                getPillarLabel={getPillarLabel}
                getPillarDesc={getPillarDesc}
                onNavigate={() => setIsMobileOpen(false)}
                onLogout={handleLogout}
              />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Main Content */}
      <main className="lg:pl-72 pt-16 lg:pt-0 pb-24 min-h-screen min-w-0 overflow-x-hidden print:pl-0 print:pt-0 print:pb-0">{children}</main>
    </div>
  )
}
