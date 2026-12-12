"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { motion, useReducedMotion } from "framer-motion"
import {
  Leaf,
  Mail,
  Phone,
  MapPin,
  Send,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { BrandLogo } from "@/components/brand-logo"
import { getRoleHomePath, useAuthSession } from "@/lib/auth-utils"

const quickActionLinks = [
  { icon: Mail, href: "mailto:support@krishimitra.ai", label: "Email Support" },
  { icon: Phone, href: "tel:18001801551", label: "Kisan Call Centre 1800-180-1551" },
  { icon: MapPin, href: "/login?next=%2Fdashboard%2Fweather", label: "Maharashtra Weather" },
  { icon: Leaf, href: "/login?next=%2Fdashboard%2Fmandi", label: "Live Mandi Rates" },
]

export function ContactSection() {
  const { t } = useLanguage()
  const { hydrated, isAuthenticated, user, portalHref } = useAuthSession()
  const shouldReduceMotion = useReducedMotion()
  const [sent, setSent] = useState(false)
  const [contactName, setContactName] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [contactMessage, setContactMessage] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const subject = encodeURIComponent(`KrishiMitra AI Inquiry from ${contactName.trim() || "Farmer"}`)
    const body = encodeURIComponent(
      `Name: ${contactName}\nPhone: ${contactPhone}\nEmail: ${contactEmail}\n\nMessage:\n${contactMessage}`
    )
    if (typeof window !== "undefined") {
      window.location.href = `mailto:support@krishimitra.ai?subject=${subject}&body=${body}`
    }
    setSent(true)
  }

  return (
    <section id="contact" className="py-20 lg:py-28 bg-muted/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          className="text-center max-w-3xl mx-auto mb-14"
          initial={shouldReduceMotion ? false : { opacity: 1, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.45 }}
        >
          <Badge variant="pill" className="mb-4 px-3.5 py-1">
            {t("landing.contactBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-5 text-balance tracking-tight">
            {t("landing.contactTitle")}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground text-pretty">
            {t("landing.contactSubtitle")}
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Contact Form */}
          <Card className="border-border/60 rounded-2xl shadow-sm">
            <CardContent className="p-6 sm:p-8">
              {sent ? (
                <div className="p-8 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-primary mx-auto" />
                  <p className="font-semibold text-lg text-foreground">{t("landing.contactSuccess")}</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label htmlFor="contact-name" className="text-sm font-medium text-foreground">
                        {t("landing.contactNameLabel")}
                      </label>
                      <Input
                        id="contact-name"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={t("landing.namePlaceholder")}
                        className="bg-background"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="contact-phone" className="text-sm font-medium text-foreground">
                        {t("landing.contactPhoneLabel")}
                      </label>
                      <Input
                        id="contact-phone"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder={t("landing.phonePlaceholder")}
                        className="bg-background"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="contact-email" className="text-sm font-medium text-foreground">
                      {t("landing.contactEmailLabel")}
                    </label>
                    <Input
                      id="contact-email"
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="bg-background"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="contact-message" className="text-sm font-medium text-foreground">
                      {t("landing.contactMessageLabel")}
                    </label>
                    <Textarea
                      id="contact-message"
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder={t("landing.messagePlaceholder")}
                      rows={5}
                      className="bg-background resize-none"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    {t("landing.sendMessage")}
                    <Send className="ml-2 w-4 h-4" />
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Contact Info Cards */}
          <div className="space-y-5">
            <a href="mailto:support@krishimitra.ai" className="block">
              <Card className="border-border/60 rounded-2xl hover:border-primary/40 transition-colors">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                      <Mail className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactEmailLabel")}</h3>
                      <p className="text-muted-foreground text-sm">support@krishimitra.ai</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </a>

            <a href="tel:18001801551" className="block">
              <Card className="border-border/60 rounded-2xl hover:border-primary/40 transition-colors">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                      <Phone className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactPhoneLabel")}</h3>
                      <p className="text-muted-foreground text-sm">{t("landing.contactHelpline")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </a>

            <Card className="border-border/60 rounded-2xl">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactBadge")}</h3>
                    <p className="text-muted-foreground text-sm">{t("landing.contactOfficeInfo")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Primary CTA Card */}
            <Card className="border-primary/25 bg-primary/5 rounded-2xl">
              <CardContent className="p-6 space-y-4">
                <div>
                  <h3 className="font-semibold text-card-foreground mb-1.5">{t("landing.ctaPrimary")}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t("landing.heroSubtitle")}</p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button asChild>
                    <Link href={hydrated && isAuthenticated ? getRoleHomePath(user?.role) : "/register"}>
                      {hydrated && isAuthenticated ? t("nav.dashboard") : t("nav.getStarted")}
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={portalHref("/dashboard/help")}>
                      <HelpCircle className="w-4 h-4 mr-1.5 text-primary" />
                      {t("landing.feat12Title")}
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  const { t } = useLanguage()
  const { hydrated, isAuthenticated, user, portalHref } = useAuthSession()
  const footerLinks = [
    { icon: Mail, href: "mailto:support@krishimitra.ai", label: "Email Support" },
    { icon: Phone, href: "tel:18001801551", label: "Kisan Call Centre 1800-180-1551" },
    { icon: MapPin, href: portalHref("/dashboard/weather"), label: "Maharashtra Weather" },
    { icon: Leaf, href: portalHref("/dashboard/mandi"), label: "Live Mandi Rates" },
  ]

  return (
    <footer className="bg-foreground text-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Unified Brand Logo */}
          <div className="col-span-2">
            <Link href="/" className="inline-flex mb-4 hover:opacity-90 transition-opacity">
              <BrandLogo size="md" inverted />
            </Link>
            <p className="text-background/70 text-sm mb-6 max-w-sm leading-relaxed">
              {t("landing.footerAboutDesc")}
            </p>
            <div className="flex items-center gap-3">
              {footerLinks.map((item, index) => (
                <Link
                  key={index}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  className="w-10 h-10 rounded-xl bg-background/10 hover:bg-background/20 flex items-center justify-center transition-colors"
                >
                  <item.icon className="w-5 h-5" />
                </Link>
              ))}
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-semibold text-background mb-4">{t("landing.footerQuickLinks")}</h4>
            <ul className="space-y-3 text-sm text-background/70">
              <li>
                <Link href="#showcase" className="hover:text-background transition-colors">
                  {t("nav.features")}
                </Link>
              </li>
              <li>
                <Link href="#how-it-works" className="hover:text-background transition-colors">
                  {t("nav.howItWorks")}
                </Link>
              </li>
              <li>
                <Link
                  href={hydrated && isAuthenticated ? getRoleHomePath(user?.role) : "/login"}
                  className="hover:text-background transition-colors"
                >
                  {hydrated && isAuthenticated ? t("nav.dashboard") : t("nav.signIn")}
                </Link>
              </li>
              <li>
                <Link
                  href={hydrated && isAuthenticated ? "/dashboard/help" : "/register"}
                  className="hover:text-background transition-colors"
                >
                  {hydrated && isAuthenticated ? t("landing.feat12Title") : t("nav.getStarted")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-background mb-4">{t("landing.footerLegal")}</h4>
            <ul className="space-y-3 text-sm text-background/70">
              <li>
                <span className="cursor-pointer hover:text-background transition-colors">
                  {t("landing.footerPrivacy")}
                </span>
              </li>
              <li>
                <span className="cursor-pointer hover:text-background transition-colors">
                  {t("landing.footerTerms")}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-background/10 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-background/60 text-center sm:text-left">
            {t("landing.footerRights")}
          </p>
          <p className="text-sm text-background/60">
            KrishiMitra AI • Maharashtra
          </p>
        </div>
      </div>
    </footer>
  )
}
