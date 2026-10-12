"use client"

import { useState, useEffect } from "react"
import { apiClient } from "@/lib/api-client"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ErrorState } from "@/components/ui/error-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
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
  CloudRain, 
  Wind,
  Droplets,
  Thermometer,
  TrendingUp,
  TrendingDown,
  MapPin,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Leaf,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Clock
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

const districtsList = ["Nashik", "Pune", "Kolhapur", "Sangli", "Solapur", "Nagpur"]

export default function WeatherMandiPage() {
  const { t, language } = useLanguage()
  const [selectedDistrict, setSelectedDistrict] = useState("Nashik")
  const [selectedCrop, setSelectedCrop] = useState("all")
  const [liveWeather, setLiveWeather] = useState<any>(null)
  const [liveMandi, setLiveMandi] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchData(selectedDistrict)
  }, [selectedDistrict])

  const fetchData = async (district: string) => {
    setLoading(true)
    try {
      const [w, m] = await Promise.all([
        apiClient.getWeather(district),
        apiClient.getMandiPrices(district)
      ])
      setLiveWeather(w)
      setLiveMandi(m)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const currentCommodities = Array.isArray(liveMandi?.commodities) ? liveMandi.commodities : []

  const filteredPrices = selectedCrop === "all" 
    ? currentCommodities 
    : currentCommodities.filter((p: any) => p.crop.toLowerCase().includes(selectedCrop.toLowerCase()))

  // Helper for localized condition label
  const getConditionLabel = (cond: string) => {
    if (!cond) return cond
    const c = cond.toLowerCase()
    if (c.includes("sunny") || c.includes("clear")) return language === "mr" ? "निरभ्र / सूर्यप्रकाश" : language === "hi" ? "साफ मौसम / धूप" : "Sunny / Clear"
    if (c.includes("partly")) return language === "mr" ? "अंशतः ढगाळ" : language === "hi" ? "आंशिक बादल" : "Partly Cloudy"
    if (c.includes("rain") || c.includes("drizzle")) return language === "mr" ? "पाऊस / सरी" : language === "hi" ? "वर्षा / फुहारें" : "Rain / Showers"
    if (c.includes("cloud") || c.includes("overcast")) return language === "mr" ? "ढगाळ वातावरण" : language === "hi" ? "बादल छाए रहेंगे" : "Cloudy / Overcast"
    return cond
  }

  // Helper for day label
  const getDayLabel = (day: string) => {
    if (day === "Today") return t("weather.dayToday")
    if (day === "Tomorrow") return t("weather.dayTomorrow")
    return day
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
              {t("weather.title")}
            </h1>
            <p className="text-muted-foreground mt-1 flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-primary" />
              {t("districts." + selectedDistrict, selectedDistrict)}, Maharashtra
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={selectedDistrict} onValueChange={setSelectedDistrict}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {districtsList.map((district) => (
                  <SelectItem key={district} value={district}>
                    {t("districts." + district, district)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => fetchData(selectedDistrict)} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </div>
        </div>

        <Tabs defaultValue="weather" className="space-y-6">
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

          {/* Weather Tab */}
          <TabsContent value="weather" className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Current Weather */}
              <Card className="border-border/50 lg:col-span-2">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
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
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300" 
                            : "bg-amber-50 text-amber-800 border-amber-300"
                        )}
                      >
                        {liveWeather?.is_live ? t("weather.liveBadge") : t("weather.demoBadge")}
                      </Badge>
                      <Badge variant="secondary" className="bg-primary/10 text-primary">
                        {t("districts." + selectedDistrict, selectedDistrict)}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col sm:flex-row items-center gap-8">
                    <div className="text-center">
                      <Sun className="w-24 h-24 text-amber-400 mx-auto" />
                      <p className="text-sm text-muted-foreground mt-2 font-medium">
                        {getConditionLabel(liveWeather?.current?.condition || "Partly Cloudy")}
                      </p>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start gap-4">
                        <div>
                          <p className="text-6xl font-bold text-foreground">
                            {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : 28}°C
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {t("weather.feelsLike")} {liveWeather?.current?.feels_like !== undefined ? Math.round(liveWeather.current.feels_like) : 30}°C
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Droplets className="w-5 h-5 text-blue-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.humidity ?? 65}%</p>
                          <p className="text-xs text-muted-foreground">{t("weather.humidity")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Wind className="w-5 h-5 text-teal-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.wind_speed_kmh ?? 12} km/h</p>
                          <p className="text-xs text-muted-foreground">{t("weather.wind")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Sun className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{language === "mr" ? "मध्यम" : language === "hi" ? "मध्यम" : "Moderate"}</p>
                          <p className="text-xs text-muted-foreground">{t("weather.uvLevel")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Thermometer className="w-5 h-5 text-red-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">1012 hPa</p>
                          <p className="text-xs text-muted-foreground">{t("weather.pressure")}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Farming Advisory */}
              <Card className="border-border/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-primary" />
                    {t("weather.sprayTitle")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {liveWeather?.spray_advisory ? (
                    <div className="p-3.5 rounded-xl border bg-primary/5 border-primary/20 space-y-2">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">{t("weather.agroGuidance")}</p>
                          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                            {liveWeather.spray_advisory}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border bg-primary/5 border-primary/20 space-y-2">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">{t("weather.agroGuidance")}</p>
                          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                            {t("weather.sprayRecommended")}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 7-Day Forecast */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-lg">{t("weather.forecastTitle")}</CardTitle>
                <CardDescription>{t("weather.forecastSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
                  {(liveWeather?.forecast_7day || [
                    { day: "Today", max_temp: 32, min_temp: 22, rain_prob: 10, condition: "Sunny" },
                    { day: "Tomorrow", max_temp: 31, min_temp: 21, rain_prob: 20, condition: "Partly Cloudy" },
                    { day: "Wed", max_temp: 30, min_temp: 20, rain_prob: 40, condition: "Light Rain" },
                    { day: "Thu", max_temp: 32, min_temp: 21, rain_prob: 15, condition: "Sunny" },
                    { day: "Fri", max_temp: 33, min_temp: 22, rain_prob: 5, condition: "Sunny" },
                    { day: "Sat", max_temp: 34, min_temp: 23, rain_prob: 5, condition: "Sunny" },
                    { day: "Sun", max_temp: 33, min_temp: 22, rain_prob: 10, condition: "Sunny" }
                  ]).map((day: any, index: number) => (
                    <div 
                      key={index} 
                      className={cn(
                        "text-center p-4 rounded-xl border transition-all hover:shadow-md",
                        index === 0 ? "bg-primary/5 border-primary/20" : "bg-muted/30 border-border"
                      )}
                    >
                      <p className="text-sm font-medium text-foreground">{getDayLabel(day.day)}</p>
                      <Sun className="w-8 h-8 mx-auto my-2 text-amber-400" />
                      <p className="text-xs text-muted-foreground font-medium mb-1 truncate">{getConditionLabel(day.condition)}</p>
                      <div className="flex items-center justify-center gap-2 text-sm">
                        <span className="font-semibold">{Math.round(day.max_temp)}°</span>
                        <span className="text-muted-foreground">{Math.round(day.min_temp)}°</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 mt-2">
                        <Droplets className="w-3 h-3 text-blue-400" />
                        <span className="text-xs text-muted-foreground">{day.rain_prob}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Mandi Prices Tab */}
          <TabsContent value="mandi" className="space-y-6">
            {/* Filters & Honesty Badges */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("weather.filterCrop")}</span>
                <Select value={selectedCrop} onValueChange={setSelectedCrop}>
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("weather.allCrops")}</SelectItem>
                    <SelectItem value="tomato">{t("crops.Tomato")}</SelectItem>
                    <SelectItem value="onion">{t("crops.Onion")}</SelectItem>
                    <SelectItem value="potato">{t("crops.Potato")}</SelectItem>
                    <SelectItem value="cotton">{t("crops.Cotton")}</SelectItem>
                    <SelectItem value="grape">{t("crops.Grape")}</SelectItem>
                    <SelectItem value="maize">{t("crops.Maize")}</SelectItem>
                    <SelectItem value="wheat">{t("crops.Wheat")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge 
                  variant="outline" 
                  className={cn(
                    "text-xs font-medium",
                    liveMandi?.is_live 
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700" 
                      : "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700"
                  )}
                >
                  {liveMandi?.is_live 
                    ? t("weather.liveMandiBadge") 
                    : (filteredPrices.length > 0 ? t("weather.cachedMandiBadge") : t("weather.mandiUnavailableBadge"))}
                </Badge>
                {liveMandi?.last_updated && liveMandi.last_updated !== "Unavailable" && (
                  <Badge variant="secondary" className="text-xs font-mono flex items-center gap-1 bg-muted/60">
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <span>{liveMandi.last_updated}</span>
                  </Badge>
                )}
              </div>
            </div>

            {filteredPrices.length === 0 ? (
              <div className="space-y-4">
                <ErrorState
                  title={t("weather.mandiUnavailableTitle")}
                  description={t("weather.mandiUnavailableDesc")}
                  retryLabel={t("common.retry")}
                  onRetry={() => fetchData(selectedDistrict)}
                  isRetrying={loading}
                  source={liveMandi?.data_source || "data.gov.in Agmarknet API"}
                  lastUpdated={liveMandi?.last_updated}
                />
                <div className="p-4 rounded-2xl border border-primary/20 bg-primary/5 text-sm space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>{t("weather.mandiKeyHelp")}</span>
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1 pl-6">
                    <p>1. Register a free developer account at <span className="font-mono text-primary font-medium">data.gov.in</span></p>
                    <p>2. Generate an API Key for Agmarknet Daily Mandi Prices resource (<span className="font-mono">9ef84268-d588-465a-a308-a864a43d0070</span>)</p>
                    <p>3. Add <span className="font-mono font-medium text-foreground">DATA_GOV_API_KEY=your_key_here</span> into <span className="font-mono">server/.env</span></p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Cached Mandi Notice Banner */}
                {!liveMandi?.is_live && (
                  <div className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                      <span className="font-semibold">{liveMandi?.last_updated || "Cached Data"}</span>
                      <span className="text-xs opacity-80 font-normal">
                        ({t("weather.cachedMandiBadge")})
                      </span>
                    </div>
                    {liveMandi?.message && (
                      <span className="text-xs text-muted-foreground">{liveMandi.message}</span>
                    )}
                  </div>
                )}

                {/* Price Cards */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredPrices.slice(0, 4).map((item: any, index: number) => {
                    const cropLocalized = t("crops." + item.crop, item.crop)
                    const changeVal = item.change_pct !== undefined ? item.change_pct : (item.change || 0)
                    return (
                      <Card key={index} className="border-border/50">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-muted-foreground">{cropLocalized}</span>
                            <Badge 
                              variant="secondary" 
                              className={cn(
                                "text-xs",
                                changeVal >= 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                              )}
                            >
                              {changeVal >= 0 ? <ArrowUp className="w-3 h-3 mr-0.5" /> : <ArrowDown className="w-3 h-3 mr-0.5" />}
                              {Math.abs(changeVal)}%
                            </Badge>
                          </div>
                          <p className="text-2xl font-bold text-foreground">₹{item.modal_price ?? item.modalPrice ?? item.price}</p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                            <span>{t("common.unitRsQuintal")}</span>
                            {item.variety && <span>{item.variety}</span>}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                {/* Price Table */}
                <Card className="border-border/50">
                  <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">{t("weather.detailedTitle")}</CardTitle>
                        <CardDescription>
                          {t("weather.detailedSubtitle")}
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs w-fit">
                          Source: {liveMandi?.data_source || "Agmarknet"}
                        </Badge>
                        {liveMandi?.last_updated && liveMandi.last_updated !== "Unavailable" && (
                          <Badge variant="secondary" className="text-xs font-mono">
                            {liveMandi.last_updated}
                          </Badge>
                        )}
                      </div>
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
                            <TableHead className="text-right">Min ₹</TableHead>
                            <TableHead className="text-right">Max ₹</TableHead>
                            <TableHead className="text-right">{t("weather.colPrice")}</TableHead>
                            <TableHead className="text-right">{t("weather.colTrend")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredPrices.map((item: any, index: number) => {
                            const changeVal = item.change_pct !== undefined ? item.change_pct : (item.change || 0)
                            const cropName = t("crops." + item.crop, item.crop)
                            return (
                              <TableRow key={index}>
                                <TableCell className="font-medium">{cropName}</TableCell>
                                <TableCell className="text-muted-foreground">{item.variety || "Standard"}</TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-muted-foreground" />
                                    {item.market || `${t("districts." + selectedDistrict, selectedDistrict)} APMC`}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground">₹{item.min_price || item.modal_price || "-"}</TableCell>
                                <TableCell className="text-right text-muted-foreground">₹{item.max_price || item.modal_price || "-"}</TableCell>
                                <TableCell className="text-right font-semibold">₹{item.modal_price ?? item.modalPrice ?? item.price}</TableCell>
                                <TableCell className="text-right">
                                  <Badge 
                                    variant="secondary" 
                                    className={cn(
                                      "text-xs",
                                      changeVal >= 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                                    )}
                                  >
                                    {changeVal >= 0 ? (
                                      <TrendingUp className="w-3 h-3 mr-1" />
                                    ) : (
                                      <TrendingDown className="w-3 h-3 mr-1" />
                                    )}
                                    {changeVal >= 0 ? "+" : ""}{changeVal}%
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
