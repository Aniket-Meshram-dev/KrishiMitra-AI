"use client"

import { useState, useEffect, useCallback, useMemo, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Search,
  Phone,
  MapPin,
  Sprout,
  ShieldCheck,
  Download,
  Users,
  RefreshCw,
  Eye,
  XCircle,
  CheckCircle2,
  Camera,
  FileSpreadsheet,
  MessageSquare,
  Loader2,
  Send,
  AlertCircle,
  Sparkles,
  LandPlot,
  Droplets,
  Calendar,
  Store,
  Bot,
  X,
  SlidersHorizontal,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

interface LocalizedCrop {
  value: string
  label: string
}

interface FarmerRow {
  id: number
  name: string
  phone: string
  email?: string | null
  district: string
  district_label?: string
  taluka?: string
  village?: string
  farm_name?: string
  land?: string
  land_area_acres?: number | null
  soil_type?: string | null
  soil_type_label?: string
  irrigation_source?: string | null
  irrigation_label?: string
  cropping_season?: string | null
  season_label?: string
  preferred_apmc?: string | null
  preferred_language?: string
  crops: string[]
  crops_localized?: LocalizedCrop[]
  profile_completeness?: number
  is_active: boolean
  scans_count: number
  soil_count: number
  tickets_count: number
  advisories_count?: number
  chats_count?: number
  last_active_at?: string | null
  created_at?: string | null
}

interface FarmersSummary {
  total_farmers: number
  active_farmers: number
  suspended_farmers: number
  total_acres: number
  total_scans: number
  total_soil_cards: number
  total_tickets: number
  total_advisories: number
  total_chats: number
  districts_count: number
}

function getInitials(name?: string) {
  return (name || "KM")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0]?.toUpperCase())
    .slice(0, 2)
    .join("") || "KM"
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "")
  return `"${s.replace(/"/g, '""')}"`
}

function AdminFarmersInner() {
  const { t, language } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const searchParams = useSearchParams()
  const inspectParam = searchParams.get("id")

  const [farmers, setFarmers] = useState<FarmerRow[]>([])
  const [summary, setSummary] = useState<FarmersSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Filters & Sorting
  const [searchTerm, setSearchTerm] = useState("")
  const [districtFilter, setDistrictFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [cropFilter, setCropFilter] = useState("all")
  const [sortBy, setSortBy] = useState("newest")
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 15

  // Activity Modal
  const [inspectOpen, setInspectOpen] = useState(false)
  const [inspectLoading, setInspectLoading] = useState(false)
  const [inspectError, setInspectError] = useState<string | null>(null)
  const [inspectData, setInspectData] = useState<any>(null)
  const [inspectTab, setInspectTab] = useState("overview")

  // Status confirmation dialog
  const [confirmFarmer, setConfirmFarmer] = useState<FarmerRow | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const fetchFarmers = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiClient.getAdminFarmers(language)
      setFarmers(res.farmers || [])
      setSummary(res.summary || null)
    } catch (e: any) {
      console.error("Failed to load real farmers from database:", e)
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "शेतकऱ्यांची यादी लोड करण्यात अडचण आली."
            : language === "hi"
              ? "किसानों की सूची लोड करने में समस्या आई।"
              : "Could not load registered farmers from database.")
      )
      setFarmers([])
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }, [language])

  const openInspectFarmer = useCallback(
    async (farmerId: number) => {
      setInspectOpen(true)
      setInspectLoading(true)
      setInspectError(null)
      setInspectData(null)
      setInspectTab("overview")
      try {
        const res = await apiClient.getAdminFarmerActivity(farmerId, language)
        setInspectData(res)
      } catch (e: any) {
        console.error("Failed to inspect farmer:", e)
        setInspectError(
          e?.message ||
            (language === "mr"
              ? "शेतकऱ्याची सविस्तर माहिती लोड होऊ शकली नाही."
              : language === "hi"
                ? "किसान का पूरा विवरण लोड नहीं हो सका।"
                : "Failed to load farmer activity details.")
        )
      } finally {
        setInspectLoading(false)
      }
    },
    [language]
  )

  useEffect(() => {
    fetchFarmers()
  }, [fetchFarmers])

  useEffect(() => {
    if (inspectParam && /^\d+$/.test(inspectParam)) {
      openInspectFarmer(Number(inspectParam))
    }
  }, [inspectParam, openInspectFarmer])

  const districtOptions = useMemo(() => {
    const map = new Map<string, string>()
    farmers.forEach((f) => {
      const key = (f.district || "Maharashtra").trim()
      if (key && !map.has(key)) {
        map.set(key, f.district_label || key)
      }
    })
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [farmers])

  const cropOptions = useMemo(() => {
    const map = new Map<string, string>()
    farmers.forEach((f) => {
      if (Array.isArray(f.crops_localized) && f.crops_localized.length > 0) {
        f.crops_localized.forEach((c) => {
          if (c.value && !map.has(c.value)) {
            map.set(c.value, c.label || t(`crops.${c.value}`, c.value))
          }
        })
      } else if (Array.isArray(f.crops)) {
        f.crops.forEach((c) => {
          if (c && !map.has(c)) {
            map.set(c, t(`crops.${c}`, c))
          }
        })
      }
    })
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [farmers, t])

  const filteredFarmers = useMemo(() => {
    const term = searchTerm.toLowerCase().trim()
    const list = farmers.filter((f) => {
      const dKey = (f.district || "Maharashtra").trim()
      if (districtFilter !== "all" && dKey !== districtFilter) return false

      const isActive = f.is_active !== false
      if (statusFilter === "active" && !isActive) return false
      if (statusFilter === "suspended" && isActive) return false

      if (cropFilter !== "all") {
        const hasCrop = Array.isArray(f.crops) && f.crops.includes(cropFilter)
        if (!hasCrop) return false
      }

      if (!term) return true
      return (
        (f.name && f.name.toLowerCase().includes(term)) ||
        (f.phone && f.phone.includes(term)) ||
        (f.district && f.district.toLowerCase().includes(term)) ||
        (f.district_label && f.district_label.toLowerCase().includes(term)) ||
        (f.taluka && f.taluka.toLowerCase().includes(term)) ||
        (f.village && f.village.toLowerCase().includes(term)) ||
        (Array.isArray(f.crops) && f.crops.some((c) => c.toLowerCase().includes(term))) ||
        (Array.isArray(f.crops_localized) &&
          f.crops_localized.some((c) => c.label.toLowerCase().includes(term)))
      )
    })

    const sorted = [...list]
    if (sortBy === "most_active") {
      sorted.sort((a, b) => {
        const scoreA =
          (a.scans_count || 0) +
          (a.soil_count || 0) +
          (a.tickets_count || 0) +
          (a.advisories_count || 0) +
          (a.chats_count || 0)
        const scoreB =
          (b.scans_count || 0) +
          (b.soil_count || 0) +
          (b.tickets_count || 0) +
          (b.advisories_count || 0) +
          (b.chats_count || 0)
        return scoreB - scoreA
      })
    } else if (sortBy === "largest_land") {
      sorted.sort((a, b) => (b.land_area_acres || 0) - (a.land_area_acres || 0))
    } else if (sortBy === "name_asc") {
      sorted.sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    } else {
      sorted.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0
        return tB - tA
      })
    }
    return sorted
  }, [farmers, searchTerm, districtFilter, statusFilter, cropFilter, sortBy])

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    districtFilter !== "all" ||
    statusFilter !== "all" ||
    cropFilter !== "all"

  const resetFilters = () => {
    setSearchTerm("")
    setDistrictFilter("all")
    setStatusFilter("all")
    setCropFilter("all")
    setCurrentPage(1)
  }

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, districtFilter, statusFilter, cropFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredFarmers.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedFarmers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredFarmers.slice(start, start + PAGE_SIZE)
  }, [filteredFarmers, safePage])

  const executeToggleFarmerStatus = async () => {
    if (!confirmFarmer) return
    const target = confirmFarmer
    const nextActive = target.is_active === false
    setTogglingId(target.id)
    setErrorMsg(null)
    try {
      await apiClient.updateFarmerStatus(target.id, nextActive)
      setConfirmFarmer(null)
      await fetchFarmers()
      if (inspectData?.farmer?.id === target.id) {
        await openInspectFarmer(target.id)
      }
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "शेतकरी खाते स्थिती बदलता आली नाही."
            : language === "hi"
              ? "किसान खाता स्थिति अपडेट नहीं हो सकी।"
              : "Failed to update farmer account status.")
      )
    } finally {
      setTogglingId(null)
    }
  }

  const exportCSV = () => {
    if (filteredFarmers.length === 0) return
    const headers = [
      "ID",
      "Name",
      "Phone",
      "District",
      "Taluka",
      "Village",
      "Land Area (Acres)",
      "Soil Type",
      "Irrigation",
      "Preferred APMC",
      "Crops",
      "Status",
      "Profile Completeness (%)",
      "Crop Scans",
      "Soil Reports",
      "Expert Questions",
      "Crop Advisories",
      "AI Chat Questions",
      "Joined Date",
    ]
    const rows = filteredFarmers.map((f) => [
      f.id,
      escapeCsvCell(f.name),
      escapeCsvCell(f.phone),
      escapeCsvCell(f.district_label || f.district),
      escapeCsvCell(f.taluka),
      escapeCsvCell(f.village),
      escapeCsvCell(f.land_area_acres ?? ""),
      escapeCsvCell(f.soil_type_label || f.soil_type),
      escapeCsvCell(f.irrigation_label || f.irrigation_source),
      escapeCsvCell(f.preferred_apmc),
      escapeCsvCell(
        Array.isArray(f.crops_localized) && f.crops_localized.length > 0
          ? f.crops_localized.map((c) => c.label).join("; ")
          : Array.isArray(f.crops)
            ? f.crops.join("; ")
            : ""
      ),
      escapeCsvCell(f.is_active !== false ? "Active" : "Suspended"),
      f.profile_completeness ?? 0,
      f.scans_count || 0,
      f.soil_count || 0,
      f.tickets_count || 0,
      f.advisories_count || 0,
      f.chats_count || 0,
      escapeCsvCell(f.created_at ? f.created_at.slice(0, 10) : ""),
    ])
    const csvString = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `krishimitra_farmers_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const totalFarmers = summary?.total_farmers ?? farmers.length
  const activeFarmers = summary?.active_farmers ?? farmers.filter((f) => f.is_active !== false).length
  const suspendedFarmers = summary?.suspended_farmers ?? farmers.filter((f) => f.is_active === false).length
  const totalAcres =
    summary?.total_acres ??
    Math.round(farmers.reduce((acc, f) => acc + (f.land_area_acres || 0), 0) * 10) / 10
  const totalScans = summary?.total_scans ?? farmers.reduce((acc, f) => acc + (f.scans_count || 0), 0)
  const totalSoil = summary?.total_soil_cards ?? farmers.reduce((acc, f) => acc + (f.soil_count || 0), 0)
  const totalQuestions = summary?.total_tickets ?? farmers.reduce((acc, f) => acc + (f.tickets_count || 0), 0)
  const totalChats = summary?.total_chats ?? farmers.reduce((acc, f) => acc + (f.chats_count || 0), 0)

  const kpiCards = [
    {
      label:
        language === "mr" ? "नोंदणीकृत शेतकरी" : language === "hi" ? "पंजीकृत किसान" : "Registered Farmers",
      value: totalFarmers,
      sub:
        language === "mr"
          ? `${activeFarmers} सक्रिय · ${suspendedFarmers} निलंबित`
          : language === "hi"
            ? `${activeFarmers} सक्रिय · ${suspendedFarmers} निलंबित`
            : `${activeFarmers} active · ${suspendedFarmers} suspended`,
      icon: Users,
      color: "bg-blue-500/10 text-blue-600",
    },
    {
      label:
        language === "mr" ? "नोंदवलेले क्षेत्र" : language === "hi" ? "कुल दर्ज कृषि भूमि" : "Verified Farm Land",
      value:
        language === "mr"
          ? `${totalAcres} एकर`
          : language === "hi"
            ? `${totalAcres} एकड़`
            : `${totalAcres} Acres`,
      sub: (() => {
        const distCount = summary?.districts_count ?? districtOptions.length
        return language === "mr"
          ? `${distCount} जिल्ह्यांमधील शेतकरी`
          : language === "hi"
            ? `${distCount} जिलों के किसान`
            : `Across ${distCount} ${distCount === 1 ? "district" : "districts"}`
      })(),
      icon: LandPlot,
      color: "bg-emerald-500/10 text-emerald-600",
    },
    {
      label:
        language === "mr" ? "पीक व माती तपासण्या" : language === "hi" ? "फसल व मिट्टी जांच" : "Crop & Soil Checks",
      value: totalScans + totalSoil,
      sub:
        language === "mr"
          ? `${totalScans} पीक फोटो · ${totalSoil} माती पत्रिका`
          : language === "hi"
            ? `${totalScans} फसल स्कैन · ${totalSoil} मिट्टी कार्ड`
            : `${totalScans} crop scans · ${totalSoil} soil cards`,
      icon: Camera,
      color: "bg-rose-500/10 text-rose-600",
    },
    {
      label:
        language === "mr" ? "शेतकरी प्रश्न व AI मदत" : language === "hi" ? "किसान सवाल व AI मदद" : "Farmer Questions",
      value: totalQuestions + totalChats,
      sub:
        language === "mr"
          ? `${totalQuestions} अधिकारी प्रश्न · ${totalChats} AI गप्पा`
          : language === "hi"
            ? `${totalQuestions} अधिकारी सवाल · ${totalChats} AI चैट`
            : `${totalQuestions} expert queries · ${totalChats} AI chats`,
      icon: MessageSquare,
      color: "bg-amber-500/10 text-amber-600",
    },
  ]

  const langDisplayName = (code?: string) => {
    if (code === "mr") return "मराठी"
    if (code === "hi") return "हिंदी"
    return "English"
  }

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Emerald Command Banner */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-3xl border border-primary/20 shadow-sm bg-emerald-950 text-white"
        >
          <img
            src="/images/admin-command-banner.webp"
            alt="Maharashtra farmers directory"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/95 via-emerald-900/85 to-emerald-800/75" />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-white/15 hover:bg-white/20 text-emerald-100 border border-white/20 backdrop-blur-md">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === "mr"
                    ? "शेतकरी निर्देशिका"
                    : language === "hi"
                      ? "किसान निर्देशिका"
                      : "Farmer Directory"}
                </Badge>
                <Badge variant="outline" className="border-emerald-300/40 text-emerald-100 bg-emerald-950/40">
                  {language === "mr" ? "महाराष्ट्र राज्य" : language === "hi" ? "महाराष्ट्र राज्य" : "Maharashtra State"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {language === "mr" ? "नोंदणीकृत शेतकरी" : language === "hi" ? "पंजीकृत किसान" : "Registered Farmers"}
              </h1>
              <p className="text-emerald-100/85 text-sm sm:text-base">
                {language === "mr"
                  ? "शेतकऱ्यांची शेती माहिती, पिके, तपासणी नोंदी आणि खाते स्थिती येथे पहा."
                  : language === "hi"
                    ? "किसानों की खेती जानकारी, फसलें, जांच रिकॉर्ड और खाता स्थिति यहां देखें।"
                    : "View farmer profiles, planted crops, field checks, and account status."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchFarmers}
                disabled={loading}
                className="min-h-[42px] bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportCSV}
                disabled={filteredFarmers.length === 0}
                className="min-h-[42px] gap-2 bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/admin/advisories">
                <Button size="sm" className="min-h-[42px] bg-white text-emerald-950 hover:bg-emerald-50 font-semibold gap-1.5">
                  <Send className="w-4 h-4" />
                  {language === "mr" ? "सूचना पाठवा" : language === "hi" ? "सूचना भेजें" : "Send Alert"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button size="sm" variant="outline" onClick={fetchFarmers} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* Real DB Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((k, idx) => {
            const Icon = k.icon
            return (
              <Card key={idx} className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-medium text-muted-foreground">{k.label}</span>
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    {loading ? (
                      <Skeleton className="h-7 w-20 rounded-lg" />
                    ) : (
                      <p className="text-xl sm:text-2xl font-bold text-foreground">{k.value}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">{k.sub}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Directory Table + Filters */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <span>
                    {language === "mr" ? "सर्व शेतकरी" : language === "hi" ? "सभी किसान" : "All Farmers"} (
                    {filteredFarmers.length})
                  </span>
                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetFilters}
                      className="h-7 px-2 text-xs text-primary"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      {language === "mr" ? "फिल्टर काढा" : language === "hi" ? "फ़िल्टर साफ़ करें" : "Clear filters"}
                    </Button>
                  )}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "कोणत्याही शेतकऱ्याचे संपूर्ण प्रोफाईल, पिके आणि नोंदी पाहण्यासाठी 'तपशील पहा' निवडा."
                    : language === "hi"
                      ? "किसी भी किसान की पूरी प्रोफ़ाइल, फसलें और रिकॉर्ड देखने के लिए 'विवरण देखें' चुनें।"
                      : "Click 'View Details' on any farmer to inspect their full farm profile, scans, soil cards, and questions."}
                </CardDescription>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    language === "mr"
                      ? "नाव, फोन, जिल्हा किंवा पीक शोधा..."
                      : language === "hi"
                        ? "नाम, फोन, जिला या फसल खोजें..."
                        : "Search name, phone, crop..."
                  }
                  className="pl-9 pr-8 h-10 rounded-xl"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="lg:col-span-2">
                <Select value={districtFilter} onValueChange={setDistrictFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue placeholder="All Districts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व जिल्हे" : language === "hi" ? "सभी जिले" : "All Districts"}
                    </SelectItem>
                    {districtOptions.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-2">
                <Select value={cropFilter} onValueChange={setCropFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue placeholder="All Crops" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"}
                    </SelectItem>
                    {cropOptions.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व स्थिती" : language === "hi" ? "सभी स्थिति" : "All Status"}
                    </SelectItem>
                    <SelectItem value="active">
                      {language === "mr" ? "सक्रिय" : language === "hi" ? "सक्रिय" : "Active"}
                    </SelectItem>
                    <SelectItem value="suspended">
                      {language === "mr" ? "निलंबित" : language === "hi" ? "निलंबित" : "Suspended"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-2">
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-muted-foreground shrink-0" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">
                      {language === "mr" ? "नवीनतम" : language === "hi" ? "नवीनतम" : "Newest"}
                    </SelectItem>
                    <SelectItem value="most_active">
                      {language === "mr" ? "सर्वाधिक सक्रिय" : language === "hi" ? "अधिक सक्रिय" : "Most Active"}
                    </SelectItem>
                    <SelectItem value="largest_land">
                      {language === "mr" ? "मोठी शेती" : language === "hi" ? "बड़ी भूमि" : "Largest Farm"}
                    </SelectItem>
                    <SelectItem value="name_asc">
                      {language === "mr" ? "नाव (A–Z)" : language === "hi" ? "नाम (A–Z)" : "Name (A–Z)"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="space-y-3 p-2">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : filteredFarmers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={
                  hasActiveFilters
                    ? language === "mr"
                      ? "कोणताही शेतकरी आढळला नाही"
                      : language === "hi"
                        ? "कोई मेल खाने वाला किसान नहीं मिला"
                        : "No matching farmers found"
                    : language === "mr"
                      ? "अद्याप नोंदणीकृत शेतकरी नाहीत"
                      : language === "hi"
                        ? "अभी कोई पंजीकृत किसान नहीं है"
                        : "No registered farmers yet"
                }
                description={
                  hasActiveFilters
                    ? language === "mr"
                      ? "शोध शब्द किंवा जिल्हा/पीक फिल्टर बदलून पहा."
                      : language === "hi"
                        ? "खोज शब्द या जिला/फसल फ़िल्टर बदलकर देखें।"
                        : "Try clearing or changing your search, district, crop, or status filter."
                    : language === "mr"
                      ? "शेतकऱ्यांनी नोंदणी केल्यानंतर त्यांची प्रोफाईल येथे दिसेल."
                      : language === "hi"
                        ? "किसानों के पंजीकरण के बाद उनकी प्रोफ़ाइल यहां दिखाई देगी।"
                        : "When farmers register on the platform, their live profiles will appear here."
                }
              />
            ) : (
              <>
                {/* Mobile Responsive Cards (< md) */}
                <div className="md:hidden space-y-3">
                  {paginatedFarmers.map((f) => {
                    const isActive = f.is_active !== false
                    const cropList =
                      Array.isArray(f.crops_localized) && f.crops_localized.length > 0
                        ? f.crops_localized
                        : (f.crops || []).map((c) => ({ value: c, label: t(`crops.${c}`, c) }))
                    const landText = f.land_area_acres
                      ? language === "mr"
                        ? `${f.land_area_acres} एकर`
                        : language === "hi"
                          ? `${f.land_area_acres} एकड़`
                          : `${f.land_area_acres} Acres`
                      : language === "mr"
                        ? "क्षेत्र दर्ज नाही"
                        : language === "hi"
                          ? "क्षेत्र दर्ज नहीं"
                          : "Area not set"

                    return (
                      <div key={f.id} className="p-4 rounded-2xl border border-border/70 bg-background/60 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar className="w-10 h-10 border border-primary/20 shrink-0">
                              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                                {getInitials(f.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground truncate">{f.name}</p>
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Phone className="w-3 h-3 shrink-0" /> {f.phone}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant={isActive ? "outline" : "destructive"}
                            className={
                              isActive
                                ? "text-xs gap-1 shrink-0 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "text-xs gap-1 shrink-0"
                            }
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {isActive
                              ? language === "mr"
                                ? "सक्रिय"
                                : language === "hi"
                                  ? "सक्रिय"
                                  : "Active"
                              : language === "mr"
                                ? "निलंबित"
                                : language === "hi"
                                  ? "निलंबित"
                                  : "Suspended"}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="text-muted-foreground flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span className="truncate">
                              {[f.village, f.taluka, f.district_label || f.district].filter(Boolean).join(", ")}
                            </span>
                          </div>
                          <div className="text-foreground font-medium text-right">{landText}</div>
                        </div>

                        {cropList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {cropList.slice(0, 3).map((c) => (
                              <Badge key={c.value} variant="secondary" className="text-[11px] gap-1">
                                <Sprout className="w-2.5 h-2.5 text-emerald-600" /> {c.label}
                              </Badge>
                            ))}
                            {cropList.length > 3 && (
                              <Badge variant="outline" className="text-[11px]">
                                +{cropList.length - 3}
                              </Badge>
                            )}
                          </div>
                        )}

                        <div className="text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                          <span>
                            {f.scans_count}{" "}
                            {language === "mr" ? "स्कॅन" : language === "hi" ? "स्कैन" : "Scans"} · {f.soil_count}{" "}
                            {language === "mr" ? "माती" : language === "hi" ? "मिट्टी" : "Soil"} · {f.tickets_count}{" "}
                            {language === "mr" ? "प्रश्न" : language === "hi" ? "सवाल" : "Questions"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openInspectFarmer(f.id)}
                              className="h-8 text-xs gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {language === "mr" ? "तपशील" : language === "hi" ? "विवरण" : "View Details"}
                            </Button>
                            <Button
                              size="sm"
                              variant={isActive ? "outline" : "default"}
                              onClick={() => setConfirmFarmer(f)}
                              disabled={togglingId === f.id}
                              className={`h-8 text-xs gap-1 ${
                                isActive ? "text-destructive border-destructive/30 hover:bg-destructive/10" : ""
                              }`}
                            >
                              {isActive
                                ? language === "mr"
                                  ? "थांबवा"
                                  : language === "hi"
                                    ? "निलंबित करें"
                                    : "Suspend"
                                : language === "mr"
                                  ? "सक्रिय करा"
                                  : language === "hi"
                                    ? "सक्रिय करें"
                                    : "Activate"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground text-xs">
                        <th className="pb-3 font-medium">
                          {language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : "Farmer"}
                        </th>
                        <th className="pb-3 font-medium">
                          {language === "mr" ? "ठिकाण" : language === "hi" ? "स्थान" : "Location"}
                        </th>
                        <th className="pb-3 font-medium">
                          {language === "mr" ? "जमीन व पिके" : language === "hi" ? "भूमि व फसलें" : "Farm & Crops"}
                        </th>
                        <th className="pb-3 font-medium">{t("common.status", "Status")}</th>
                        <th className="pb-3 font-medium text-right">
                          {language === "mr" ? "नोंदी" : language === "hi" ? "गतिविधि" : "Activity"}
                        </th>
                        <th className="pb-3 font-medium text-right">
                          {language === "mr" ? "कृती" : language === "hi" ? "कार्रवाई" : "Actions"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedFarmers.map((f) => {
                        const isActive = f.is_active !== false
                        const cropList =
                          Array.isArray(f.crops_localized) && f.crops_localized.length > 0
                            ? f.crops_localized
                            : (f.crops || []).map((c) => ({ value: c, label: t(`crops.${c}`, c) }))
                        const landText = f.land_area_acres
                          ? language === "mr"
                            ? `${f.land_area_acres} एकर`
                            : language === "hi"
                              ? `${f.land_area_acres} एकड़`
                              : `${f.land_area_acres} Acres`
                          : language === "mr"
                            ? "क्षेत्र दर्ज नाही"
                            : language === "hi"
                              ? "भूमि दर्ज नहीं"
                              : "Land not set"

                        return (
                          <tr key={f.id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-3.5 pr-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="w-9 h-9 border border-primary/20 shrink-0">
                                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                                    {getInitials(f.name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <div className="font-semibold text-foreground">{f.name}</div>
                                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1">
                                      <Phone className="w-3 h-3" /> {f.phone}
                                    </span>
                                    <span>·</span>
                                    <span>{langDisplayName(f.preferred_language)}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 pr-3">
                              <div className="flex items-center gap-1 text-foreground font-medium">
                                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                                {f.district_label || f.district || "Maharashtra"}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {[f.village, f.taluka].filter(Boolean).join(", ") || "—"}
                              </div>
                            </td>
                            <td className="py-3.5 pr-3">
                              <div className="text-xs font-medium text-foreground mb-1 flex flex-wrap items-center gap-1.5">
                                <span>{landText}</span>
                                {f.soil_type_label && (
                                  <span className="text-muted-foreground font-normal">· {f.soil_type_label}</span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {cropList.slice(0, 3).map((c) => (
                                  <Badge key={c.value} variant="secondary" className="text-[10px] gap-1">
                                    <Sprout className="w-2.5 h-2.5 text-emerald-600" /> {c.label}
                                  </Badge>
                                ))}
                                {cropList.length > 3 && (
                                  <Badge variant="outline" className="text-[10px]">
                                    +{cropList.length - 3}
                                  </Badge>
                                )}
                                {cropList.length === 0 && (
                                  <span className="text-[11px] text-muted-foreground italic">
                                    {language === "mr"
                                      ? "पिके जोडलेली नाहीत"
                                      : language === "hi"
                                        ? "फसल नहीं जोड़ी"
                                        : "No crops added"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 pr-3">
                              <Badge
                                variant={isActive ? "outline" : "destructive"}
                                className={
                                  isActive
                                    ? "text-xs gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                    : "text-xs gap-1"
                                }
                              >
                                <ShieldCheck className="w-3 h-3" />
                                {isActive
                                  ? language === "mr"
                                    ? "सक्रिय"
                                    : language === "hi"
                                      ? "सक्रिय"
                                      : "Active"
                                  : language === "mr"
                                    ? "निलंबित"
                                    : language === "hi"
                                      ? "निलंबित"
                                      : "Suspended"}
                              </Badge>
                              <div className="text-[11px] text-muted-foreground mt-1">
                                {language === "mr" ? "प्रोफाईल" : language === "hi" ? "प्रोफ़ाइल" : "Profile"}:{" "}
                                {f.profile_completeness ?? 0}%
                              </div>
                            </td>
                            <td className="py-3.5 pr-3 text-right">
                              <div className="text-xs font-semibold text-primary">
                                {f.scans_count || 0}{" "}
                                {language === "mr"
                                  ? "स्कॅन"
                                  : language === "hi"
                                    ? "स्कैन"
                                    : f.scans_count === 1
                                      ? "Scan"
                                      : "Scans"}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {f.soil_count || 0}{" "}
                                {language === "mr" ? "माती" : language === "hi" ? "मिट्टी" : "Soil"} ·{" "}
                                {f.tickets_count || 0}{" "}
                                {language === "mr"
                                  ? "प्रश्न"
                                  : language === "hi"
                                    ? "सवाल"
                                    : f.tickets_count === 1
                                      ? "Question"
                                      : "Questions"}
                              </div>
                              {f.last_active_at && (
                                <div className="text-[10px] text-muted-foreground mt-0.5">
                                  {language === "mr" ? "शेवटची नोंद:" : language === "hi" ? "अंतिम सक्रिय:" : "Active:"}{" "}
                                  {formatDate(f.last_active_at, language)}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openInspectFarmer(f.id)}
                                  className="h-8 text-xs gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  {language === "mr" ? "पहा" : language === "hi" ? "देखें" : "View Details"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant={isActive ? "outline" : "default"}
                                  onClick={() => setConfirmFarmer(f)}
                                  disabled={togglingId === f.id}
                                  className={`h-8 text-xs gap-1 ${
                                    isActive ? "text-destructive border-destructive/30 hover:bg-destructive/10" : ""
                                  }`}
                                >
                                  {togglingId === f.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : isActive ? (
                                    <>
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span className="hidden lg:inline">
                                        {language === "mr" ? "थांबवा" : language === "hi" ? "रोकें" : "Suspend"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span className="hidden lg:inline">
                                        {language === "mr" ? "सक्रिय" : language === "hi" ? "सक्रिय" : "Activate"}
                                      </span>
                                    </>
                                  )}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-border/60 text-xs text-muted-foreground">
                    <span>
                      {language === "mr"
                        ? `पृष्ठ ${safePage} / ${totalPages} (एकूण ${filteredFarmers.length})`
                        : language === "hi"
                          ? `पृष्ठ ${safePage} / ${totalPages} (कुल ${filteredFarmers.length})`
                          : `Page ${safePage} of ${totalPages} (${filteredFarmers.length} farmers)`}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="h-8 text-xs"
                      >
                        {language === "mr" ? "मागील" : language === "hi" ? "पिछला" : "Previous"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="h-8 text-xs"
                      >
                        {language === "mr" ? "पुढील" : language === "hi" ? "अगला" : "Next"}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Farmer Activity Inspection Dialog */}
        <Dialog open={inspectOpen} onOpenChange={setInspectOpen}>
          <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-card pr-7">
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
                <div className="flex items-center gap-3">
                  <Avatar className="w-11 h-11 border border-primary/25">
                    <AvatarFallback className="bg-primary/10 text-primary font-bold">
                      {getInitials(inspectData?.farmer?.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle className="flex flex-wrap items-center gap-2">
                      <span>
                        {inspectData?.farmer?.name ||
                          (language === "mr"
                            ? "शेतकरी तपशील"
                            : language === "hi"
                              ? "किसान विवरण"
                              : "Farmer Profile")}
                      </span>
                      {inspectData?.farmer && (
                        <Badge
                          variant={inspectData.farmer.is_active !== false ? "outline" : "destructive"}
                          className={
                            inspectData.farmer.is_active !== false
                              ? "text-[11px] border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                              : "text-[11px]"
                          }
                        >
                          {inspectData.farmer.is_active !== false
                            ? language === "mr"
                              ? "सक्रिय खाते"
                              : language === "hi"
                                ? "सक्रिय खाता"
                                : "Active"
                            : language === "mr"
                              ? "निलंबित खाते"
                              : language === "hi"
                                ? "निलंबित खाता"
                                : "Suspended"}
                        </Badge>
                      )}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5">
                      {inspectData?.farmer
                        ? `${[
                            inspectData.farmer.village,
                            inspectData.farmer.taluka,
                            inspectData.farmer.district_label || inspectData.farmer.district,
                          ]
                            .filter(Boolean)
                            .join(", ")} · ${inspectData.farmer.phone}`
                        : language === "mr"
                          ? "शेतकऱ्याची थेट माहिती लोड होत आहे..."
                          : language === "hi"
                            ? "किसान का लाइव रिकॉर्ड लोड हो रहा है..."
                            : "Loading live farm records..."}
                    </DialogDescription>
                  </div>
                </div>
              </div>
            </DialogHeader>

            {inspectLoading ? (
              <div className="space-y-3 py-4">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
              </div>
            ) : inspectError ? (
              <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inspectError}</span>
              </div>
            ) : inspectData?.farmer ? (
              <div className="space-y-5">
                {/* Profile Completeness Strip */}
                <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {language === "mr"
                        ? "शेतकरी प्रोफाईल पूर्णता"
                        : language === "hi"
                          ? "किसान प्रोफ़ाइल पूर्णता"
                          : "Profile Completeness"}
                    </span>
                    <span className="font-bold text-primary">
                      {inspectData.farmer.profile_completeness ?? 0}%
                    </span>
                  </div>
                  <Progress value={inspectData.farmer.profile_completeness ?? 0} className="h-2" />
                </div>

                <Tabs value={inspectTab} onValueChange={setInspectTab} className="w-full">
                  <TabsList className="grid grid-cols-3 w-full">
                    <TabsTrigger value="overview" className="text-xs">
                      {language === "mr"
                        ? `शेती व स्कॅन (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`
                        : language === "hi"
                          ? `खेती व स्कैन (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`
                          : `Farm & Scans (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`}
                    </TabsTrigger>
                    <TabsTrigger value="soil" className="text-xs">
                      {language === "mr"
                        ? `माती व पीक सल्ला (${(inspectData.counts?.soil_total ?? 0) + (inspectData.counts?.advisories_total ?? 0)})`
                        : language === "hi"
                          ? `मिट्टी व सलाह (${(inspectData.counts?.soil_total ?? 0) + (inspectData.counts?.advisories_total ?? 0)})`
                          : `Soil & Crops (${(inspectData.counts?.soil_total ?? 0) + (inspectData.counts?.advisories_total ?? 0)})`}
                    </TabsTrigger>
                    <TabsTrigger value="questions" className="text-xs">
                      {language === "mr"
                        ? `प्रश्न व चॅट (${(inspectData.counts?.tickets_total ?? 0) + (inspectData.counts?.chats_total ?? 0)})`
                        : language === "hi"
                          ? `सवाल व चैट (${(inspectData.counts?.tickets_total ?? 0) + (inspectData.counts?.chats_total ?? 0)})`
                          : `Questions (${(inspectData.counts?.tickets_total ?? 0) + (inspectData.counts?.chats_total ?? 0)})`}
                    </TabsTrigger>
                  </TabsList>

                  {/* Tab 1: Farm Profile + Disease Scans */}
                  <TabsContent value="overview" className="space-y-4 pt-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <LandPlot className="w-3.5 h-3.5 text-primary" />
                          {language === "mr" ? "शेत क्षेत्र" : language === "hi" ? "भूमि क्षेत्र" : "Land Area"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {inspectData.farmer.land_area_acres
                            ? language === "mr"
                              ? `${inspectData.farmer.land_area_acres} एकर`
                              : language === "hi"
                                ? `${inspectData.farmer.land_area_acres} एकड़`
                                : `${inspectData.farmer.land_area_acres} Acres`
                            : "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground block">
                          {language === "mr" ? "मातीचा प्रकार" : language === "hi" ? "मिट्टी का प्रकार" : "Soil Type"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {inspectData.farmer.soil_type_label || inspectData.farmer.soil_type || "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-primary" />
                          {language === "mr" ? "सिंचन स्रोत" : language === "hi" ? "सिंचाई स्रोत" : "Irrigation"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {inspectData.farmer.irrigation_label || inspectData.farmer.irrigation_source || "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                          {language === "mr" ? "प्रमुख हंगाम" : language === "hi" ? "फसल मौसम" : "Season"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {inspectData.farmer.season_label || inspectData.farmer.cropping_season || "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Store className="w-3.5 h-3.5 text-primary" />
                          {language === "mr" ? "बाजार समिती" : language === "hi" ? "पसंदीदा मंडी" : "Preferred APMC"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {inspectData.farmer.preferred_apmc || "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-muted-foreground block">
                          {language === "mr" ? "नोंदणी दिनांक" : language === "hi" ? "पंजीकरण तिथि" : "Joined"}
                        </span>
                        <span className="font-semibold mt-1 block">
                          {formatDate(inspectData.farmer.created_at, language)}
                        </span>
                      </div>
                    </div>

                    {Array.isArray(inspectData.farmer.crops_localized) &&
                      inspectData.farmer.crops_localized.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-muted-foreground">
                            {language === "mr" ? "नोंदवलेली पिके" : language === "hi" ? "दर्ज फसलें" : "Cultivated Crops"}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {inspectData.farmer.crops_localized.map((c: LocalizedCrop) => (
                              <Badge key={c.value} variant="secondary" className="text-xs gap-1">
                                <Sprout className="w-3 h-3 text-emerald-600" />
                                {c.label}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-primary" />
                        {language === "mr"
                          ? `अलीकडील पीक रोग तपासण्या (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`
                          : language === "hi"
                            ? `हालिया फसल रोग जांच (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`
                            : `Recent Crop Disease Scans (${inspectData.counts?.scans_total ?? inspectData.scans?.length ?? 0})`}
                      </h4>
                      {(inspectData.scans || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          {language === "mr"
                            ? "अद्याप पीक तपासणी केलेली नाही."
                            : language === "hi"
                              ? "अभी कोई फसल जांच नहीं की गई है।"
                              : "No crop disease scans recorded yet."}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {inspectData.scans.map((s: any) => (
                            <div
                              key={s.id}
                              className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium truncate">
                                  <strong>{s.crop_label || s.crop}</strong> — {s.disease_label || s.disease}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {formatDate(s.created_at, language)}
                                </p>
                              </div>
                              <Badge variant={s.is_uncertain ? "outline" : "secondary"} className="text-[10px] shrink-0">
                                {s.confidence_pct != null
                                  ? Math.round(Number(s.confidence_pct))
                                  : Number(s.confidence || 0) <= 1
                                    ? Math.round(Number(s.confidence || 0) * 100)
                                    : Math.round(Number(s.confidence || 0))}
                                %
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  {/* Tab 2: Soil Cards & Crop Recommendations */}
                  <TabsContent value="soil" className="space-y-4 pt-3">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-primary" />
                        {language === "mr"
                          ? `मृदा आरोग्य पत्रिका (${inspectData.counts?.soil_total ?? inspectData.soil_records?.length ?? 0})`
                          : language === "hi"
                            ? `मृदा स्वास्थ्य रिपोर्ट (${inspectData.counts?.soil_total ?? inspectData.soil_records?.length ?? 0})`
                            : `Soil Health Reports (${inspectData.counts?.soil_total ?? inspectData.soil_records?.length ?? 0})`}
                      </h4>
                      {(inspectData.soil_records || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          {language === "mr"
                            ? "अद्याप माती परीक्षण नोंदवलेले नाही."
                            : language === "hi"
                              ? "अभी कोई मिट्टी रिपोर्ट दर्ज नहीं है।"
                              : "No soil health reports recorded yet."}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {inspectData.soil_records.map((sr: any) => (
                            <div
                              key={sr.id}
                              className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-medium">
                                  N: {sr.n ?? "—"} · P: {sr.p ?? "—"} · K: {sr.k ?? "—"} · pH: {sr.ph ?? "—"}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {formatDate(sr.created_at, language)}
                                </p>
                              </div>
                              <Badge variant="outline" className="text-[10px] shrink-0">
                                {language === "mr" ? "गुण" : language === "hi" ? "अंक" : "Score"}:{" "}
                                {sr.score != null ? `${Math.round(sr.score)}/100` : "—"}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Sprout className="w-3.5 h-3.5 text-primary" />
                        {language === "mr"
                          ? `पीक सल्ला नोंदी (${inspectData.counts?.advisories_total ?? inspectData.crop_recommendations?.length ?? 0})`
                          : language === "hi"
                            ? `फसल सलाह रिकॉर्ड (${inspectData.counts?.advisories_total ?? inspectData.crop_recommendations?.length ?? 0})`
                            : `Crop Suggestions (${inspectData.counts?.advisories_total ?? inspectData.crop_recommendations?.length ?? 0})`}
                      </h4>
                      {(inspectData.crop_recommendations || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          {language === "mr"
                            ? "अद्याप पीक सल्ला घेतलेला नाही."
                            : language === "hi"
                              ? "अभी कोई फसल सलाह नहीं ली गई है।"
                              : "No crop advisory records yet."}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {inspectData.crop_recommendations.map((rec: any) => (
                            <div
                              key={rec.id}
                              className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-medium">
                                  {rec.top_crop_label || rec.top_crop}
                                  {rec.season_label || rec.season ? ` · ${rec.season_label || rec.season}` : ""}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {formatDate(rec.created_at, language)}
                                </p>
                              </div>
                              {rec.confidence_pct != null && (
                                <Badge variant="secondary" className="text-[10px]">
                                  {Math.round(Number(rec.confidence_pct))}%
                                </Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  {/* Tab 3: Officer Questions & AI Chat History */}
                  <TabsContent value="questions" className="space-y-4 pt-3">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-primary" />
                        {language === "mr"
                          ? `कृषी अधिकारी प्रश्न (${inspectData.counts?.tickets_total ?? inspectData.tickets?.length ?? 0})`
                          : language === "hi"
                            ? `कृषि अधिकारी सवाल (${inspectData.counts?.tickets_total ?? inspectData.tickets?.length ?? 0})`
                            : `Extension Officer Questions (${inspectData.counts?.tickets_total ?? inspectData.tickets?.length ?? 0})`}
                      </h4>
                      {(inspectData.tickets || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          {language === "mr"
                            ? "अद्याप कोणताही सल्ला प्रश्न पाठवलेला नाही."
                            : language === "hi"
                              ? "अभी कोई विशेषज्ञ सवाल नहीं भेजा गया है।"
                              : "No questions sent to officers yet."}
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {inspectData.tickets.map((tk: any) => (
                            <div key={tk.id} className="p-3 rounded-xl border border-border/60 space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium truncate">
                                  <strong>{tk.crop_label || tk.crop}:</strong> {tk.subject}
                                </span>
                                <Badge variant="secondary" className="text-[10px] shrink-0">
                                  {tk.status_label || tk.status}
                                </Badge>
                              </div>
                              {tk.assigned_officer_name && (
                                <p className="text-[11px] text-muted-foreground">
                                  {language === "mr" ? "अधिकारी:" : language === "hi" ? "अधिकारी:" : "Officer:"}{" "}
                                  {tk.assigned_officer_name}
                                </p>
                              )}
                              {tk.officer_response && (
                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-2 rounded-lg">
                                  {tk.officer_response}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5 text-primary" />
                        {language === "mr"
                          ? `AI चॅट प्रश्न (${inspectData.counts?.chats_total ?? inspectData.chat_queries?.length ?? 0})`
                          : language === "hi"
                            ? `AI चैट सवाल (${inspectData.counts?.chats_total ?? inspectData.chat_queries?.length ?? 0})`
                            : `Recent AI Assistant Questions (${inspectData.counts?.chats_total ?? inspectData.chat_queries?.length ?? 0})`}
                      </h4>
                      {(inspectData.chat_queries || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          {language === "mr"
                            ? "अद्याप AI चॅट प्रश्न विचारलेले नाहीत."
                            : language === "hi"
                              ? "अभी कोई AI चैट सवाल नहीं पूछा गया है।"
                              : "No AI assistant questions recorded yet."}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {inspectData.chat_queries.map((cq: any) => (
                            <div
                              key={cq.id}
                              className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="truncate">{cq.question}</span>
                              <span className="text-[11px] text-muted-foreground shrink-0">
                                {formatDate(cq.created_at, language)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TabsContent>
                </Tabs>

                <DialogFooter className="flex-col sm:flex-row gap-2 pt-2 border-t border-border/60">
                  <Link
                    href={
                      inspectData.farmer.district
                        ? `/admin/advisories?district=${encodeURIComponent(inspectData.farmer.district)}`
                        : "/admin/advisories"
                    }
                    className="w-full sm:w-auto"
                  >
                    <Button variant="outline" size="sm" className="w-full gap-1.5">
                      <Send className="w-3.5 h-3.5" />
                      {language === "mr" ? "सूचना पाठवा" : language === "hi" ? "सूचना भेजें" : "Send Alert"}
                    </Button>
                  </Link>
                  <Button
                    variant={inspectData.farmer.is_active !== false ? "destructive" : "default"}
                    size="sm"
                    onClick={() => {
                      const matching = farmers.find((row) => row.id === inspectData.farmer.id)
                      setConfirmFarmer(
                        matching || {
                          id: inspectData.farmer.id,
                          name: inspectData.farmer.name,
                          phone: inspectData.farmer.phone,
                          district: inspectData.farmer.district || "Maharashtra",
                          crops: inspectData.farmer.crops || [],
                          is_active: inspectData.farmer.is_active !== false,
                          scans_count: 0,
                          soil_count: 0,
                          tickets_count: 0,
                        }
                      )
                    }}
                    className="gap-1.5"
                  >
                    {inspectData.farmer.is_active !== false ? (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        {language === "mr" ? "खाते निलंबित करा" : language === "hi" ? "खाता निलंबित करें" : "Suspend Account"}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {language === "mr" ? "खाते सक्रिय करा" : language === "hi" ? "खाता सक्रिय करें" : "Activate Account"}
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        {/* Suspend / Reactivate Confirmation Dialog */}
        <AlertDialog open={Boolean(confirmFarmer)} onOpenChange={(open) => !open && setConfirmFarmer(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmFarmer?.is_active !== false
                  ? language === "mr"
                    ? "शेतकरी खाते निलंबित करायचे का?"
                    : language === "hi"
                      ? "क्या किसान खाता निलंबित करें?"
                      : "Suspend farmer account?"
                  : language === "mr"
                    ? "शेतकरी खाते पुन्हा सक्रिय करायचे का?"
                    : language === "hi"
                      ? "क्या किसान खाता फिर से सक्रिय करें?"
                      : "Activate farmer account?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmFarmer?.is_active !== false
                  ? language === "mr"
                    ? `${confirmFarmer?.name || ""} तात्पुरते लॉगिन करू शकणार नाहीत. त्यांचा सर्व शेती व तपासणी इतिहास सुरक्षित राहील.`
                    : language === "hi"
                      ? `${confirmFarmer?.name || ""} अस्थायी रूप से लॉगिन नहीं कर पाएंगे। उनका सारा खेती और जांच रिकॉर्ड सुरक्षित रहेगा।`
                      : `${confirmFarmer?.name || ""} will temporarily lose portal access. All farm records, crop scans, and history remain safely preserved.`
                  : language === "mr"
                    ? `${confirmFarmer?.name || ""} यांना पुन्हा पोर्टलवर लॉगिन व सर्व सेवा वापरता येतील.`
                    : language === "hi"
                      ? `${confirmFarmer?.name || ""} को फिर से पोर्टल लॉगिन और सभी सेवाओं का उपयोग करने की अनुमति मिल जाएगी।`
                      : `${confirmFarmer?.name || ""} will regain full access to sign in and use KrishiMitra services.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={togglingId !== null}>
                {t("common.cancel", "Cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={executeToggleFarmerStatus}
                disabled={togglingId !== null}
                className={
                  confirmFarmer?.is_active !== false
                    ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : ""
                }
              >
                {togglingId !== null ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                ) : null}
                {confirmFarmer?.is_active !== false
                  ? language === "mr"
                    ? "होय, निलंबित करा"
                    : language === "hi"
                      ? "हां, निलंबित करें"
                      : "Yes, Suspend"
                  : language === "mr"
                    ? "होय, सक्रिय करा"
                    : language === "hi"
                      ? "हां, सक्रिय करें"
                      : "Yes, Activate"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  )
}

export default function AdminFarmersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>}>
      <AdminFarmersInner />
    </Suspense>
  )
}
