"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Menu, Languages, LayoutDashboard, ArrowRight } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { LOCALES } from "@/lib/i18n"
import { BrandLogo } from "@/components/brand-logo"
import { getRoleHomePath, useAuthSession } from "@/lib/auth-utils"

export function Navbar() {
  const { lang, setLanguage, t } = useLanguage()
  const { hydrated, isAuthenticated, user } = useAuthSession()
  const [scrolled, setScrolled] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  const navLinks = [
    { href: "#home", label: t("nav.home") },
    { href: "#showcase", label: lang === "mr" ? "प्लॅटफॉर्म पहा" : lang === "hi" ? "प्लेटफॉर्म देखें" : "Platform" },
    { href: "#features", label: t("nav.features") },
    { href: "#how-it-works", label: t("nav.howItWorks") },
    { href: "#contact", label: t("nav.contact") },
  ]
  const dashboardHref = getRoleHomePath(user?.role)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16)
    }
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-background/85 backdrop-blur-xl shadow-sm border-b border-border/70"
          : "bg-background/40 backdrop-blur-md border-b border-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          {/* Mobile Left Hamburger + Unified Brand Logo */}
          <div className="flex items-center gap-2">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild className="lg:hidden">
                <Button variant="ghost" size="icon" aria-label="Open mobile navigation menu" className="-ml-2">
                  <Menu className="w-6 h-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 sm:w-80 p-0">
                <SheetTitle className="sr-only">Mobile Navigation Menu</SheetTitle>
                <SheetDescription className="sr-only">Explore KrishiMitra features and pages</SheetDescription>
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between p-4 pr-12 border-b">
                    <Link href="/" onClick={() => setIsOpen(false)}>
                      <BrandLogo size="sm" />
                    </Link>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="gap-1 text-xs h-8">
                          <Languages className="w-3.5 h-3.5 text-primary" />
                          <span>{LOCALES[lang]?.name || "English"}</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setLanguage("en")}>English</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setLanguage("mr")}>मराठी</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setLanguage("hi")}>हिंदी</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="flex-1 overflow-y-auto py-4">
                    <div className="space-y-1 px-3">
                      {navLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors"
                        >
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 border-t space-y-2">
                    {hydrated && isAuthenticated ? (
                      <Button asChild className="w-full bg-primary hover:bg-primary/90 gap-1.5">
                        <Link href={dashboardHref} onClick={() => setIsOpen(false)}>
                          <LayoutDashboard className="w-4 h-4" />
                          <span>{t("nav.dashboard")}</span>
                        </Link>
                      </Button>
                    ) : (
                      <>
                        <Button asChild variant="outline" className="w-full">
                          <Link href="/login" onClick={() => setIsOpen(false)}>
                            {t("nav.signIn")}
                          </Link>
                        </Button>
                        <Button asChild className="w-full bg-primary hover:bg-primary/90">
                          <Link href="/register" onClick={() => setIsOpen(false)}>
                            {t("nav.getStarted")}
                          </Link>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>

            <Link href="/" className="group transition-transform duration-200 hover:scale-[1.02]">
              <BrandLogo size="md" />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-primary/5 rounded-xl transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Mobile Quick Language Switcher */}
          <div className="flex lg:hidden items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8 rounded-xl px-2.5">
                  <Languages className="w-3.5 h-3.5 text-primary" />
                  <span>{LOCALES[lang]?.name || "English"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLanguage("en")}>English</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage("mr")}>मराठी</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage("hi")}>हिंदी</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Desktop CTA & Language Picker */}
          <div className="hidden lg:flex items-center gap-2.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9 rounded-xl">
                  <Languages className="w-4 h-4 text-primary" />
                  <span>{LOCALES[lang]?.name || "English"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLanguage("en")} className="cursor-pointer">
                  English
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage("mr")} className="cursor-pointer">
                  मराठी
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage("hi")} className="cursor-pointer">
                  हिंदी
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {hydrated && isAuthenticated ? (
              <Button asChild size="sm" className="font-semibold h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 shadow-sm gap-1.5">
                <Link href={dashboardHref}>
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{t("nav.dashboard")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="font-medium h-9 px-4 rounded-xl">
                  <Link href="/login">{t("nav.signIn")}</Link>
                </Button>
                <Button asChild size="sm" className="font-semibold h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 shadow-sm">
                  <Link href="/register">{t("nav.getStarted")}</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
