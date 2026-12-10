"use client"

import { Suspense, useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ErrorState } from "@/components/ui/error-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Cloud,
  Sun,
  Moon,
  CloudSun,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Wind,
  Droplets,
  Gauge,
  TrendingUp,
  TrendingDown,
  MapPin,
  Calendar,
  Leaf,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Clock,
  LocateFixed,
  ShieldAlert,
  Search,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

function WeatherGlyph({ icon, className }: { icon?: string; className?: string }) {
  switch (icon) {
    case "moon":
      return <Moon className={cn("text-indigo-400", className)} />
    case "cloud-sun":
    case "cloud-moon":
      return <CloudSun className={cn("text-amber-400", className)} />
    case "cloud":
      return <Cloud className={cn("text-slate-400", className)} />
    case "cloud-fog":
      return <CloudFog className={cn("text-slate-400", className)} />
    case "cloud-drizzle":
      return <CloudDrizzle className={cn("text-sky-400", className)} />
    case "cloud-rain":
      return <CloudRain className={cn("text-blue-500", className)} />
    case "cloud-lightning":
      return <CloudLightning className={cn("text-purple-500", className)} />
    default:
      return <Sun className={cn("text-amber-400", className)} />
  }
}

function WeatherMandiInner() {
  const searchParams = useSearchParams()
  const initialTab = searchParams.get("tab") === "mandi" ? "mandi" : "weather"

  const { t, language } = useLanguage()
  const [activeTab, setActiveTab] = useState(initialTab)
  const [districts, setDistricts] = useState<any[]>([])
  const [selectedDistrict, setSelectedDistrict] = useState("Nashik")
  const [selectedMarket, setSelectedMarket] = useState("all")
  const [selectedHistoryCrop, setSelectedHistoryCrop] = useState<string>("")
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [cropSearch, setCropSearch] = useState("")
  const [liveWeather, setLiveWeather] = useState<any>(null)
  const [liveMandi, setLiveMandi] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setActiveTab(searchParams.get("tab") === "mandi" ? "mandi" : "weather")
  }, [searchParams])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          const u = JSON.parse(stored)
          if (u?.district) setSelectedDistrict(u.district)
        } catch {}
      }
    }
    apiClient.getDistricts().then((res) => {
      if (res?.districts?.length) setDistricts(res.districts)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    setSelectedMarket("all")
    setSelectedHistoryCrop("")
  }, [selectedDistrict])

  useEffect(() => {
    fetchData(selectedDistrict, gpsCoords?.lat, gpsCoords?.lon, false)
  }, [selectedDistrict, language, gpsCoords])

  const fetchData = async (district: string, lat?: number, lon?: number, forceRefresh = false) => {
    setLoading(true)
    try {
      const [w, m] = await Promise.all([
        apiClient.getWeather(district, lat, lon, language, forceRefresh),
        apiClient.getMandiPrices(district, language, undefined, forceRefresh),
      ])
      setLiveWeather(w)
      setLiveMandi(m)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const useMyLocation = () => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude })
        },
        () => {}
      )
    }
  }

  const currentCommodities = Array.isArray(liveMandi?.commodities) ? liveMandi.commodities : []
  const availableMarkets: string[] = Array.isArray(liveMandi?.available_markets)
    ? liveMandi.available_markets
    : Array.from(new Set(currentCommodities.map((c: any) => (c.market || "").trim()).filter(Boolean)))

  const filteredPrices = currentCommodities.filter((p: any) => {
    const matchesMarket =
      selectedMarket === "all" || (p.market || "").trim().toLowerCase() === selectedMarket.toLowerCase()
    const matchesSearch =
      !cropSearch.trim() ||
      p.crop.toLowerCase().includes(cropSearch.toLowerCase()) ||
      (p.raw_crop || "").toLowerCase().includes(cropSearch.toLowerCase()) ||
      (p.market || "").toLowerCase().includes(cropSearch.toLowerCase())
    return matchesMarket && matchesSearch
  })

  // Top 8 commodities chart data (Min / Modal / Max)
  const mandiBarData = filteredPrices.slice(0, 8).map((c: any) => ({
    name: c.crop.length > 12 ? c.crop.slice(0, 11) + "…" : c.crop,
    Min: c.min_price ?? c.modal_price,
    Modal: c.modal_price,
    Max: c.max_price ?? c.modal_price,
  }))

  const historySeries = Array.isArray(liveMandi?.history_series) ? liveMandi.history_series : []
  const historyCrops: string[] = Array.from(new Set(historySeries.map((h: any) => h.commodity).filter(Boolean)))
  const activeHistoryCrop =
    selectedHistoryCrop && historyCrops.includes(selectedHistoryCrop)
      ? selectedHistoryCrop
      : historyCrops.find((c) => new Set(historySeries.filter((h: any) => h.commodity === c).map((h: any) => h.date)).size > 1) ||
        historyCrops[0] ||
        ""
  const filteredHistorySeries = activeHistoryCrop
    ? historySeries.filter((h: any) => h.commodity === activeHistoryCrop)
    : []
  const distinctDates = new Set(filteredHistorySeries.map((h: any) => h.date))
  const hasMultiDayTrend = distinctDates.size > 1

  const sprayBadgeStyle = (status?: string) => {
    if (status === "avoid") return "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
    if (status === "caution") return "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
    return "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("weather.title")}</h1>
            <p className="text-muted-foreground mt-1 flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-primary" />
              {liveWeather?.district || selectedDistrict}, Maharashtra
              {gpsCoords && <Badge variant="secondary" className="text-[10px]">GPS</Badge>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedDistrict}
              onValueChange={(val) => {
                setGpsCoords(null)
                setSelectedDistrict(val)
              }}
            >
              <SelectTrigger className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(districts.length > 0
                  ? districts
                  : [{ key: "nashik", name: "Nashik", mr: "नाशिक", hi: "नासिक", en: "Nashik" }]
                ).map((d: any) => (
                  <SelectItem key={d.key} value={d.name}>
                    {language === "mr" ? d.mr : language === "hi" ? d.hi : d.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={useMyLocation} title="Use GPS">
              <LocateFixed className="w-4 h-4 mr-1" />
              GPS
            </Button>
            <Button variant="outline" size="icon" onClick={() => fetchData(selectedDistrict, gpsCoords?.lat, gpsCoords?.lon, true)} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="weather" className="gap-2">
              <Cloud className="w-4 h-4" />
              {t("weather.tabWeather")}
            </TabsTrigger>
            <TabsTrigger value="mandi" className="gap-2">
              <TrendingUp className="w-4 h-4" />
              {t("weather.tabMandi")}
            </TabsTrigger>
          </TabsList>

          {/* WEATHER TAB */}
          <TabsContent value="weather" className="space-y-6">
            {liveWeather && !liveWeather.is_live && !liveWeather.current ? (
              <ErrorState
                title={
                  language === "mr"
                    ? "थेट हवामान सेवा तात्पुरती अनुपलब्ध"
                    : language === "hi"
                    ? "लाइव मौसम सेवा अस्थायी रूप से अनुपलब्ध"
                    : "Live Weather Service Temporarily Unavailable"
                }
                description={liveWeather.spray_advisory}
                retryLabel={t("common.retry")}
                onRetry={() => fetchData(selectedDistrict, gpsCoords?.lat, gpsCoords?.lon, true)}
                isRetrying={loading}
                source={liveWeather.data_source || "Open-Meteo API"}
                lastUpdated={liveWeather.last_updated}
              />
            ) : (
            <>
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Current Weather */}
              <Card className="border-border/50 lg:col-span-2">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-lg">{t("weather.currentTitle")}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(new Date(), language)}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-medium",
                          liveWeather?.is_live
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-800 border-amber-300"
                        )}
                      >
                        {liveWeather?.is_live ? t("weather.liveBadge") : "Offline"}
                      </Badge>
                      <Badge variant="secondary" className="bg-primary/10 text-primary">
                        {liveWeather?.district || selectedDistrict}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col sm:flex-row items-center gap-8">
                    <div className="text-center">
                      <WeatherGlyph icon={liveWeather?.current?.icon} className="w-24 h-24 mx-auto" />
                      <p className="text-sm text-muted-foreground mt-2 font-medium">
                        {liveWeather?.current?.condition || "—"}
                      </p>
                    </div>
                    <div className="flex-1 w-full">
                      <p className="text-6xl font-bold text-foreground">
                        {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : "—"}°C
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("weather.feelsLike")}{" "}
                        {liveWeather?.current?.feels_like !== undefined ? Math.round(liveWeather.current.feels_like) : "—"}°C
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Droplets className="w-5 h-5 text-blue-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.humidity ?? "—"}%</p>
                          <p className="text-xs text-muted-foreground">{t("weather.humidity")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Wind className="w-5 h-5 text-teal-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.wind_speed_kmh ?? "—"} km/h</p>
                          <p className="text-xs text-muted-foreground">{t("weather.wind")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Sun className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">
                            {liveWeather?.current?.uv_index !== null && liveWeather?.current?.uv_index !== undefined
                              ? `${liveWeather.current.uv_index} UV`
                              : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{t("weather.uvLevel")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Gauge className="w-5 h-5 text-purple-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">
                            {liveWeather?.current?.pressure_hpa ? `${Math.round(liveWeather.current.pressure_hpa)} hPa` : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{t("weather.pressure")}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Agro Advisories (Spray + Disease Risk + Irrigation) */}
              <Card className="border-border/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-primary" />
                    {t("weather.sprayTitle")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className={cn("p-3.5 rounded-xl border space-y-1", sprayBadgeStyle(liveWeather?.agro_alerts?.spray_status))}>
                    <p className="text-xs font-bold uppercase tracking-wider">{t("weather.agroGuidance")}</p>
                    <p className="text-xs leading-relaxed">
                      {liveWeather?.agro_alerts?.spray_advisory || liveWeather?.spray_advisory}
                    </p>
                  </div>

                  {liveWeather?.agro_alerts?.disease_risk_advisory && (
                    <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-1">
                      <p className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                        {language === "mr" ? "हवामानजन्य रोग धोका" : language === "hi" ? "मौसम जनित रोग जोखिम" : "Fungal Disease Risk"}:{" "}
                        <span className="uppercase">{liveWeather.agro_alerts.disease_risk_level}</span>
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {liveWeather.agro_alerts.disease_risk_advisory}
                      </p>
                    </div>
                  )}

                  {liveWeather?.agro_alerts?.irrigation_advisory && (
                    <div className="p-3.5 rounded-xl border border-border bg-blue-500/5 space-y-1">
                      <p className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                        <Droplets className="w-3.5 h-3.5 text-blue-500" />
                        {language === "mr" ? "सिंचन सल्ला" : language === "hi" ? "सिंचाई सलाह" : "Irrigation Advisory"}
                        {liveWeather.agro_alerts.et0_mm !== null && (
                          <span className="font-mono text-[10px] text-muted-foreground ml-auto">
                            ET₀: {liveWeather.agro_alerts.et0_mm} mm
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {liveWeather.agro_alerts.irrigation_advisory}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 24-Hour Temperature & Rain Trend Chart */}
            {liveWeather?.hourly_24h?.length > 0 && (
              <Card className="border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {language === "mr" ? "पुढील २४ तासांचा तापमान व पाऊस अंदाज" : language === "hi" ? "अगले 24 घंटे का तापमान और बारिश ग्राफ" : "Next 24-Hour Temperature & Rain Probability"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={liveWeather.hourly_24h}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 12 }} unit="°C" />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} unit="%" domain={[0, 100]} />
                      <Tooltip />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="temp" name="Temp (°C)" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.2} />
                      <Area yAxisId="right" type="monotone" dataKey="rain_prob" name="Rain %" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.18} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* 7-Day Forecast */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-lg">{t("weather.forecastTitle")}</CardTitle>
                <CardDescription>{t("weather.forecastSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                {liveWeather?.forecast_7day?.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
                    {liveWeather.forecast_7day.map((day: any, index: number) => (
                      <div
                        key={index}
                        className={cn(
                          "text-center p-4 rounded-xl border transition-all hover:shadow-md",
                          index === 0 ? "bg-primary/5 border-primary/20" : "bg-muted/30 border-border"
                        )}
                      >
                        <p className="text-sm font-semibold text-foreground">{day.day}</p>
                        <WeatherGlyph icon={day.icon} className="w-8 h-8 mx-auto my-2" />
                        <p className="text-xs text-muted-foreground font-medium mb-1 truncate">{day.condition}</p>
                        <div className="flex items-center justify-center gap-2 text-sm">
                          <span className="font-semibold">{Math.round(day.max_temp)}°</span>
                          <span className="text-muted-foreground">{Math.round(day.min_temp)}°</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-2">
                          <Droplets className="w-3 h-3 text-blue-500" />
                          <span className="text-xs text-muted-foreground">
                            {day.rain_prob}% {day.rain_mm > 0 ? `(${day.rain_mm}mm)` : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    7-day forecast temporarily unavailable offline. Click refresh to retry.
                  </p>
                )}
              </CardContent>
            </Card>
            </>
            )}
          </TabsContent>

          {/* MANDI TAB */}
          <TabsContent value="mandi" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={cropSearch}
                    onChange={(e) => setCropSearch(e.target.value)}
                    placeholder={language === "mr" ? "पीक किंवा बाजार शोधा..." : language === "hi" ? "फसल या मंडी खोजें..." : "Search crop or APMC market..."}
                    className="pl-9"
                  />
                </div>
                {availableMarkets.length > 0 && (
                  <Select value={selectedMarket} onValueChange={setSelectedMarket}>
                    <SelectTrigger className="w-full sm:w-52">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {language === "mr" ? "सर्व APMC बाजार" : language === "hi" ? "सभी APMC मंडियां" : "All APMC Markets"}
                      </SelectItem>
                      {availableMarkets.map((mkt) => (
                        <SelectItem key={mkt} value={mkt}>
                          {mkt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs font-medium",
                    liveMandi?.is_live
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  )}
                >
                  {liveMandi?.is_live
                    ? t("weather.liveMandiBadge")
                    : filteredPrices.length > 0
                    ? t("weather.cachedMandiBadge")
                    : t("weather.mandiUnavailableBadge")}
                </Badge>
                {liveMandi?.last_updated && liveMandi.last_updated !== "Unavailable" && (
                  <Badge variant="secondary" className="text-xs font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <span>{liveMandi.last_updated}</span>
                  </Badge>
                )}
              </div>
            </div>

            {filteredPrices.length === 0 ? (
              <ErrorState
                title={t("weather.mandiUnavailableTitle")}
                description={liveMandi?.message || t("weather.mandiUnavailableDesc")}
                retryLabel={t("common.retry")}
                onRetry={() => fetchData(selectedDistrict)}
                isRetrying={loading}
                source={liveMandi?.data_source || "data.gov.in Agmarknet API"}
                lastUpdated={liveMandi?.last_updated}
              />
            ) : (
              <div className="space-y-6">
                {!liveMandi?.is_live && (
                  <div className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span className="font-semibold">{liveMandi?.last_updated}</span>
                    </div>
                    {liveMandi?.message && <span>{liveMandi.message}</span>}
                  </div>
                )}

                {/* Top Commodity Highlight Cards */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredPrices.slice(0, 4).map((item: any, index: number) => {
                    const changeVal = item.change_pct ?? 0
                    return (
                      <Card key={index} className="border-border/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-semibold text-foreground truncate">{item.crop}</span>
                            <Badge
                              variant="secondary"
                              className={cn(
                                "text-xs",
                                changeVal > 0 ? "bg-green-100 text-green-700" : changeVal < 0 ? "bg-red-100 text-red-700" : "bg-muted text-muted-foreground"
                              )}
                            >
                              {changeVal > 0 ? <ArrowUp className="w-3 h-3 mr-0.5" /> : changeVal < 0 ? <ArrowDown className="w-3 h-3 mr-0.5" /> : null}
                              {changeVal > 0 ? "+" : ""}{changeVal}%
                            </Badge>
                          </div>
                          <p className="text-2xl font-bold text-foreground">₹{item.modal_price}</p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground mt-1 gap-2">
                            <span className="truncate">{item.market || item.variety}</span>
                            {item.arrival_date && (
                              <span className="font-mono text-[11px] flex-shrink-0">{item.arrival_date}</span>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                {/* Min / Modal / Max Bar Chart */}
                {mandiBarData.length > 0 && (
                  <Card className="border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">
                        {language === "mr" ? "किमान, सर्वसाधारण आणि कमाल दर तुलना (₹/क्विंटल)" : language === "hi" ? "न्यूनतम, मॉडल और अधिकतम मंडी भाव तुलना (₹/क्विंटल)" : "APMC Min / Modal / Max Price Spread (₹/Quintal)"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={mandiBarData}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="Min" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Modal" fill="#16a34a" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Max" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                )}

                {/* Historical Trend Chart (per selected crop when multi-day DB history exists) */}
                {hasMultiDayTrend && (
                  <Card className="border-border/50">
                    <CardHeader className="pb-2">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <CardTitle className="text-base">
                          {language === "mr" ? "ऐतिहासिक बाजारभाव कल" : language === "hi" ? "ऐतिहासिक मंडी मूल्य रुझान" : "Historical APMC Price Trend"} — {activeHistoryCrop}
                        </CardTitle>
                        {historyCrops.length > 1 && (
                          <Select value={activeHistoryCrop} onValueChange={setSelectedHistoryCrop}>
                            <SelectTrigger className="w-48 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {historyCrops.map((cropName) => (
                                <SelectItem key={cropName} value={cropName}>
                                  {cropName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={filteredHistorySeries}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="min_price" name="Min ₹" stroke="#94a3b8" strokeWidth={1.5} dot={{ r: 2 }} />
                          <Line type="monotone" dataKey="modal_price" name="Modal ₹" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="max_price" name="Max ₹" stroke="#0ea5e9" strokeWidth={1.5} dot={{ r: 2 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                )}

                {/* Price Table */}
                <Card className="border-border/50">
                  <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">{t("weather.detailedTitle")}</CardTitle>
                        <CardDescription>{t("weather.detailedSubtitle")}</CardDescription>
                      </div>
                      <Badge variant="outline" className="text-xs w-fit">
                        {liveMandi?.data_source || "Agmarknet"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("weather.colCrop")}</TableHead>
                            <TableHead>{t("weather.colVariety")}</TableHead>
                            <TableHead>{t("weather.colMarket")}</TableHead>
                            <TableHead>{language === "mr" ? "तारीख" : language === "hi" ? "दिनांक" : "Arrival Date"}</TableHead>
                            <TableHead className="text-right">Min ₹</TableHead>
                            <TableHead className="text-right">Max ₹</TableHead>
                            <TableHead className="text-right">{t("weather.colPrice")}</TableHead>
                            <TableHead className="text-right">{t("weather.colTrend")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredPrices.map((item: any, index: number) => {
                            const changeVal = item.change_pct ?? 0
                            return (
                              <TableRow key={index}>
                                <TableCell className="font-medium">{item.crop}</TableCell>
                                <TableCell className="text-muted-foreground">{item.variety || "Standard"}</TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-muted-foreground" />
                                    <span>{item.market || `${selectedDistrict} APMC`}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-xs font-mono text-muted-foreground">{item.arrival_date || "—"}</TableCell>
                                <TableCell className="text-right text-muted-foreground">₹{item.min_price ?? item.modal_price}</TableCell>
                                <TableCell className="text-right text-muted-foreground">₹{item.max_price ?? item.modal_price}</TableCell>
                                <TableCell className="text-right font-semibold">₹{item.modal_price}</TableCell>
                                <TableCell className="text-right">
                                  <Badge
                                    variant="secondary"
                                    className={cn(
                                      "text-xs",
                                      changeVal > 0 ? "bg-green-100 text-green-700" : changeVal < 0 ? "bg-red-100 text-red-700" : "bg-muted text-muted-foreground"
                                    )}
                                  >
                                    {changeVal > 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : changeVal < 0 ? <TrendingDown className="w-3 h-3 mr-1" /> : null}
                                    {changeVal > 0 ? "+" : ""}{changeVal}%
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}

export default function WeatherMandiPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading...</div>}>
      <WeatherMandiInner />
    </Suspense>
  )
}
