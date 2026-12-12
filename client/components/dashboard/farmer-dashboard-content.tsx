"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MetricCard } from "@/components/ui/metric-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { MaharashtraLocationFields } from "@/components/location/maharashtra-location-fields"
import {
  Bot,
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
  Bell,
  MessageSquareText,
  CloudRainWind,
  ShieldAlert,
  Pencil,
  Sparkles,
  Loader2,
  RefreshCw,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"

const EDITABLE_CROPS = [
  "Orange", "Mosambi", "Pomegranate", "Banana", "Mango", "Grape", "Guava", "Papaya",
  "Custard Apple", "Chikoo", "Watermelon", "Muskmelon", "Lemon", "Strawberry", "Coconut",
  "Cotton", "Soybean", "Onion", "Tomato", "Sugarcane", "Wheat", "Rice", "Jowar", "Bajra",
  "Chickpea", "Pigeonpeas", "Mungbean", "Blackgram", "Groundnut", "Maize", "Potato",
  "Turmeric", "Chilli", "Ginger",
]

function formatSourceShort(src?: string): string {
  if (!src) return ""
  if (src.includes("Open-Meteo")) return "Open-Meteo"
  if (src.includes("MET Norway")) return "MET Norway"
  if (src.includes("OpenWeatherMap")) return "OpenWeatherMap"
  return src.replace(/^Live\s*\(|\)$/g, "").slice(0, 22)
}

function formatActivityTime(iso?: string, lang: string = "en"): string {
  if (!iso) return ""
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ""
  const locale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN"
  return dt.toLocaleDateString(locale, { day: "2-digit", month: "short" })
}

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
  const { lang, isInitialized, t } = useLanguage()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [dashboardStats, setDashboardStats] = useState<any>(null)
  const [fullProfile, setFullProfile] = useState<any>(null)
  const [publicStats, setPublicStats] = useState<any>(null)
  const [liveWeather, setLiveWeather] = useState<any>(null)
  const [liveMandi, setLiveMandi] = useState<any>(null)
  const [savedPlaceLabel, setSavedPlaceLabel] = useState<string>("")
  const [officialAdvisories, setOfficialAdvisories] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshingLive, setIsRefreshingLive] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  // Quick Edit Farm Profile dialog state
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState("")
  const [editDistrict, setEditDistrict] = useState("Nashik")
  const [editTaluka, setEditTaluka] = useState("")
  const [editVillage, setEditVillage] = useState("")
  const [editCrop, setEditCrop] = useState("")
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileErr, setProfileErr] = useState<string | null>(null)

  useEffect(() => {
    if (!isInitialized) return
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      let userObj: any = null
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("krishimitra_user")
        if (stored) {
          try {
            userObj = JSON.parse(stored)
          } catch {}
        }
      }
      if (isMounted && userObj) {
        setCurrentUser(userObj)
      }

      try {
        let district = userObj?.district || "Nashik"
        let taluka = userObj?.taluka || ""
        let village = ""
        if (typeof window !== "undefined") {
          const savedPlace = localStorage.getItem("krishimitra_weather_place")
          if (savedPlace) {
            try {
              const sp = JSON.parse(savedPlace)
              if (sp?.district) district = sp.district
              if (typeof sp?.taluka === "string") taluka = sp.taluka
              if (typeof sp?.village === "string") village = sp.village
            } catch {}
          }
        }
        const immediateLabel = [village, taluka, district].filter(Boolean).join(", ")
        if (isMounted && immediateLabel) {
          setSavedPlaceLabel(immediateLabel)
        }

        const [stats, pub, fp] = await Promise.all([
          apiClient.getFarmerDashboardStats(lang).catch(() => null),
          apiClient.getPublicStats().catch(() => null),
          apiClient.getFullProfile(lang).catch(() => null),
        ])
        if (isMounted && stats) {
          setDashboardStats(stats)
        }
        if (isMounted && pub) {
          setPublicStats(pub)
        }
        if (isMounted && fp) {
          setFullProfile(fp)
        }

        const isMobileDevice =
          typeof navigator !== "undefined" &&
          /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)

        let gpsCoords: { lat: number; lon: number } | null = null
        if (isMobileDevice && typeof navigator !== "undefined" && navigator.permissions && navigator.geolocation) {
          try {
            const perm = await navigator.permissions.query({ name: "geolocation" as PermissionName })
            if (perm.state === "granted") {
              gpsCoords = await new Promise((resolve) => {
                navigator.geolocation.getCurrentPosition(
                  (p) => {
                    const acc = typeof p.coords.accuracy === "number" ? p.coords.accuracy : 99999
                    resolve(acc <= 1500 ? { lat: p.coords.latitude, lon: p.coords.longitude } : null)
                  },
                  () => resolve(null),
                  { enableHighAccuracy: true, timeout: 3000, maximumAge: 60000 }
                )
              })
            }
          } catch {}
        }

        const [weather, mandi, advRes] = await Promise.all([
          apiClient
            .getWeather(
              district,
              gpsCoords?.lat,
              gpsCoords?.lon,
              lang,
              false,
              gpsCoords ? undefined : taluka,
              gpsCoords ? undefined : village
            )
            .catch(() => null),
          apiClient.getMandiPrices(district, lang, undefined, false).catch(() => null),
          apiClient.getAdvisories(district).catch(() => null),
        ])
        if (isMounted && weather) {
          setLiveWeather(weather)
        }
        if (isMounted && mandi) {
          setLiveMandi(mandi)
        }
        if (isMounted && advRes?.advisories) {
          setOfficialAdvisories(advRes.advisories)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
          setIsRefreshingLive(false)
        }
      }
    }

    loadData()
    return () => {
      isMounted = false
    }
  }, [lang, isInitialized, refreshTick])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handleProfileUpdated = () => setRefreshTick((n) => n + 1)
    window.addEventListener("profileUpdated", handleProfileUpdated)
    return () => window.removeEventListener("profileUpdated", handleProfileUpdated)
  }, [])

  const triggerManualRefresh = () => {
    setIsRefreshingLive(true)
    setRefreshTick((n) => n + 1)
  }

  const openEditProfile = () => {
    let savedDistrict = currentUser?.district || "Nashik"
    let savedTaluka = currentUser?.taluka || ""
    let savedVillage = ""
    if (typeof window !== "undefined") {
      const savedPlace = localStorage.getItem("krishimitra_weather_place")
      if (savedPlace) {
        try {
          const sp = JSON.parse(savedPlace)
          if (sp?.district) savedDistrict = sp.district
          if (typeof sp?.taluka === "string") savedTaluka = sp.taluka
          if (typeof sp?.village === "string") savedVillage = sp.village
        } catch {}
      }
    }
    setEditName(currentUser?.name || "")
    setEditDistrict(savedDistrict)
    setEditTaluka(savedTaluka)
    setEditVillage(savedVillage)
    setEditCrop(primaryCrops[0] || currentUser?.primary_crop || "")
    setProfileErr(null)
    setEditOpen(true)
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingProfile(true)
    setProfileErr(null)
    try {
      const updated = await apiClient.updateProfile({
        name: editName.trim() || undefined,
        district: editDistrict || undefined,
        taluka: editTaluka || "",
        preferred_language: lang,
        crops: editCrop ? [editCrop] : undefined,
      })
      if (typeof window !== "undefined") {
        const mergedUser = {
          ...(currentUser || {}),
          name: updated.name,
          district: updated.district,
          taluka: updated.taluka,
          preferred_language: updated.preferred_language,
          primary_crop: editCrop || (currentUser?.primary_crop ?? ""),
        }
        localStorage.setItem("krishimitra_user", JSON.stringify(mergedUser))
        localStorage.setItem(
          "krishimitra_weather_place",
          JSON.stringify({
            district: updated.district || editDistrict,
            taluka: updated.taluka || editTaluka || "",
            village: editVillage || "",
          })
        )
        setCurrentUser(mergedUser)
      }
      setEditOpen(false)
      setRefreshTick((n) => n + 1)
    } catch (err: any) {
      setProfileErr(err?.message || "Failed to save profile")
    } finally {
      setIsSavingProfile(false)
    }
  }

  const cleanName = currentUser?.name?.replace(/\s*\([^)]*\)/g, "") || t("roles.farmer")
  const districtName = fullProfile?.district || liveWeather?.canonical_district || currentUser?.district || "Nashik"
  const welcomeLocation = liveWeather?.location_label || savedPlaceLabel || t(`districts.${districtName}`, districtName)
  const supportedCropsCount = publicStats?.supported_crops ?? 39
  const diseaseClassesCount = publicStats?.disease_classes
  const farmProfile = fullProfile?.farm || null
  const primaryCrops: string[] =
    Array.isArray(fullProfile?.crops) && fullProfile.crops.length > 0
      ? fullProfile.crops
      : Array.isArray(dashboardStats?.primary_crops) && dashboardStats.primary_crops.length > 0
      ? dashboardStats.primary_crops
      : Array.isArray(currentUser?.crops) && currentUser.crops.length > 0
      ? currentUser.crops
      : currentUser?.primary_crop
      ? [String(currentUser.primary_crop)]
      : []
  const primaryCropLower = primaryCrops.map((c) => c.toLowerCase().split("/")[0].trim()).filter(Boolean)

  const sortedMandiCommodities = Array.isArray(liveMandi?.commodities)
    ? [...liveMandi.commodities].sort((a: any, b: any) => {
        const aMatch = primaryCropLower.some((p) => String(a?.crop || "").toLowerCase().includes(p))
        const bMatch = primaryCropLower.some((p) => String(b?.crop || "").toLowerCase().includes(p))
        if (aMatch === bMatch) return 0
        return aMatch ? -1 : 1
      })
    : []

  const corePillars = [
    {
      id: "diseaseDetection",
      icon: Camera,
      href: "/dashboard/disease-detection?camera=1",
      color: "bg-red-500/10 text-red-500 border-red-500/20",
      badge: diseaseClassesCount ? `${diseaseClassesCount} Classes` : t("dashboard.pillarVisionBadge"),
      title: t("sidebar.diseaseDetection"),
      desc: t("sidebar.diseaseDetectionDesc"),
    },
    {
      id: "cropRecommendation",
      icon: Sprout,
      href: "/dashboard/crop-recommendation",
      color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
      badge: `${supportedCropsCount} ${lang === "mr" ? "पिके" : lang === "hi" ? "फसलें" : "Crops"}`,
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
      badge: t("dashboard.pillarWeatherBadge"),
      title: t("dashboard.pillarWeatherTitle"),
      desc: t("dashboard.pillarWeatherDesc"),
    },
    {
      id: "mandi",
      icon: TrendingUp,
      href: "/dashboard/mandi",
      color: "bg-green-500/10 text-green-600 border-green-500/20",
      badge: t("dashboard.pillarMandiBadge"),
      title: t("dashboard.pillarMandiTitle"),
      desc: t("dashboard.pillarMandiDesc"),
    },
  ]

  const totalScans = dashboardStats?.total_scans ?? 0
  const totalSoil = dashboardStats?.total_soil_records ?? 0
  const totalTickets = dashboardStats?.total_tickets ?? 0
  const resolvedTickets = dashboardStats?.resolved_tickets ?? 0
  const healthRate = totalScans > 0 ? `${dashboardStats?.health_rate_pct}%` : "—"
  const recentActivities = (dashboardStats?.recent_activities ?? []).slice(0, 3)
  const totalQueries = dashboardStats?.total_queries ?? recentActivities.length
  const todayRainProb = liveWeather?.forecast_7day?.[0]?.rain_prob
  const fungalRiskLevel = liveWeather?.agro_alerts?.disease_risk_level
  const weatherSourceTag = formatSourceShort(liveWeather?.data_source)
  const latestSoilEntry = dashboardStats?.latest_soil || (dashboardStats?.recent_activities ?? []).find((a: any) => a?.type === "soil")
  const topCropRate = sortedMandiCommodities[0]
  const briefingCount =
    (liveWeather?.spray_advisory ? 1 : 0) + (topCropRate ? 1 : 0) + (latestSoilEntry ? 1 : 0)
  const alertsCount =
    officialAdvisories.length + (resolvedTickets > 0 ? 1 : 0) + (fungalRiskLevel === "high" ? 1 : 0)

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-primary/10 via-emerald-500/5 to-transparent border border-primary/20 backdrop-blur-md">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Link href="/dashboard/profile" title={t("dashboard.editProfile")}>
              <Badge
                variant="pill"
                className="text-xs cursor-pointer hover:bg-primary/20 transition-colors gap-1"
              >
                🌱 {welcomeLocation}, Maharashtra
                <Pencil className="w-2.5 h-2.5 ml-0.5 opacity-75" />
              </Badge>
            </Link>
            {primaryCrops.length > 0 ? (
              <Link href="/dashboard/profile" title={t("dashboard.editProfile")}>
                <Badge
                  variant="outline"
                  className="text-xs bg-background/60 cursor-pointer hover:border-primary/50 gap-1"
                >
                  🌾 {primaryCrops.slice(0, 2).join(", ")}
                  {primaryCrops.length > 2 ? ` +${primaryCrops.length - 2}` : ""}
                </Badge>
              </Link>
            ) : (
              <Link href="/dashboard/profile" title={t("dashboard.editProfile")}>
                <Badge
                  variant="outline"
                  className="text-xs bg-background/60 cursor-pointer hover:border-primary/50 gap-1 text-muted-foreground"
                >
                  + {t("dashboard.selectCropPrompt")}
                </Badge>
              </Link>
            )}
            {farmProfile && Number(farmProfile.land_area_acres) > 0 && (
              <Link href="/dashboard/profile" title={t("dashboard.editProfile")}>
                <Badge variant="outline" className="text-xs bg-background/60 hover:border-primary/50 gap-1">
                  📐 {farmProfile.land_area_acres} ac
                  {farmProfile.soil_type ? ` · ${farmProfile.soil_type}` : ""}
                  {farmProfile.irrigation_source ? ` · ${farmProfile.irrigation_source}` : ""}
                </Badge>
              </Link>
            )}
            <Link href={totalTickets > 0 ? "/dashboard/queries?type=consultation" : "/dashboard/expert-consult"}>
              <Badge variant="secondary" className="text-xs cursor-pointer hover:bg-secondary/80 gap-1">
                <MessageSquareText className="w-3 h-3" />
                {totalTickets > 0
                  ? `${resolvedTickets}/${totalTickets} ${t("dashboard.expertResponses")}`
                  : t("sidebar.expertConsult")}
              </Badge>
            </Link>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 rounded-full text-xs gap-1 bg-background/70 relative"
                >
                  <Bell className="w-3.5 h-3.5 text-primary" />
                  {alertsCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                      {alertsCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80 p-3 space-y-2.5">
                <div className="flex items-center justify-between border-b border-border/50 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 text-foreground">
                    <Bell className="w-3.5 h-3.5 text-primary" />
                    {t("dashboard.notificationsTitle")}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">{alertsCount}</Badge>
                </div>
                {alertsCount === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">{t("dashboard.noNotifications")}</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {resolvedTickets > 0 && (
                      <Link
                        href="/dashboard/queries?type=consultation"
                        className="block p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/15 transition-colors text-xs"
                      >
                        <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                          ✓ {resolvedTickets} {t("dashboard.expertResponses")}
                        </p>
                      </Link>
                    )}
                    {fungalRiskLevel === "high" && liveWeather?.agro_alerts?.fungal_risk_summary && (
                      <Link
                        href="/dashboard/weather"
                        className="block p-2.5 rounded-xl bg-destructive/10 border border-destructive/25 text-xs"
                      >
                        <p className="font-semibold text-destructive">{liveWeather.agro_alerts.fungal_risk_summary}</p>
                      </Link>
                    )}
                    {officialAdvisories.slice(0, 3).map((adv: any) => (
                      <div key={adv.id} className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs space-y-0.5">
                        <p className="font-semibold text-foreground">{adv.title}</p>
                        {adv.content && <p className="text-muted-foreground line-clamp-2">{adv.content}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {t("dashboard.welcome")}, {cleanName}!
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {t("dashboard.overview")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/dashboard/chatbot">
            <Button size="lg" variant="outline" className="min-h-[48px] rounded-2xl gap-2 font-semibold bg-background/80 hover:bg-primary/5">
              <Bot className="w-5 h-5 text-primary" />
              {t("dashboard.askQuestionCTA")}
            </Button>
          </Link>
          <Link href="/dashboard/disease-detection?camera=1">
            <Button size="lg" className="min-h-[48px] rounded-2xl gap-2 font-semibold shadow-lg shadow-primary/25">
              <Camera className="w-5 h-5" />
              {t("dashboard.scanCropCTA")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Edit Farm Profile Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("dashboard.editProfile")}</DialogTitle>
            <DialogDescription>{welcomeLocation}, Maharashtra</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-farmer-name">{t("auth.nameLabel")}</Label>
              <Input
                id="edit-farmer-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            <MaharashtraLocationFields
              language={lang}
              district={editDistrict}
              taluka={editTaluka}
              village={editVillage}
              onDistrictChange={setEditDistrict}
              onTalukaChange={setEditTaluka}
              onVillageChange={setEditVillage}
              districtLabel={t("auth.districtLabel")}
              talukaLabel={t("auth.talukaLabel")}
            />

            <div className="space-y-1.5">
              <Label>{t("auth.primaryCropLabel")}</Label>
              <Select value={editCrop} onValueChange={setEditCrop}>
                <SelectTrigger>
                  <SelectValue placeholder={t("common.select")} />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {EDITABLE_CROPS.map((cropItem) => (
                    <SelectItem key={cropItem} value={cropItem}>
                      {t(`crops.${cropItem}`, cropItem)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {profileErr && <p className="text-xs text-destructive font-medium">{profileErr}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={isSavingProfile} className="gap-1.5">
                {isSavingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSavingProfile ? t("dashboard.savingProfile") : t("dashboard.saveProfile")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Today's Farm Action Briefing (composed strictly from live Weather + Mandi + Saved Soil/Query data) */}
      {(liveWeather?.spray_advisory || topCropRate || latestSoilEntry) && (
        <div className="p-4 rounded-2xl bg-card/80 border border-primary/20 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              {t("dashboard.todayBriefingTitle")}
            </span>
            <Link
              href="/dashboard/profile"
              className="text-xs font-medium text-muted-foreground hover:text-primary flex items-center gap-1"
            >
              <Pencil className="w-3 h-3" />
              {t("dashboard.editProfile")}
            </Link>
          </div>
          <div className={`grid gap-2.5 ${briefingCount >= 3 ? "md:grid-cols-3" : briefingCount === 2 ? "md:grid-cols-2" : "md:grid-cols-1"}`}>
            {liveWeather?.spray_advisory && (
              <Link
                href="/dashboard/weather"
                className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 hover:border-blue-500/40 transition-colors text-xs space-y-1"
              >
                <span className="font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                  <Cloud className="w-3.5 h-3.5" />
                  {t("dashboard.weatherTitle")}
                </span>
                <p className="text-foreground/90 line-clamp-2">{liveWeather.spray_advisory}</p>
              </Link>
            )}
            {topCropRate && (
              <Link
                href="/dashboard/mandi"
                className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 hover:border-emerald-500/40 transition-colors text-xs space-y-1"
              >
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {topCropRate.crop} ({topCropRate.market})
                </span>
                <p className="text-foreground font-bold text-sm">
                  ₹{topCropRate.modal_price}/q · <span className="font-normal text-xs text-muted-foreground">{topCropRate.arrival_date}</span>
                </p>
              </Link>
            )}
            {latestSoilEntry && (
              <Link
                href={latestSoilEntry.href || "/dashboard/queries"}
                className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40 transition-colors text-xs space-y-1"
              >
                <span className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {latestSoilEntry.title}
                </span>
                <p className="text-muted-foreground line-clamp-1">{latestSoilEntry.subtitle}</p>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Official Agricultural Broadcast Advisories (from Postgres DB when active) */}
      {officialAdvisories.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Bell className="w-4 h-4" />
            {lang === "mr"
              ? "अधिकृत कृषी विभाग सूचना"
              : lang === "hi"
              ? "आधिकारिक कृषि विभाग चेतावनी"
              : "Official Agricultural Department Advisories"}
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {officialAdvisories.slice(0, 2).map((adv: any) => (
              <div key={adv.id} className="p-3 rounded-xl bg-background/80 border border-border/60 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{adv.title}</span>
                  <Badge variant="secondary" className="text-[10px]">{adv.district}</Badge>
                </div>
                {adv.content && <p className="text-muted-foreground line-clamp-2">{adv.content}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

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
              subtitle={lang === "mr" ? "पीक तपासण्या" : lang === "hi" ? "फसल जांच" : "Disease scans"}
              color="emerald"
            />
            <MetricCard
              icon={FileSpreadsheet}
              title={t("dashboard.soilRecords")}
              value={totalSoil}
              subtitle={lang === "mr" ? "माती परीक्षण" : lang === "hi" ? "मृदा विश्लेषण" : "Soil health analyses"}
              color="sky"
            />
            <MetricCard
              icon={CheckCircle2}
              title={t("dashboard.cropHealthRate")}
              value={healthRate}
              subtitle={
                totalScans > 0
                  ? lang === "mr"
                    ? "निरोगी प्रमाण"
                    : lang === "hi"
                    ? "स्वस्थ अनुपात"
                    : "Healthy ratio"
                  : lang === "mr"
                  ? "तपासणी नाही"
                  : lang === "hi"
                  ? "कोई जांच नहीं"
                  : "No scans logged"
              }
              color="primary"
            />
            <MetricCard
              icon={Sprout}
              title={t("dashboard.supportedCropsTitle")}
              value={supportedCropsCount}
              subtitle={diseaseClassesCount ? `${diseaseClassesCount} ML Classes` : "ML + Agro-Zones"}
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
        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-1 min-w-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2 min-w-0">
                <Cloud className="w-5 h-5 text-blue-500 shrink-0" />
                <span className="truncate">{t("dashboard.weatherTitle")}</span>
              </CardTitle>
              <div className="flex items-center gap-1.5 shrink-0">
                {liveWeather?.is_live && weatherSourceTag && (
                  <Badge variant="success" className="text-[11px]">
                    {weatherSourceTag}
                  </Badge>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 rounded-lg"
                  onClick={triggerManualRefresh}
                  title={t("common.retry")}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLive ? "animate-spin text-primary" : "text-muted-foreground"}`} />
                </Button>
              </div>
            </div>
            <CardDescription className="break-words">{welcomeLocation}, Maharashtra</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading && !liveWeather ? (
              <div className="space-y-3">
                <Skeleton className="h-14 rounded-2xl" />
                <Skeleton className="h-12 rounded-xl" />
                <Skeleton className="h-12 rounded-xl" />
              </div>
            ) : !liveWeather || (!liveWeather.is_live && !liveWeather.current) ? (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 space-y-2.5">
                <p className="font-semibold">{t("dashboard.weatherUnavailableTitle")}</p>
                <p className="opacity-90">{liveWeather?.spray_advisory || t("dashboard.weatherOfflineDesc")}</p>
                <Button size="sm" variant="outline" onClick={triggerManualRefresh} className="h-7 text-xs gap-1.5 rounded-lg">
                  <RefreshCw className={`w-3 h-3 ${isRefreshingLive ? "animate-spin" : ""}`} />
                  {t("common.retry")}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-4xl font-bold text-foreground">
                      {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : "—"}°C
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      {liveWeather?.current?.condition || "—"}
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

                {fungalRiskLevel && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-muted/40 border border-border/50 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                      {t("dashboard.fungalRisk")}
                    </span>
                    <Badge
                      variant={fungalRiskLevel === "high" ? "destructive" : fungalRiskLevel === "moderate" ? "warning" : "success"}
                      className="text-[10px]"
                    >
                      {fungalRiskLevel === "high"
                        ? t("dashboard.riskHigh")
                        : fungalRiskLevel === "moderate"
                        ? t("dashboard.riskModerate")
                        : t("dashboard.riskLow")}
                    </Badge>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-muted-foreground text-[11px]">
                      <Droplets className="w-3 h-3 text-blue-500" />
                      {t("weather.humidity")}
                    </div>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {liveWeather?.current?.humidity ?? "—"}%
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-muted-foreground text-[11px]">
                      <Wind className="w-3 h-3 text-teal-500" />
                      {t("weather.wind")}
                    </div>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {liveWeather?.current?.wind_speed_kmh ?? "—"} km/h
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-muted-foreground text-[11px]">
                      <CloudRainWind className="w-3 h-3 text-indigo-500" />
                      {t("dashboard.rainChance")}
                    </div>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {todayRainProb !== undefined && todayRainProb !== null ? `${todayRainProb}%` : "—"}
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

        <Card className="border-border/60 bg-card/80 backdrop-blur-md lg:col-span-2 min-w-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                {t("dashboard.recentQueriesTitle")}
                {totalQueries > 0 && (
                  <Badge variant="secondary" className="text-[11px] font-semibold">
                    {totalQueries}
                  </Badge>
                )}
              </CardTitle>
              <Link
                href="/dashboard/queries"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                {t("dashboard.viewAllQueries")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <CardDescription>
              {lang === "mr"
                ? "तुमच्या अलीकडील ३ नोंदी — संपूर्ण माहिती पाहण्यासाठी क्लिक करा"
                : lang === "hi"
                ? "आपकी नवीनतम 3 प्रविष्टियाँ — पूरा विवरण देखने के लिए क्लिक करें"
                : "Your latest 3 saved entries — click any item for complete details"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <EmptyState
                icon={Sprout}
                title={t("dashboard.noActivityTitle")}
                description={t("dashboard.noActivityDesc")}
                actionLabel={t("dashboard.scanCropCTA")}
                actionHref="/dashboard/disease-detection?camera=1"
                actionIcon={Camera}
              />
            ) : (
              <div className="space-y-3">
                {recentActivities.map((act: any, idx: number) => {
                  const targetHref = act.href || `/dashboard/queries?id=${encodeURIComponent(act.id || "")}`
                  const dateLabel = formatActivityTime(act.timestamp, lang)
                  const badgeLabel = act.status_label || act.status
                  return (
                    <Link
                      key={act.id || idx}
                      href={targetHref}
                      className="min-w-0 flex items-start gap-3 sm:gap-4 p-3.5 rounded-2xl border border-border/50 bg-background/50 hover:bg-muted/40 hover:border-primary/40 transition-colors group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 text-primary">
                        {act.type === "soil" ? (
                          <FileSpreadsheet className="w-5 h-5" />
                        ) : act.type === "consultation" ? (
                          <MessageSquareText className="w-5 h-5" />
                        ) : act.type === "chat" ? (
                          <Bot className="w-5 h-5" />
                        ) : act.type === "crop" ? (
                          <Sprout className="w-5 h-5" />
                        ) : (
                          <Camera className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                            {act.title}
                          </p>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {dateLabel && (
                              <span className="text-[10px] text-muted-foreground hidden sm:inline">
                                {dateLabel}
                              </span>
                            )}
                            <Badge
                              variant={
                                act.status === "healthy" ||
                                act.status === "resolved" ||
                                act.status === "answered" ||
                                act.status === "recommended"
                                  ? "success"
                                  : act.status === "infected"
                                  ? "destructive"
                                  : "warning"
                              }
                              className="text-[10px]"
                            >
                              {badgeLabel}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{act.subtitle}</p>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}

            {/* Live District Mandi Highlight */}
            <div className="mt-5 pt-4 border-t border-border/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    {lang === "mr"
                      ? `${liveMandi?.district || districtName} प्रमुख APMC दर`
                      : lang === "hi"
                      ? `${liveMandi?.district || districtName} प्रमुख APMC मंडी भाव`
                      : `${liveMandi?.district || districtName} Top APMC Rates`}
                  </span>
                  {liveMandi && sortedMandiCommodities.length > 0 && (
                    <Badge variant={liveMandi.is_live ? "success" : "outline"} className="text-[10px]">
                      {liveMandi.is_live ? t("dashboard.mandiLiveBadge") : t("dashboard.mandiCachedBadge")}
                    </Badge>
                  )}
                </div>
                <Link href="/dashboard/mandi" className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                  {t("dashboard.viewMandi")}
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {isLoading && !liveMandi ? (
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                </div>
              ) : !liveMandi ? (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200">
                  <span>{t("dashboard.mandiFetchError")}</span>
                  <Button size="sm" variant="outline" onClick={triggerManualRefresh} className="h-7 text-xs gap-1 rounded-lg flex-shrink-0">
                    <RefreshCw className={`w-3 h-3 ${isRefreshingLive ? "animate-spin" : ""}`} />
                    {t("common.retry")}
                  </Button>
                </div>
              ) : sortedMandiCommodities.length === 0 ? (
                <p className="text-xs text-muted-foreground p-3 rounded-xl bg-muted/30 border border-border/40">
                  {t("dashboard.mandiEmpty")}
                </p>
              ) : (
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {sortedMandiCommodities.slice(0, 3).map((item: any, idx: number) => {
                    const isFav = primaryCropLower.some((p) => String(item?.crop || "").toLowerCase().includes(p))
                    return (
                      <Link
                        key={idx}
                        href="/dashboard/mandi"
                        className={`min-w-0 block p-2.5 rounded-xl border transition-colors ${
                          isFav
                            ? "border-primary/50 bg-primary/5 hover:border-primary"
                            : "border-border/60 bg-background/60 hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-foreground truncate">{item.crop}</span>
                          {isFav ? (
                            <Badge variant="pill" className="text-[9px] px-1.5 py-0">
                              {t("dashboard.myCropBadge")}
                            </Badge>
                          ) : (
                            typeof item.change_pct === "number" &&
                            item.change_pct !== 0 && (
                              <span
                                className={`text-[10px] font-bold ${
                                  item.change_pct > 0 ? "text-emerald-600" : "text-red-500"
                                }`}
                              >
                                {item.change_pct > 0 ? `+${item.change_pct}%` : `${item.change_pct}%`}
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-sm font-bold text-primary mt-0.5">₹{item.modal_price}/q</p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {item.market} · {item.arrival_date}
                        </p>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
