"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  BarChart3,
  RefreshCw,
  Download,
  Camera,
  FileSpreadsheet,
  MessageSquare,
  ShieldAlert,
  Sprout,
  MapPin,
  UserCheck,
  Sparkles,
  AlertCircle,
  Bell,
  FlaskConical,
  ArrowRight,
  Info,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"

interface ReportSummary {
  total_scans: number
  healthy_scans: number
  infected_scans: number
  uncertain_scans: number
  unlinked_scans?: number
  health_rate_pct: number
  total_soil: number
  avg_soil_score: number
  total_crop_advisories?: number
  total_tickets: number
  resolved_tickets: number
  resolution_rate_pct: number
  farmers_count: number
  officers_count: number
}

interface SoilAverages {
  avg_n: number | null
  avg_p: number | null
  avg_k: number | null
  avg_ph: number | null
}

interface DistrictRow {
  district: string
  district_label?: string
  farmers: number
  scans: number
  infected: number
  tickets: number
}

interface TopDiseaseRow {
  crop: string
  crop_label?: string
  disease: string
  disease_label?: string
  count: number
  avg_confidence: number
}

interface TopCropRow {
  crop: string
  crop_label?: string
  count: number
}

interface OfficerPerfRow {
  id: number
  name: string
  district: string
  district_label?: string
  department_id: string
  is_active: boolean
  assigned: number
  resolved: number
  resolution_rate_pct?: number
}

interface AdminReportData {
  summary: ReportSummary
  soil_averages?: SoilAverages
  district_breakdown: DistrictRow[]
  top_diseases: TopDiseaseRow[]
  top_crops: TopCropRow[]
  officer_performance: OfficerPerfRow[]
}

const csvEscape = (val: unknown): string => {
  const s = String(val ?? "")
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export default function AdminReportsPage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const [data, setData] = useState<AdminReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const res = await apiClient.getAdminReports(language)
      const payload = res?.data ?? res
      if (payload && payload.summary) {
        setData(payload)
      } else {
        setErrorMsg(
          res?.error ||
            (language === "mr"
              ? "अहवाल माहिती लोड करण्यात अडचण आली."
              : language === "hi"
                ? "रिपोर्ट डेटा लोड करने में समस्या आई।"
                : "Could not load platform report data.")
        )
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "सर्व्हरशी संपर्क तुटला. कृपया पुन्हा प्रयत्न करा."
            : language === "hi"
              ? "सर्वर से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।"
              : "Could not reach the server. Please try again.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const exportFullCSV = () => {
    if (!data) return
    const lines: string[] = []
    lines.push("SECTION,Metric / Item,Details 1,Details 2,Details 3,Details 4")

    const s = data.summary
    lines.push(`SUMMARY,Total Farmers,${s.farmers_count},Officers,${s.officers_count},`)
    lines.push(`SUMMARY,Crop Scans,${s.total_scans},Healthy,${s.healthy_scans},Infected,${s.infected_scans}`)
    lines.push(`SUMMARY,Health Rate %,${s.health_rate_pct},Unlinked Scans,${s.unlinked_scans ?? 0},`)
    lines.push(`SUMMARY,Soil Health Cards,${s.total_soil},Avg Soil Score,${s.avg_soil_score},Advisories,${s.total_crop_advisories ?? 0}`)
    lines.push(`SUMMARY,Farmer Questions,${s.total_tickets},Answered,${s.resolved_tickets},Answer Rate %,${s.resolution_rate_pct}`)

    if (data.soil_averages) {
      lines.push(
        `SOIL_AVERAGES,Avg N,${data.soil_averages.avg_n ?? ""},Avg P,${data.soil_averages.avg_p ?? ""},Avg K,${data.soil_averages.avg_k ?? ""}`
      )
      lines.push(`SOIL_AVERAGES,Avg pH,${data.soil_averages.avg_ph ?? ""},,,,`)
    }

    lines.push("")
    lines.push("DISTRICT_BREAKDOWN,District,Farmers,Total Scans,Infected Scans,Questions")
    for (const d of data.district_breakdown || []) {
      lines.push(
        [
          "DISTRICT",
          csvEscape(d.district_label || d.district),
          d.farmers,
          d.scans,
          d.infected,
          d.tickets,
        ].join(",")
      )
    }

    lines.push("")
    lines.push("TOP_DISEASES,Crop,Disease,Detections,Avg Confidence %")
    for (const row of data.top_diseases || []) {
      lines.push(
        [
          "DISEASE",
          csvEscape(row.crop_label || row.crop),
          csvEscape(row.disease_label || row.disease),
          row.count,
          row.avg_confidence,
        ].join(",")
      )
    }

    lines.push("")
    lines.push("OFFICER_PERFORMANCE,Name,Department ID,District,Assigned,Answered")
    for (const off of data.officer_performance || []) {
      lines.push(
        [
          "OFFICER",
          csvEscape(off.name),
          csvEscape(off.department_id),
          csvEscape(off.district_label || off.district),
          off.assigned,
          off.resolved,
        ].join(",")
      )
    }

    const csvContent = "\uFEFF" + lines.join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `krishimitra-report-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const summary = data?.summary || {
    total_scans: 0,
    healthy_scans: 0,
    infected_scans: 0,
    uncertain_scans: 0,
    unlinked_scans: 0,
    health_rate_pct: 0,
    total_soil: 0,
    avg_soil_score: 0,
    total_crop_advisories: 0,
    total_tickets: 0,
    resolved_tickets: 0,
    resolution_rate_pct: 0,
    farmers_count: 0,
    officers_count: 0,
  }

  const soilAvg: SoilAverages = data?.soil_averages || {
    avg_n: null,
    avg_p: null,
    avg_k: null,
    avg_ph: null,
  }

  const chartData = (data?.district_breakdown || []).map((row) => ({
    ...row,
    name: row.district_label || row.district,
  }))

  const scansLegendLabel =
    language === "mr" ? "एकूण तपासण्या" : language === "hi" ? "कुल जांच" : "Total Scans"
  const infectedLegendLabel =
    language === "mr" ? "आढळलेले रोग" : language === "hi" ? "संक्रमित मामले" : "Infected Scans"
  const farmersLegendLabel =
    language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : "Farmers"

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Soft Emerald Header Card matching Farmer Portal */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-background shadow-sm"
        >
          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-primary/40 bg-background/80 text-primary font-medium">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === "mr"
                    ? "जिल्हा व पीक अहवाल"
                    : language === "hi"
                      ? "जिला व फसल रिपोर्ट"
                      : "Platform Summary"}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {language === "mr"
                    ? "थेट डेटाबेस माहिती"
                    : language === "hi"
                      ? "लाइव डेटाबेस रिपोर्ट"
                      : "Live Database Insights"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr"
                  ? "पीक, माती व रोग अहवाल"
                  : language === "hi"
                    ? "फसल, मिट्टी और रोग रिपोर्ट"
                    : "Crop & Disease Reports"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "जिल्हानिहाय पिकांची स्थिती, प्रमुख रोग, मातीचे सरासरी गुणधर्म आणि अधिकारी कामगिरी एका नजरेत."
                  : language === "hi"
                    ? "जिलेवार फसल स्थिति, मुख्य रोग, औसत मिट्टी पोषक तत्व और अधिकारी प्रदर्शन की लाइव जानकारी।"
                    : "District crop health summary, top detected diseases, average soil nutrients, and officer response metrics."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchReports}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportFullCSV}
                disabled={!data}
                className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/admin/advisories">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <Bell className="w-4 h-4" />
                  {language === "mr" ? "सूचना पाठवा" : language === "hi" ? "सूचना भेजें" : "Send Alert"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 bg-destructive/10 border border-destructive/30 text-destructive rounded-2xl text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button size="sm" variant="outline" onClick={fetchReports} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "निरोगी पिकांचे प्रमाण" : language === "hi" ? "स्वस्थ फसल दर" : "Crop Health Rate"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-20 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">{summary.health_rate_pct}%</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${summary.healthy_scans} / ${summary.total_scans} पाने निरोगी`
                    : language === "hi"
                      ? `${summary.healthy_scans} / ${summary.total_scans} पत्तियाँ स्वस्थ`
                      : `${summary.healthy_scans} of ${summary.total_scans} scans healthy`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "आढळलेले रोग" : language === "hi" ? "संक्रमित जांच" : "Disease Alerts Found"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-rose-600">{summary.infected_scans}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${summary.uncertain_scans} अस्पष्ट तपासण्या`
                    : language === "hi"
                      ? `${summary.uncertain_scans} अनिश्चित जांच`
                      : `${summary.uncertain_scans} uncertain leaf checks`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सरासरी माती गुण" : language === "hi" ? "औसत मिट्टी स्कोर" : "Avg Soil Health"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-20 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold">{summary.avg_soil_score} / 100</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${summary.total_soil} माती पत्रिका नोंदवल्या`
                    : language === "hi"
                      ? `${summary.total_soil} मिट्टी कार्ड जांच से`
                      : `From ${summary.total_soil} soil health cards`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "प्रश्न उत्तर दर" : language === "hi" ? "सवाल समाधान दर" : "Questions Answered"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-20 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-primary">{summary.resolution_rate_pct}%</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${summary.resolved_tickets} / ${summary.total_tickets} उत्तरे दिली`
                    : language === "hi"
                      ? `${summary.resolved_tickets} / ${summary.total_tickets} का जवाब मिला`
                      : `${summary.resolved_tickets} of ${summary.total_tickets} answered`}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Real Soil Nutrient Averages Strip */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-600" />
              {language === "mr"
                ? "सरासरी माती पोषक तत्वे व पीक सल्ला"
                : language === "hi"
                  ? "औसत मिट्टी पोषक तत्व व फसल सलाह"
                  : "Average Soil Nutrients & Crop Advisories"}
            </CardTitle>
            <CardDescription>
              {language === "mr"
                ? `सर्व ${summary.total_soil} माती आरोग्य पत्रिका आणि ${summary.total_crop_advisories ?? 0} पीक सल्ल्यांवरून मोजलेले अचूक प्रमाण.`
                : language === "hi"
                  ? `सभी ${summary.total_soil} मिट्टी स्वास्थ्य कार्ड और ${summary.total_crop_advisories ?? 0} फसल सलाह से गणना किया गया वास्तविक औसत।`
                  : `Calculated directly from ${summary.total_soil} uploaded Soil Health Cards and ${summary.total_crop_advisories ?? 0} crop advisory recommendations.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "सरासरी नत्र (N)" : language === "hi" ? "औसत नाइट्रोजन (N)" : "Avg Nitrogen (N)"}
                </p>
                <p className="text-lg font-bold mt-1">
                  {loading ? "—" : soilAvg.avg_n != null ? `${soilAvg.avg_n} kg/ha` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "सरासरी स्फुरद (P)" : language === "hi" ? "औसत फॉस्फोरस (P)" : "Avg Phosphorus (P)"}
                </p>
                <p className="text-lg font-bold mt-1">
                  {loading ? "—" : soilAvg.avg_p != null ? `${soilAvg.avg_p} kg/ha` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "सरासरी पालाश (K)" : language === "hi" ? "औसत पोटाश (K)" : "Avg Potassium (K)"}
                </p>
                <p className="text-lg font-bold mt-1">
                  {loading ? "—" : soilAvg.avg_k != null ? `${soilAvg.avg_k} kg/ha` : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-border/60 bg-background/60">
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "सरासरी सामू (pH)" : language === "hi" ? "औसत मिट्टी pH" : "Avg Soil pH"}
                </p>
                <p className="text-lg font-bold mt-1">
                  {loading ? "—" : soilAvg.avg_ph != null ? soilAvg.avg_ph : "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 col-span-2 sm:col-span-1">
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "पीक व खत सल्ले" : language === "hi" ? "फसल व खाद सलाह" : "Crop Advisories"}
                </p>
                <p className="text-lg font-bold text-primary mt-1">
                  {loading ? "—" : summary.total_crop_advisories ?? 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* District Breakdown Chart */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                {language === "mr"
                  ? "जिल्हानिहाय तपासणी व रोग तुलना"
                  : language === "hi"
                    ? "जिलेवार फसल जांच व रोग तुलना"
                    : "District Crop Checks & Disease Comparison"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "प्रत्येक जिल्ह्यातील नोंदणीकृत शेतकरी, पान तपासण्या आणि आढळलेले रोग."
                  : language === "hi"
                    ? "प्रत्येक जिले के पंजीकृत किसान, पत्तियों की जांच और संक्रमित मामले।"
                    : "Active farmers, leaf scans, and detected disease cases across Maharashtra districts."}
              </CardDescription>
            </div>
            {(summary.unlinked_scans ?? 0) > 0 && (
              <Badge variant="outline" className="text-xs gap-1.5 self-start sm:self-auto bg-background/80">
                <Info className="w-3.5 h-3.5 text-muted-foreground" />
                {language === "mr"
                  ? `${summary.unlinked_scans} अतिथी/विना-जिल्हा तपासण्या`
                  : language === "hi"
                    ? `${summary.unlinked_scans} बिना-जिले की जांच`
                    : `${summary.unlinked_scans} guest/unlinked scans`}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="h-[320px] min-w-0">
            {loading ? (
              <Skeleton className="w-full h-full rounded-xl" />
            ) : chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -8, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e5e7eb",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Bar dataKey="scans" name={scansLegendLabel} fill="#16a34a" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="infected" name={infectedLegendLabel} fill="#e11d48" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="farmers" name={farmersLegendLabel} fill="#2563eb" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={MapPin}
                title={
                  language === "mr"
                    ? "जिल्हानिहाय माहिती उपलब्ध नाही"
                    : language === "hi"
                      ? "जिलेवार डेटा उपलब्ध नहीं"
                      : "No district scan activity yet"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांनी पान तपासण्या व खाते पूर्ण केल्यानंतर येथे जिल्ह्यांची तुलना दिसेल."
                    : language === "hi"
                      ? "किसानों के प्रोफ़ाइल और फसल जांच के बाद यहां जिलेवार तुलना दिखेगी।"
                      : "District activity bars will appear here as farmers complete scans and profiles."
                }
              />
            )}
          </CardContent>
        </Card>

        {/* Top Detected Diseases (Desktop Table + Mobile Cards) */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                {language === "mr"
                  ? "प्रमुख आढळलेले पीक रोग"
                  : language === "hi"
                    ? "प्रमुख पहचाने गए फसल रोग"
                    : "Most Detected Crop Diseases"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "फोटो तपासणीत सर्वाधिक आढळलेले रोग आणि सरासरी अचूकता."
                  : language === "hi"
                    ? "पत्ती स्कैन में सबसे अधिक पाए गए रोग और औसत सटीकता।"
                    : "Recurring diseases identified by AI leaf scans along with average model confidence."}
              </CardDescription>
            </div>
            <Link href="/admin/advisories">
              <Button variant="outline" size="sm" className="gap-1.5 min-h-[36px]">
                {language === "mr" ? "रोग सूचना काढा" : language === "hi" ? "रोग चेतावनी भेजें" : "Issue Disease Alert"}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            ) : (data?.top_diseases?.length || 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ShieldAlert}
                  title={
                    language === "mr"
                      ? "अद्याप रोग नोंद नाही"
                      : language === "hi"
                        ? "अभी कोई रोग रिकॉर्ड नहीं"
                        : "No disease detections recorded yet"
                  }
                  description={
                    language === "mr"
                      ? "शेतकऱ्यांनी पिकांच्या पानांचे फोटो तपासल्यावर प्रमुख रोगांची यादी येथे तयार होईल."
                      : language === "hi"
                        ? "किसानों द्वारा फसल पत्तियों की जांच के बाद यहां प्रमुख रोगों की सूची दिखेगी।"
                        : "Top detected diseases will appear here once farmers scan infected crop leaves."
                  }
                />
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/40 border-y border-border/60 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-6 py-3 font-medium">
                          {language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Crop"}
                        </th>
                        <th className="px-6 py-3 font-medium">
                          {language === "mr" ? "रोगाचे नाव" : language === "hi" ? "रोग का नाम" : "Disease"}
                        </th>
                        <th className="px-6 py-3 font-medium">
                          {language === "mr" ? "नोंदवलेली संख्या" : language === "hi" ? "कुल मामले" : "Cases Found"}
                        </th>
                        <th className="px-6 py-3 font-medium">
                          {language === "mr" ? "सरासरी खात्री" : language === "hi" ? "औसत सटीकता" : "Avg Confidence"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {(data?.top_diseases || []).map((row, idx) => (
                        <tr key={`${row.crop}-${row.disease}-${idx}`} className="hover:bg-muted/30 transition-colors">
                          <td className="px-6 py-3.5 font-semibold text-foreground">
                            {row.crop_label || row.crop}
                          </td>
                          <td className="px-6 py-3.5 text-rose-600 font-medium">
                            {row.disease_label || row.disease}
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge variant="outline" className="font-semibold">
                              {row.count}{" "}
                              {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "scans"}
                            </Badge>
                          </td>
                          <td className="px-6 py-3.5 font-medium text-emerald-600">{row.avg_confidence}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-border/50">
                  {(data?.top_diseases || []).map((row, idx) => (
                    <div key={`m-${row.crop}-${row.disease}-${idx}`} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{row.crop_label || row.crop}</p>
                        <p className="text-xs font-medium text-rose-600 mt-0.5 truncate">
                          {row.disease_label || row.disease}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <Badge variant="outline" className="text-[11px] font-semibold">
                          {row.count} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "scans"}
                        </Badge>
                        <p className="text-[11px] font-medium text-emerald-600">{row.avg_confidence}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Bottom Grid: Crops & Officer Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-primary" />
                  {language === "mr"
                    ? "प्रमुख नोंदवलेली पिके"
                    : language === "hi"
                      ? "सबसे अधिक उगाई व जांची गई फसलें"
                      : "Most Active Crops"}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "शेतकऱ्यांच्या शेतात व तपासणीत सर्वाधिक असलेली पिके."
                    : language === "hi"
                      ? "किसान प्रोफ़ाइल और फसल जांच में सबसे प्रमुख फसलें।"
                      : "Top crops across farmer profiles and leaf health scans."}
                </CardDescription>
              </div>
              <Link href="/admin/farmers">
                <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                  {language === "mr" ? "शेतकरी पहा" : language === "hi" ? "किसान देखें" : "View Farmers"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {loading ? (
                <div className="w-full space-y-2">
                  <Skeleton className="h-9 w-full rounded-xl" />
                  <Skeleton className="h-9 w-4/5 rounded-xl" />
                </div>
              ) : (data?.top_crops || []).length > 0 ? (
                (data?.top_crops || []).map((c, idx) => (
                  <div
                    key={`${c.crop}-${idx}`}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/60 bg-background/70 text-xs font-medium"
                  >
                    <Sprout className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="font-semibold text-foreground">{c.crop_label || c.crop}</span>
                    <Badge variant="secondary" className="text-[11px]">
                      {c.count}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {language === "mr"
                    ? "अद्याप पिकांची माहिती उपलब्ध नाही."
                    : language === "hi"
                      ? "अभी कोई फसल डेटा उपलब्ध नहीं है।"
                      : "No crop records recorded yet."}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-600" />
                  {language === "mr"
                    ? "कृषी अधिकारी कामगिरी"
                    : language === "hi"
                      ? "कृषि अधिकारी प्रदर्शन"
                      : "Agricultural Officer Performance"}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "अधिकाऱ्यांकडे सोपवलेले प्रश्न व सोडवलेली प्रकरणे."
                    : language === "hi"
                      ? "अधिकारियों को सौंपे गए और सुलझाए गए किसान सवाल।"
                      : "Questions assigned and resolved across KVK & field officers."}
                </CardDescription>
              </div>
              <Link href="/admin/officers">
                <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                  {language === "mr" ? "अधिकारी पहा" : language === "hi" ? "अधिकारी देखें" : "Manage Officers"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-14 w-full rounded-xl" />
                  <Skeleton className="h-14 w-full rounded-xl" />
                </div>
              ) : (data?.officer_performance || []).length === 0 ? (
                <EmptyState
                  icon={UserCheck}
                  title={
                    language === "mr"
                      ? "अधिकारी खाती अद्याप नाहीत"
                      : language === "hi"
                        ? "अभी कोई कृषि अधिकारी नहीं"
                        : "No officer accounts provisioned yet"
                  }
                  description={
                    language === "mr"
                      ? "कृषी अधिकारी जोडल्यावर त्यांची जिल्हा व उत्तर देण्याची कामगिरी येथे दिसेल."
                      : language === "hi"
                        ? "कृषि अधिकारी जोड़ने के बाद उनका समाधान प्रदर्शन यहां दिखेगा।"
                        : "Add an Agricultural Officer to track district question assignment and resolution."
                  }
                />
              ) : (
                (data?.officer_performance || []).map((off) => {
                  const rate = off.resolution_rate_pct ?? (off.assigned > 0 ? Math.round((off.resolved / off.assigned) * 100) : 0)
                  return (
                    <div
                      key={off.id}
                      className="p-3.5 rounded-xl border border-border/60 bg-background/60 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-foreground truncate">{off.name}</p>
                            {!off.is_active && (
                              <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-500/30">
                                {language === "mr" ? "निष्क्रिय" : language === "hi" ? "निष्क्रिय" : "Inactive"}
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground mt-0.5">
                            {off.district_label || off.district} • {off.department_id}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-semibold text-primary">
                            {off.resolved} / {off.assigned}{" "}
                            {language === "mr" ? "सोडवले" : language === "hi" ? "सुलझाए" : "answered"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {rate}%{" "}
                            {language === "mr" ? "पूर्तता" : language === "hi" ? "समाधान दर" : "resolution"}
                          </p>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
