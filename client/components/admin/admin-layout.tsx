"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  Bell, 
  Shield,
  Languages
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"
import { apiClient } from "@/lib/api-client"
import { clearAuthSession } from "@/lib/auth-utils"

interface AdminLayoutProps {
  children: React.ReactNode
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { t, language, setLanguage } = useLanguage()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null)

  const adminSidebarLinks = [
    { 
      href: "/admin", 
      label: t("admin.title"), 
      icon: LayoutDashboard,
      description: t("admin.overviewDesc")
    },
    { 
      href: "/admin/farmers", 
      label: t("admin.farmersLink"), 
      icon: Users,
      description: t("admin.farmersDesc"),
      badge: "1.2K"
    },
    { 
      href: "/admin/officers", 
      label: t("admin.officersLink", "Extension Officers"), 
      icon: UserCheck,
      description: t("admin.officersDesc", "Provision & manage officers")
    },
    { 
      href: "/admin/queries", 
      label: t("admin.queriesLink"), 
      icon: MessageSquare,
      description: t("admin.queriesDesc"),
      badge: "24"
    },
    { 
      href: "/admin/advisories", 
      label: t("admin.advisoriesLink"), 
      icon: FileText,
      description: t("admin.advisoriesDesc")
    },
    { 
      href: "/admin/reports", 
      label: t("admin.reportsLink"), 
      icon: BarChart3,
      description: t("admin.reportsDesc")
    },
    { 
      href: "/admin/settings", 
      label: t("admin.settingsLink"), 
      icon: Settings,
      description: t("admin.settingsDesc")
    },
  ]

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const verifyAdmin = async () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const stored = localStorage.getItem("krishimitra_user")
      if (!token || !stored) {
        if (!active) return
        clearAuthSession()
        setIsAuthorized(false)
        router.replace("/login?next=%2Fadmin")
        return
      }

      try {
        const parsed = JSON.parse(stored)
        if (active && parsed?.role === "admin") {
          setCurrentUser(parsed)
        }
      } catch {}

      try {
        const me = await apiClient.getMe(controller.signal)
        if (!active || controller.signal.aborted) return
        if (!me) {
          clearAuthSession()
          setIsAuthorized(false)
          router.replace("/login?next=%2Fadmin")
          return
        }
        setCurrentUser(me)
        if (me.role !== "admin") {
          setIsAuthorized(false)
          router.replace("/dashboard")
          return
        }
        setIsAuthorized(true)
      } catch (err: any) {
        if (!active || controller.signal.aborted || err?.name === "AbortError") return
        const fallbackStored = localStorage.getItem("krishimitra_user")
        try {
          const parsed = fallbackStored ? JSON.parse(fallbackStored) : null
          if (parsed?.role === "admin" && localStorage.getItem("krishimitra_token")) {
            setCurrentUser(parsed)
            setIsAuthorized(true)
            return
          }
        } catch {}
        clearAuthSession()
        setIsAuthorized(false)
        router.replace("/login?next=%2Fadmin")
      }
    }
    verifyAdmin()
    return () => {
      active = false
      controller.abort()
    }
  }, [router])

  const handleLogout = () => {
    clearAuthSession()
    router.replace("/login")
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-foreground text-background">
      {/* Logo */}
      <div className="p-4 border-b border-background/10 flex items-center justify-between">
        <Link href="/admin" className="hover:opacity-90 transition-opacity">
          <BrandLogo size="md" inverted badge={t("roles.admin")} />
        </Link>
      </div>

      {/* Language Switcher in Admin Sidebar */}
      <div className="px-4 py-2 border-b border-background/10">
        <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
          <SelectTrigger className="w-full h-8 text-xs bg-background/10 border-background/20 text-background">
            <Languages className="w-3.5 h-3.5 mr-1 text-primary" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="mr">मराठी</SelectItem>
            <SelectItem value="hi">हिंदी</SelectItem>
            <SelectItem value="en">English</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 py-4">
        <nav className="px-3 space-y-1">
          {adminSidebarLinks.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-background/70 hover:bg-background/10 hover:text-background"
                )}
              >
                <link.icon className={cn(
                  "w-5 h-5 flex-shrink-0",
                  isActive ? "text-primary-foreground" : "text-background/50 group-hover:text-background"
                )} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate">{link.label}</span>
                    {link.badge && (
                      <Badge 
                        variant="secondary" 
                        className={cn(
                          "text-[10px] px-1.5 py-0",
                          isActive 
                            ? "bg-primary-foreground/20 text-primary-foreground border-0" 
                            : "bg-background/20 text-background/80 border-0"
                        )}
                      >
                        {link.badge}
                      </Badge>
                    )}
                  </div>
                  <p className={cn(
                    "text-xs truncate",
                    isActive ? "text-primary-foreground/70" : "text-background/50"
                  )}>
                    {link.description}
                  </p>
                </div>
                <ChevronRight className={cn(
                  "w-4 h-4 opacity-0 -translate-x-2 transition-all",
                  isActive && "opacity-100 translate-x-0"
                )} />
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      {/* Admin User Section */}
      <div className="p-4 border-t border-background/10">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start gap-3 px-3 py-6 h-auto hover:bg-background/10 text-background">
              <Avatar className="w-10 h-10 border border-primary">
                <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                  {currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : "AD"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left min-w-0">
                <p className="text-sm font-semibold text-background truncate">
                  {currentUser?.name ? currentUser.name.replace(/\s*\([^)]*\)/g, "") : "System Administrator"}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-background/60">
                  <Badge variant="outline" className="text-[10px] py-0 px-1 border-primary/40 text-primary">
                    {t("roles.admin")}
                  </Badge>
                  <span className="truncate">{currentUser?.phone || "+91 9876543212"}</span>
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="font-semibold text-xs">{currentUser?.name ? currentUser.name.replace(/\s*\([^)]*\)/g, "") : "System Administrator"}</p>
                <p className="text-[11px] text-muted-foreground">{currentUser?.phone || "+91 9876543212"}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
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

  if (isAuthorized !== true) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8 animate-pulse" />
          </div>
          <h2 className="text-xl font-bold text-foreground">
            {isAuthorized === false ? t("statuses.rejected") : t("common.loading", "Verifying access...")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isAuthorized === false ? t("common.noData") : t("auth.signInSubtitle")}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-72 lg:flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 h-16 bg-foreground text-background flex items-center justify-between px-4">
        <Link href="/admin" className="hover:opacity-90 transition-opacity">
          <BrandLogo size="sm" inverted />
        </Link>

        <div className="flex items-center gap-2">
          <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
            <SelectTrigger className="w-auto min-w-[112px] h-8 px-2.5 text-xs bg-background/10 border-background/20 text-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mr">मराठी</SelectItem>
              <SelectItem value="hi">हिंदी</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
          <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-background hover:bg-background/10">
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 border-0">
              <SheetTitle className="sr-only">Admin Navigation Menu</SheetTitle>
              <SheetDescription className="sr-only">Platform administration and analytics</SheetDescription>
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Main Content */}
      <main className="lg:pl-72 pt-16 lg:pt-0 min-h-screen">
        {children}
      </main>
    </div>
  )
}
