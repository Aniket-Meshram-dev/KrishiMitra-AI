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
  Leaf, 
  LayoutDashboard, 
  Bot, 
  Camera, 
  Cloud, 
  Settings, 
  LogOut,
  Menu,
  ChevronRight,
  Sprout,
  FileSpreadsheet,
  Landmark,
  UserCheck,
  Globe
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"
import { LOCALES, Language } from "@/lib/i18n"

const sidebarItems = [
  { 
    href: "/dashboard", 
    id: "dashboard", 
    icon: LayoutDashboard,
  },
  { 
    href: "/dashboard/chatbot", 
    id: "chatbot", 
    icon: Bot,
    badge: "RAG"
  },
  { 
    href: "/dashboard/disease-detection", 
    id: "diseaseDetection", 
    icon: Camera,
  },
  { 
    href: "/dashboard/crop-recommendation", 
    id: "cropRecommendation", 
    icon: Sprout,
  },
  { 
    href: "/dashboard/soil-health", 
    id: "soilHealth", 
    icon: FileSpreadsheet,
  },
  { 
    href: "/dashboard/weather", 
    id: "weatherMandi", 
    icon: Cloud,
  },
  { 
    href: "/dashboard/schemes", 
    id: "schemes", 
    icon: Landmark,
  },
  { 
    href: "/dashboard/expert-consult", 
    id: "expertConsult", 
    icon: UserCheck,
  },
]

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { lang, setLang, t } = useLanguage()
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          setCurrentUser(JSON.parse(stored))
        } catch {
          // ignore
        }
      }
    }
  }, [])

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("krishimitra_token")
      localStorage.removeItem("krishimitra_user")
    }
    router.push("/login")
  }

  // Clean initials and display name (strip any historical parentheses if stored in db)
  const cleanName = currentUser?.name?.replace(/\s*\([^)]*\)/g, "") || t("roles.farmer")
  const userInitials = cleanName
    ? cleanName.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
    : "KM"

  const roleLabel = t(`roles.${currentUser?.role || "farmer"}`)

  const LanguageSwitcher = () => (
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
            {LOCALES[l].name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo & Language Switcher */}
      <div className="p-4 border-b border-sidebar-border flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <Leaf className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <span className="text-lg font-bold text-sidebar-foreground">KrishiMitra</span>
            <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">AI</Badge>
          </div>
        </Link>
        <LanguageSwitcher />
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 py-4">
        <nav className="px-3 space-y-1">
          {sidebarItems.map((link) => {
            const isActive = pathname === link.href
            const label = t(`sidebar.${link.id}`)
            const desc = t(`sidebar.${link.id}Desc`)

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group",
                  isActive 
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                )}
              >
                <link.icon className={cn(
                  "w-5 h-5 flex-shrink-0",
                  isActive ? "text-sidebar-primary-foreground" : "text-muted-foreground group-hover:text-sidebar-foreground"
                )} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span>{label}</span>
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
                  <p className={cn(
                    "text-xs truncate",
                    isActive ? "text-sidebar-primary-foreground/70" : "text-muted-foreground"
                  )}>
                    {desc}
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

      {/* User Section */}
      <div className="p-4 border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start gap-3 px-3 py-6 h-auto hover:bg-sidebar-accent">
              <Avatar className="w-10 h-10 border border-primary/20">
                <AvatarFallback className="bg-primary/10 text-primary font-bold">{userInitials}</AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-sidebar-foreground truncate">
                    {cleanName}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="outline" className="text-[10px] py-0 px-1 capitalize">
                    {roleLabel}
                  </Badge>
                  <span className="truncate">{currentUser?.district ? t(`districts.${currentUser.district}`) || currentUser.district : t("districts.Nashik")}</span>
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
            {currentUser?.role === "admin" && (
              <DropdownMenuItem onClick={() => router.push("/admin")}>
                <Settings className="mr-2 h-4 w-4" />
                {t("sidebar.admin")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => router.push("/dashboard/expert-consult")}>
              <UserCheck className="mr-2 h-4 w-4" />
              {t("sidebar.expertConsult")}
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
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-72 lg:flex-col bg-sidebar border-r border-sidebar-border">
        <SidebarContent />
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Leaf className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold">KrishiMitra AI</span>
        </Link>
        
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetTitle className="sr-only">Dashboard Menu</SheetTitle>
              <SheetDescription className="sr-only">Navigation sidebar</SheetDescription>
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
