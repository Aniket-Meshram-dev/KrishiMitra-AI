"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { OfficerLayout } from "@/components/officer/officer-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Sprout,
  Users,
  Camera,
  FileSpreadsheet,
  RefreshCw,
  Download,
  ShieldAlert,
  FlaskConical,
  Search,
  X,
  Phone,
  MapPin,
  Bell,
  Sparkles,
  AlertCircle,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

const escapeCsv = (v: unknown) => {
  const s = String(v ?? "")
  return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
}

export default function OfficerSurveillancePage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")
  const [searchTerm, setSearchTerm] = useState("")

  const loadSurveillance = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const res = await apiClient.getOfficerSurveillance(language)
      setData(res)
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "जिल्हा पाहणी माहिती लोड करता आली नाही."
            : language === "hi"
              ? "जिला निगरानी डेटा लोड नहीं हो सका।"
              : "Could not load district surveillance data.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadSurveillance()
  }, [loadSurveillance])

  const summary = data?.summary || {
    farmers_count: 0,
    total_acres: 0,
    total_scans: 0,
    healthy_scans: 0,
    infected_scans: 0,
    uncertain_scans: 0,
    total_soil: 0,
    avg_soil_score: 0,
    avg_n: null,
    avg_p: null,
    avg_k: null,
    avg_ph: null,
  }

  const farmers: any[] = data?.farmers || []
  const topDiseases: any[] = data?.top_diseases || []
  const topCrops: any[] = data?.top_crops || []
  const recentScans: any[] = data?.recent_scans || []

  const filteredFarmers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return farmers
    return farmers.filter((f) =>
      [f.name, f.phone, f.taluka, f.village, ...(f.crops_labels || f.crops || [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
  }, [farmers, searchTerm])

  const exportDistrictCSV = () => {
    if (!data) return
    const lines: string[] = []
    lines.push("SECTION,Name/Crop,Details 1,Details 2,Details 3")
    for (const row of topDiseases) {
      lines.push(
        [
          "DISEASE",
          escapeCsv(row.crop_label || row.crop),
          escapeCsv(row.disease_label || row.disease),
          row.count,
          `${row.avg_confidence}%`,
        ].join(",")
      )
    }
    lines.push("")
    lines.push("FARMER,Name,Phone,Taluka,Village,Crops,Acres,Scans,Soil")
    for (const f of filteredFarmers) {
      lines.push(
        [
          "FARMER",
          escapeCsv(f.name),
          escapeCsv(f.phone),
          escapeCsv(f.taluka),
          escapeCsv(f.village),
          escapeCsv((f.crops_labels || f.crops || []).join(" | ")),
          f.land_area_acres ?? "",
          f.scans_count,
          f.soil_count,
        ].join(",")
      )
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `district-surveillance-${(data.district || "district").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <OfficerLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Soft Emerald Header Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-background shadow-sm"
        >
          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-primary/40 bg-background/80 text-primary font-medium">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === "mr" ? "जिल्हा क्षेत्रीय पाहणी" : language === "hi" ? "जिला क्षेत्रीय निगरानी" : "District Surveillance"}
                </Badge>
                {data?.district_label && (
                  <Badge variant="secondary" className="text-xs">
                    {data.district_label}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr"
                  ? "जिल्हा पीक, माती व रोग पाहणी"
                  : language === "hi"
                    ? "जिला फसल, मिट्टी व रोग निगरानी"
                    : "District Crop & Disease Surveillance"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {data?.agro_zone
                  ? `${data.district_label} · ${data.agro_zone}`
                  : language === "mr"
                    ? "तुमच्या जिल्ह्यातील नोंदणीकृत शेतकरी, प्रमुख पिके, मातीचे नमुने आणि रोग तपासण्या पहा."
                    : language === "hi"
                      ? "अपने जिले के पंजीकृत किसान, प्रमुख फसलें, मिट्टी जांच और रोग स्कैन देखें।"
                      : "Inspect district farmer profiles, dominant crops, soil NPK averages, and recent leaf scans."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadSurveillance}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportDistrictCSV}
                disabled={!data}
                className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/officer/advisories">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <Bell className="w-4 h-4" />
                  {language === "mr" ? "रोग सतर्कता पाठवा" : language === "hi" ? "रोग चेतावनी भेजें" : "Issue District Alert"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </span>
            <Button size="sm" variant="outline" onClick={loadSurveillance}>
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* 4 District KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "जिल्ह्यातील शेतकरी" : language === "hi" ? "जिले के किसान" : "District Farmers"}
                </span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : summary.farmers_count}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.total_acres}{" "}
                {language === "mr" ? "एकर नोंदणीकृत" : language === "hi" ? "एकड़ पंजीकृत" : "acres registered"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "पान तपासण्या" : language === "hi" ? "पत्ती जांच" : "Leaf Scans"}
                </span>
                <Camera className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : summary.total_scans}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.infected_scans}{" "}
                {language === "mr" ? "रोगग्रस्त" : language === "hi" ? "संक्रमित" : "infected"} ·{" "}
                {summary.uncertain_scans}{" "}
                {language === "mr" ? "अनिश्चित" : language === "hi" ? "अनिश्चित" : "uncertain"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "माती आरोग्य गुण" : language === "hi" ? "मृदा स्वास्थ्य स्कोर" : "Avg Soil Score"}
                </span>
                <FileSpreadsheet className="w-4 h-4 text-teal-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : `${summary.avg_soil_score} / 100`}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.total_soil}{" "}
                {language === "mr" ? "माती पत्रिका" : language === "hi" ? "मृदा कार्ड" : "soil cards"}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "प्रमुख पिके" : language === "hi" ? "प्रमुख फसलें" : "Active Crops"}
                </span>
                <Sprout className="w-4 h-4 text-primary" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : topCrops.length}</p>
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {data?.dominant_soil || (language === "mr" ? "जिल्हा मृदा" : language === "hi" ? "जिला मिट्टी" : "District Soil")}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* District Soil NPK & pH Averages */}
        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-600" />
              {language === "mr"
                ? "जिल्हा सरासरी माती पोषक तत्वे (NPK & pH)"
                : language === "hi"
                  ? "जिला औसत मिट्टी पोषक तत्व (NPK & pH)"
                  : "District Soil Nutrient Averages (NPK & pH)"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-0">
            <div className="p-3 rounded-xl border border-border/60 bg-background/60">
              <p className="text-xs text-muted-foreground">{language === "mr" ? "नत्र (N)" : language === "hi" ? "नाइट्रोजन (N)" : "Avg Nitrogen (N)"}</p>
              <p className="text-lg font-bold mt-1">{summary.avg_n != null ? `${summary.avg_n} kg/ha` : "—"}</p>
            </div>
            <div className="p-3 rounded-xl border border-border/60 bg-background/60">
              <p className="text-xs text-muted-foreground">{language === "mr" ? "स्फुरद (P)" : language === "hi" ? "फॉस्फोरस (P)" : "Avg Phosphorus (P)"}</p>
              <p className="text-lg font-bold mt-1">{summary.avg_p != null ? `${summary.avg_p} kg/ha` : "—"}</p>
            </div>
            <div className="p-3 rounded-xl border border-border/60 bg-background/60">
              <p className="text-xs text-muted-foreground">{language === "mr" ? "पालाश (K)" : language === "hi" ? "पोटाश (K)" : "Avg Potassium (K)"}</p>
              <p className="text-lg font-bold mt-1">{summary.avg_k != null ? `${summary.avg_k} kg/ha` : "—"}</p>
            </div>
            <div className="p-3 rounded-xl border border-border/60 bg-background/60">
              <p className="text-xs text-muted-foreground">{language === "mr" ? "सामू (pH)" : language === "hi" ? "मिट्टी pH" : "Avg Soil pH"}</p>
              <p className="text-lg font-bold mt-1">{summary.avg_ph != null ? summary.avg_ph : "—"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Top Diseases + Crop Adoption */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                {language === "mr" ? "जिल्ह्यात आढळलेले प्रमुख रोग" : language === "hi" ? "जिले में पाए गए मुख्य रोग" : "Top Detected Crop Diseases"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {loading ? (
                <Skeleton className="h-24 w-full rounded-xl" />
              ) : topDiseases.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {language === "mr" ? "जिल्ह्यात अद्याप रोग नोंदवलेले नाहीत." : language === "hi" ? "जिले में अभी कोई रोग दर्ज नहीं।" : "No disease records in this district yet."}
                </p>
              ) : (
                topDiseases.map((row, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-border/60 bg-background/60 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{row.crop_label || row.crop}</p>
                      <p className="text-rose-600 font-medium truncate">{row.disease_label || row.disease}</p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {row.count} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "scans"} · {row.avg_confidence}%
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Sprout className="w-4 h-4 text-primary" />
                {language === "mr" ? "जिल्ह्यातील प्रमुख पिके" : language === "hi" ? "जिले की प्रमुख फसलें" : "Crops Grown in District"}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {loading ? (
                <Skeleton className="h-20 w-full rounded-xl" />
              ) : topCrops.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {language === "mr" ? "अद्याप पिकांची माहिती नाही." : language === "hi" ? "अभी कोई फसल डेटा नहीं।" : "No farmer crop profiles yet."}
                </p>
              ) : (
                topCrops.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border/60 bg-background/60 text-xs font-medium">
                    <Sprout className="w-3.5 h-3.5 text-primary" />
                    <span>{c.crop_label || c.crop}</span>
                    <Badge variant="secondary" className="text-[11px]">{c.count}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Read-Only District Farmers Directory */}
        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                {language === "mr" ? "जिल्ह्यातील शेतकरी यादी (वाचनीय)" : language === "hi" ? "जिले के किसान सूची (रीड-ओनली)" : "District Farmer Directory"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "शेतकऱ्यांचे गाव, तालुका, क्षेत्रफळ, पिके आणि तपासणी संख्या पहा."
                  : language === "hi"
                    ? "किसानों का गाँव, तहसील, क्षेत्रफल, फसलें और जांच संख्या देखें।"
                    : "Field reference directory of registered farmers in your assigned district."}
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={language === "mr" ? "नाव, गाव, तालुका किंवा पीक..." : language === "hi" ? "नाम, गाँव, तहसील या फसल..." : "Search farmer, village, crop..."}
                className="pl-9 pr-8"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-5 space-y-2.5">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : filteredFarmers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title={language === "mr" ? "शेतकरी आढळले नाहीत" : language === "hi" ? "कोई किसान नहीं मिला" : "No district farmers found"}
                  description={
                    language === "mr"
                      ? "या जिल्ह्यात नोंदणीकृत शेतकरी अद्याप नाहीत किंवा शोध शब्द बदलून पहा."
                      : language === "hi"
                        ? "इस जिले में कोई पंजीकृत किसान नहीं मिला या खोज बदलें।"
                        : "Try clearing search or wait for farmers in your district to register."
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {filteredFarmers.map((f) => (
                  <div key={f.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-sm text-foreground">{f.name}</p>
                        {f.land_area_acres != null && (
                          <Badge variant="outline" className="text-[11px]">
                            {f.land_area_acres} {language === "mr" ? "एकर" : language === "hi" ? "एकड़" : "Acres"}
                          </Badge>
                        )}
                        {f.soil_type_label && (
                          <Badge variant="secondary" className="text-[11px]">{f.soil_type_label}</Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <a href={`tel:${f.phone}`} className="inline-flex items-center gap-1 hover:text-primary">
                          <Phone className="w-3 h-3" />
                          {f.phone}
                        </a>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {[f.village, f.taluka].filter(Boolean).join(", ") || data?.district_label}
                        </span>
                      </div>
                      {(f.crops_labels || []).length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {(f.crops_labels as string[]).map((c, idx) => (
                            <Badge key={idx} variant="secondary" className="text-[11px] bg-primary/10 text-primary border-0">
                              {c}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs text-muted-foreground">
                      <Badge variant="outline">
                        {f.scans_count} {language === "mr" ? "स्कॅन" : language === "hi" ? "स्कैन" : "Scans"}
                      </Badge>
                      <Badge variant="outline">
                        {f.soil_count} {language === "mr" ? "माती" : language === "hi" ? "मिट्टी" : "Soil"}
                      </Badge>
                      <Badge variant="outline">
                        {f.tickets_count} {language === "mr" ? "प्रश्न" : language === "hi" ? "सवाल" : "Queries"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Scans Log */}
        {recentScans.length > 0 && (
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Camera className="w-4 h-4 text-primary" />
                {language === "mr" ? "अलीकडील पान तपासण्या" : language === "hi" ? "हाल की पत्ती जांच" : "Recent District Leaf Scans"}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50 p-0">
              {recentScans.slice(0, 10).map((sc) => (
                <div key={sc.id} className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {sc.crop_label || sc.crop} — <span className="text-rose-600">{sc.disease_label || sc.disease}</span>
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      {sc.farmer_name} {sc.taluka ? `· ${sc.taluka}` : ""} · {formatDate(sc.scanned_at, language)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {sc.is_uncertain && (
                      <Badge variant="outline" className="border-amber-500/40 text-amber-700 bg-amber-500/10">
                        {language === "mr" ? "अनिश्चित" : language === "hi" ? "अनिश्चित" : "Uncertain"}
                      </Badge>
                    )}
                    <Badge variant="secondary">{sc.confidence}%</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </OfficerLayout>
  )
}
