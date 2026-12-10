"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { MetricCard } from "@/components/ui/metric-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Camera,
  Cloud,
  CloudSun,
  CloudRain,
  CloudLightning,
  CloudFog,
  CloudDrizzle,
  TrendingUp,
  History,
  ArrowRight,
  Droplets,
  Sun,
  Moon,
  Wind,
  CheckCircle2,
  Sprout,
  FileSpreadsheet,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"

function WeatherGlyph({ icon, className }: { icon?: string; className?: string }) {
  switch (icon) {
    case "moon":
      return <Moon className={className} />
    case "cloud-sun":
    case "cloud-moon":
      return <CloudSun className={className} />
    case "cloud":
      return <Cloud className={className} />
    case "cloud-fog":
      return <CloudFog className={className} />
    case "cloud-drizzle":
      return <CloudDrizzle className={className} />
    case "cloud-rain":
      return <CloudRain className={className} />
    case "cloud-lightning":
      return <CloudLightning className={className} />
    default:
      return <Sun className={className} />
  }
}

export function FarmerDashboardContent() {
  const { lang, t } = useLanguage()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [dashboardStats, setDashboardStats] = useState<any>(null)
  const [liveWeather, setLiveWeather] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          setCurrentUser(JSON.parse(stored))
        } catch {}
      }
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      try {
        const stats = await apiClient.get<any>("/dashboard/farmer-stats").catch(() => null)
        if (isMounted && stats) {
          setDashboardStats(stats)
        }

        const district = currentUser?.district || "Nashik"
        const weather = await apiClient.getWeather(district, undefined, undefined, lang).catch(() => null)
        if (isMounted && weather) {
          setLiveWeather(weather)
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadData()
    return () => {
      isMounted = false
    }
  }, [currentUser, lang])

  const cleanName = currentUser?.name?.replace(/\s*\([^)]*\)/g, "") || t("roles.farmer")
  const districtName = currentUser?.district || "Nashik"

  const corePillars = [
    {
      id: "diseaseDetection",
      icon: Camera,
      href: "/dashboard/disease-detection",
      color: "bg-red-500/10 text-red-500 border-red-500/20",
      badge: "Vision AI",
      title: t("sidebar.diseaseDetection"),
      desc: t("sidebar.diseaseDetectionDesc"),
    },
    {
      id: "cropRecommendation",
      icon: Sprout,
      href: "/dashboard/crop-recommendation",
      color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
      badge: "30 Crops",
      title: t("sidebar.cropRecommendation"),
      desc: t("sidebar.cropRecommendationDesc"),
    },
    {
      id: "soilHealth",
      icon: FileSpreadsheet,
      href: "/dashboard/soil-health",
      color: "bg-amber-500/10 text-amber-600 border-amber-500/20",
      badge: "OCR + ICAR",
      title: t("sidebar.soilHealth"),
      desc: t("sidebar.soilHealthDesc"),
    },
    {
      id: "weather",
      icon: Cloud,
      href: "/dashboard/weather",
      color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      badge: "7-Day Live",
      title: lang === "mr" ? "हवामान अंदाज" : lang === "hi" ? "मौसम पूर्वानुमान" : "Weather Forecast",
      desc: lang === "mr" ? "३६ जिल्हे व फवारणी सल्ला" : lang === "hi" ? "36 जिले व छिड़काव सलाह" : "36 districts & spray advisory",
    },
    {
      id: "mandi",
      icon: TrendingUp,
      href: "/dashboard/weather?tab=mandi",
      color: "bg-green-500/10 text-green-600 border-green-500/20",
      badge: "APMC Live",
      title: lang === "mr" ? "APMC बाजारभाव" : lang === "hi" ? "APMC मंडी भाव" : "Mandi Prices",
      desc: lang === "mr" ? "थेट दर, चढ-उतार व चार्ट" : lang === "hi" ? "लाइव भाव, रुझान व चार्ट" : "Live rates, trends & spread",
    },
  ]

  const totalScans = dashboardStats?.total_scans ?? 0
  const totalSoil = dashboardStats?.total_soil_records ?? 0
  const healthRate = totalScans > 0 ? `${dashboardStats?.health_rate_pct}%` : "—"
  const recentActivities = dashboardStats?.recent_activities ?? []

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-primary/10 via-emerald-500/5 to-transparent border border-primary/20 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Badge variant="pill" className="text-xs">
              🌱 {t(`districts.${districtName}`, districtName)}, Maharashtra
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {t("dashboard.welcome")}, {cleanName}!
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {t("dashboard.overview")}
          </p>
        </div>
        <Link href="/dashboard/disease-detection">
          <Button size="lg" className="min-h-[48px] rounded-2xl gap-2 font-semibold shadow-lg shadow-primary/25">
            <Camera className="w-5 h-5" />
            {t("dashboard.scanCropCTA")}
          </Button>
        </Link>
      </div>

      {/* Real Database KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading ? (
          <>
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </>
        ) : (
          <>
            <MetricCard
              icon={Camera}
              title={t("dashboard.totalScans")}
              value={totalScans}
              subtitle="Disease scans"
              color="emerald"
            />
            <MetricCard
              icon={FileSpreadsheet}
              title={t("dashboard.soilRecords")}
              value={totalSoil}
              subtitle="Soil health analyses"
              color="sky"
            />
            <MetricCard
              icon={CheckCircle2}
              title={t("dashboard.cropHealthRate")}
              value={healthRate}
              subtitle={totalScans > 0 ? "Healthy ratio" : "No scans logged"}
              color="primary"
            />
            <MetricCard
              icon={Sprout}
              title={lang === "mr" ? "समर्थित पिके" : lang === "hi" ? "समर्थित फसलें" : "Supported Crops"}
              value="30"
              subtitle="ML Crop Model"
              color="amber"
            />
          </>
        )}
      </div>

      {/* 5 Core Pillars Grid */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-4">{t("dashboard.quickActionsTitle")}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {corePillars.map((action) => (
            <Link key={action.id} href={action.href}>
              <Card className="hover:shadow-xl hover:border-primary/40 transition-all duration-300 group cursor-pointer h-full border-border/60 bg-card/80 backdrop-blur-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-11 h-11 rounded-2xl border ${action.color} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <action.icon className="w-5 h-5" />
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {action.badge}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-sm text-card-foreground group-hover:text-primary transition-colors">
                    {action.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {action.desc}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Live District Weather & Real User Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-1">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Cloud className="w-5 h-5 text-blue-500" />
                {t("dashboard.weatherTitle")}
              </CardTitle>
              {liveWeather?.is_live && (
                <Badge variant="success" className="text-[11px]">
                  Live Open-Meteo
                </Badge>
              )}
            </div>
            <CardDescription>{liveWeather?.district || districtName}, Maharashtra</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {liveWeather && !liveWeather.is_live && !liveWeather.current ? (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-semibold">
                  {lang === "mr"
                    ? "थेट हवामान तात्पुरते अनुपलब्ध"
                    : lang === "hi"
                    ? "लाइव मौसम अस्थायी रूप से अनुपलब्ध"
                    : "Live weather temporarily unavailable"}
                </p>
                <p className="opacity-90">{liveWeather.spray_advisory}</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-4xl font-bold text-foreground">
                      {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : "—"}°C
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      {liveWeather?.current?.condition || t("common.loading")}
                    </p>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/20 to-blue-500/20 flex items-center justify-center">
                    <WeatherGlyph icon={liveWeather?.current?.icon} className="w-10 h-10 text-amber-500" />
                  </div>
                </div>

                {liveWeather?.spray_advisory && (
                  <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-foreground leading-relaxed">
                    <span className="font-semibold">💡 </span>
                    {liveWeather.spray_advisory}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/50 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-muted-foreground text-xs">
                      <Droplets className="w-3.5 h-3.5 text-blue-500" />
                      {t("weather.humidity")}
                    </div>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {liveWeather?.current?.humidity ?? "—"}%
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-muted-foreground text-xs">
                      <Wind className="w-3.5 h-3.5 text-teal-500" />
                      {t("weather.wind")}
                    </div>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {liveWeather?.current?.wind_speed_kmh ?? "—"} km/h
                    </p>
                  </div>
                </div>
              </>
            )}

            <Link href="/dashboard/weather">
              <Button variant="outline" className="w-full min-h-[44px] rounded-xl">
                {t("dashboard.viewForecast")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                {t("dashboard.recentQueriesTitle")}
              </CardTitle>
            </div>
            <CardDescription>Real recorded telemetry from your farm scans & soil records</CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <EmptyState
                icon={Sprout}
                title={t("dashboard.noActivityTitle")}
                description={t("dashboard.noActivityDesc")}
                actionLabel={t("dashboard.scanCropCTA")}
                actionHref="/dashboard/disease-detection"
                actionIcon={Camera}
              />
            ) : (
              <div className="space-y-3">
                {recentActivities.map((act: any, idx: number) => (
                  <div key={idx} className="flex items-start gap-4 p-3.5 rounded-2xl border border-border/50 bg-background/50 hover:bg-muted/40 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 text-primary">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground truncate">{act.title}</p>
                        <Badge
                          variant={act.status === "healthy" || act.status === "resolved" ? "success" : "warning"}
                          className="text-[10px]"
                        >
                          {act.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{act.subtitle}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
