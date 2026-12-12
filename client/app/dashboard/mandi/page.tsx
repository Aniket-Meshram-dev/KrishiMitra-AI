"use client"

import { useState, useEffect, useRef } from "react"
import { apiClient } from "@/lib/api-client"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ErrorState } from "@/components/ui/error-state"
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
  TrendingUp,
  TrendingDown,
  MapPin,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Clock,
  Search,
  Loader2,
  Download,
} from "lucide-react"
import {
  ResponsiveContainer,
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
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"

export default function MandiPricesPage() {
  const { t, language } = useLanguage()
  const [districts, setDistricts] = useState<any[]>(MAHARASHTRA_DISTRICTS_LIST)
  const [selectedDistrict, setSelectedDistrict] = useState<string>("")
  const [districtReady, setDistrictReady] = useState(false)
  const [selectedMarket, setSelectedMarket] = useState("all")
  const [selectedHistoryCrop, setSelectedHistoryCrop] = useState<string>("")
  const [cropSearch, setCropSearch] = useState("")
  const [liveMandi, setLiveMandi] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState(false)
  const [userCrops, setUserCrops] = useState<string[]>([])
  const [preferredApmc, setPreferredApmc] = useState<string>("")
  const [showAllRows, setShowAllRows] = useState(false)
  const requestSeqRef = useRef(0)
  const appliedPrefApmcRef = useRef<string>("")

  useEffect(() => {
    let initialDistrict = "Nashik"
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          const u = JSON.parse(stored)
          if (u?.district) initialDistrict = u.district
          if (Array.isArray(u?.crops) && u.crops.length > 0) setUserCrops(u.crops.map(String))
          else if (u?.primary_crop) setUserCrops([String(u.primary_crop)])
          if (u?.farm?.preferred_apmc) setPreferredApmc(String(u.farm.preferred_apmc))
        } catch {}
      }
    }
    setSelectedDistrict(initialDistrict)
    setDistrictReady(true)

    apiClient.getFullProfile(language).then((prof: any) => {
      if (!prof) return
      if (Array.isArray(prof.crops) && prof.crops.length > 0) setUserCrops(prof.crops.map(String))
      if (prof.farm?.preferred_apmc) setPreferredApmc(String(prof.farm.preferred_apmc))
    }).catch(() => {})

    apiClient
      .getDistricts()
      .then((res) => {
        if (res?.districts?.length) setDistricts(res.districts)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!districtReady || !selectedDistrict) return
    setSelectedMarket("all")
    setSelectedHistoryCrop("")
    setShowAllRows(false)

    let hadCachedPreview = false
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`krishimitra_mandi_cache_v2_${selectedDistrict}_${language}`)
        if (raw) {
          const parsed = JSON.parse(raw)
          const lu = String(parsed?.last_updated || "")
          if (parsed?.commodities?.length > 0 && !/(200\d|201\d)/.test(lu)) {
            setLiveMandi(parsed)
            hadCachedPreview = true
          }
        }
      } catch {}
    }
    if (!hadCachedPreview) {
      setLiveMandi(null)
    }
    fetchMandi(selectedDistrict, false)
  }, [districtReady, selectedDistrict, language])

  const fetchMandi = async (district: string, forceRefresh = false) => {
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFetchError(false)
    try {
      const m = await apiClient.getMandiPrices(district, language, undefined, forceRefresh)
      if (seq !== requestSeqRef.current) return
      setLiveMandi(m)
      if (typeof window !== "undefined" && m?.commodities?.length > 0) {
        const lu = String(m?.last_updated || "")
        if (!/(200\d|201\d)/.test(lu)) {
          try {
            sessionStorage.setItem(
              `krishimitra_mandi_cache_v2_${district}_${language}`,
              JSON.stringify(m)
            )
          } catch {}
        }
      }
    } catch (e) {
      if (seq !== requestSeqRef.current) return
      console.warn("Mandi service unreachable:", e)
      setFetchError(true)
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
      }
    }
  }

  const currentCommodities = Array.isArray(liveMandi?.commodities) ? liveMandi.commodities : []
  const availableMarkets: string[] = Array.isArray(liveMandi?.available_markets)
    ? liveMandi.available_markets
    : Array.from(new Set(currentCommodities.map((c: any) => (c.market || "").trim()).filter(Boolean)))

  // Auto-apply saved Preferred APMC once when matching market exists in loaded district
  useEffect(() => {
    if (!preferredApmc || availableMarkets.length === 0) return
    const key = `${selectedDistrict}:${preferredApmc}`
    if (appliedPrefApmcRef.current === key) return
    const exactMkt = availableMarkets.find((m) => m.toLowerCase() === preferredApmc.toLowerCase())
    if (exactMkt) {
      appliedPrefApmcRef.current = key
      setSelectedMarket(exactMkt)
    }
  }, [availableMarkets, preferredApmc, selectedDistrict])

  const cropTokens = userCrops
    .map((c) => c.toLowerCase().split("(")[0].split("/")[0].trim())
    .filter((tok) => tok.length >= 3)

  const matchesPrimaryCrop = (item: any) =>
    cropTokens.some(
      (tok) =>
        (item?.crop || "").toLowerCase().includes(tok) ||
        (item?.raw_crop || "").toLowerCase().includes(tok)
    )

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

  const sortedFilteredPrices = [...filteredPrices].sort((a: any, b: any) => {
    const aFav = matchesPrimaryCrop(a)
    const bFav = matchesPrimaryCrop(b)
    if (aFav !== bFav) return aFav ? -1 : 1
    return 0
  })

  // Deduplicate Bar Chart so each bar shows a distinct crop (up to 8 unique crops)
  const uniqueCropLots: any[] = []
  const seenBarCrops = new Set<string>()
  for (const item of sortedFilteredPrices) {
    const k = String(item.raw_crop || item.crop || "").toLowerCase().trim()
    if (!k || seenBarCrops.has(k)) continue
    seenBarCrops.add(k)
    uniqueCropLots.push(item)
    if (uniqueCropLots.length >= 8) break
  }

  const mandiBarData = uniqueCropLots.map((c: any) => ({
    name: c.crop.length > 12 ? c.crop.slice(0, 11) + "…" : c.crop,
    Min: c.min_price ?? c.modal_price,
    Modal: c.modal_price,
    Max: c.max_price ?? c.modal_price,
  }))

  const historySeries = Array.isArray(liveMandi?.history_series) ? liveMandi.history_series : []
  const historyCrops: string[] = Array.from(new Set(historySeries.map((h: any) => h.commodity).filter(Boolean)))
  const preferredHistoryCrop = cropTokens.length > 0
    ? historyCrops.find((c) => cropTokens.some((tok) => c.toLowerCase().includes(tok)))
    : undefined
  const activeHistoryCrop =
    selectedHistoryCrop && historyCrops.includes(selectedHistoryCrop)
      ? selectedHistoryCrop
      : (preferredHistoryCrop &&
          new Set(historySeries.filter((h: any) => h.commodity === preferredHistoryCrop).map((h: any) => h.date)).size > 1
          ? preferredHistoryCrop
          : historyCrops.find(
              (c) => new Set(historySeries.filter((h: any) => h.commodity === c).map((h: any) => h.date)).size > 1
            ) ||
            historyCrops[0] ||
            "")

  const rawCropHistory = activeHistoryCrop
    ? historySeries.filter((h: any) => h.commodity === activeHistoryCrop)
    : []
  const marketFilteredHistory =
    selectedMarket !== "all"
      ? rawCropHistory.filter(
          (h: any) => (h.market || "").trim().toLowerCase() === selectedMarket.toLowerCase()
        )
      : []
  const baseHistoryRows = marketFilteredHistory.length > 0 ? marketFilteredHistory : rawCropHistory

  // Aggregate daily Min / avg Modal / Max across markets so multiple lots on one day don't zigzag
  const dailyMap = new Map<string, { mins: number[]; modals: number[]; maxs: number[] }>()
  for (const row of baseHistoryRows) {
    const dt = String(row.date || "").trim()
    if (!dt) continue
    const bucket = dailyMap.get(dt) || { mins: [], modals: [], maxs: [] }
    const modal = Number(row.modal_price ?? 0)
    const minP = Number(row.min_price ?? modal)
    const maxP = Number(row.max_price ?? modal)
    if (modal > 0) {
      bucket.mins.push(minP)
      bucket.modals.push(modal)
      bucket.maxs.push(maxP)
      dailyMap.set(dt, bucket)
    }
  }
  const parseDmy = (dmy: string) => {
    const parts = dmy.split("/")
    if (parts.length === 3) return `${parts[2]}${parts[1]}${parts[0]}`
    return dmy
  }
  const filteredHistorySeries = Array.from(dailyMap.entries())
    .sort((a, b) => parseDmy(a[0]).localeCompare(parseDmy(b[0])))
    .map(([date, vals]) => ({
      date,
      min_price: Math.min(...vals.mins),
      modal_price: Math.round(vals.modals.reduce((s, v) => s + v, 0) / vals.modals.length),
      max_price: Math.max(...vals.maxs),
    }))
  const hasMultiDayTrend = filteredHistorySeries.length > 1

  const visibleTableRows = showAllRows ? sortedFilteredPrices : sortedFilteredPrices.slice(0, 15)

  const handleExportCsv = () => {
    if (sortedFilteredPrices.length === 0) return
    const headers = ["Crop", "Variety", "APMC Market", "Arrival Date", "Min (INR/q)", "Modal (INR/q)", "Max (INR/q)", "Trend %"]
    const lines = sortedFilteredPrices.map((r: any) =>
      [
        `"${String(r.crop || "").replace(/"/g, '""')}"`,
        `"${String(r.variety || "Standard").replace(/"/g, '""')}"`,
        `"${String(r.market || "").replace(/"/g, '""')}"`,
        `"${String(r.arrival_date || "")}"`,
        r.min_price ?? r.modal_price,
        r.modal_price,
        r.max_price ?? r.modal_price,
        r.change_pct ?? 0,
      ].join(",")
    )
    const csv = "\uFEFF" + [headers.join(","), ...lines].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `krishimitra_mandi_${selectedDistrict || "maharashtra"}_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const displayDistrict = liveMandi?.district || t(`districts.${selectedDistrict}`, selectedDistrict) || "Nashik"

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
              {language === "mr"
                ? "APMC बाजारभाव व दर चार्ट"
                : language === "hi"
                ? "APMC मंडी भाव और मूल्य रुझान"
                : "APMC Mandi Prices & Trends"}
            </h1>
            <p className="text-muted-foreground mt-1 flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-primary" />
              <span>{displayDistrict}, Maharashtra</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedDistrict || "Nashik"}
              onValueChange={(val) => setSelectedDistrict(val)}
            >
              <SelectTrigger className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(districts.length > 0 ? districts : MAHARASHTRA_DISTRICTS_LIST).map((d: any) => (
                  <SelectItem key={d.key} value={d.name}>
                    <span>{language === "mr" ? d.mr : language === "hi" ? d.hi : d.en}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => selectedDistrict && fetchMandi(selectedDistrict, true)}
              disabled={loading || !selectedDistrict}
              title={t("common.retry")}
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </div>
        </div>

        {/* Filter & Status Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={cropSearch}
                onChange={(e) => setCropSearch(e.target.value)}
                placeholder={
                  language === "mr"
                    ? "पीक किंवा बाजार शोधा..."
                    : language === "hi"
                    ? "फसल या मंडी खोजें..."
                    : "Search crop or APMC market..."
                }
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
                    {language === "mr"
                      ? "सर्व APMC बाजार"
                      : language === "hi"
                      ? "सभी APMC मंडियां"
                      : "All APMC Markets"}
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
                loading && !liveMandi
                  ? "bg-muted text-muted-foreground border-border"
                  : liveMandi?.is_live
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-amber-50 text-amber-800 border-amber-300"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                {loading && !liveMandi ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    {t("common.loading")}
                  </>
                ) : liveMandi?.is_live ? (
                  t("weather.liveMandiBadge")
                ) : filteredPrices.length > 0 ? (
                  t("weather.cachedMandiBadge")
                ) : (
                  t("weather.mandiUnavailableBadge")
                )}
              </span>
            </Badge>
            {liveMandi?.last_updated && liveMandi.last_updated !== "Unavailable" && (
              <Badge variant="secondary" className="text-xs font-mono flex items-center gap-1">
                <Clock className="w-3 h-3 text-muted-foreground" />
                <span>{liveMandi.last_updated}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* Main Content */}
        {loading && !liveMandi ? (
          <Card className="border-border/50">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              {language === "mr"
                ? "APMC बाजारभाव लोड होत आहेत..."
                : language === "hi"
                ? "APMC मंडी भाव लोड हो रहे हैं..."
                : "Loading live APMC market rates..."}
            </CardContent>
          </Card>
        ) : fetchError || filteredPrices.length === 0 ? (
          <ErrorState
            title={t("weather.mandiUnavailableTitle")}
            description={liveMandi?.message || t("weather.mandiUnavailableDesc")}
            retryLabel={t("common.retry")}
            onRetry={() => selectedDistrict && fetchMandi(selectedDistrict, true)}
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
              {sortedFilteredPrices.slice(0, 4).map((item: any, index: number) => {
                const changeVal = item.change_pct ?? 0
                const isFav = matchesPrimaryCrop(item)
                return (
                  <Card
                    key={`${item.raw_crop || item.crop}-${item.market || "apmc"}-${index}`}
                    className={cn(
                      "border-border/50",
                      isFav && "border-primary/50 bg-primary/5"
                    )}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-semibold text-foreground truncate">{item.crop}</span>
                          {isFav && (
                            <Badge variant="pill" className="text-[9px] px-1.5 py-0 flex-shrink-0">
                              {t("dashboard.myCropBadge")}
                            </Badge>
                          )}
                        </div>
                        <Badge
                          variant="secondary"
                          className={cn(
                            "text-xs",
                            changeVal > 0
                              ? "bg-green-100 text-green-700"
                              : changeVal < 0
                              ? "bg-red-100 text-red-700"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {changeVal > 0 ? (
                            <ArrowUp className="w-3 h-3 mr-0.5" />
                          ) : changeVal < 0 ? (
                            <ArrowDown className="w-3 h-3 mr-0.5" />
                          ) : null}
                          <span>
                            {changeVal > 0 ? "+" : ""}
                            {changeVal}%
                          </span>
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
                    {language === "mr"
                      ? "किमान, सर्वसाधारण आणि कमाल दर तुलना (₹/क्विंटल)"
                      : language === "hi"
                      ? "न्यूनतम, मॉडल और अधिकतम मंडी भाव तुलना (₹/क्विंटल)"
                      : "APMC Min / Modal / Max Price Spread (₹/Quintal)"}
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

            {/* Historical Trend Chart */}
            {hasMultiDayTrend && (
              <Card className="border-border/50">
                <CardHeader className="pb-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <CardTitle className="text-base">
                      {language === "mr"
                        ? "ऐतिहासिक बाजारभाव कल"
                        : language === "hi"
                        ? "ऐतिहासिक मंडी मूल्य रुझान"
                        : "Historical APMC Price Trend"}{" "}
                      — {activeHistoryCrop}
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
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-xs w-fit">
                      {liveMandi?.data_source || "Agmarknet"}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5"
                      onClick={handleExportCsv}
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t("weather.exportCsv")}
                    </Button>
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
                        <TableHead>{language === "mr" ? "तारीख" : language === "hi" ? "दिनांक" : "Arrival Date"}</TableHead>
                        <TableHead className="text-right">Min ₹</TableHead>
                        <TableHead className="text-right">Max ₹</TableHead>
                        <TableHead className="text-right">{t("weather.colPrice")}</TableHead>
                        <TableHead className="text-right">{t("weather.colTrend")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleTableRows.map((item: any, index: number) => {
                        const changeVal = item.change_pct ?? 0
                        const isFav = matchesPrimaryCrop(item)
                        return (
                          <TableRow
                            key={`${item.raw_crop || item.crop}-${item.market || "apmc"}-${index}`}
                            className={isFav ? "bg-primary/5" : undefined}
                          >
                            <TableCell className="font-medium whitespace-normal max-w-[170px]">
                              <span className="inline-flex flex-wrap items-center gap-1.5">
                                <span>{item.crop}</span>
                                {isFav && (
                                  <Badge variant="pill" className="text-[9px] px-1.5 py-0">
                                    {t("dashboard.myCropBadge")}
                                  </Badge>
                                )}
                              </span>
                            </TableCell>
                            <TableCell className="text-muted-foreground whitespace-normal max-w-[110px]">{item.variety || "Standard"}</TableCell>
                            <TableCell className="whitespace-normal max-w-[210px]">
                              <div className="flex items-start gap-1">
                                <MapPin className="w-3 h-3 text-muted-foreground mt-0.5 flex-shrink-0" />
                                <span className="leading-snug">{item.market || `${selectedDistrict} APMC`}</span>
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
                                  changeVal > 0
                                    ? "bg-green-100 text-green-700"
                                    : changeVal < 0
                                    ? "bg-red-100 text-red-700"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {changeVal > 0 ? (
                                  <TrendingUp className="w-3 h-3 mr-1" />
                                ) : changeVal < 0 ? (
                                  <TrendingDown className="w-3 h-3 mr-1" />
                                ) : null}
                                <span>
                                  {changeVal > 0 ? "+" : ""}
                                  {changeVal}%
                                </span>
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
                {sortedFilteredPrices.length > 15 && (
                  <div className="flex items-center justify-between gap-3 pt-4 mt-2 border-t border-border/50 text-xs text-muted-foreground">
                    <span>
                      {visibleTableRows.length} / {sortedFilteredPrices.length}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAllRows((prev) => !prev)}
                      className="h-8 text-xs rounded-xl"
                    >
                      {showAllRows
                        ? t("weather.showLessRows")
                        : `${t("weather.showAllRows")} (${sortedFilteredPrices.length})`}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
