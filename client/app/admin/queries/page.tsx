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
  Search,
  MessageSquare,
  Clock,
  CheckCircle2,
  RefreshCw,
  UserCheck,
  Send,
  Eye,
  Phone,
  MapPin,
  Loader2,
  ShieldCheck,
  Download,
  Sparkles,
  AlertCircle,
  X,
  SlidersHorizontal,
  Users,
  ExternalLink,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

interface ConsultationTicketRow {
  id: number
  farmer_id: number
  farmer_name?: string | null
  farmer_phone?: string | null
  farmer_taluka?: string | null
  farmer_village?: string | null
  assigned_officer_id?: number | null
  assigned_officer_name?: string | null
  assigned_officer_department_id?: string | null
  crop: string
  crop_label?: string | null
  subject: string
  status: string
  status_label?: string | null
  image_url?: string | null
  description: string
  district?: string | null
  district_label?: string | null
  officer_response?: string | null
  created_at?: string | null
  updated_at?: string | null
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "")
  return `"${s.replace(/"/g, '""')}"`
}

function AdminQueriesInner() {
  const { t, language } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const searchParams = useSearchParams()
  const officerParam = searchParams.get("officer")

  const [tickets, setTickets] = useState<ConsultationTicketRow[]>([])
  const [officers, setOfficers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [districtFilter, setDistrictFilter] = useState("all")
  const [officerFilter, setOfficerFilter] = useState(
    officerParam && /^\d+$/.test(officerParam) ? officerParam : "all"
  )
  const [sortBy, setSortBy] = useState("newest")
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 15

  // Triage Modal
  const [selectedTicket, setSelectedTicket] = useState<ConsultationTicketRow | null>(null)
  const [assignOfficerId, setAssignOfficerId] = useState<string>("unassigned")
  const [assigning, setAssigning] = useState(false)
  const [replyText, setReplyText] = useState("")
  const [replyStatus, setReplyStatus] = useState<"resolved" | "in_progress">("resolved")
  const [submittingReply, setSubmittingReply] = useState(false)
  const [actionMsg, setActionMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [tRes, oRes] = await Promise.all([
        apiClient.getConsultationTickets(language),
        apiClient.getAdminOfficers(language).catch(() => ({ officers: [] })),
      ])
      setTickets(Array.isArray(tRes) ? tRes : [])
      const staff = (oRes?.officers || []).filter((u: any) => u.role === "officer" && u.is_active)
      setOfficers(staff)
    } catch (e: any) {
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "शेतकरी प्रश्न लोड करण्यात अडचण आली."
            : language === "hi"
              ? "किसान सवाल लोड करने में समस्या आई।"
              : "Could not load farmer consultation questions.")
      )
      setTickets([])
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openTriage = (ticket: ConsultationTicketRow) => {
    setSelectedTicket(ticket)
    setAssignOfficerId(ticket.assigned_officer_id ? String(ticket.assigned_officer_id) : "unassigned")
    setReplyText(ticket.officer_response || "")
    setReplyStatus((ticket.status || "").toLowerCase() === "in_progress" ? "in_progress" : "resolved")
    setActionMsg(null)
  }

  const handleAssignOfficer = async (val: string) => {
    if (!selectedTicket) return
    setAssignOfficerId(val)
    setAssigning(true)
    setActionMsg(null)
    try {
      const targetId = val === "unassigned" ? null : Number(val)
      const updated = await apiClient.assignConsultationTicket(selectedTicket.id, targetId)
      setSelectedTicket((prev) => (prev ? { ...prev, ...updated } : updated))
      setTickets((prev) => prev.map((tk) => (tk.id === updated.id ? { ...tk, ...updated } : tk)))
      window.dispatchEvent(new Event("adminUpdated"))
      setActionMsg({
        type: "ok",
        text:
          language === "mr"
            ? "कृषी अधिकारी नेमणूक जतन करण्यात आली."
            : language === "hi"
              ? "कृषि अधिकारी आवंटन सहेजा गया।"
              : "Extension Officer assignment updated.",
      })
    } catch (e: any) {
      setActionMsg({
        type: "err",
        text: e?.message || "Assignment failed",
      })
    } finally {
      setAssigning(false)
    }
  }

  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTicket || !replyText.trim()) return
    setSubmittingReply(true)
    setActionMsg(null)
    try {
      const updated = await apiClient.reviewTicket(selectedTicket.id, replyText.trim(), replyStatus)
      setSelectedTicket((prev) => (prev ? { ...prev, ...updated } : updated))
      setTickets((prev) => prev.map((tk) => (tk.id === updated.id ? { ...tk, ...updated } : tk)))
      window.dispatchEvent(new Event("adminUpdated"))
      setActionMsg({
        type: "ok",
        text:
          replyStatus === "resolved"
            ? language === "mr"
              ? "तज्ज्ञ सल्ला जतन केला आणि प्रश्न सोडवला गेला!"
              : language === "hi"
                ? "विशेषज्ञ सलाह सहेजी गई और सवाल सुलझाया गया!"
                : "Prescription saved and question marked resolved."
            : language === "mr"
              ? "प्राथमिक नोंद जतन केली (प्रतीक्षेत/कार्यवाहीत)."
              : language === "hi"
                ? "प्राथमिक उत्तर सहेजा गया (प्रक्रिया में)।"
                : "Reply saved while keeping ticket in progress.",
      })
    } catch (e: any) {
      setActionMsg({
        type: "err",
        text: e?.message || "Failed to save prescription",
      })
    } finally {
      setSubmittingReply(false)
    }
  }

  const districtOptions = useMemo(() => {
    const map = new Map<string, string>()
    tickets.forEach((tk) => {
      const key = (tk.district || "Maharashtra").trim()
      if (key && !map.has(key)) {
        map.set(key, tk.district_label || key)
      }
    })
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [tickets])

  const filteredQueries = useMemo(() => {
    const term = searchTerm.toLowerCase().trim()
    const list = tickets.filter((q) => {
      const st = (q.status || "pending").toLowerCase()
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "resolved" && (st === "resolved" || st === "answered")) ||
        (statusFilter === "in_progress" && st === "in_progress") ||
        (statusFilter === "pending" && (st === "pending" || st === "open"))
      if (!matchesStatus) return false

      const dKey = (q.district || "Maharashtra").trim()
      if (districtFilter !== "all" && dKey !== districtFilter) return false

      if (officerFilter === "unassigned" && q.assigned_officer_id) return false
      if (
        officerFilter !== "all" &&
        officerFilter !== "unassigned" &&
        String(q.assigned_officer_id || "") !== officerFilter
      ) {
        return false
      }

      if (!term) return true
      return (
        (q.farmer_name && q.farmer_name.toLowerCase().includes(term)) ||
        (q.farmer_phone && q.farmer_phone.includes(term)) ||
        (q.district && q.district.toLowerCase().includes(term)) ||
        (q.district_label && q.district_label.toLowerCase().includes(term)) ||
        (q.crop && q.crop.toLowerCase().includes(term)) ||
        (q.crop_label && q.crop_label.toLowerCase().includes(term)) ||
        (q.subject && q.subject.toLowerCase().includes(term)) ||
        (q.assigned_officer_name && q.assigned_officer_name.toLowerCase().includes(term)) ||
        (q.id && (`tkt-${q.id}`.includes(term) || String(q.id).includes(term)))
      )
    })

    const sorted = [...list]
    if (sortBy === "oldest") {
      sorted.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0
        return tA - tB
      })
    } else if (sortBy === "pending_first") {
      const rank = (s?: string) => {
        const low = (s || "pending").toLowerCase()
        if (low === "pending" || low === "open") return 0
        if (low === "in_progress") return 1
        return 2
      }
      sorted.sort((a, b) => rank(a.status) - rank(b.status))
    } else {
      sorted.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0
        return tB - tA
      })
    }
    return sorted
  }, [tickets, searchTerm, statusFilter, districtFilter, officerFilter, sortBy])

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "all" ||
    districtFilter !== "all" ||
    officerFilter !== "all"

  const resetFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setDistrictFilter("all")
    setOfficerFilter("all")
    setCurrentPage(1)
  }

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter, districtFilter, officerFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredQueries.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedQueries = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredQueries.slice(start, start + PAGE_SIZE)
  }, [filteredQueries, safePage])

  const resolvedCount = tickets.filter((t) => ["resolved", "answered"].includes((t.status || "").toLowerCase())).length
  const assignedCount = tickets.filter((t) => (t.status || "").toLowerCase() === "in_progress").length
  const pendingCount = tickets.filter((t) => ["pending", "open", ""].includes((t.status || "").toLowerCase())).length
  const unassignedCount = tickets.filter(
    (t) => !t.assigned_officer_id && !["resolved", "answered", "closed"].includes((t.status || "").toLowerCase())
  ).length
  const resolvedPct = tickets.length > 0 ? Math.round((resolvedCount / tickets.length) * 100) : 0

  const exportCSV = () => {
    if (filteredQueries.length === 0) return
    const headers = [
      "Ticket ID",
      "Farmer Name",
      "Phone",
      "District",
      "Taluka",
      "Village",
      "Crop",
      "Subject",
      "Description",
      "Assigned Officer",
      "Status",
      "Officer Response",
      "Created At",
    ]
    const rows = filteredQueries.map((q) => [
      `TKT-${q.id}`,
      escapeCsvCell(q.farmer_name || `Farmer #${q.farmer_id}`),
      escapeCsvCell(q.farmer_phone),
      escapeCsvCell(q.district_label || q.district),
      escapeCsvCell(q.farmer_taluka),
      escapeCsvCell(q.farmer_village),
      escapeCsvCell(q.crop_label || q.crop),
      escapeCsvCell(q.subject),
      escapeCsvCell(q.description),
      escapeCsvCell(q.assigned_officer_name || "Unassigned"),
      escapeCsvCell(q.status_label || q.status),
      escapeCsvCell(q.officer_response),
      escapeCsvCell(q.created_at ? q.created_at.slice(0, 10) : ""),
    ])
    const csvString = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `krishimitra_farmer_questions_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const getLocalizedStatusLabel = (q: ConsultationTicketRow) => {
    if (q.status_label) return q.status_label
    const st = (q.status || "pending").toLowerCase()
    if (st === "resolved" || st === "answered") return t("statuses.resolved", "Resolved")
    if (st === "in_progress") return language === "mr" ? "नेमलेले" : language === "hi" ? "आवंटित" : "Assigned"
    return t("statuses.pending", "Pending")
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
                  {language === "mr"
                    ? "शेतकरी प्रश्न निवारण"
                    : language === "hi"
                      ? "किसान प्रश्न प्रबंधन"
                      : "Farmer Questions"}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {language === "mr"
                    ? "प्रशासक व कृषी अधिकारी"
                    : language === "hi"
                      ? "एडमिन व कृषि अधिकारी"
                      : "Admin Triage Desk"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr"
                  ? "शेतकऱ्यांनी विचारलेले प्रश्न"
                  : language === "hi"
                    ? "किसानों द्वारा पूछे गए सवाल"
                    : "Farmer Questions & Support"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "शेतकऱ्यांचे प्रश्न पहा, जिल्हा अधिकाऱ्यांकडे नेमा किंवा थेट उपाय लिहा."
                  : language === "hi"
                    ? "किसानों के सवाल देखें, जिला अधिकारी को सौंपें या सीधा समाधान लिखें।"
                    : "Review farmer questions, assign them to an Agricultural Officer, or reply directly."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchData}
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
                disabled={filteredQueries.length === 0}
                className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Link href="/admin/officers">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <UserCheck className="w-4 h-4" />
                  {t("admin.officersLink", "Agricultural Officers")}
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
            <Button size="sm" variant="outline" onClick={fetchData} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* 4 Real KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "एकूण प्रश्न" : language === "hi" ? "कुल सवाल" : "Total Questions"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-foreground">{tickets.length}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${officers.length} सक्रिय अधिकारी उपलब्ध`
                    : language === "hi"
                      ? `${officers.length} सक्रिय अधिकारी उपलब्ध`
                      : `${officers.length} active officers ready`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "प्रतीक्षेत प्रश्न" : language === "hi" ? "प्रतीक्षारत सवाल" : "Waiting Review"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-amber-600">{pendingCount}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${unassignedCount} अधिकारी नेमणूक बाकी`
                    : language === "hi"
                      ? `${unassignedCount} बिना अधिकारी आवंटन`
                      : `${unassignedCount} unassigned`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "अधिकाऱ्यांकडे नेमलेले" : language === "hi" ? "अधिकारी को सौंपे" : "Assigned & Active"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-foreground">{assignedCount}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? "सध्या तज्ज्ञांच्या तपासणीखाली"
                    : language === "hi"
                      ? "वर्तमान में अधिकारी जांच में"
                      : "Under active officer review"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "उत्तरे दिलेले" : language === "hi" ? "सुलझाए गए सवाल" : "Answered Questions"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">{resolvedCount}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${resolvedPct}% प्रश्न सोडवले गेले`
                    : language === "hi"
                      ? `${resolvedPct}% सवाल हल किए गए`
                      : `${resolvedPct}% resolution rate`}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Questions Directory + Filters */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant={statusFilter === "all" ? "default" : "outline"}
                  onClick={() => setStatusFilter("all")}
                  className="min-h-[36px]"
                >
                  {t("common.all", "All")} ({tickets.length})
                </Button>
                <Button
                  size="sm"
                  variant={statusFilter === "pending" ? "default" : "outline"}
                  onClick={() => setStatusFilter("pending")}
                  className="min-h-[36px]"
                >
                  {t("statuses.pending", "Pending")} ({pendingCount})
                </Button>
                <Button
                  size="sm"
                  variant={statusFilter === "in_progress" ? "default" : "outline"}
                  onClick={() => setStatusFilter("in_progress")}
                  className="min-h-[36px]"
                >
                  {language === "mr" ? "नेमलेले" : language === "hi" ? "आवंटित" : "Assigned"} ({assignedCount})
                </Button>
                <Button
                  size="sm"
                  variant={statusFilter === "resolved" ? "default" : "outline"}
                  onClick={() => setStatusFilter("resolved")}
                  className="min-h-[36px]"
                >
                  {t("statuses.resolved", "Resolved")} ({resolvedCount})
                </Button>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 px-2 text-xs text-primary">
                    <X className="w-3.5 h-3.5 mr-1" />
                    {language === "mr" ? "फिल्टर काढा" : language === "hi" ? "फ़िल्टर साफ़ करें" : "Clear"}
                  </Button>
                )}
              </div>

              <span className="text-xs text-muted-foreground">
                {language === "mr"
                  ? `${filteredQueries.length} प्रश्न दिसत आहेत`
                  : language === "hi"
                    ? `${filteredQueries.length} सवाल दिख रहे हैं`
                    : `Showing ${filteredQueries.length} ${filteredQueries.length === 1 ? "question" : "questions"}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    language === "mr"
                      ? "TKT, शेतकरी, जिल्हा, पीक किंवा विषय..."
                      : language === "hi"
                        ? "TKT, किसान, जिला, फसल या विषय..."
                        : "Search TKT, farmer, crop, subject..."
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
                    <SelectValue />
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

              <div className="lg:col-span-3">
                <Select value={officerFilter} onValueChange={setOfficerFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व अधिकारी" : language === "hi" ? "सभी अधिकारी" : "All Officers"}
                    </SelectItem>
                    <SelectItem value="unassigned">
                      {language === "mr" ? "नेमणूक बाकी" : language === "hi" ? "बिना आवंटन" : "Unassigned Only"}
                    </SelectItem>
                    {officers.map((off) => (
                      <SelectItem key={off.id} value={String(off.id)}>
                        {off.name}
                      </SelectItem>
                    ))}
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
                    <SelectItem value="pending_first">
                      {language === "mr" ? "प्रलंबित प्रथम" : language === "hi" ? "बाकी पहले" : "Pending First"}
                    </SelectItem>
                    <SelectItem value="oldest">
                      {language === "mr" ? "जुने प्रथम" : language === "hi" ? "पुराने पहले" : "Oldest First"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="space-y-3 p-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : filteredQueries.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={
                  hasActiveFilters
                    ? language === "mr"
                      ? "कोणताही प्रश्न आढळला नाही"
                      : language === "hi"
                        ? "कोई मेल खाने वाला सवाल नहीं मिला"
                        : "No matching questions found"
                    : language === "mr"
                      ? "अद्याप कोणतेही प्रश्न दाखल केलेले नाहीत"
                      : language === "hi"
                        ? "अभी कोई किसान सवाल दर्ज नहीं है"
                        : "No farmer questions submitted yet"
                }
                description={
                  hasActiveFilters
                    ? language === "mr"
                      ? "स्थिती, जिल्हा किंवा शोध फिल्टर बदलून पुन्हा पहा."
                      : language === "hi"
                        ? "स्थिति, जिला या खोज फ़िल्टर बदलकर देखें।"
                        : "Try clearing or changing your search, district, officer, or status filters."
                    : language === "mr"
                      ? "जेव्हा शेतकरी तज्ज्ञ सल्ला विचारतील तेव्हा त्यांचे सर्व प्रश्न येथे दिसतील."
                      : language === "hi"
                        ? "जब किसान विशेषज्ञ से सवाल पूछेंगे, तो सभी प्रश्न यहां दिखाई देंगे।"
                        : "When farmers ask questions from Expert Consultation, they will appear here for assignment and replies."
                }
              />
            ) : (
              <>
                {/* Mobile Card Stack (< md) */}
                <div className="md:hidden space-y-3">
                  {paginatedQueries.map((q) => {
                    const st = (q.status || "pending").toLowerCase()
                    const isResolved = st === "resolved" || st === "answered"
                    const isInProgress = st === "in_progress"
                    return (
                      <div key={q.id} className="p-4 rounded-2xl border border-border/70 bg-background/60 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-xs text-primary">TKT-{q.id}</span>
                            <p className="font-semibold text-sm text-foreground mt-0.5">{q.subject}</p>
                          </div>
                          <Badge
                            variant={isResolved ? "default" : "outline"}
                            className={
                              isResolved
                                ? "bg-emerald-600 text-white text-[11px] shrink-0"
                                : isInProgress
                                  ? "text-blue-600 border-blue-300 text-[11px] shrink-0"
                                  : "text-amber-600 border-amber-300 text-[11px] shrink-0"
                            }
                          >
                            {getLocalizedStatusLabel(q)}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{q.farmer_name || `Farmer #${q.farmer_id}`}</span>
                          <span>· {q.district_label || q.district || "Maharashtra"}</span>
                          <Badge variant="secondary" className="text-[11px]">
                            {q.crop_label || t("crops." + q.crop, q.crop)}
                          </Badge>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs">
                          <span className="text-muted-foreground truncate">
                            {q.assigned_officer_name
                              ? q.assigned_officer_name
                              : language === "mr"
                                ? "अधिकारी नेमलेले नाहीत"
                                : language === "hi"
                                  ? "अधिकारी आवंटित नहीं"
                                  : "Unassigned"}
                          </span>
                          <Button size="sm" variant="outline" onClick={() => openTriage(q)} className="h-8 text-xs gap-1 shrink-0">
                            <Eye className="w-3.5 h-3.5" />
                            {language === "mr" ? "पहा व उत्तर" : language === "hi" ? "देखें व उत्तर" : "View & Reply"}
                          </Button>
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
                        <th className="pb-3 font-medium">ID</th>
                        <th className="pb-3 font-medium">{t("roles.farmer", "Farmer")}</th>
                        <th className="pb-3 font-medium">{t("consult.cropLabel", "Crop")}</th>
                        <th className="pb-3 font-medium">{t("consult.subjectLabel", "Subject")}</th>
                        <th className="pb-3 font-medium">{t("roles.officer", "Officer")}</th>
                        <th className="pb-3 font-medium">{t("common.status", "Status")}</th>
                        <th className="pb-3 font-medium text-right">
                          {language === "mr" ? "कृती" : language === "hi" ? "कार्रवाई" : "Action"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedQueries.map((q) => {
                        const st = (q.status || "pending").toLowerCase()
                        const isResolved = st === "resolved" || st === "answered"
                        const isInProgress = st === "in_progress"
                        return (
                          <tr key={q.id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-3.5 pr-2 font-mono font-bold text-xs text-primary">
                              <div>TKT-{q.id}</div>
                              {q.created_at && (
                                <div className="font-sans font-normal text-[10px] text-muted-foreground">
                                  {formatDate(q.created_at, language)}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 pr-3">
                              <div className="font-medium text-foreground">
                                {q.farmer_name || `Farmer #${q.farmer_id}`}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {[q.farmer_village, q.farmer_taluka, q.district_label || q.district || "Maharashtra"]
                                  .filter(Boolean)
                                  .join(", ")}
                                {q.farmer_phone ? ` · ${q.farmer_phone}` : ""}
                              </div>
                            </td>
                            <td className="py-3.5 pr-2">
                              <Badge variant="secondary" className="text-xs">
                                {q.crop_label || t("crops." + q.crop, q.crop)}
                              </Badge>
                            </td>
                            <td className="py-3.5 pr-3 max-w-xs truncate text-foreground font-medium">{q.subject}</td>
                            <td className="py-3.5 pr-3 text-xs">
                              {q.assigned_officer_name ? (
                                <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                                  <UserCheck className="w-3 h-3" />
                                  {q.assigned_officer_name}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">
                                  {language === "mr" ? "अद्याप नेमलेले नाही" : language === "hi" ? "अनावंटित" : "Unassigned"}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 pr-2">
                              <Badge
                                variant={isResolved ? "default" : "outline"}
                                className={
                                  isResolved
                                    ? "bg-emerald-600 text-white text-[11px]"
                                    : isInProgress
                                      ? "text-blue-600 border-blue-300 text-[11px]"
                                      : "text-amber-600 border-amber-300 text-[11px]"
                                }
                              >
                                {isInProgress && <Clock className="w-3 h-3 mr-1" />}
                                {getLocalizedStatusLabel(q)}
                              </Badge>
                            </td>
                            <td className="py-3.5 text-right">
                              <Button size="sm" variant="outline" onClick={() => openTriage(q)} className="h-8 text-xs gap-1">
                                <Eye className="w-3.5 h-3.5" />
                                {language === "mr" ? "पहा व उत्तर द्या" : language === "hi" ? "देखें व उत्तर दें" : "View & Reply"}
                              </Button>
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
                        ? `पृष्ठ ${safePage} / ${totalPages} (एकूण ${filteredQueries.length})`
                        : language === "hi"
                          ? `पृष्ठ ${safePage} / ${totalPages} (कुल ${filteredQueries.length})`
                          : `Page ${safePage} of ${totalPages} (${filteredQueries.length} questions)`}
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

        {/* Triage & Officer Assignment Modal */}
        <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-card pr-7">
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                <DialogTitle className="text-lg">
                  TKT-{selectedTicket?.id} — {selectedTicket?.subject}
                </DialogTitle>
                {selectedTicket && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedTicket.crop_label || t("crops." + selectedTicket.crop, selectedTicket.crop)}
                  </Badge>
                )}
              </div>
              <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                <span className="font-medium text-foreground">
                  {selectedTicket?.farmer_name || `Farmer #${selectedTicket?.farmer_id}`}
                </span>
                {selectedTicket?.farmer_phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {selectedTicket.farmer_phone}
                  </span>
                )}
                {(selectedTicket?.district_label || selectedTicket?.district) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {[
                      selectedTicket.farmer_village,
                      selectedTicket.farmer_taluka,
                      selectedTicket.district_label || selectedTicket.district,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                {selectedTicket?.created_at && <span>· {formatDate(selectedTicket.created_at, language)}</span>}
              </DialogDescription>
            </DialogHeader>

            {selectedTicket && (
              <div className="space-y-4">
                {actionMsg && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                      actionMsg.type === "err"
                        ? "bg-destructive/10 border-destructive/30 text-destructive"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {actionMsg.type === "err" ? (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>{actionMsg.text}</span>
                  </div>
                )}

                {selectedTicket.image_url && (
                  <img
                    src={selectedTicket.image_url}
                    alt={selectedTicket.subject}
                    className="max-h-56 w-auto rounded-xl border border-border object-cover"
                  />
                )}

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs leading-relaxed space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {language === "mr"
                        ? "शेतकऱ्याने लिहिलेली समस्या:"
                        : language === "hi"
                          ? "किसान द्वारा लिखी समस्या:"
                          : "Farmer Symptom Details:"}
                    </span>
                    <Link
                      href={`/admin/farmers?id=${selectedTicket.farmer_id}`}
                      className="text-primary hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <Users className="w-3 h-3" />
                      {language === "mr"
                        ? "शेतकरी प्रोफाईल पहा"
                        : language === "hi"
                          ? "किसान प्रोफ़ाइल देखें"
                          : "View Farmer Profile"}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <p className="text-foreground/90 whitespace-pre-line">{selectedTicket.description}</p>
                </div>

                {/* Officer Assignment Dropdown */}
                <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-primary" />
                    {language === "mr"
                      ? "कृषी विस्तार अधिकारी नियुक्त करा"
                      : language === "hi"
                        ? "कृषि विस्तार अधिकारी आवंटित करें"
                        : "Assign Extension Officer"}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Select value={assignOfficerId} onValueChange={handleAssignOfficer} disabled={assigning}>
                      <SelectTrigger className="w-full bg-card">
                        <SelectValue
                          placeholder={
                            language === "mr"
                              ? "सक्रिय कृषी अधिकारी निवडा"
                              : language === "hi"
                                ? "सक्रिय कृषि अधिकारी चुनें"
                                : "Select an active Extension Officer"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">
                          {language === "mr"
                            ? "अद्याप नेमणूक नाही (प्रतीक्षा यादी)"
                            : language === "hi"
                              ? "कोई आवंटन नहीं (खुली सूची)"
                              : "Unassigned (Open Queue)"}
                        </SelectItem>
                        {officers.map((off) => (
                          <SelectItem key={off.id} value={String(off.id)}>
                            {off.name} ({off.district_label || off.district} · {off.department_id || off.phone})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {assigning && <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />}
                  </div>
                </div>

                {/* Direct Admin / Officer Prescription Box */}
                <form onSubmit={handleSubmitPrescription} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="triage-reply" className="text-xs font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-primary" />
                      {language === "mr"
                        ? "थेट तज्ज्ञ सल्ला व औषधोपचार लिहा"
                        : language === "hi"
                          ? "सीधा विशेषज्ञ परामर्श व उपचार लिखें"
                          : "Official Agronomic Prescription"}
                    </Label>
                    <Select value={replyStatus} onValueChange={(v) => setReplyStatus(v as "resolved" | "in_progress")}>
                      <SelectTrigger className="w-48 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="resolved">
                          {language === "mr"
                            ? "सोडवले म्हणून जतन करा"
                            : language === "hi"
                              ? "सुलझा हुआ दर्ज करें"
                              : "Mark as Resolved"}
                        </SelectItem>
                        <SelectItem value="in_progress">
                          {language === "mr"
                            ? "कार्यवाहीत ठेवा"
                            : language === "hi"
                              ? "प्रक्रिया में रखें"
                              : "Keep In Progress"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Textarea
                    id="triage-reply"
                    rows={4}
                    placeholder={
                      language === "mr"
                        ? "रोग निदान, सेंद्रिय/रासायनिक औषध प्रमाण (प्रति लिटर) आणि काळजी लिहा..."
                        : language === "hi"
                          ? "रोग पहचान, जैविक/रासायनिक दवा की मात्रा (प्रति लीटर) और सावधानी लिखें..."
                          : "Enter crop diagnosis, organic/chemical spray dosage per liter, and safety interval..."
                    }
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    required
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setSelectedTicket(null)}>
                      {t("common.close", "Close")}
                    </Button>
                    <Button type="submit" disabled={submittingReply || !replyText.trim()} className="gap-1.5">
                      {submittingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      {replyStatus === "resolved"
                        ? language === "mr"
                          ? "सल्ला जतन करा"
                          : language === "hi"
                            ? "सलाह सहेजें"
                            : "Submit & Resolve"
                        : language === "mr"
                          ? "उत्तर जतन करा"
                          : language === "hi"
                            ? "उत्तर सहेजें"
                            : "Save Reply"}
                    </Button>
                  </DialogFooter>
                </form>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  )
}

export default function AdminQueriesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>}>
      <AdminQueriesInner />
    </Suspense>
  )
}
