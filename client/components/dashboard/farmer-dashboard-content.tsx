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
  Bot, 
  Camera, 
  Cloud, 
  TrendingUp, 
  History, 
  ArrowRight, 
  Leaf, 
  Droplets, 
  Sun, 
  Wind, 
  MessageSquare, 
  CheckCircle2, 
  AlertTriangle, 
  Sprout, 
  FileSpreadsheet, 
  Landmark, 
  UserCheck 
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"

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
          const u = JSON.parse(stored)
          setCurrentUser(u)
        } catch {}
      }
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      try {
        // 1. Fetch real farmer dashboard stats from DB
        const stats = await apiClient.get<any>("/dashboard/farmer-stats").catch(() => null)
        if (isMounted && stats) {
          setDashboardStats(stats)
        }

        // 2. Fetch live district weather
        const district = currentUser?.district || "Nashik"
        const weather = await apiClient.get<any>(`/weather-mandi/weather?district=${encodeURIComponent(district)}&lang=${lang}`).catch(() => null)
        if (isMounted && weather) {
          setLiveWeather(weather)
        }
      } catch (err) {
        // ignore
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

  const quickActions = [
    {
      id: "chatbot",
      icon: Bot,
      href: "/dashboard/chatbot",
      color: "bg-primary/10 text-primary border-primary/20",
      badge: "RAG"
    },
    {
      id: "diseaseDetection",
      icon: Camera,
      href: "/dashboard/disease-detection",
      color: "bg-red-500/10 text-red-500 border-red-500/20"
    },
    {
      id: "cropRecommendation",
      icon: Sprout,
      href: "/dashboard/crop-recommendation",
      color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
    },
    {
      id: "soilHealth",
      icon: FileSpreadsheet,
      href: "/dashboard/soil-health",
      color: "bg-amber-500/10 text-amber-600 border-amber-500/20"
    },
    {
      id: "weatherMandi",
      icon: Cloud,
      href: "/dashboard/weather",
      color: "bg-blue-500/10 text-blue-500 border-blue-500/20"
    },
    {
      id: "schemes",
      icon: Landmark,
      href: "/dashboard/schemes",
      color: "bg-purple-500/10 text-purple-600 border-purple-500/20"
    },
    {
      id: "expertConsult",
      icon: UserCheck,
      href: "/dashboard/expert-consult",
      color: "bg-orange-500/10 text-orange-600 border-orange-500/20"
    }
  ]

  const totalScans = dashboardStats?.total_scans ?? 0
  const totalTickets = dashboardStats?.total_tickets ?? 0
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
              🌱 {districtName}, Maharashtra
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {t("dashboard.welcome")}, {cleanName}!
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {t("dashboard.overview")}
          </p>
        </div>
        <Link href="/dashboard/chatbot">
          <Button size="lg" className="min-h-[48px] rounded-2xl gap-2 font-semibold shadow-lg shadow-primary/25">
            <Bot className="w-5 h-5" />
            {t("sidebar.chatbot")}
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
              subtitle="Leaf disease analyses"
              color="emerald"
            />
            <MetricCard
              icon={UserCheck}
              title={t("dashboard.totalTickets")}
              value={totalTickets}
              subtitle="Officer inquiries"
              color="amber"
            />
            <MetricCard
              icon={FileSpreadsheet}
              title={t("dashboard.soilRecords")}
              value={totalSoil}
              subtitle="Nutrient health cards"
              color="sky"
            />
            <MetricCard
              icon={CheckCircle2}
              title={t("dashboard.cropHealthRate")}
              value={healthRate}
              subtitle={totalScans > 0 ? "Healthy ratio" : "No scans logged"}
              color="primary"
            />
          </>
        )}
      </div>

      {/* Quick Services Grid */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-4">{t("dashboard.quickActionsTitle")}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action) => (
            <Link key={action.id} href={action.href}>
              <Card className="hover:shadow-xl hover:border-primary/40 transition-all duration-300 group cursor-pointer h-full border-border/60 bg-card/80 backdrop-blur-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-12 h-12 rounded-2xl border ${action.color} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <action.icon className="w-6 h-6" />
                    </div>
                    {action.badge && (
                      <Badge variant="pill" className="text-[11px]">
                        {action.badge}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-semibold text-card-foreground group-hover:text-primary transition-colors">
                    {t(`sidebar.${action.id}`)}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {t(`sidebar.${action.id}Desc`)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Live District Weather & Real User Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Real Live Weather Card */}
        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-1">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Cloud className="w-5 h-5 text-blue-500" />
                {t("dashboard.weatherTitle")}
              </CardTitle>
              {liveWeather?.is_live && (
                <Badge variant="success" className="text-[11px]">
                  Live OpenWeather
                </Badge>
              )}
            </div>
            <CardDescription>{districtName}, Maharashtra</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-4xl font-bold text-foreground">
                  {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : 28}°C
                </p>
                <p className="text-xs text-muted-foreground mt-1 font-medium">
                  {liveWeather?.current?.condition || "Clear Skies"}
                </p>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/20 to-orange-500/20 flex items-center justify-center">
                <Sun className="w-10 h-10 text-amber-500" />
              </div>
            </div>

            {liveWeather?.spray_advisory && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary-900 dark:text-primary-100 leading-relaxed">
                <span className="font-semibold">💡 Advisory: </span>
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
                  {liveWeather?.current?.humidity ?? 60}%
                </p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-muted-foreground text-xs">
                  <Wind className="w-3.5 h-3.5 text-teal-500" />
                  {t("weather.wind")}
                </div>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {liveWeather?.current?.wind_speed_kmh ?? 12} km/h
                </p>
              </div>
            </div>

            <Link href="/dashboard/weather">
              <Button variant="outline" className="w-full min-h-[44px] rounded-xl">
                {t("dashboard.viewForecast")}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Real User Activity / Honest Empty State */}
        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                {t("dashboard.recentQueriesTitle")}
              </CardTitle>
              {recentActivities.length > 0 && (
                <Link href="/dashboard/expert-consult">
                  <Button variant="ghost" size="sm" className="text-xs min-h-[36px]">
                    {t("common.viewAll")}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </Link>
              )}
            </div>
            <CardDescription>Real recorded telemetry from your farm activity</CardDescription>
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
                      {act.type === "scan" ? <Camera className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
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
