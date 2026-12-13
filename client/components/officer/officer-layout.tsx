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
  Stethoscope,
  MessageSquare,
  Bell,
  Sprout,
  User as UserIcon,
  Camera,
  FileSpreadsheet,
  Cloud,
  TrendingUp,
  LogOut,
  Menu,
  ChevronRight,
  Globe,
  LayoutDashboard,
  ShieldCheck,
  MapPin,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { useLanguage } from "@/lib/language-context"
import { LOCALES, Language } from "@/lib/i18n"
import { apiClient } from "@/lib/api-client"
import { clearAuthSession } from "@/lib/auth-utils"

interface OfficerLayoutProps {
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

export function OfficerLayout({ children }: OfficerLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { language, setLanguage, t } = useLanguage()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [counts, setCounts] = useState<{
    pending_queue?: number
    district_active_advisories?: number
    district_farmers_count?: number
  } | null>(null)

  const refreshSidebarCounts = useCallback(async () => {
    try {
      const ov = await apiClient.getOfficerOverview(language)
      if (ov?.kpis) {
        setCounts({
          pending_queue:
            Number(ov.kpis.assigned_pending || 0) + Number(ov.kpis.district_pending_unassigned || 0),
          district_active_advisories: Number(ov.kpis.district_active_advisories || 0),
          district_farmers_count: Number(ov.kpis.district_farmers_count || 0),
        })
      }
      if (ov?.officer) {
        setCurrentUser((prev: any) => ({ ...(prev || {}), ...ov.officer }))
      }
    } catch {}
  }, [language])

  useEffect(() => {
    let active = true
    const syncOfficer = () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const stored = localStorage.getItem("krishimitra_user")
      if (!token || !stored) {
        if (!active) return
        clearAuthSession()
        router.replace("/login?next=%2Fofficer")
        return
      }
      try {
        const parsed = JSON.parse(stored)
        if (!active) return
        if (parsed?.role !== "officer" && parsed?.role !== "admin") {
          router.replace("/dashboard")
          return
        }
        setCurrentUser(parsed)
      } catch {
        clearAuthSession()
        router.replace("/login?next=%2Fofficer")
      }
    }

    syncOfficer()
    refreshSidebarCounts()

    window.addEventListener("profileUpdated", syncOfficer)
    window.addEventListener("authExpired", syncOfficer)
    window.addEventListener("storage", syncOfficer)
    window.addEventListener("officerUpdated", refreshSidebarCounts)
    return () => {
      active = false
      window.removeEventListener("profileUpdated", syncOfficer)
      window.removeEventListener("authExpired", syncOfficer)
      window.removeEventListener("storage", syncOfficer)
      window.removeEventListener("officerUpdated", refreshSidebarCounts)
    }
  }, [router, refreshSidebarCounts])

  const officerNavLinks = [
    {
      href: "/officer",
      label: language === "mr" ? "अधिकारी कक्ष" : language === "hi" ? "अधिकारी डेस्क" : "Officer Desk",
      description: language === "mr" ? "जिल्हा आढावा व प्राधान्य कामे" : language === "hi" ? "जिला सारांश व प्राथमिकता कार्य" : "Summary & priority queue",
      icon: LayoutDashboard,
    },
    {
      href: "/officer/queries",
      label: language === "mr" ? "शेतकरी प्रश्न व उत्तरे" : language === "hi" ? "किसान सवाल व जवाब" : "Farmer Consultations",
      description: language === "mr" ? "फोटो तपासा व उपाय लिहा" : language === "hi" ? "फ़ोटो जांचें व सलाह लिखें" : "Review & prescribe treatments",
      icon: MessageSquare,
      badge: typeof counts?.pending_queue === "number" && counts.pending_queue > 0 ? String(counts.pending_queue) : undefined,
    },
    {
      href: "/officer/advisories",
      label: language === "mr" ? "जिल्हा पीक व हवामान सूचना" : language === "hi" ? "जिला फसल व मौसम सूचना" : "Crop & Weather Alerts",
      description: language === "mr" ? "शेतकऱ्यांना सूचना पाठवा" : language === "hi" ? "किसानों को सूचना भेजें" : "Broadcast district advisories",
      icon: Bell,
      badge:
        typeof counts?.district_active_advisories === "number" && counts.district_active_advisories > 0
          ? String(counts.district_active_advisories)
          : undefined,
    },
    {
      href: "/officer/surveillance",
      label: language === "mr" ? "जिल्हा पीक व रोग पाहणी" : language === "hi" ? "जिला फसल व रोग निगरानी" : "Field Surveillance",
      description: language === "mr" ? "जिल्ह्यातील पिके, माती व शेतकरी" : language === "hi" ? "जिले की फसलें, मिट्टी व किसान" : "District crops, diseases & farmers",
      icon: Sprout,
      badge:
        typeof counts?.district_farmers_count === "number" ? String(counts.district_farmers_count) : undefined,
    },
    {
      href: "/officer/profile",
      label: language === "mr" ? "अधिकारी प्रोफाइल" : language === "hi" ? "अधिकारी प्रोफ़ाइल" : "Officer Profile",
      description: language === "mr" ? "कार्यक्षेत्र व पासवर्ड सेटिंग्ज" : language === "hi" ? "कार्यक्षेत्र व पासवर्ड सेटिंग्स" : "Account, district & security",
      icon: UserIcon,
    },
  ]

  const referenceTools = [
    {
      href: "/dashboard/disease-detection",
      label: language === "mr" ? "रोग स्कॅनर AI" : language === "hi" ? "रोग स्कैनर AI" : "Disease Scanner AI",
      icon: Camera,
    },
    {
      href: "/dashboard/soil-health",
      label: language === "mr" ? "माती आरोग्य व खत" : language === "hi" ? "मृदा स्वास्थ्य व खाद" : "Soil Health & NPK",
      icon: FileSpreadsheet,
    },
    {
      href: "/dashboard/crop-recommendation",
      label: language === "mr" ? "पीक सल्लागार ML" : language === "hi" ? "फसल सलाहकार ML" : "Crop Advisory ML",
      icon: Sprout,
    },
    {
      href: "/dashboard/weather",
      label: language === "mr" ? "जिल्हा हवामान व फवारणी" : language === "hi" ? "जिला मौसम व छिड़काव" : "Weather & Spray",
      icon: Cloud,
    },
    {
      href: "/dashboard/mandi",
      label: language === "mr" ? "APMC बाजारभाव" : language === "hi" ? "APMC मंडी भाव" : "APMC Mandi Rates",
      icon: TrendingUp,
    },
  ]

  const handleLogout = () => {
    clearAuthSession()
    router.replace("/login")
  }

  const cleanName =
    currentUser?.name?.replace(/\s*\([^)]*\)/g, "") ||
    (language === "mr" ? "कृषी अधिकारी" : language === "hi" ? "कृषि अधिकारी" : "Extension Officer")
  const userInitials = cleanName
    ? cleanName
        .split(" ")
        .map((n: string) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "EO"

  const roleBadgeLabel =
    currentUser?.role === "admin"
      ? t("roles.admin")
      : language === "mr"
        ? "कृषी अधिकारी"
        : language === "hi"
          ? "कृषि अधिकारी"
          : "Extension Officer"

  const renderSidebar = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Brand Header */}
      <div className="p-4 border-b border-sidebar-border flex items-center justify-between gap-2 shrink-0">
        <Link href="/officer" className="hover:opacity-90 transition-opacity min-w-0">
          <BrandLogo size="sm" />
        </Link>
        <LanguageSwitcher language={language} setLanguage={setLanguage} />
      </div>

      {/* Navigation */}
      <div className="flex-1 min-h-0 overflow-y-auto py-3">
        <nav className="px-3 space-y-1 pb-2">
          {officerNavLinks.map((link) => {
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

        {/* Field Diagnostic Reference Tools */}
        <div className="px-3 pt-3 mt-2 border-t border-sidebar-border/70 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {language === "mr" ? "क्षेत्रीय तपासणी साधने" : language === "hi" ? "फील्ड जांच उपकरण" : "Field Reference Tools"}
          </p>
          {referenceTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              onClick={onNavigate}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
            >
              <tool.icon className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate">{tool.label}</span>
            </Link>
          ))}
        </div>

        {/* Admin Quick Return if an Admin is inspecting Officer Portal */}
        {currentUser?.role === "admin" && (
          <div className="px-3 pt-3 mt-2 border-t border-sidebar-border/70 space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {language === "mr" ? "इतर विभाग" : language === "hi" ? "अन्य पोर्टल" : "Quick Switch"}
            </p>
            <Link
              href="/admin"
              onClick={onNavigate}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {language === "mr" ? "प्रशासक पॅनेल" : language === "hi" ? "एडमिन पैनल" : "Admin Console"}
              </span>
            </Link>
          </div>
        )}
      </div>

      {/* Officer Profile Section */}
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
                  <Badge variant="outline" className="text-[10px] py-0 px-1 border-primary/30 text-primary shrink-0">
                    {roleBadgeLabel}
                  </Badge>
                  <span className="truncate">
                    {currentUser?.district_label ||
                      (currentUser?.district
                        ? t(`districts.${currentUser.district}`, currentUser.district)
                        : "")}
                  </span>
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="font-semibold text-xs">{cleanName}</p>
                <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>
                    {currentUser?.district_label || currentUser?.district || "Maharashtra"}
                    {currentUser?.department_id ? ` · ${currentUser.department_id}` : ""}
                  </span>
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer font-medium">
              <Link href="/officer/profile" onClick={onNavigate}>
                <UserIcon className="mr-2 h-4 w-4 text-primary" />
                <span>{language === "mr" ? "अधिकारी प्रोफाइल" : language === "hi" ? "अधिकारी प्रोफ़ाइल" : "Officer Profile"}</span>
              </Link>
            </DropdownMenuItem>
            {currentUser?.role === "admin" && (
              <DropdownMenuItem onClick={() => router.push("/admin")} className="cursor-pointer">
                <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                <span>{language === "mr" ? "प्रशासक पॅनेल" : language === "hi" ? "एडमिन पैनल" : "Admin Console"}</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive font-medium cursor-pointer" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>{t("nav.signOut")}</span>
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
              <Button variant="ghost" size="icon" aria-label="Open officer navigation sidebar" className="-ml-1 shrink-0">
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 bg-sidebar border-r border-sidebar-border">
              <SheetTitle className="sr-only">Officer Portal Navigation</SheetTitle>
              <SheetDescription className="sr-only">KVK and Agricultural Officer desk navigation</SheetDescription>
              {renderSidebar(() => setIsMobileOpen(false))}
            </SheetContent>
          </Sheet>

          <Link href="/officer" className="hover:opacity-90 transition-opacity shrink-0">
            <BrandLogo
              size="sm"
              badge={language === "mr" ? "अधिकारी" : language === "hi" ? "अधिकारी" : "Officer"}
            />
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
