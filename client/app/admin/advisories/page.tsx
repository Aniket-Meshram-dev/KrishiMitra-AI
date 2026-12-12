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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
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
  Bell,
  AlertTriangle,
  Send,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Download,
  Sparkles,
  Search,
  X,
  Edit3,
  Users,
  Archive,
  MessageSquare,
  AlertCircle,
  Loader2,
  UserCheck,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"

interface AdvisoryItem {
  id: number
  title: string
  district: string
  district_label?: string
  crop: string
  crop_label?: string
  content: string
  type: string
  type_label?: string
  is_active: boolean
  created_by_name?: string | null
  target_farmers_count?: number | null
  date?: string
  created_at?: string | null
}

interface CropCatalogOption {
  key: string
  value: string
  label: string
}

const ADVISORY_TYPE_OPTIONS = [
  { value: "Official Broadcast", mr: "अधिकृत सूचना", hi: "आधिकारिक सूचना", en: "Official Broadcast" },
  { value: "Disease Alert", mr: "रोग सतर्कता", hi: "रोग चेतावनी", en: "Disease Alert" },
  { value: "Weather Warning", mr: "हवामान इशारा", hi: "मौसम चेतावनी", en: "Weather Warning" },
  { value: "Spray Advisory", mr: "फवारणी सल्ला", hi: "छिड़काव सलाह", en: "Spray Advisory" },
  { value: "Market Update", mr: "बाजारभाव सूचना", hi: "मंडी भाव सूचना", en: "Market Update" },
]

function resolveAdvisoryDistrict(raw?: string | null): string {
  if (!raw) return "All Maharashtra"
  const q = raw.trim().toLowerCase()
  const match = MAHARASHTRA_DISTRICTS_LIST.find(
    (d) =>
      d.en.toLowerCase() === q ||
      d.name.toLowerCase() === q ||
      d.key.toLowerCase() === q ||
      d.mr.toLowerCase() === q ||
      d.hi.toLowerCase() === q
  )
  return match ? match.en : "All Maharashtra"
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "")
  return `"${s.replace(/"/g, '""')}"`
}

function AdminAdvisoriesInner() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const searchParams = useSearchParams()
  const districtParam = searchParams.get("district")

  const [advisories, setAdvisories] = useState<AdvisoryItem[]>([])
  const [summary, setSummary] = useState<{
    total: number
    active: number
    archived: number
    active_farmers_total: number
  }>({ total: 0, active: 0, archived: 0, active_farmers_total: 0 })
  const [cropCatalog, setCropCatalog] = useState<CropCatalogOption[]>([])

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [published, setPublished] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Create Form State
  const [title, setTitle] = useState("")
  const [district, setDistrict] = useState(() => resolveAdvisoryDistrict(districtParam))
  const [crop, setCrop] = useState("All Crops")
  const [advisoryType, setAdvisoryType] = useState("Official Broadcast")
  const [content, setContent] = useState("")

  // Filters
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "archived">("all")
  const [typeFilter, setTypeFilter] = useState("all")

  // Edit Dialog State
  const [editTarget, setEditTarget] = useState<AdvisoryItem | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editDistrict, setEditDistrict] = useState("All Maharashtra")
  const [editCrop, setEditCrop] = useState("All Crops")
  const [editType, setEditType] = useState("Official Broadcast")
  const [editContent, setEditContent] = useState("")
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Delete AlertDialog & Toggle Loading
  const [deleteTarget, setDeleteTarget] = useState<AdvisoryItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  useEffect(() => {
    if (districtParam) {
      setDistrict(resolveAdvisoryDistrict(districtParam))
    }
  }, [districtParam])

  const loadAdvisories = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [res, deskRes] = await Promise.all([
        apiClient.getAdvisories(undefined, true, language),
        apiClient.getConsultationDesk("Amravati", language).catch(() => null),
      ])
      const rows: AdvisoryItem[] = res?.advisories || []
      setAdvisories(rows)
      setSummary({
        total: res?.summary?.total ?? rows.length,
        active: res?.summary?.active ?? rows.filter((a) => a.is_active !== false).length,
        archived: res?.summary?.archived ?? rows.filter((a) => a.is_active === false).length,
        active_farmers_total: res?.summary?.active_farmers_total ?? 0,
      })
      if (Array.isArray(deskRes?.supported_crops)) {
        setCropCatalog(deskRes.supported_crops)
      }
    } catch (e: any) {
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "सूचना यादी लोड करण्यात अडचण आली."
            : language === "hi"
              ? "सलाह सूची लोड करने में समस्या आई।"
              : "Failed to load advisories.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadAdvisories()
  }, [loadAdvisories])

  const getTypeLabel = (rawType: string) => {
    const found = ADVISORY_TYPE_OPTIONS.find((opt) => opt.value.toLowerCase() === (rawType || "").toLowerCase())
    return found ? found[language] || found.en : rawType
  }

  const getCropLabel = (rawCrop: string) => {
    if (!rawCrop || rawCrop === "All Crops") {
      return language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"
    }
    const found = cropCatalog.find((c) => c.value.toLowerCase() === rawCrop.toLowerCase())
    return found ? found.label : t(`crops.${rawCrop}`, rawCrop)
  }

  const getDistrictLabel = (rawDistrict: string) => {
    if (!rawDistrict || rawDistrict === "All Maharashtra") {
      return language === "mr" ? "संपूर्ण महाराष्ट्र" : language === "hi" ? "पूरा महाराष्ट्र" : "All Maharashtra"
    }
    const q = rawDistrict.trim().toLowerCase()
    const match = MAHARASHTRA_DISTRICTS_LIST.find(
      (d) => d.en.toLowerCase() === q || d.name.toLowerCase() === q || d.key.toLowerCase() === q
    )
    return match ? match[language] || match.en : rawDistrict
  }

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSubmitting(true)
    setErrorMsg(null)
    try {
      const created = await apiClient.createAdvisory(
        {
          title: title.trim(),
          district: district.trim() || "All Maharashtra",
          crop: crop.trim() || "All Crops",
          content: content.trim(),
          advisory_type: advisoryType,
        },
        language
      )
      setAdvisories((prev) => [created, ...prev])
      setSummary((s) => ({ ...s, total: s.total + 1, active: s.active + 1 }))
      setTitle("")
      setContent("")
      setPublished(true)
      window.dispatchEvent(new Event("adminUpdated"))
      setTimeout(() => setPublished(false), 4000)
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to publish advisory")
    } finally {
      setSubmitting(false)
    }
  }

  const openEditDialog = (adv: AdvisoryItem) => {
    setEditError(null)
    setEditTarget(adv)
    setEditTitle(adv.title || "")
    setEditDistrict(resolveAdvisoryDistrict(adv.district))
    setEditCrop(adv.crop || "All Crops")
    setEditType(adv.type || "Official Broadcast")
    setEditContent(adv.content || "")
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget || !editTitle.trim()) return
    setEditSaving(true)
    setEditError(null)
    try {
      const updated = await apiClient.updateAdvisory(
        editTarget.id,
        {
          title: editTitle.trim(),
          district: editDistrict || "All Maharashtra",
          crop: editCrop || "All Crops",
          advisory_type: editType,
          content: editContent.trim(),
        },
        language
      )
      setAdvisories((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
      setEditTarget(null)
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setEditError(e?.message || "Failed to update advisory")
    } finally {
      setEditSaving(false)
    }
  }

  const handleToggle = async (id: number) => {
    setTogglingId(id)
    setErrorMsg(null)
    try {
      const updated = await apiClient.toggleAdvisory(id, language)
      setAdvisories((prev) => {
        const next = prev.map((a) => (a.id === id ? updated : a))
        const act = next.filter((x) => x.is_active !== false).length
        setSummary((s) => ({ ...s, total: next.length, active: act, archived: next.length - act }))
        return next
      })
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to update advisory")
    } finally {
      setTogglingId(null)
    }
  }

  const executeDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setErrorMsg(null)
    try {
      const targetId = deleteTarget.id
      await apiClient.deleteAdvisory(targetId)
      setDeleteTarget(null)
      setAdvisories((prev) => {
        const next = prev.filter((a) => a.id !== targetId)
        const act = next.filter((x) => x.is_active !== false).length
        setSummary((s) => ({ ...s, total: next.length, active: act, archived: next.length - act }))
        return next
      })
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to delete advisory")
    } finally {
      setDeleting(false)
    }
  }

  const filteredAdvisories = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    return advisories.filter((a) => {
      const isActive = a.is_active !== false
      if (statusFilter === "active" && !isActive) return false
      if (statusFilter === "archived" && isActive) return false
      if (typeFilter !== "all" && (a.type || "").toLowerCase() !== typeFilter.toLowerCase()) return false
      if (!q) return true
      return (
        (a.title && a.title.toLowerCase().includes(q)) ||
        (a.content && a.content.toLowerCase().includes(q)) ||
        (a.district && a.district.toLowerCase().includes(q)) ||
        (a.district_label && a.district_label.toLowerCase().includes(q)) ||
        (a.crop && a.crop.toLowerCase().includes(q)) ||
        (a.crop_label && a.crop_label.toLowerCase().includes(q))
      )
    })
  }, [advisories, searchTerm, statusFilter, typeFilter])

  const hasActiveFilters = Boolean(searchTerm.trim()) || statusFilter !== "all" || typeFilter !== "all"

  const exportCSV = () => {
    if (filteredAdvisories.length === 0) return
    const headers = [
      "ID",
      "Type",
      "Headline",
      "District",
      "Crop",
      "Status",
      "Farmers Reached",
      "Published By",
      "Instructions",
      "Date",
    ]
    const rows = filteredAdvisories.map((a) => [
      `ADV-${a.id}`,
      escapeCsvCell(a.type_label || a.type),
      escapeCsvCell(a.title),
      escapeCsvCell(a.district_label || a.district),
      escapeCsvCell(a.crop_label || a.crop),
      escapeCsvCell(a.is_active !== false ? "Active" : "Archived"),
      a.target_farmers_count ?? "",
      escapeCsvCell(a.created_by_name || ""),
      escapeCsvCell(a.content),
      escapeCsvCell(a.date),
    ])
    const csvString = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `krishimitra_advisories_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Farmer-Portal Matching Soft Emerald Header Card */}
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
                  {language === "mr" ? "शेतकरी सूचना" : language === "hi" ? "किसान सूचनाएं" : "Farmer Alerts"}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {language === "mr"
                    ? "शेतकरी डॅशबोर्ड थेट सिंक"
                    : language === "hi"
                      ? "किसान डैशबोर्ड लाइव सिंक"
                      : "Live Farmer Portal Sync"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr"
                  ? "पीक व हवामान सूचना"
                  : language === "hi"
                    ? "फसल व मौसम सलाह"
                    : "Crop & Weather Alerts"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "नोंदणीकृत शेतकऱ्यांच्या होम स्क्रीनवर थेट हवामान, फवारणी व रोग इशारे पाठवा."
                  : language === "hi"
                    ? "किसानों की होम स्क्रीन पर सीधे मौसम, छिड़काव और रोग की सूचनाएं भेजें।"
                    : "Send district weather warnings, spray guidance, and crop alerts straight to farmer dashboards."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadAdvisories}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportCSV}
                disabled={filteredAdvisories.length === 0}
                className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/admin/queries">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <MessageSquare className="w-4 h-4" />
                  {language === "mr" ? "शेतकरी प्रश्न" : language === "hi" ? "किसान सवाल" : "Farmer Questions"}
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
            <Button size="sm" variant="outline" onClick={loadAdvisories} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {published && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-2xl flex items-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              {language === "mr"
                ? "सूचना यशस्वीरीत्या प्रसारित केली गेली आणि संबंधित शेतकऱ्यांच्या डॅशबोर्डवर दिसत आहे!"
                : language === "hi"
                  ? "सलाह सफलतापूर्वक प्रसारित की गई और संबंधित किसानों के डैशबोर्ड पर दिख रही है!"
                  : "Advisory published and synced live to matching farmer dashboards!"}
            </span>
          </div>
        )}

        {/* 4 Real KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "एकूण सूचना" : language === "hi" ? "कुल सूचनाएं" : "Total Alerts"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? <Skeleton className="h-7 w-16 rounded-lg" /> : <p className="text-xl sm:text-2xl font-bold">{summary.total}</p>}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "सर्व प्रसारित संदेश" : language === "hi" ? "सभी जारी संदेश" : "All published alerts"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सक्रिय सूचना" : language === "hi" ? "सक्रिय सूचनाएं" : "Active on Portal"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">{summary.active}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "शेतकऱ्यांना दिसत आहेत" : language === "hi" ? "किसानों को दिख रहीं हैं" : "Visible to farmers"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "संग्रहित (बंद)" : language === "hi" ? "संग्रहीत (बंद)" : "Archived"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <Archive className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? <Skeleton className="h-7 w-16 rounded-lg" /> : <p className="text-xl sm:text-2xl font-bold">{summary.archived}</p>}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "पुन्हा सक्रिय करता येतात" : language === "hi" ? "फिर सक्रिय किए जा सकते हैं" : "Paused from farmer home"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "पात्र शेतकरी" : language === "hi" ? "सक्रिय किसान" : "Active Farmers"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold">{summary.active_farmers_total}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "सूचना मिळणारे शेतकरी" : language === "hi" ? "सूचना पाने वाले किसान" : "Subscribed farmer accounts"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Publish Form */}
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                {language === "mr" ? "नवीन सल्ला प्रसारित करा" : language === "hi" ? "नई सलाह प्रसारित करें" : "Publish New Advisory"}
              </CardTitle>
              <CardDescription>
                {language === "mr" ? "जिल्हास्तरीय तातडीचे कृषी संदेश" : language === "hi" ? "जिला स्तरीय कृषि संदेश" : "Issue targeted district advisories"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublish} className="space-y-4">
                <div>
                  <Label className="text-xs font-semibold text-foreground mb-1.5 block">
                    {language === "mr" ? "सल्ला प्रकार" : language === "hi" ? "सलाह प्रकार" : "Alert Type"}
                  </Label>
                  <Select value={advisoryType} onValueChange={setAdvisoryType}>
                    <SelectTrigger className="rounded-xl h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADVISORY_TYPE_OPTIONS.map((tp) => (
                        <SelectItem key={tp.value} value={tp.value}>
                          {tp[language] || tp.en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-foreground mb-1.5 block">
                    {language === "mr" ? "सल्ला शीर्षक" : language === "hi" ? "सलाह शीर्षक" : "Advisory Headline"}
                  </Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "उदा. संत्रा बागेत देवी रोग प्रतिबंध फवारणी"
                        : language === "hi"
                          ? "उदा. संतरा बाग में कैंकर रोकथाम छिड़काव"
                          : "e.g. Preventive Copper Spray Alert for Citrus Orchards"
                    }
                    className="rounded-xl h-10"
                    minLength={3}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <Label className="text-xs font-semibold text-foreground mb-1.5 block">
                      {language === "mr" ? "जिल्हा" : language === "hi" ? "जिला" : "Target District"}
                    </Label>
                    <Select value={district} onValueChange={setDistrict}>
                      <SelectTrigger className="rounded-xl h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="All Maharashtra">
                          {language === "mr" ? "संपूर्ण महाराष्ट्र" : language === "hi" ? "पूरा महाराष्ट्र" : "All Maharashtra"}
                        </SelectItem>
                        {MAHARASHTRA_DISTRICTS_LIST.map((d) => (
                          <SelectItem key={d.key} value={d.en}>
                            {d[language] || d.en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-foreground mb-1.5 block">
                      {language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Target Crop"}
                    </Label>
                    <Select value={crop} onValueChange={setCrop}>
                      <SelectTrigger className="rounded-xl h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="All Crops">
                          {language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"}
                        </SelectItem>
                        {cropCatalog.map((c) => (
                          <SelectItem key={c.key} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-foreground mb-1.5 block">
                    {language === "mr" ? "सविस्तर मार्गदर्शन" : language === "hi" ? "विस्तृत मार्गदर्शन" : "Detailed Instructions"}
                  </Label>
                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "सविस्तर शिफारस, औषधांचे प्रमाण व उपाय लिहा..."
                        : language === "hi"
                          ? "विस्तृत सिफारिश, दवा की मात्रा और उपाय लिखें..."
                          : "Enter spray dosage, irrigation precautions, or market guidance..."
                    }
                    rows={4}
                    className="rounded-xl"
                  />
                </div>
                <Button type="submit" disabled={submitting} className="w-full gap-2 min-h-[44px] rounded-xl font-semibold">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {language === "mr" ? "सल्ला प्रसारित करा" : language === "hi" ? "सलाह प्रसारित करें" : "Broadcast Advisory"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Broadcast Advisories List */}
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader className="pb-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base sm:text-lg">
                    {language === "mr"
                      ? "प्रसारित सल्ला संदेश"
                      : language === "hi"
                        ? "प्रसारित सलाह संदेश"
                        : "Broadcast Advisories"}{" "}
                    ({filteredAdvisories.length})
                  </CardTitle>
                  <CardDescription>
                    {language === "mr"
                      ? "शेतकऱ्यांच्या डॅशबोर्डवर थेट दिसणारे सक्रिय व संग्रहित संदेश"
                      : language === "hi"
                        ? "किसान डैशबोर्ड पर सीधे दिखने वाले सक्रिय व संग्रहीत संदेश"
                        : "Live and archived advisories synced to matching farmer dashboards."}
                  </CardDescription>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={statusFilter === "all" ? "default" : "outline"}
                    onClick={() => setStatusFilter("all")}
                    className="h-8 text-xs"
                  >
                    {t("common.all", "All")} ({advisories.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={statusFilter === "active" ? "default" : "outline"}
                    onClick={() => setStatusFilter("active")}
                    className="h-8 text-xs"
                  >
                    {language === "mr" ? "सक्रिय" : language === "hi" ? "सक्रिय" : "Active"} ({summary.active})
                  </Button>
                  <Button
                    size="sm"
                    variant={statusFilter === "archived" ? "default" : "outline"}
                    onClick={() => setStatusFilter("archived")}
                    className="h-8 text-xs"
                  >
                    {language === "mr" ? "संग्रहित" : language === "hi" ? "संग्रहीत" : "Archived"} ({summary.archived})
                  </Button>
                  {hasActiveFilters && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSearchTerm("")
                        setStatusFilter("all")
                        setTypeFilter("all")
                      }}
                      className="h-8 px-2 text-xs text-primary"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      {language === "mr" ? "साफ करा" : language === "hi" ? "साफ़ करें" : "Clear"}
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="relative sm:col-span-7">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder={
                        language === "mr"
                          ? "शीर्षक, जिल्हा किंवा पीक शोधा..."
                          : language === "hi"
                            ? "शीर्षक, जिला या फसल खोजें..."
                            : "Search headline, district, crop..."
                      }
                      className="pl-9 pr-8 h-9 rounded-xl text-sm"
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
                  <div className="sm:col-span-5">
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                      <SelectTrigger className="w-full h-9 rounded-xl text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {language === "mr" ? "सर्व प्रकार" : language === "hi" ? "सभी प्रकार" : "All Alert Types"}
                        </SelectItem>
                        {ADVISORY_TYPE_OPTIONS.map((tp) => (
                          <SelectItem key={tp.value} value={tp.value}>
                            {tp[language] || tp.en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                </div>
              ) : filteredAdvisories.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title={
                    hasActiveFilters
                      ? language === "mr"
                        ? "कोणतीही सूचना आढळली नाही"
                        : language === "hi"
                          ? "कोई सूचना नहीं मिली"
                          : "No matching advisories found"
                      : language === "mr"
                        ? "कोणताही सक्रिय सल्ला नाही"
                        : language === "hi"
                          ? "कोई सक्रिय सलाह नहीं है"
                          : "No broadcast advisories yet"
                  }
                  description={
                    hasActiveFilters
                      ? language === "mr"
                        ? "शोध किंवा स्थिती फिल्टर बदलून पुन्हा पहा."
                        : language === "hi"
                          ? "खोज या फ़िल्टर बदलकर देखें।"
                          : "Try clearing your search or status filter."
                      : language === "mr"
                        ? "डावीकडील फॉर्म वापरून शेतकऱ्यांसाठी पहिला सल्ला किंवा इशारा प्रसारित करा."
                        : language === "hi"
                          ? "बाईं ओर दिए गए फॉर्म का उपयोग करके किसानों के लिए पहली सलाह जारी करें।"
                          : "Use the form to publish your first weather warning or spray alert to farmers."
                  }
                />
              ) : (
                filteredAdvisories.map((a) => (
                  <div
                    key={a.id}
                    className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                      a.is_active === false
                        ? "opacity-75 border-border/50 bg-muted/25"
                        : "border-border/70 bg-card/60 hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 gap-1 text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> {a.type_label || getTypeLabel(a.type)}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {a.district_label || getDistrictLabel(a.district)}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {a.crop_label || getCropLabel(a.crop)}
                        </Badge>
                        {a.is_active === false ? (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            {language === "mr" ? "संग्रहित" : language === "hi" ? "संग्रहीत" : "Archived"}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                            {language === "mr" ? "थेट सुरू" : language === "hi" ? "लाइव" : "Live"}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] px-2 gap-1"
                          onClick={() => openEditDialog(a)}
                        >
                          <Edit3 className="w-3 h-3" />
                          {language === "mr" ? "संपादित" : language === "hi" ? "संपादित" : "Edit"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={togglingId === a.id}
                          className="h-7 text-[11px] px-2"
                          onClick={() => handleToggle(a.id)}
                        >
                          {togglingId === a.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : a.is_active === false ? (
                            language === "mr" ? "सक्रिय करा" : language === "hi" ? "सक्रिय करें" : "Activate"
                          ) : language === "mr" ? (
                            "बंद करा"
                          ) : language === "hi" ? (
                            "संग्रहीत करें"
                          ) : (
                            "Archive"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(a)}
                          aria-label={language === "mr" ? "सूचना हटवा" : language === "hi" ? "सलाह हटाएं" : "Delete Advisory"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-semibold text-foreground text-sm">{a.title}</h4>
                      {a.content && <p className="text-xs text-muted-foreground leading-relaxed">{a.content}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-muted-foreground border-t border-border/40">
                      <span>{a.created_at ? formatDate(a.created_at, language) : a.date}</span>
                      {a.created_by_name && (
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-primary/70" />
                          {a.created_by_name}
                        </span>
                      )}
                      {typeof a.target_farmers_count === "number" && (
                        <span className="inline-flex items-center gap-1 text-primary font-medium">
                          <Users className="w-3 h-3" />
                          {language === "mr"
                            ? `${a.target_farmers_count} शेतकऱ्यांपर्यंत पोहोच`
                            : language === "hi"
                              ? `${a.target_farmers_count} किसानों तक पहुंच`
                              : `Reaches ${a.target_farmers_count} ${a.target_farmers_count === 1 ? "farmer" : "farmers"}`}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Edit Advisory Dialog */}
        <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card pr-7">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "सूचना संपादित करा"
                  : language === "hi"
                    ? "सूचना संपादित करें"
                    : "Edit Advisory"}
              </DialogTitle>
              <DialogDescription>
                {editTarget
                  ? `ADV-${editTarget.id} · ${editTarget.district_label || editTarget.district}`
                  : ""}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <Label className="text-xs font-semibold mb-1.5 block">
                  {language === "mr" ? "सल्ला प्रकार" : language === "hi" ? "सलाह प्रकार" : "Alert Type"}
                </Label>
                <Select value={editType} onValueChange={setEditType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADVISORY_TYPE_OPTIONS.map((tp) => (
                      <SelectItem key={tp.value} value={tp.value}>
                        {tp[language] || tp.en}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1.5 block">
                  {language === "mr" ? "शीर्षक" : language === "hi" ? "शीर्षक" : "Advisory Headline"}
                </Label>
                <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} minLength={3} required />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold mb-1.5 block">
                    {language === "mr" ? "जिल्हा" : language === "hi" ? "जिला" : "Target District"}
                  </Label>
                  <Select value={editDistrict} onValueChange={setEditDistrict}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      <SelectItem value="All Maharashtra">
                        {language === "mr" ? "संपूर्ण महाराष्ट्र" : language === "hi" ? "पूरा महाराष्ट्र" : "All Maharashtra"}
                      </SelectItem>
                      {MAHARASHTRA_DISTRICTS_LIST.map((d) => (
                        <SelectItem key={d.key} value={d.en}>
                          {d[language] || d.en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-semibold mb-1.5 block">
                    {language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Target Crop"}
                  </Label>
                  <Select value={editCrop} onValueChange={setEditCrop}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      <SelectItem value="All Crops">
                        {language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"}
                      </SelectItem>
                      {cropCatalog.map((c) => (
                        <SelectItem key={c.key} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1.5 block">
                  {language === "mr" ? "सविस्तर मार्गदर्शन" : language === "hi" ? "विस्तृत मार्गदर्शन" : "Detailed Instructions"}
                </Label>
                <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={4} />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                  {t("common.cancel", "Cancel")}
                </Button>
                <Button type="submit" disabled={editSaving} className="gap-1.5">
                  {editSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {language === "mr" ? "बदल जतन करा" : language === "hi" ? "बदलाव सहेजें" : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Advisory Confirmation AlertDialog */}
        <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {language === "mr"
                  ? "सूचना कायमची हटवायची का?"
                  : language === "hi"
                    ? "क्या यह सलाह हमेशा के लिए हटाएं?"
                    : "Delete advisory permanently?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {language === "mr"
                  ? `"${deleteTarget?.title || ""}" ही सूचना डेटाबेसमधून काढली जाईल आणि शेतकऱ्यांच्या पोर्टलवरूनही हटेल.`
                  : language === "hi"
                    ? `"${deleteTarget?.title || ""}" डेटाबेस से हटा दी जाएगी और किसान पोर्टल पर दिखना बंद हो जाएगी।`
                    : `"${deleteTarget?.title || ""}" will be permanently removed from the database and farmer dashboards.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>{t("common.cancel", "Cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={executeDelete}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                {language === "mr" ? "होय, हटवा" : language === "hi" ? "हां, हटाएं" : "Yes, Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  )
}

export default function AdminAdvisoriesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>}>
      <AdminAdvisoriesInner />
    </Suspense>
  )
}
