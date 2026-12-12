"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { motion, useAnimation, useInView } from "framer-motion"
import { 
  Leaf, 
  Bot, 
  Cloud, 
  TrendingUp, 
  Smartphone,
  ArrowRight,
  Sparkles,
  Mic,
  Camera,
  Sun,
  Droplets,
  Wind,
  ThermometerSun,
  ScanLine,
  MessageSquare,
  BarChart3
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { LOCALES } from "@/lib/i18n"
import { apiClient } from "@/lib/api-client"

const FloatingCard = ({ 
  children, 
  className = "", 
  delay = 0,
  duration = 6,
  y = 20
}: { 
  children: React.ReactNode
  className?: string
  delay?: number
  duration?: number
  y?: number
}) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y: 40 }}
    animate={{ 
      opacity: 1, 
      y: [0, -y, 0],
    }}
    transition={{
      opacity: { duration: 0.8, delay },
      y: {
        duration,
        repeat: Infinity,
        ease: "easeInOut",
        delay
      }
    }}
  >
    {children}
  </motion.div>
)

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`backdrop-blur-xl bg-white/70 dark:bg-card/70 border border-white/20 dark:border-white/10 shadow-2xl ${className}`}>
    {children}
  </div>
)

const PARTICLES = [
  { left: "12%", top: "25%", duration: 6.5, delay: 0.2 },
  { left: "28%", top: "65%", duration: 7.2, delay: 0.8 },
  { left: "45%", top: "15%", duration: 5.8, delay: 1.1 },
  { left: "62%", top: "80%", duration: 8.5, delay: 0.5 },
  { left: "78%", top: "35%", duration: 6.2, delay: 1.4 },
  { left: "88%", top: "70%", duration: 7.0, delay: 0.3 },
  { left: "15%", top: "85%", duration: 6.6, delay: 1.7 },
  { left: "35%", top: "40%", duration: 8.8, delay: 0.9 },
  { left: "52%", top: "90%", duration: 5.4, delay: 1.3 },
  { left: "70%", top: "20%", duration: 7.1, delay: 0.6 },
  { left: "82%", top: "55%", duration: 6.9, delay: 1.5 },
  { left: "95%", top: "10%", duration: 8.4, delay: 0.4 },
  { left: "8%", top: "45%", duration: 6.7, delay: 1.0 },
  { left: "22%", top: "18%", duration: 7.3, delay: 1.8 },
  { left: "40%", top: "75%", duration: 5.3, delay: 0.7 },
  { left: "58%", top: "30%", duration: 8.6, delay: 1.2 },
  { left: "73%", top: "68%", duration: 6.5, delay: 0.1 },
  { left: "85%", top: "92%", duration: 7.7, delay: 1.6 },
  { left: "18%", top: "58%", duration: 5.1, delay: 0.5 },
  { left: "67%", top: "48%", duration: 8.2, delay: 1.0 },
]

export function HeroSection() {
  const { lang, t } = useLanguage()
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true })
  const controls = useAnimation()
  const [liveStats, setLiveStats] = useState<{
    districts: number
    crops: number
    farmers: number | null
    scans: number | null
    soilRecords: number | null
    diseaseClasses: number | null
  }>({
    districts: 36,
    crops: 39,
    farmers: null,
    scans: null,
    soilRecords: null,
    diseaseClasses: null,
  })
  const [heroWeather, setHeroWeather] = useState<any>(null)
  const [heroMandi, setHeroMandi] = useState<any>(null)

  useEffect(() => {
    let active = true
    let sampleDistrict = "Nashik"
    if (typeof window !== "undefined") {
      try {
        const u = JSON.parse(localStorage.getItem("krishimitra_user") || "{}")
        if (u?.district) sampleDistrict = u.district
      } catch {}
    }

    apiClient.getPublicStats()
      .then(data => {
        if (active && data) {
          setLiveStats({
            districts: data.districts_covered ?? 36,
            crops: data.supported_crops ?? 39,
            farmers: data.farmers_count ?? null,
            scans: data.scans_count ?? null,
            soilRecords: data.soil_records_count ?? null,
            diseaseClasses: data.disease_classes ?? null,
          })
        }
      })
      .catch(() => {})

    apiClient.getWeather(sampleDistrict, undefined, undefined, lang, false)
      .then((w) => {
        if (active && w) setHeroWeather(w)
      })
      .catch(() => {})

    apiClient.getMandiPrices(sampleDistrict, lang, undefined, false)
      .then((m) => {
        if (active && m) setHeroMandi(m)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [lang])

  useEffect(() => {
    if (isInView) {
      controls.start("visible")
    }
  }, [isInView, controls])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.2 }
    }
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.6, ease: "easeOut" as const }
    }
  }

  return (
    <section id="home" ref={ref} className="relative min-h-screen flex items-center pt-20 overflow-hidden">
      {/* Animated Background Gradients */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-accent/10" />
      
      {/* Floating Gradient Orbs */}
      <motion.div 
        className="absolute top-20 left-[10%] w-[500px] h-[500px] bg-gradient-to-br from-primary/20 to-emerald-500/10 rounded-full blur-[100px]"
        animate={{
          scale: [1, 1.2, 1],
          x: [0, 30, 0],
          y: [0, -20, 0],
        }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div 
        className="absolute bottom-20 right-[10%] w-[600px] h-[600px] bg-gradient-to-br from-amber-500/15 to-primary/10 rounded-full blur-[120px]"
        animate={{
          scale: [1, 1.15, 1],
          x: [0, -40, 0],
          y: [0, 30, 0],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-gradient-to-br from-cyan-500/10 to-primary/5 rounded-full blur-[80px]"
        animate={{
          scale: [1, 1.3, 1],
          rotate: [0, 180, 360],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
      />
      
      {/* Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:48px_48px]" />

      {/* Floating Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {PARTICLES.map((p, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 bg-primary/20 rounded-full"
            style={{
              left: p.left,
              top: p.top,
            }}
            animate={{
              y: [0, -100, 0],
              opacity: [0.2, 0.8, 0.2],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: "easeInOut"
            }}
          />
        ))}
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <motion.div 
          className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center"
          variants={containerVariants}
          initial="hidden"
          animate={controls}
        >
          {/* Content */}
          <div className="text-center lg:text-left space-y-8 z-10">
            <motion.div variants={itemVariants} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-primary/20 to-emerald-500/20 border border-primary/30 backdrop-blur-sm">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
              >
                <Sparkles className="w-4 h-4 text-primary" />
              </motion.div>
              <span className="text-sm font-semibold bg-gradient-to-r from-primary to-emerald-600 bg-clip-text text-transparent">{t("landing.badge")}</span>
            </motion.div>
            
            <motion.h1 variants={itemVariants} className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold text-foreground leading-[1.15] text-balance">
              {t("landing.heroTitle")}
            </motion.h1>
            
            <motion.p variants={itemVariants} className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto lg:mx-0 leading-relaxed text-pretty">
              {t("landing.heroSubtitle")}
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button asChild size="lg" className="w-full sm:w-auto bg-gradient-to-r from-primary to-emerald-600 hover:from-primary/90 hover:to-emerald-600/90 text-primary-foreground font-semibold px-8 py-6 text-lg rounded-2xl shadow-xl shadow-primary/30 hover:shadow-2xl hover:shadow-primary/40 transition-all border-0">
                  <Link href="/register">
                    {t("landing.ctaPrimary")}
                    <ArrowRight className="ml-2 w-5 h-5" />
                  </Link>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto font-semibold px-8 py-6 text-lg rounded-2xl border-2 border-primary/30 hover:border-primary/50 hover:bg-primary/5 transition-all backdrop-blur-sm">
                  <Link href="#features">
                    {t("landing.ctaSecondary")}
                  </Link>
                </Button>
              </motion.div>
            </motion.div>

            {/* Real Verifiable System Stats */}
            <motion.div variants={itemVariants}>
              <GlassCard className="rounded-2xl p-6 mt-8 inline-flex flex-wrap items-center justify-center lg:justify-start gap-8">
                <motion.div 
                  className="text-center lg:text-left"
                  whileHover={{ scale: 1.05 }}
                >
                  <div className="text-3xl font-bold bg-gradient-to-r from-primary to-emerald-600 bg-clip-text text-transparent">
                    {liveStats.districts}
                  </div>
                  <div className="text-sm text-muted-foreground">{t("landing.statDistricts")}</div>
                </motion.div>
                <div className="w-px h-12 bg-border/50 hidden sm:block" />
                <motion.div 
                  className="text-center lg:text-left"
                  whileHover={{ scale: 1.05 }}
                >
                  <div className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">
                    {liveStats.crops}
                  </div>
                  <div className="text-sm text-muted-foreground">{t("landing.statCrops")}</div>
                </motion.div>
                <div className="w-px h-12 bg-border/50 hidden sm:block" />
                <motion.div 
                  className="text-center lg:text-left"
                  whileHover={{ scale: 1.05 }}
                >
                  <div className="text-3xl font-bold bg-gradient-to-r from-cyan-600 to-primary bg-clip-text text-transparent">
                    {liveStats.farmers !== null ? liveStats.farmers : "Live"}
                  </div>
                  <div className="text-sm text-muted-foreground">{t("landing.statFarmers")}</div>
                </motion.div>
              </GlassCard>
            </motion.div>
          </div>

          {/* Premium 3D Hero Visual */}
          <motion.div 
            className="relative hidden lg:block h-[650px]"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.5 }}
          >
            {/* Ambient Maharashtra Precision Farming Backdrop */}
            <div className="absolute inset-6 rounded-3xl overflow-hidden border border-primary/20 shadow-2xl opacity-40 dark:opacity-25 pointer-events-none">
              <img 
                src="/images/hero_smart_farming.webp" 
                alt="Maharashtra Smart Agriculture" 
                className="w-full h-full object-cover filter blur-[1px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            </div>
            {/* AI Assistant Orb - Central Element */}
            <motion.div 
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20"
              animate={{
                y: [0, -15, 0],
              }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              <div className="relative">
                {/* Outer Glow Ring */}
                <motion.div 
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-primary/40 via-emerald-500/40 to-cyan-500/40 blur-2xl"
                  animate={{
                    scale: [1, 1.3, 1],
                    opacity: [0.5, 0.8, 0.5],
                  }}
                  transition={{ duration: 3, repeat: Infinity }}
                  style={{ width: 200, height: 200, left: -30, top: -30 }}
                />
                
                {/* Main Orb */}
                <div className="relative w-36 h-36 rounded-full bg-gradient-to-br from-primary via-emerald-500 to-cyan-500 p-1 shadow-2xl shadow-primary/50">
                  <div className="w-full h-full rounded-full bg-gradient-to-br from-white/90 to-white/70 dark:from-card/90 dark:to-card/70 backdrop-blur-xl flex items-center justify-center">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    >
                      <Bot className="w-16 h-16 text-primary" />
                    </motion.div>
                  </div>
                </div>
                
                {/* Orbiting Ring */}
                <motion.div
                  className="absolute inset-[-20px] rounded-full border-2 border-dashed border-primary/30"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                >
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-primary rounded-full shadow-lg shadow-primary/50" />
                </motion.div>
                
                {/* Second Orbiting Ring */}
                <motion.div
                  className="absolute inset-[-40px] rounded-full border border-emerald-500/20"
                  animate={{ rotate: -360 }}
                  transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-emerald-500 rounded-full" />
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-cyan-500 rounded-full" />
                </motion.div>
              </div>
            </motion.div>

            {/* Glassmorphism Dashboard Mockup - Top Right */}
            <FloatingCard 
              className="absolute top-0 right-0 z-10" 
              delay={0.3}
              y={15}
              duration={7}
            >
              <GlassCard className="rounded-3xl p-5 w-72 transform perspective-1000 rotate-y-[-5deg] hover:rotate-y-0 transition-transform duration-500">
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-border/50">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center shadow-lg shadow-primary/30">
                    <BarChart3 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-card-foreground text-sm">{t("landing.dashboardCardTitle")}</div>
                    <div className="text-xs text-muted-foreground">{t("landing.dashboardCardSubtitle")}</div>
                  </div>
                </div>
                
                {/* Mini Chart (Real 7-day forecast highs when live weather arrives) */}
                <div className="flex items-end gap-1 h-16 mb-3">
                  {(Array.isArray(heroWeather?.forecast_7day) && heroWeather.forecast_7day.length > 0
                    ? heroWeather.forecast_7day.slice(0, 7).map((d: any) =>
                        Math.max(25, Math.min(100, Math.round(((d.temp_max ?? 28) / 45) * 100)))
                      )
                    : [liveStats.districts, liveStats.crops, liveStats.diseaseClasses, Math.max(20, (liveStats.farmers ?? 10) * 5), Math.max(20, (liveStats.scans ?? 10) * 4), Math.max(20, (liveStats.soilRecords ?? 8) * 5), 85]
                        .map((v) => Math.max(25, Math.min(100, Number(v) || 40)))
                  ).map((h: number, i: number) => (
                    <motion.div
                      key={i}
                      className="flex-1 bg-gradient-to-t from-primary to-emerald-500 rounded-t-sm"
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ duration: 0.8, delay: 0.5 + i * 0.1 }}
                    />
                  ))}
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-primary/10 rounded-lg p-2 text-center">
                    <div className="text-base font-bold text-primary">
                      {liveStats.scans !== null ? liveStats.scans : "ConvNeXt"}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {liveStats.scans !== null ? t("landing.statQueries") : "Vision AI"}
                    </div>
                  </div>
                  <div className="bg-emerald-500/10 rounded-lg p-2 text-center">
                    <div className="text-base font-bold text-emerald-600">
                      {liveStats.diseaseClasses !== null ? liveStats.diseaseClasses : "—"}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Disease Classes</div>
                  </div>
                </div>
              </GlassCard>
            </FloatingCard>

            {/* AI Chatbot Card - Bottom Right */}
            <FloatingCard 
              className="absolute bottom-8 right-8 z-10" 
              delay={0.6}
              y={12}
              duration={6}
            >
              <GlassCard className="rounded-3xl p-5 w-80 transform perspective-1000 rotate-y-[5deg] hover:rotate-y-0 transition-transform duration-500">
                <div className="flex items-center gap-3 mb-4">
                  <motion.div 
                    className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center shadow-lg shadow-primary/30"
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <MessageSquare className="w-6 h-6 text-white" />
                  </motion.div>
                  <div>
                    <div className="font-semibold text-card-foreground">KrishiMitra AI</div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                      <span className="text-xs text-muted-foreground">{t("landing.onlineReady")}</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div className="bg-muted/80 rounded-2xl rounded-bl-sm p-3 max-w-[85%]">
                    <p className="text-sm text-muted-foreground">{t("chatbot.chatSampleQuestion")}</p>
                  </div>
                  <motion.div 
                    className="bg-gradient-to-r from-primary/20 to-emerald-500/20 rounded-2xl rounded-br-sm p-3 ml-auto max-w-[90%] border border-primary/20"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 1.5 }}
                  >
                    <p className="text-sm text-foreground">{t("chatbot.chatSampleAnswer")}</p>
                  </motion.div>
                </div>
                
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/50">
                  <div className="flex-1 bg-muted/50 rounded-xl px-3 py-2 text-sm text-muted-foreground">{t("chatbot.askPlaceholder")}</div>
                  <Button size="icon" variant="ghost" className="rounded-xl bg-primary/10 text-primary hover:bg-primary/20">
                    <Mic className="w-4 h-4" />
                  </Button>
                </div>
              </GlassCard>
            </FloatingCard>

            {/* Weather Card - Top Left */}
            <FloatingCard 
              className="absolute top-8 left-0 z-10" 
              delay={0.2}
              y={18}
              duration={8}
            >
              <GlassCard className="rounded-2xl p-4 w-52 transform perspective-1000 rotate-y-[8deg] hover:rotate-y-0 transition-transform duration-500">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                    <Sun className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-card-foreground text-sm">{t("landing.weatherCardTitle")}</div>
                    <div className="text-xs text-muted-foreground">
                      {heroWeather?.district || t("landing.weatherCardSubtitle")}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xl font-bold text-foreground">
                    {heroWeather?.current?.temp !== undefined
                      ? `${Math.round(heroWeather.current.temp)}°C`
                      : "Open-Meteo"}
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      <Droplets className="w-3 h-3 text-blue-500" />
                      {heroWeather?.current?.humidity !== undefined ? `${heroWeather.current.humidity}% RH` : "UV & ET₀"}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      <Wind className="w-3 h-3 text-cyan-500" />
                      {heroWeather?.current?.wind_speed_kmh !== undefined ? `${heroWeather.current.wind_speed_kmh} km/h` : "7-Day Live"}
                    </div>
                  </div>
                </div>
                <Badge className="mt-3 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-medium truncate max-w-full">
                  {heroWeather?.current?.condition || t("landing.weatherCardBadge")}
                </Badge>
              </GlassCard>
            </FloatingCard>

            {/* Crop Disease Detection Card - Middle Left */}
            <FloatingCard 
              className="absolute top-1/2 -translate-y-1/2 left-[-20px] z-10" 
              delay={0.8}
              y={14}
              duration={7}
            >
              <GlassCard className="rounded-2xl p-4 w-56 transform perspective-1000 rotate-y-[10deg] hover:rotate-y-0 transition-transform duration-500">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg shadow-red-500/30">
                    <ScanLine className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-card-foreground text-sm">{t("landing.diseaseCardTitle")}</div>
                    <div className="text-xs text-muted-foreground">{t("landing.diseaseCardSubtitle")}</div>
                  </div>
                </div>
                <div className="relative w-full h-20 bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/30 dark:to-emerald-900/30 rounded-xl overflow-hidden mb-3">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Leaf className="w-12 h-12 text-green-600/50" />
                  </div>
                  <motion.div 
                    className="absolute inset-0 bg-gradient-to-b from-primary/40 to-transparent"
                    animate={{ y: ["-100%", "100%"] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    style={{ height: "50%" }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                    Dual-AI Gate
                  </Badge>
                  <span className="text-xs font-medium text-primary">≥90% {t("landing.diseaseCardConfidence")}</span>
                </div>
              </GlassCard>
            </FloatingCard>

            {/* Mandi Price Card - Bottom Left */}
            <FloatingCard 
              className="absolute bottom-16 left-8 z-10" 
              delay={0.4}
              y={16}
              duration={6.5}
            >
              <GlassCard className="rounded-2xl p-4 w-48 transform perspective-1000 rotate-y-[6deg] hover:rotate-y-0 transition-transform duration-500">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-500/30">
                    <TrendingUp className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-card-foreground text-sm">{t("landing.mandiCardTitle")}</div>
                    <div className="text-xs text-muted-foreground">
                      {heroMandi?.district || t("landing.mandiCardSubtitle")}
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {heroMandi?.commodities?.[0] ? (
                    <>
                      <div className="flex items-center justify-between text-xs gap-1">
                        <span className="text-muted-foreground truncate">{heroMandi.commodities[0].crop}</span>
                        <span className="font-semibold text-green-600 flex-shrink-0">₹{heroMandi.commodities[0].modal_price}/q</span>
                      </div>
                      <div className="flex items-center justify-between text-xs gap-1">
                        <span className="text-muted-foreground">Date</span>
                        <span className="font-semibold text-foreground">{heroMandi.last_updated}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs gap-1">
                        <span className="text-muted-foreground">Lots</span>
                        <span className="font-semibold text-amber-600">{heroMandi.commodities.length} Live</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Data Source</span>
                        <span className="font-semibold text-green-600">Agmarknet API</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Coverage</span>
                        <span className="font-semibold text-foreground">{liveStats.districts} Districts</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Unit & Spread</span>
                        <span className="font-semibold text-amber-600">₹ / Quintal</span>
                      </div>
                    </>
                  )}
                </div>
              </GlassCard>
            </FloatingCard>

            {/* Voice & Camera Feature Pills */}
            <FloatingCard 
              className="absolute top-24 right-1/3 z-10" 
              delay={1}
              y={10}
              duration={5}
            >
              <GlassCard className="rounded-full px-4 py-2 flex items-center gap-2">
                <Mic className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">{t("landing.voiceInput")}</span>
              </GlassCard>
            </FloatingCard>

            <FloatingCard 
              className="absolute bottom-1/3 right-4 z-10" 
              delay={1.2}
              y={12}
              duration={5.5}
            >
              <GlassCard className="rounded-full px-4 py-2 flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-600" />
                <span className="text-sm font-medium text-foreground">{t("landing.scanCrops")}</span>
              </GlassCard>
            </FloatingCard>

            {/* Language Badge */}
            <FloatingCard 
              className="absolute bottom-4 left-1/3 z-10" 
              delay={0.9}
              y={8}
              duration={4.5}
            >
              <GlassCard className="rounded-full px-4 py-2">
                <span className="text-sm font-medium text-foreground">🇮🇳 {t("landing.langSupportBadge")}</span>
              </GlassCard>
            </FloatingCard>

            {/* PWA Badge */}
            <FloatingCard 
              className="absolute top-1/4 left-1/4 z-10" 
              delay={1.4}
              y={14}
              duration={6}
            >
              <GlassCard className="rounded-xl p-3 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-primary" />
                <div>
                  <div className="text-xs font-semibold text-foreground">{t("landing.pwaReady")}</div>
                  <div className="text-xs text-muted-foreground">{t("landing.installPhone")}</div>
                </div>
              </GlassCard>
            </FloatingCard>
          </motion.div>
        </motion.div>
      </div>

      {/* Custom CSS for 3D effects and gradient animation */}
      <style jsx global>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient {
          animation: gradient 4s ease infinite;
        }
        .perspective-1000 {
          perspective: 1000px;
        }
        .rotate-y-\\[-5deg\\] {
          transform: rotateY(-5deg);
        }
        .rotate-y-\\[5deg\\] {
          transform: rotateY(5deg);
        }
        .rotate-y-\\[8deg\\] {
          transform: rotateY(8deg);
        }
        .rotate-y-\\[10deg\\] {
          transform: rotateY(10deg);
        }
        .rotate-y-0 {
          transform: rotateY(0deg);
        }
      `}</style>
    </section>
  )
}
