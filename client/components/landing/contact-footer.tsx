"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { 
  Leaf, 
  Mail, 
  Phone, 
  MapPin, 
  Send, 
  Facebook, 
  Twitter, 
  Instagram, 
  Youtube, 
  ArrowRight,
  CheckCircle2
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"

const quickActionLinks = [
  { icon: Mail, href: "mailto:support@krishimitra.ai", label: "Email Support" },
  { icon: Phone, href: "tel:18001801551", label: "Kisan Call Center 1800-180-1551" },
  { icon: MapPin, href: "/dashboard/weather", label: "Maharashtra Weather" },
  { icon: Leaf, href: "/dashboard/mandi", label: "Live Mandi Rates" }
]

export function ContactSection() {
  const { t } = useLanguage()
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
    <section id="contact" className="py-20 lg:py-32 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <Badge variant="outline" className="mb-4 bg-primary/5 text-primary border-primary/20">
            {t("landing.contactBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6 text-balance">
            {t("landing.contactTitle")}
          </h2>
          <p className="text-lg text-muted-foreground text-pretty">
            {t("landing.contactSubtitle")}
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Contact Form */}
          <Card className="border-border/50">
            <CardContent className="p-6 sm:p-8">
              {sent ? (
                <div className="p-8 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-primary mx-auto" />
                  <p className="font-semibold text-lg text-foreground">{t("landing.contactSuccess")}</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label htmlFor="contact-name" className="text-sm font-medium text-foreground">{t("landing.contactNameLabel")}</label>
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
                      <label htmlFor="contact-phone" className="text-sm font-medium text-foreground">{t("landing.contactPhoneLabel")}</label>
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
                    <label htmlFor="contact-email" className="text-sm font-medium text-foreground">{t("landing.contactEmailLabel")}</label>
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
                    <label htmlFor="contact-message" className="text-sm font-medium text-foreground">{t("landing.contactMessageLabel")}</label>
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
                  <Button className="w-full bg-primary hover:bg-primary/90">
                    {t("landing.sendMessage")}
                    <Send className="ml-2 w-4 h-4" />
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Contact Info */}
          <div className="space-y-6">
            <Card className="border-border/50">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactEmailLabel")}</h3>
                    <p className="text-muted-foreground">support@krishimitra.ai</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Phone className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactPhoneLabel")}</h3>
                    <p className="text-muted-foreground">{t("landing.contactHelpline")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-card-foreground mb-1">{t("landing.contactBadge")}</h3>
                    <p className="text-muted-foreground">{t("landing.contactOfficeInfo")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* CTA Card */}
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-6">
                <h3 className="font-semibold text-card-foreground mb-2">{t("landing.ctaPrimary")}</h3>
                <p className="text-sm text-muted-foreground mb-4">{t("landing.heroSubtitle")}</p>
                <Link href="/register">
                  <Button className="bg-primary hover:bg-primary/90">
                    {t("nav.getStarted")}
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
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

  return (
    <footer className="bg-foreground text-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Brand */}
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                <Leaf className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-background">
                KrishiMitra AI
              </span>
            </Link>
            <p className="text-background/70 text-sm mb-6 max-w-sm">
              {t("landing.footerAboutDesc")}
            </p>
            <div className="flex items-center gap-3">
              {quickActionLinks.map((item, index) => (
                <Link
                  key={index}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  className="w-10 h-10 rounded-lg bg-background/10 hover:bg-background/20 flex items-center justify-center transition-colors"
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
                <Link href="#features" className="hover:text-background transition-colors">
                  {t("nav.features")}
                </Link>
              </li>
              <li>
                <Link href="#how-it-works" className="hover:text-background transition-colors">
                  {t("nav.howItWorks")}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-background transition-colors">
                  {t("nav.dashboard")}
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
          <p className="text-sm text-background/60">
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
