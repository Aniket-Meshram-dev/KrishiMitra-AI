"use client"

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { motion, useReducedMotion } from "framer-motion"
import {
  Bot,
  Camera,
  Cloud,
  TrendingUp,
  Mic,
  Languages,
  LayoutDashboard,
  Shield,
  History,
  Bell,
  Smartphone,
  HelpCircle,
  ArrowUpRight,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { useAuthSession } from "@/lib/auth-utils"

export function FeaturesSection() {
  const { t } = useLanguage()
  const { portalHref } = useAuthSession()
  const shouldReduceMotion = useReducedMotion()

  const features = [
    {
      icon: Bot,
      href: "/dashboard/chatbot",
      title: t("landing.feat1Title"),
      description: t("landing.feat1Desc"),
      badge: t("landing.feat1Badge"),
      color: "bg-primary/10 text-primary",
      badgeColor: "bg-primary/10 text-primary border-primary/20",
    },
    {
      icon: Camera,
      href: "/dashboard/disease-detection",
      title: t("landing.feat2Title"),
      description: t("landing.feat2Desc"),
      badge: t("landing.feat2Badge"),
      color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      badgeColor: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    },
    {
      icon: Cloud,
      href: "/dashboard/weather",
      title: t("landing.feat3Title"),
      description: t("landing.feat3Desc"),
      badge: t("landing.feat3Badge"),
      color: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
      badgeColor: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
    },
    {
      icon: TrendingUp,
      href: "/dashboard/mandi",
      title: t("landing.feat4Title"),
      description: t("landing.feat4Desc"),
      badge: t("landing.feat4Badge"),
      color: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
      badgeColor: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    },
    {
      icon: Mic,
      href: "/dashboard/chatbot",
      title: t("landing.feat5Title"),
      description: t("landing.feat5Desc"),
      badge: t("landing.feat5Badge"),
      color: "bg-primary/10 text-primary",
      badgeColor: "bg-primary/10 text-primary border-primary/20",
    },
    {
      icon: Languages,
      href: "/dashboard/profile",
      title: t("landing.feat6Title"),
      description: t("landing.feat6Desc"),
      badge: t("landing.feat6Badge"),
      color: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
      badgeColor: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
    },
    {
      icon: LayoutDashboard,
      href: "/dashboard",
      title: t("landing.feat7Title"),
      description: t("landing.feat7Desc"),
      badge: t("landing.feat7Badge"),
      color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      badgeColor: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    },
    {
      icon: Shield,
      href: "/dashboard/expert-consult",
      title: t("landing.feat8Title"),
      description: t("landing.feat8Desc"),
      badge: t("landing.feat8Badge"),
      color: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
      badgeColor: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    },
    {
      icon: History,
      href: "/dashboard/queries",
      title: t("landing.feat9Title"),
      description: t("landing.feat9Desc"),
      badge: t("landing.feat9Badge"),
      color: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
      badgeColor: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
    },
    {
      icon: Bell,
      href: "/dashboard",
      title: t("landing.feat10Title"),
      description: t("landing.feat10Desc"),
      badge: t("landing.feat10Badge"),
      color: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
      badgeColor: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    },
    {
      icon: HelpCircle,
      href: "/dashboard/help",
      title: t("landing.feat12Title"),
      description: t("landing.feat12Desc"),
      badge: t("landing.feat12Badge"),
      color: "bg-primary/10 text-primary",
      badgeColor: "bg-primary/10 text-primary border-primary/20",
    },
    {
      icon: Smartphone,
      href: "/dashboard/help",
      title: t("landing.pwaReady"),
      description: t("landing.installPhone"),
      badge: t("pwa.installBtn"),
      color: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
      badgeColor: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
    },
  ]

  return (
    <section id="features" className="py-20 lg:py-28 bg-muted/35 relative">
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
            {t("landing.featuresBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-5 text-balance tracking-tight">
            {t("landing.featuresTitle")}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground text-pretty">
            {t("landing.featuresSubtitle")}
          </p>
        </motion.div>

        {/* Balanced 12-Card (4x3) Features Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              initial={shouldReduceMotion ? false : { opacity: 1, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.38, delay: (index % 3) * 0.05 }}
              className="min-w-0"
            >
              <Link href={portalHref(feature.href)} className="block h-full">
                <Card className="group relative overflow-hidden border-border/60 bg-card hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 h-full rounded-2xl">
                  <CardContent className="p-6 flex flex-col h-full">
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <div
                        className={`w-12 h-12 rounded-2xl ${feature.color} flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shrink-0`}
                      >
                        <feature.icon className="w-6 h-6" />
                      </div>
                      <Badge variant="outline" className={`text-xs ${feature.badgeColor}`}>
                        {feature.badge}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-semibold text-card-foreground mb-2 group-hover:text-primary transition-colors flex items-center justify-between gap-2">
                      <span>{feature.title}</span>
                      <ArrowUpRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary shrink-0" />
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </CardContent>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.04] to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
