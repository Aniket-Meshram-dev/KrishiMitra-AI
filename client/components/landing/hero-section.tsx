"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion"
import {
  ArrowRight,
  Sparkles,
  Cloud,
  TrendingUp,
  ScanLine,
  Mic,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"
import { getRoleHomePath, useAuthSession } from "@/lib/auth-utils"

export function HeroSection() {
  const { lang, t } = useLanguage()
  const { hydrated, isAuthenticated, user, portalHref } = useAuthSession()
  const sectionRef = useRef<HTMLElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  })
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.001,
  })

  const yOrb = useTransform(smoothProgress, [0, 1], [0, shouldReduceMotion ? 0 : 90])
  const yVisual = useTransform(smoothProgress, [0, 1], [0, shouldReduceMotion ? 0 : 56])
  const yFloatTop = useTransform(smoothProgress, [0, 1], [0, shouldReduceMotion ? 0 : -28])
  const yFloatBottom = useTransform(smoothProgress, [0, 1], [0, shouldReduceMotion ? 0 : -42])

  const [liveStats, setLiveStats] = useState<{
    districts: number | null
    crops: number | null
    farmers: number | null
    scans: number | null
    diseaseClasses: number | null
    confidenceThreshold: number | null
  }>({
    districts: null,
    crops: null,
    farmers: null,
    scans: null,
    diseaseClasses: null,
    confidenceThreshold: null,
  })
  const [heroWeather, setHeroWeather] = useState<any>(null)
  const [heroMandi, setHeroMandi] = useState<any>(null)

  useEffect(() => {
    let active = true
    let activeDistrict = "Amravati"
    if (typeof window !== "undefined") {
      try {
        const u = JSON.parse(localStorage.getItem("krishimitra_user") || "{}")
        if (u?.district) activeDistrict = u.district
      } catch {}
    }

    apiClient
      .getPublicStats()
      .then((data) => {
        if (active && data) {
          setLiveStats({
            districts: data.districts_covered ?? null,
            crops: data.supported_crops ?? null,
            farmers: data.farmers_count ?? null,
            scans: data.scans_count ?? null,
            diseaseClasses: data.disease_classes ?? null,
            confidenceThreshold:
              typeof data.confidence_threshold === "number"
                ? Math.round(data.confidence_threshold * 100)
                : null,
          })
        }
      })
      .catch(() => {})

    apiClient
      .getWeather(activeDistrict, undefined, undefined, lang, false)
      .then((w) => {
        if (active && w) setHeroWeather(w)
      })
      .catch(() => {})

    apiClient
      .getMandiPrices(activeDistrict, lang, undefined, false)
      .then((m) => {
        if (active && m) setHeroMandi(m)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [lang])

  const topMandiItem = heroMandi?.commodities?.[0]

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative pt-24 pb-16 sm:pt-28 sm:pb-24 lg:pt-32 lg:pb-28 overflow-x-clip bg-gradient-to-b from-primary/[0.06] via-background to-background"
    >
      {/* Subtle GPU-Composited Parallax Ambient Gradients */}
      <motion.div
        style={{ y: yOrb }}
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[-10%] w-[520px] h-[520px] rounded-full bg-gradient-to-br from-primary/15 via-emerald-400/10 to-amber-400/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#15803d08_1px,transparent_1px),linear-gradient(to_bottom,#15803d08_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_55%,transparent_100%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Clear Value Prop + Real Verifiable DB Telemetry */}
          <motion.div
            className="lg:col-span-6 space-y-6 text-center lg:text-left"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs sm:text-sm font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t("landing.badge")}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] xl:text-6xl font-bold text-foreground tracking-tight leading-[1.12] text-balance">
              {t("landing.heroTitle")}
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto lg:mx-0 leading-relaxed text-pretty">
              {t("landing.heroSubtitle")}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="rounded-2xl px-7 text-base font-semibold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all"
              >
                <Link href={hydrated && isAuthenticated ? getRoleHomePath(user?.role) : "/register"}>
                  <span>{hydrated && isAuthenticated ? t("nav.dashboard") : t("landing.ctaPrimary")}</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-2xl px-7 text-base font-semibold border-primary/25 hover:bg-primary/5"
              >
                <Link href="#showcase">
                  {t("landing.ctaSecondary")}
                </Link>
              </Button>
            </div>

            {/* Trust Micro-Badges (Voice, Multilingual, Free) */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                {lang === "mr" ? "मराठी · हिंदी · English" : lang === "hi" ? "हिंदी · मराठी · English" : "Marathi · Hindi · English"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-primary" />
                {t("landing.voiceInput")} & Audio
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                {liveStats.confidenceThreshold ? `≥${liveStats.confidenceThreshold}% Safety Gate` : "ICAR Grounded"}
              </span>
            </div>

            {/* Real Database Metrics Bar (Zero Hardcoded Fake Numbers) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="rounded-2xl bg-card/90 border border-border/70 p-3.5 shadow-xs text-center lg:text-left">
                <div className="text-2xl font-bold text-primary">
                  {liveStats.districts !== null ? liveStats.districts : "—"}
                </div>
                <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                  {t("landing.statDistricts")}
                </div>
              </div>
              <div className="rounded-2xl bg-card/90 border border-border/70 p-3.5 shadow-xs text-center lg:text-left">
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {liveStats.crops !== null ? liveStats.crops : "—"}
                </div>
                <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                  {t("landing.statCrops")}
                </div>
              </div>
              <div className="rounded-2xl bg-card/90 border border-border/70 p-3.5 shadow-xs text-center lg:text-left">
                <div className="text-2xl font-bold text-foreground">
                  {liveStats.diseaseClasses !== null ? liveStats.diseaseClasses : "—"}
                </div>
                <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                  {lang === "mr" ? "रोग वर्ग" : lang === "hi" ? "रोग श्रेणियां" : "Disease Classes"}
                </div>
              </div>
              <div className="rounded-2xl bg-card/90 border border-border/70 p-3.5 shadow-xs text-center lg:text-left">
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                  {liveStats.farmers !== null ? liveStats.farmers : "—"}
                </div>
                <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                  {t("landing.statFarmers")}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Clean Parallax SaaS Photography Frame + Non-Overlapping Live Cards */}
          <motion.div
            className="lg:col-span-6 relative"
            style={{ y: yVisual }}
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.15, ease: "easeOut" }}
          >
            <div className="relative rounded-3xl p-2 sm:p-3 bg-gradient-to-br from-primary/15 via-card to-amber-500/10 border border-primary/20 shadow-2xl">
              <div className="relative aspect-[16/10] sm:aspect-[16/11] w-full overflow-hidden rounded-2xl bg-muted">
                <img
                  src="/images/landing-hero-farm.webp"
                  alt="Indian farmer inspecting crop leaves with smartphone in Maharashtra orchard"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                {/* Top-Left Clean Live Weather Telemetry Chip */}
                <motion.div
                  style={{ y: yFloatTop }}
                  className="absolute top-3 left-3 sm:top-4 sm:left-4 max-w-[calc(100%-1.5rem)]"
                >
                  <Link
                    href={portalHref("/dashboard/weather")}
                    className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-background/90 backdrop-blur-md border border-white/40 shadow-lg hover:scale-[1.02] transition-transform"
                  >
                    <span className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
                      <Cloud className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 text-left">
                      <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <span>
                          {heroWeather?.current?.temp !== undefined
                            ? `${Math.round(heroWeather.current.temp)}°C`
                            : t("landing.weatherCardTitle")}
                        </span>
                        <span className="text-[10px] font-medium text-muted-foreground truncate">
                          {heroWeather?.canonical_district || t("landing.weatherCardSubtitle")}
                        </span>
                      </div>
                      <p className="text-[11px] text-primary font-medium truncate">
                        {heroWeather?.current?.condition || t("landing.weatherCardBadge")}
                      </p>
                    </div>
                  </Link>
                </motion.div>

                {/* Bottom Overlay Bar Inside Frame (Never Collides, Works on Mobile & Desktop) */}
                <motion.div
                  style={{ y: yFloatBottom }}
                  className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <Link
                    href={portalHref("/dashboard/disease-detection")}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-background/92 backdrop-blur-md border border-white/40 shadow-lg hover:border-primary/50 transition-all"
                  >
                    <span className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                      <ScanLine className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{t("landing.diseaseCardTitle")}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {liveStats.diseaseClasses ? `${liveStats.diseaseClasses} Classes · ≥90% Gate` : t("landing.diseaseCardSubtitle")}
                      </p>
                    </div>
                  </Link>

                  <Link
                    href={portalHref("/dashboard/mandi")}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-background/92 backdrop-blur-md border border-white/40 shadow-lg hover:border-primary/50 transition-all"
                  >
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">
                        {topMandiItem ? `${topMandiItem.crop}` : t("landing.mandiCardTitle")}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                        {topMandiItem
                          ? `₹${topMandiItem.modal_price}/q · ${heroMandi.district}`
                          : t("landing.mandiCardSubtitle")}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
