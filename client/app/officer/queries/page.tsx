"use client"

import { useState, useEffect, useCallback, useMemo, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { OfficerLayout } from "@/components/officer/officer-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  MessageSquare,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Search,
  Download,
  Phone,
  MapPin,
  Sprout,
  Eye,
  Volume2,
  VolumeX,
  UserCheck,
  Sparkles,
  AlertCircle,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Bell,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"
import { useSpeechTts } from "@/lib/use-speech-tts"

interface TicketItem {
  id: number
  farmer_id: number
  farmer_name?: string | null
  farmer_phone?: string | null
  farmer_taluka?: string | null
  farmer_village?: string | null
  farmer_land_acres?: number | null
  farmer_soil_type_label?: string | null
  farmer_crops?: string[]
  assigned_officer_id?: number | null
  assigned_officer_name?: string | null
  assigned_officer_department_id?: string | null
  crop: string
  crop_label?: string | null
  subject: string
  status: string
  status_label?: string | null
  image_url?: string | null
  description?: string | null
  district?: string | null
  district_label?: string | null
  officer_response?: string | null
  created_at?: string | null
}

const escapeCsv = (v: unknown) => {
  const s = String(v ?? "")
  return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
}

const PAGE_SIZE = 8

function OfficerQueriesContent() {
  const { language, t } = useLanguage()
  const searchParams = useSearchParams()
  const focusTicketId = searchParams.get("ticket")
  const shouldReduceMotion = useReducedMotion()
  const { speakingId, speak, stop } = useSpeechTts(language)

  const [tickets, setTickets] = useState<TicketItem[]>([])
  const [officerInfo, setOfficerInfo] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")
  const [tabFilter, setTabFilter] = useState<"all" | "assigned" | "district_pending" | "resolved">("all")
  const [cropFilter, setCropFilter] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)

  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({})
  const [submittingId, setSubmittingId] = useState<number | null>(null)
  const [claimingId, setClaimingId] = useState<number | null>(null)
  const [savedNoticeId, setSavedNoticeId] = useState<number | null>(null)
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const [tkts, ov] = await Promise.all([
        apiClient.getConsultationTickets(language),
        apiClient.getOfficerOverview(language).catch(() => null),
      ])
      const list = Array.isArray(tkts) ? tkts : []
      setTickets(list)
      if (ov?.officer) setOfficerInfo(ov.officer)
      setReplyTexts((prev) => {
        const next = { ...prev }
        list.forEach((item: TicketItem) => {
          if (next[item.id] === undefined && item.officer_response) {
            next[item.id] = item.officer_response
          }
        })
        return next
      })
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "शेतकरी प्रश्न लोड करता आले नाहीत."
            : language === "hi"
              ? "किसान सवाल लोड नहीं हो सके।"
              : "Could not load consultation tickets.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadData()
  }, [loadData])

  const myId = officerInfo?.id
  const myDist = (officerInfo?.district || "").trim().toLowerCase()

  const cropOptions = useMemo(() => {
    const map = new Map<string, string>()
    tickets.forEach((tk) => {
      if (tk.crop && !map.has(tk.crop)) {
        map.set(tk.crop, tk.crop_label || tk.crop)
      }
    })
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }))
  }, [tickets])

  const filteredTickets = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase()
    return tickets.filter((tk) => {
      const lowStatus = (tk.status || "pending").toLowerCase()
      const isResolved = lowStatus === "resolved" || lowStatus === "answered" || lowStatus === "closed"
      const matchesDist = myDist && (tk.district || "").trim().toLowerCase() === myDist

      if (tabFilter === "assigned" && tk.assigned_officer_id !== myId) return false
      if (tabFilter === "district_pending" && (isResolved || tk.assigned_officer_id || (myDist && !matchesDist))) return false
      if (tabFilter === "resolved" && !isResolved) return false
      if (cropFilter !== "all" && tk.crop !== cropFilter) return false

      if (focusTicketId && String(tk.id) === focusTicketId && !needle && tabFilter === "all" && cropFilter === "all") {
        return true
      }
      if (!needle) return true
      const hay = [
        `TKT-${tk.id}`,
        tk.farmer_name,
        tk.farmer_phone,
        tk.farmer_taluka,
        tk.farmer_village,
        tk.district_label || tk.district,
        tk.crop_label || tk.crop,
        tk.subject,
        tk.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return hay.includes(needle)
    })
  }, [tickets, tabFilter, cropFilter, searchTerm, myId, myDist, focusTicketId])

  useEffect(() => {
    setCurrentPage(1)
  }, [tabFilter, cropFilter, searchTerm])

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTickets = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredTickets.slice(start, start + PAGE_SIZE)
  }, [filteredTickets, safePage])

  const handleSubmitReply = async (ticketId: number, statusValue: "in_progress" | "resolved") => {
    const text = (replyTexts[ticketId] || "").trim()
    if (text.length < 4) {
      setErrorMsg(
        language === "mr"
          ? "कृपया सविस्तर कृषी उपाय लिहा (किमान ४ अक्षरे)."
          : language === "hi"
            ? "कृपया स्पष्ट कृषि सलाह लिखें (कम से कम 4 अक्षर)।"
            : "Please write a clear agronomic response (at least 4 characters)."
      )
      return
    }
    try {
      setSubmittingId(ticketId)
      setErrorMsg("")
      await apiClient.reviewTicket(ticketId, text, statusValue)
      setSavedNoticeId(ticketId)
      setTimeout(() => setSavedNoticeId(null), 3500)
      await loadData()
      window.dispatchEvent(new Event("officerUpdated"))
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to submit consultation response")
    } finally {
      setSubmittingId(null)
    }
  }

  const handleClaimTicket = async (ticketId: number) => {
    try {
      setClaimingId(ticketId)
      setErrorMsg("")
      await apiClient.claimConsultationTicket(ticketId, language)
      await loadData()
      window.dispatchEvent(new Event("officerUpdated"))
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not claim consultation ticket")
    } finally {
      setClaimingId(null)
    }
  }

  const replyTemplates = [
    {
      label: language === "mr" ? "सेंद्रिय व कॉपर फवारणी" : language === "hi" ? "जैविक व कॉपर छिड़काव" : "Copper + Neem Spray",
      text:
        language === "mr"
          ? "रोगग्रस्त पाने काढून नष्ट करा. सकाळी किंवा संध्याकाळी कॉपर ऑक्सिक्लोराईड २.५ ग्रॅम + नीम तेल ३ मिली प्रति लिटर पाण्यात मिसळून फवारणी करा."
          : language === "hi"
            ? "संक्रमित पत्तियां हटाकर नष्ट करें। सुबह या शाम कॉपर ऑक्सीक्लोराइड 2.5 ग्राम + नीम तेल 3 मिली प्रति लीटर पानी में मिलाकर छिड़काव करें।"
            : "Prune heavily infected leaves cleanly. Spray Copper Oxychloride 2.5g/L + Neem Oil 3ml/L during calm morning/evening hours and repeat after 10 days.",
    },
    {
      label: language === "mr" ? "माती व ड्रेचिंग सल्ला" : language === "hi" ? "मिट्टी व ड्रेन्चिंग सलाह" : "Root Drench & Nutrition",
      text:
        language === "mr"
          ? "मुळांजवळ अतिरिक्त पाणी साचू देऊ नका. ट्रायकोडर्मा ५ ग्रॅम प्रति लिटर पाण्यात मिसळून झाडांच्या बुंध्याशी आळवणी (drenching) करा आणि १९:१९:१९ खताचा संतुलित डोस द्या."
          : language === "hi"
            ? "जड़ों के पास पानी जमा न होने दें। ट्राइकोडर्मा 5 ग्राम प्रति लीटर पानी का घोल जड़ों के पास डालें (ड्रेन्चिंग) और संतुलित NPK 19:19:19 दें।"
            : "Ensure proper field drainage around roots. Apply Trichoderma viride 5g/L root drench and balance macro-nutrients based on Soil Health Card.",
    },
    {
      label: language === "mr" ? "स्पष्ट फोटो मागवा" : language === "hi" ? "साफ फोटो मांगें" : "Request Close-up Photo",
      text:
        language === "mr"
          ? "अचूक निदानासाठी कृपया दिवसाच्या उजेडात प्रभावित पानाच्या पुढील व मागील बाजूचा स्पष्ट फोटो पुन्हा पाठवा."
          : language === "hi"
            ? "सटीक पहचान के लिए कृपया दिन की रोशनी में प्रभावित पत्ती के आगे और पीछे की साफ़ तस्वीर भेजें।"
            : "For an exact dosage check, please upload a bright close-up photo showing both sides of the affected leaves and stem.",
    },
  ]

  const exportCSV = () => {
    if (filteredTickets.length === 0) return
    const headers = [
      "Ticket ID",
      "Farmer",
      "Phone",
      "District",
      "Taluka",
      "Village",
      "Crop",
      "Subject",
      "Question",
      "Status",
      "Officer Response",
      "Created At",
    ]
    const rows = filteredTickets.map((q) => [
      `TKT-${q.id}`,
      escapeCsv(q.farmer_name || `Farmer #${q.farmer_id}`),
      escapeCsv(q.farmer_phone),
      escapeCsv(q.district_label || q.district),
      escapeCsv(q.farmer_taluka),
      escapeCsv(q.farmer_village),
      escapeCsv(q.crop_label || q.crop),
      escapeCsv(q.subject),
      escapeCsv(q.description),
      escapeCsv(q.status_label || q.status),
      escapeCsv(q.officer_response),
      escapeCsv(q.created_at ? q.created_at.slice(0, 10) : ""),
    ])
    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `officer-consultations-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const assignedCount = tickets.filter((t) => t.assigned_officer_id === myId).length
  const unassignedDistrictCount = tickets.filter((t) => {
    const low = (t.status || "pending").toLowerCase()
    const isResolved = low === "resolved" || low === "answered" || low === "closed"
    const matchesDist = !myDist || (t.district || "").trim().toLowerCase() === myDist
    return !isResolved && !t.assigned_officer_id && matchesDist
  }).length
  const inProgressCount = tickets.filter((t) => (t.status || "").toLowerCase() === "in_progress").length
  const resolvedCount = tickets.filter((t) =>
    ["resolved", "answered", "closed"].includes((t.status || "").toLowerCase())
  ).length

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
                  {language === "mr" ? "शेतकरी सल्ला कक्ष" : language === "hi" ? "किसान परामर्श डेस्क" : "Consultation Desk"}
                </Badge>
                {officerInfo?.district_label && (
                  <Badge variant="secondary" className="text-xs">
                    {officerInfo.district_label}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr" ? "शेतकरी प्रश्न व उपाय" : language === "hi" ? "किसान सवाल व उपचार सलाह" : "Farmer Consultations"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "शेतकऱ्यांचे फोटो व लक्षणे तपासा आणि अचूक सेंद्रिय/रासायनिक उपाय लिहा."
                  : language === "hi"
                    ? "किसानों द्वारा भेजे गए फोटो और लक्षण जांचें तथा स्पष्ट उपचार सलाह लिखें।"
                    : "Inspect farmer photos and symptoms, claim open district questions, and send actionable treatment replies."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadData}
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
                disabled={filteredTickets.length === 0}
                className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/officer/advisories">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <Bell className="w-4 h-4" />
                  {language === "mr" ? "जिल्हा सूचना" : language === "hi" ? "जिला सूचना" : "Send Alert"}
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
            <Button size="sm" variant="outline" onClick={loadData}>
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "मला नेमलेले" : language === "hi" ? "मुझे सौंपे गए" : "Assigned to Me"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : assignedCount}</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "प्रतीक्षेत (जिल्हा)" : language === "hi" ? "प्रतीक्षारत (जिला)" : "Open in District"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-2">
                {loading ? "—" : unassignedDistrictCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "तपासणी सुरू" : language === "hi" ? "प्रक्रियाधीन" : "In Progress"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : inProgressCount}</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सोडवलेले" : language === "hi" ? "सुलझाए गए" : "Resolved"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600 mt-2">{loading ? "—" : resolvedCount}</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "all", label: language === "mr" ? `सर्व (${tickets.length})` : language === "hi" ? `सभी (${tickets.length})` : `All (${tickets.length})` },
                { key: "assigned", label: language === "mr" ? `माझ्याकडील (${assignedCount})` : language === "hi" ? `मेरे (${assignedCount})` : `Assigned (${assignedCount})` },
                { key: "district_pending", label: language === "mr" ? `जिल्हा प्रतीक्षेत (${unassignedDistrictCount})` : language === "hi" ? `जिला लंबित (${unassignedDistrictCount})` : `District Open (${unassignedDistrictCount})` },
                { key: "resolved", label: language === "mr" ? `सोडवलेले (${resolvedCount})` : language === "hi" ? `सुलझाए (${resolvedCount})` : `Resolved (${resolvedCount})` },
              ].map((tab) => (
                <Button
                  key={tab.key}
                  size="sm"
                  variant={tabFilter === tab.key ? "default" : "outline"}
                  onClick={() => setTabFilter(tab.key as any)}
                  className="rounded-xl text-xs"
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    language === "mr"
                      ? "TKT क्रमांक, शेतकरी नाव, गाव किंवा पीक शोधा..."
                      : language === "hi"
                        ? "TKT नंबर, किसान नाम, गाँव या फसल खोजें..."
                        : "Search TKT ID, farmer name, village, or subject..."
                  }
                  className="pl-9 pr-8"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <Select value={cropFilter} onValueChange={setCropFilter}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"} />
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
          </CardContent>
        </Card>

        {/* Tickets List */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-44 w-full rounded-2xl" />
            ))}
          </div>
        ) : paginatedTickets.length === 0 ? (
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm p-6">
            <EmptyState
              icon={MessageSquare}
              title={language === "mr" ? "कोणतेही प्रश्न आढळले नाहीत" : language === "hi" ? "कोई सवाल नहीं मिला" : "No matching farmer consultations"}
              description={
                language === "mr"
                  ? "फिल्टर बदलून पहा किंवा नवीन प्रश्न येण्याची प्रतीक्षा करा."
                  : language === "hi"
                    ? "फ़िल्टर बदलकर देखें या नए सवालों का इंतज़ार करें।"
                    : "Try clearing filters or wait for farmers in your district to ask questions."
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {paginatedTickets.map((q) => {
              const isHighlighted = focusTicketId && String(q.id) === focusTicketId
              const isResolved = ["resolved", "answered", "closed"].includes((q.status || "").toLowerCase())
              const speechKey = `tkt-${q.id}`
              const spokenText = `${q.crop_label || q.crop}. ${q.subject}. ${q.description || ""}`
              return (
                <Card
                  key={q.id}
                  className={`border-border/60 bg-card/85 rounded-2xl shadow-sm transition-all ${
                    isHighlighted ? "ring-2 ring-primary border-primary" : ""
                  }`}
                >
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            TKT-{q.id}
                          </Badge>
                          <Badge variant="secondary" className="gap-1 text-xs">
                            <Sprout className="w-3 h-3 text-primary" />
                            {q.crop_label || q.crop}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              isResolved
                                ? "text-xs border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "text-xs border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            }
                          >
                            {q.status_label || q.status}
                          </Badge>
                          {q.assigned_officer_id === myId ? (
                            <Badge className="text-xs bg-primary/15 text-primary border-0">
                              {language === "mr" ? "तुम्हाला नेमलेले" : language === "hi" ? "आपको आवंटित" : "Assigned to You"}
                            </Badge>
                          ) : !q.assigned_officer_id && !isResolved ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={claimingId === q.id}
                              onClick={() => handleClaimTicket(q.id)}
                              className="h-6 px-2.5 text-[11px] rounded-full border-primary/40 text-primary hover:bg-primary/10"
                            >
                              {claimingId === q.id ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <UserCheck className="w-3 h-3 mr-1" />
                              )}
                              {language === "mr" ? "हे प्रकरण घ्या" : language === "hi" ? "यह सवाल लें" : "Claim Ticket"}
                            </Button>
                          ) : q.assigned_officer_name ? (
                            <Badge variant="outline" className="text-xs text-muted-foreground">
                              {q.assigned_officer_name}
                            </Badge>
                          ) : null}
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-base sm:text-lg font-bold text-foreground">{q.subject}</h3>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => (speakingId === speechKey ? stop() : speak(speechKey, spokenText))}
                            className="shrink-0 text-xs gap-1"
                          >
                            {speakingId === speechKey ? <VolumeX className="w-4 h-4 text-primary" /> : <Volume2 className="w-4 h-4" />}
                            <span className="hidden sm:inline">
                              {speakingId === speechKey
                                ? (language === "mr" ? "थांबवा" : language === "hi" ? "रोकें" : "Stop")
                                : (language === "mr" ? "ऐका" : language === "hi" ? "सुनें" : "Listen")}
                            </span>
                          </Button>
                        </div>

                        {q.description && (
                          <p className="text-sm text-muted-foreground whitespace-pre-line">{q.description}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">{q.farmer_name || `Farmer #${q.farmer_id}`}</span>
                          {q.farmer_phone && (
                            <a href={`tel:${q.farmer_phone}`} className="inline-flex items-center gap-1 hover:text-primary">
                              <Phone className="w-3 h-3" />
                              {q.farmer_phone}
                            </a>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {[q.farmer_village, q.farmer_taluka, q.district_label || q.district].filter(Boolean).join(", ")}
                          </span>
                          <span>{formatDate(q.created_at, language)}</span>
                        </div>

                        {(q.farmer_land_acres != null || q.farmer_soil_type_label || (q.farmer_crops && q.farmer_crops.length > 0)) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {q.farmer_land_acres != null && (
                              <Badge variant="outline" className="text-[11px] bg-background/70">
                                {q.farmer_land_acres} {language === "mr" ? "एकर" : language === "hi" ? "एकड़" : "Acres"}
                              </Badge>
                            )}
                            {q.farmer_soil_type_label && (
                              <Badge variant="outline" className="text-[11px] bg-background/70">
                                {q.farmer_soil_type_label}
                              </Badge>
                            )}
                            {q.farmer_crops && q.farmer_crops.length > 0 && (
                              <Badge variant="secondary" className="text-[11px]">
                                {q.farmer_crops.slice(0, 3).join(", ")}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>

                      {q.image_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewImage({ url: q.image_url!, title: q.subject })}
                          className="group relative w-28 h-28 rounded-xl overflow-hidden border border-border/60 shrink-0 cursor-pointer"
                        >
                          <img src={q.image_url} alt={q.subject} className="w-full h-full object-cover" />
                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs gap-1">
                            <Eye className="w-3.5 h-3.5" />
                            {language === "mr" ? "पहा" : language === "hi" ? "देखें" : "View"}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Officer Reply Composer */}
                    <div className="pt-3 border-t border-border/60 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground mr-1">
                          {language === "mr" ? "त्वरित नमुना:" : language === "hi" ? "त्वरित टेम्पलेट:" : "Quick draft:"}
                        </span>
                        {replyTemplates.map((tpl, tidx) => (
                          <button
                            key={tidx}
                            type="button"
                            onClick={() => setReplyTexts((prev) => ({ ...prev, [q.id]: tpl.text }))}
                            className="text-[11px] px-2.5 py-1 rounded-full border border-border/70 bg-background/70 hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
                          >
                            + {tpl.label}
                          </button>
                        ))}
                      </div>
                      <Textarea
                        rows={3}
                        value={replyTexts[q.id] ?? ""}
                        onChange={(e) => setReplyTexts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={
                          language === "mr"
                            ? "शेतकऱ्यासाठी निदान, सेंद्रिय व रासायनिक फवारणीचे अचूक प्रमाण लिहा..."
                            : language === "hi"
                              ? "किसान के लिए रोग पहचान, जैविक व रासायनिक दवा की सटीक मात्रा लिखें..."
                              : "Write clear diagnosis, organic + chemical spray dosage, and preventive steps..."
                        }
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          {savedNoticeId === q.id && (
                            <span className="text-xs font-medium text-emerald-600 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {language === "mr" ? "सल्ला शेतकऱ्यापर्यंत पोहोचला!" : language === "hi" ? "सलाह किसान तक पहुँच गई!" : "Response saved & sent to farmer!"}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={submittingId === q.id}
                            onClick={() => handleSubmitReply(q.id, "in_progress")}
                          >
                            {submittingId === q.id && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                            {language === "mr" ? "तपासणी सुरू ठेवा" : language === "hi" ? "प्रक्रिया में रखें" : "Save Progress"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={submittingId === q.id}
                            onClick={() => handleSubmitReply(q.id, "resolved")}
                            className="gap-1.5"
                          >
                            {submittingId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            {language === "mr" ? "उपाय पाठवा (पूर्ण करा)" : language === "hi" ? "सलाह भेजें (समाप्त करें)" : "Send Reply & Resolve"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
            <span>
              {language === "mr" ? `पान ${safePage} / ${totalPages}` : language === "hi" ? `पृष्ठ ${safePage} / ${totalPages}` : `Page ${safePage} of ${totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setCurrentPage((p) => p - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setCurrentPage((p) => p + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        <Dialog open={!!previewImage} onOpenChange={(o) => !o && setPreviewImage(null)}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{previewImage?.title}</DialogTitle>
              <DialogDescription>
                {language === "mr" ? "शेतकऱ्याने जोडलेला पिकाचा फोटो" : language === "hi" ? "किसान द्वारा भेजी गई फसल की तस्वीर" : "Field leaf/crop photo uploaded by farmer"}
              </DialogDescription>
            </DialogHeader>
            {previewImage && (
              <img src={previewImage.url} alt={previewImage.title} className="w-full max-h-[70vh] object-contain rounded-xl border" />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </OfficerLayout>
  )
}

export default function OfficerQueriesPage() {
  return (
    <Suspense fallback={null}>
      <OfficerQueriesContent />
    </Suspense>
  )
}
