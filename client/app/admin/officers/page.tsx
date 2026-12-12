"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
  UserCheck,
  Plus,
  Search,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  Sparkles,
  AlertCircle,
  Loader2,
  Building2,
  Download,
  Edit3,
  MessageSquare,
  Clock,
  X,
  SlidersHorizontal,
  ArrowRight,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"
import { MaharashtraLocationFields } from "@/components/location/maharashtra-location-fields"

interface OfficerItem {
  id: number
  name: string
  email?: string | null
  phone: string
  role: string
  department_id?: string
  district: string
  district_label?: string
  taluka?: string
  village?: string
  preferred_language: string
  is_active: boolean
  must_change_password: boolean
  tickets_assigned: number
  tickets_resolved: number
  tickets_pending?: number
  resolution_rate?: number
  created_at?: string | null
}

interface RosterStats {
  total: number
  total_officers: number
  active_officers: number
  suspended_officers: number
  total_assigned_tickets: number
  total_resolved_tickets: number
  unassigned_tickets: number
  districts_covered: number
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  const tail = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  return `Krishi@${tail}`
}

function getInitials(name?: string) {
  return (
    (name || "KM")
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0]?.toUpperCase())
      .slice(0, 2)
      .join("") || "KM"
  )
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "")
  return `"${s.replace(/"/g, '""')}"`
}

export default function AdminOfficersPage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [officers, setOfficers] = useState<OfficerItem[]>([])
  const [stats, setStats] = useState<RosterStats>({
    total: 0,
    total_officers: 0,
    active_officers: 0,
    suspended_officers: 0,
    total_assigned_tickets: 0,
    total_resolved_tickets: 0,
    unassigned_tickets: 0,
    districts_covered: 0,
  })
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Filters & Sorting
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [districtFilter, setDistrictFilter] = useState("all")
  const [sortBy, setSortBy] = useState("role")

  // Add Officer Dialog
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [district, setDistrict] = useState("Amravati")
  const [taluka, setTaluka] = useState("Amravati")
  const [village, setVillage] = useState("")
  const [departmentId, setDepartmentId] = useState("")
  const [preferredLang, setPreferredLang] = useState<"mr" | "hi" | "en">("mr")
  const [password, setPassword] = useState(generateTempPassword())

  // Edit Officer Dialog
  const [editTarget, setEditTarget] = useState<OfficerItem | null>(null)
  const [editing, setEditing] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editEmail, setEditEmail] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editDistrict, setEditDistrict] = useState("Amravati")
  const [editTaluka, setEditTaluka] = useState("Amravati")
  const [editVillage, setEditVillage] = useState("")
  const [editDeptId, setEditDeptId] = useState("")
  const [editLang, setEditLang] = useState<"mr" | "hi" | "en">("mr")

  // One-time provisioned credential banner
  const [createdCreds, setCreatedCreds] = useState<{
    name: string
    email: string
    phone: string
    password: string
    department_id?: string
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  // Reset Password Dialog
  const [resetTarget, setResetTarget] = useState<OfficerItem | null>(null)
  const [resetPasswordVal, setResetPasswordVal] = useState("")
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)

  // Status Confirmation AlertDialog
  const [confirmTarget, setConfirmTarget] = useState<OfficerItem | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const fetchOfficers = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiClient.getAdminOfficers(language)
      setOfficers(res.officers || [])
      setStats({
        total: res.total || 0,
        total_officers: res.total_officers || 0,
        active_officers: res.active_officers || 0,
        suspended_officers: res.suspended_officers || 0,
        total_assigned_tickets: res.total_assigned_tickets || 0,
        total_resolved_tickets: res.total_resolved_tickets || 0,
        unassigned_tickets: res.unassigned_tickets || 0,
        districts_covered: res.districts_covered || 0,
      })
    } catch (e: any) {
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "अधिकारी यादी लोड करण्यात अडचण आली."
            : language === "hi"
              ? "अधिकारी सूची लोड करने में समस्या आई।"
              : "Failed to load officer directory.")
      )
      setOfficers([])
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    fetchOfficers()
  }, [fetchOfficers])

  const districtOptions = useMemo(() => {
    const map = new Map<string, string>()
    officers.forEach((o) => {
      const key = (o.district || "Maharashtra").trim()
      if (key && !map.has(key)) {
        map.set(key, o.district_label || key)
      }
    })
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [officers])

  const filteredOfficers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    const list = officers.filter((o) => {
      if (roleFilter !== "all" && o.role !== roleFilter) return false
      if (statusFilter === "active" && !o.is_active) return false
      if (statusFilter === "suspended" && o.is_active) return false
      const dKey = (o.district || "Maharashtra").trim()
      if (districtFilter !== "all" && dKey !== districtFilter) return false
      if (!q) return true
      return (
        (o.name && o.name.toLowerCase().includes(q)) ||
        (o.email && o.email.toLowerCase().includes(q)) ||
        (o.phone && o.phone.includes(q)) ||
        (o.district && o.district.toLowerCase().includes(q)) ||
        (o.district_label && o.district_label.toLowerCase().includes(q)) ||
        (o.taluka && o.taluka.toLowerCase().includes(q)) ||
        (o.village && o.village.toLowerCase().includes(q)) ||
        (o.department_id && o.department_id.toLowerCase().includes(q))
      )
    })

    const sorted = [...list]
    if (sortBy === "most_resolved") {
      sorted.sort((a, b) => (b.tickets_resolved || 0) - (a.tickets_resolved || 0))
    } else if (sortBy === "name_asc") {
      sorted.sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    } else if (sortBy === "newest") {
      sorted.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0
        return tB - tA
      })
    } else {
      sorted.sort((a, b) => {
        if (a.role !== b.role) return a.role === "officer" ? -1 : 1
        return (b.tickets_assigned || 0) - (a.tickets_assigned || 0)
      })
    }
    return sorted
  }, [officers, searchTerm, roleFilter, statusFilter, districtFilter, sortBy])

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    roleFilter !== "all" ||
    statusFilter !== "all" ||
    districtFilter !== "all"

  const resetFilters = () => {
    setSearchTerm("")
    setRoleFilter("all")
    setStatusFilter("all")
    setDistrictFilter("all")
  }

  const handleOpenCreate = () => {
    setCreateError(null)
    setName("")
    setEmail("")
    setPhone("")
    setDistrict("Amravati")
    setTaluka("Amravati")
    setVillage("")
    setDepartmentId("")
    setPreferredLang(language)
    setPassword(generateTempPassword())
    setCreateOpen(true)
  }

  const handleCreateOfficer = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    setCreating(true)
    try {
      const res = await apiClient.createAdminOfficer({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        district: district.trim() || "Amravati",
        taluka: taluka.trim() || undefined,
        village: village.trim() || undefined,
        department_id: departmentId.trim() || undefined,
        preferred_language: preferredLang,
      })
      const created = res.officer as OfficerItem
      setCreatedCreds({
        name: created.name,
        email: created.email || email.trim().toLowerCase(),
        phone: created.phone,
        password,
        department_id: created.department_id,
      })
      setCopiedCreds(false)
      setCreateOpen(false)
      await fetchOfficers()
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (err: any) {
      setCreateError(err?.message || "Failed to provision officer")
    } finally {
      setCreating(false)
    }
  }

  const handleOpenEdit = (officer: OfficerItem) => {
    setEditError(null)
    setEditTarget(officer)
    setEditName(officer.name || "")
    setEditEmail(officer.email || "")
    setEditPhone(officer.phone || "")
    setEditDistrict(officer.district || "Amravati")
    setEditTaluka(officer.taluka || officer.district || "Amravati")
    setEditVillage(officer.village || "")
    setEditDeptId(officer.department_id || "")
    setEditLang((officer.preferred_language as "mr" | "hi" | "en") || "mr")
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    setEditError(null)
    setEditing(true)
    try {
      await apiClient.updateAdminOfficer(editTarget.id, {
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        phone: editPhone.trim(),
        district: editDistrict.trim() || "Amravati",
        taluka: editTaluka.trim() || editDistrict.trim(),
        village: editVillage.trim(),
        department_id: editDeptId.trim(),
        preferred_language: editLang,
      })
      setEditTarget(null)
      await fetchOfficers()
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (err: any) {
      setEditError(err?.message || "Failed to update officer details")
    } finally {
      setEditing(false)
    }
  }

  const executeToggleStatus = async () => {
    if (!confirmTarget) return
    const officer = confirmTarget
    setTogglingId(officer.id)
    setErrorMsg(null)
    try {
      await apiClient.updateOfficerStatus(officer.id, !officer.is_active)
      setConfirmTarget(null)
      await fetchOfficers()
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to update officer status")
    } finally {
      setTogglingId(null)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetTarget || !resetPasswordVal) return
    setResetting(true)
    setResetError(null)
    try {
      await apiClient.resetOfficerPassword(resetTarget.id, resetPasswordVal)
      setCreatedCreds({
        name: resetTarget.name,
        email: resetTarget.email || "",
        phone: resetTarget.phone,
        password: resetPasswordVal,
        department_id: resetTarget.department_id,
      })
      setCopiedCreds(false)
      setResetTarget(null)
      setResetPasswordVal("")
      await fetchOfficers()
    } catch (err: any) {
      setResetError(err?.message || "Failed to reset password")
    } finally {
      setResetting(false)
    }
  }

  const copyProvisionedCredentials = async () => {
    if (!createdCreds || typeof navigator === "undefined") return
    const lines = [
      `KrishiMitra AI — Extension Officer Credentials`,
      `Name: ${createdCreds.name}`,
      createdCreds.department_id ? `Department ID: ${createdCreds.department_id}` : null,
      createdCreds.email ? `Official Email: ${createdCreds.email}` : null,
      `Mobile: ${createdCreds.phone}`,
      `Temporary Password: ${createdCreds.password}`,
      `Login Portal: /login (Select Extension Officer tab)`,
    ]
      .filter(Boolean)
      .join("\n")
    await navigator.clipboard.writeText(lines)
    setCopiedCreds(true)
  }

  const exportCSV = () => {
    if (filteredOfficers.length === 0) return
    const headers = [
      "ID",
      "Name",
      "Role",
      "Department ID",
      "Email",
      "Phone",
      "District",
      "Taluka",
      "Village",
      "Language",
      "Status",
      "Assigned Questions",
      "Answered Questions",
      "Pending Questions",
      "Added Date",
    ]
    const rows = filteredOfficers.map((o) => [
      o.id,
      escapeCsvCell(o.name),
      escapeCsvCell(o.role),
      escapeCsvCell(o.department_id),
      escapeCsvCell(o.email),
      escapeCsvCell(o.phone),
      escapeCsvCell(o.district_label || o.district),
      escapeCsvCell(o.taluka),
      escapeCsvCell(o.village),
      escapeCsvCell(o.preferred_language),
      escapeCsvCell(o.is_active ? "Active" : "Suspended"),
      o.tickets_assigned || 0,
      o.tickets_resolved || 0,
      o.tickets_pending || 0,
      escapeCsvCell(o.created_at ? o.created_at.slice(0, 10) : ""),
    ])
    const csvString = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `krishimitra_officers_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const langDisplayName = (code?: string) => {
    if (code === "mr") return "मराठी"
    if (code === "hi") return "हिंदी"
    return "English"
  }

  const overallRate =
    stats.total_assigned_tickets > 0
      ? Math.round((stats.total_resolved_tickets / stats.total_assigned_tickets) * 100)
      : 0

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
            alt="Agricultural officers management"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/95 via-emerald-900/85 to-emerald-800/75" />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-white/15 hover:bg-white/20 text-emerald-100 border border-white/20 backdrop-blur-md">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === "mr"
                    ? "प्रशासक व्यवस्थापन"
                    : language === "hi"
                      ? "एडमिन प्रबंधन"
                      : "Admin Managed Staff"}
                </Badge>
                <Badge variant="outline" className="border-emerald-300/40 text-emerald-100 bg-emerald-950/40">
                  {language === "mr" ? "KVK व कृषी विभाग" : language === "hi" ? "KVK व कृषि विभाग" : "KVK & Field Staff"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {language === "mr"
                  ? "कृषी अधिकारी व्यवस्थापन"
                  : language === "hi"
                    ? "कृषि अधिकारी प्रबंधन"
                    : "Agricultural Officers"}
              </h1>
              <p className="text-emerald-100/85 text-sm sm:text-base">
                {language === "mr"
                  ? "अधिकाऱ्यांचे ईमेल व पासवर्ड खाते तयार करा, जिल्हा नेमून द्या आणि कामाचा आढावा पहा."
                  : language === "hi"
                    ? "अधिकारियों के ईमेल व पासवर्ड खाते बनाएं, जिला चुनें और कार्य प्रगति देखें।"
                    : "Add agricultural officers with email & mobile login, assign districts, and track answered questions."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchOfficers}
                disabled={loading}
                className="min-h-[42px] bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {language === "mr" ? "रीफ्रेश" : language === "hi" ? "रीफ्रेश" : "Refresh"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportCSV}
                disabled={filteredOfficers.length === 0}
                className="min-h-[42px] gap-1.5 bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <Download className="w-4 h-4" />
                {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
              </Button>
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="min-h-[42px] gap-1.5 bg-white text-emerald-950 hover:bg-emerald-50 font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" />
                {language === "mr"
                  ? "नवीन अधिकारी जोडा"
                  : language === "hi"
                    ? "नया अधिकारी जोड़ें"
                    : "Add Extension Officer"}
              </Button>
            </div>
          </div>
        </motion.div>

        {/* One-time Provisioned Credentials Callout */}
        {createdCreds && (
          <Card className="border-emerald-500/40 bg-emerald-500/5 shadow-sm rounded-2xl">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "mr"
                      ? `अधिकारी लॉगिन तयार झाले: ${createdCreds.name}`
                      : language === "hi"
                        ? `अधिकारी लॉगिन तैयार हो गया: ${createdCreds.name}`
                        : `Officer Credentials Ready: ${createdCreds.name}`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {language === "mr"
                    ? "हा तात्पुरता पासवर्ड अधिकाऱ्याशी शेअर करा (पहिल्या लॉगिननंतर बदलता येतो):"
                    : language === "hi"
                      ? "यह अस्थायी पासवर्ड अधिकारी के साथ साझा करें (पहले लॉगिन के बाद बदला जा सकता है):"
                      : "Share these credentials with the officer once (they can update their password after signing in):"}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono">
                  {createdCreds.email && (
                    <Badge variant="outline" className="bg-background max-w-full whitespace-normal break-all text-left">
                      {language === "mr" ? "ईमेल:" : language === "hi" ? "ईमेल:" : "Email:"} {createdCreds.email}
                    </Badge>
                  )}
                  <Badge variant="outline" className="bg-background max-w-full whitespace-normal break-all">
                    {language === "mr" ? "मोबाईल:" : language === "hi" ? "मोबाइल:" : "Mobile:"} {createdCreds.phone}
                  </Badge>
                  <Badge variant="outline" className="bg-background font-bold text-primary max-w-full whitespace-normal break-all">
                    {language === "mr" ? "पासवर्ड:" : language === "hi" ? "पासवर्ड:" : "Password:"} {createdCreds.password}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={copyProvisionedCredentials} className="gap-1.5">
                  <Copy className="w-3.5 h-3.5" />
                  {copiedCreds
                    ? language === "mr"
                      ? "कॉपी झाले"
                      : language === "hi"
                        ? "कॉपी हुआ"
                        : "Copied"
                    : language === "mr"
                      ? "कॉपी करा"
                      : language === "hi"
                        ? "कॉपी करें"
                        : "Copy Credentials"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setCreatedCreds(null)}>
                  {language === "mr" ? "बंद करा" : language === "hi" ? "बंद करें" : "Dismiss"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-destructive/10 text-destructive text-xs sm:text-sm font-medium rounded-2xl flex items-center justify-between gap-3 border border-destructive/20">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button size="sm" variant="outline" onClick={fetchOfficers} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* Summary KPI Strip (4 Real Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "एकूण अधिकारी" : language === "hi" ? "कुल अधिकारी" : "Total Officers"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-foreground">{stats.total_officers}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${stats.active_officers} सक्रिय · ${stats.suspended_officers} निलंबित`
                    : language === "hi"
                      ? `${stats.active_officers} सक्रिय · ${stats.suspended_officers} निलंबित`
                      : `${stats.active_officers} active · ${stats.suspended_officers} suspended`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सक्रिय जिल्हे" : language === "hi" ? "सक्रिय जिले" : "Districts Covered"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">{stats.districts_covered}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `एकूण ${stats.total} स्टाफ खाती`
                    : language === "hi"
                      ? `कुल ${stats.total} स्टाफ खाते`
                      : `${stats.total} total staff ${stats.total === 1 ? "account" : "accounts"}`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सोडवलेले प्रश्न" : language === "hi" ? "सुलझाए गए सवाल" : "Questions Answered"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-foreground">{stats.total_resolved_tickets}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${stats.total_assigned_tickets} नेमलेले (${overallRate}% पूर्ण)`
                    : language === "hi"
                      ? `${stats.total_assigned_tickets} आवंटित (${overallRate}% हल)`
                      : `${stats.total_assigned_tickets} assigned (${overallRate}% resolved)`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Link href="/admin/queries" className="group block">
            <Card className="h-full border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm hover:border-primary/40 hover:shadow-md transition-all">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    {language === "mr"
                      ? "नेमणूक प्रतीक्षेत"
                      : language === "hi"
                        ? "आवंटन प्रतीक्षारत"
                        : "Unassigned Questions"}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  {loading ? (
                    <Skeleton className="h-7 w-16 rounded-lg" />
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold text-foreground">{stats.unassigned_tickets}</p>
                  )}
                  <p className="text-xs text-primary mt-1 inline-flex items-center gap-1">
                    {language === "mr"
                      ? "अधिकाऱ्यांना प्रश्न नेमा"
                      : language === "hi"
                        ? "अधिकारी को सौंपें"
                        : "Assign in Queries"}
                    <ArrowRight className="w-3 h-3" />
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Filter Bar + Staff Roster */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <span>
                    {language === "mr"
                      ? "स्टाफ व अधिकारी सूची"
                      : language === "hi"
                        ? "स्टाफ व अधिकारी सूची"
                        : "Staff & Officer Roster"}{" "}
                    ({filteredOfficers.length})
                  </span>
                  {hasActiveFilters && (
                    <Button variant="ghost" size="sm" onClick={resetFilters} className="h-7 px-2 text-xs text-primary">
                      <X className="w-3.5 h-3.5 mr-1" />
                      {language === "mr" ? "फिल्टर काढा" : language === "hi" ? "फ़िल्टर साफ़ करें" : "Clear filters"}
                    </Button>
                  )}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "ईमेल किंवा मोबाईल द्वारे लॉगिन असलेली सर्व अधिकारी आणि प्रशासक खाती"
                    : language === "hi"
                      ? "ईमेल या मोबाइल से लॉगिन वाले सभी अधिकारी व एडमिन खाते"
                      : "All Agricultural Officer and Administrator accounts with live workload stats."}
                </CardDescription>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-4">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={
                    language === "mr"
                      ? "नाव, ईमेल, फोन, जिल्हा किंवा आयडी..."
                      : language === "hi"
                        ? "नाम, ईमेल, फोन, जिला या आईडी..."
                        : "Search name, email, district, ID..."
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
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
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व पदे" : language === "hi" ? "सभी पद" : "All Roles"}
                    </SelectItem>
                    <SelectItem value="officer">
                      {language === "mr" ? "कृषी अधिकारी" : language === "hi" ? "कृषि अधिकारी" : "Officers"}
                    </SelectItem>
                    <SelectItem value="admin">
                      {language === "mr" ? "प्रशासक" : language === "hi" ? "एडमिन" : "Administrators"}
                    </SelectItem>
                  </SelectContent>
                </Select>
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

              <div className="lg:col-span-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full h-10 rounded-xl">
                    <SelectValue />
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
                    <SelectItem value="role">
                      {language === "mr" ? "पद क्रम" : language === "hi" ? "रोल क्रम" : "By Role"}
                    </SelectItem>
                    <SelectItem value="most_resolved">
                      {language === "mr" ? "सर्वाधिक उत्तरे" : language === "hi" ? "अधिक समाधान" : "Most Answered"}
                    </SelectItem>
                    <SelectItem value="newest">
                      {language === "mr" ? "नवीनतम" : language === "hi" ? "नवीनतम" : "Newest"}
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
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                ))}
              </div>
            ) : filteredOfficers.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title={
                  hasActiveFilters
                    ? language === "mr"
                      ? "कोणताही अधिकारी सापडला नाही"
                      : language === "hi"
                        ? "कोई अधिकारी नहीं मिला"
                        : "No matching staff found"
                    : language === "mr"
                      ? "अद्याप अधिकारी नोंदवलेले नाहीत"
                      : language === "hi"
                        ? "अभी कोई अधिकारी जोड़ा नहीं गया है"
                        : "No extension officers found"
                }
                description={
                  hasActiveFilters
                    ? language === "mr"
                      ? "शोध किंवा फिल्टर बदलून पुन्हा पहा."
                      : language === "hi"
                        ? "खोज या फ़िल्टर बदलकर देखें।"
                        : "Try clearing your search or changing role, district, or status filters."
                    : language === "mr"
                      ? "वर दिलेल्या 'नवीन अधिकारी जोडा' बटणावर क्लिक करून पहिले कृषी अधिकारी खाते तयार करा."
                      : language === "hi"
                        ? "ऊपर दिए गए 'नया अधिकारी जोड़ें' बटन से पहला कृषि अधिकारी खाता बनाएं।"
                        : "Click 'Add Extension Officer' above to create verified officer login credentials."
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredOfficers.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-border/70 bg-card hover:bg-muted/20 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <Avatar className="w-11 h-11 border border-primary/20 shrink-0 mt-0.5">
                        <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                          {getInitials(item.name)}
                        </AvatarFallback>
                      </Avatar>

                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{item.name}</span>
                          <Badge variant={item.role === "admin" ? "default" : "secondary"} className="text-[11px]">
                            {item.role === "admin"
                              ? language === "mr"
                                ? "प्रशासक"
                                : language === "hi"
                                  ? "एडमिन"
                                  : "Administrator"
                              : language === "mr"
                                ? "कृषी अधिकारी"
                                : language === "hi"
                                  ? "कृषि अधिकारी"
                                  : "Extension Officer"}
                          </Badge>
                          {item.department_id && (
                            <Badge variant="outline" className="text-[11px] font-mono">
                              {item.department_id}
                            </Badge>
                          )}
                          <Badge
                            variant={item.is_active ? "outline" : "destructive"}
                            className={
                              item.is_active
                                ? "text-[11px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10"
                                : "text-[11px]"
                            }
                          >
                            {item.is_active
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
                          {item.role === "officer" && item.must_change_password && (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            >
                              {language === "mr"
                                ? "पहिला पासवर्ड बदल बाकी"
                                : language === "hi"
                                  ? "पासवर्ड बदलाव बाकी"
                                  : "Temp Password Active"}
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          {item.email && (
                            <span className="inline-flex items-center gap-1 break-all">
                              <Mail className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                              {item.email}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                            {item.phone}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                            {[item.village, item.taluka, item.district_label || item.district]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                          <span>· {langDisplayName(item.preferred_language)}</span>
                          {item.created_at && (
                            <span>
                              {language === "mr" ? "नोंदणी:" : language === "hi" ? "पंजीकृत:" : "Added:"}{" "}
                              {formatDate(item.created_at, language)}
                            </span>
                          )}
                        </div>

                        {item.role === "officer" && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-muted/60 text-foreground font-medium">
                              {language === "mr" ? "नेमलेले:" : language === "hi" ? "आवंटित:" : "Assigned:"}{" "}
                              {item.tickets_assigned}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium">
                              {language === "mr" ? "उत्तरे दिलेली:" : language === "hi" ? "सुलझाए:" : "Answered:"}{" "}
                              {item.tickets_resolved}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                              {language === "mr" ? "प्रलंबित:" : language === "hi" ? "बाकी:" : "Pending:"}{" "}
                              {item.tickets_pending ?? Math.max(0, item.tickets_assigned - item.tickets_resolved)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {item.role === "officer" && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenEdit(item)}
                          className="gap-1.5 text-xs h-8"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {language === "mr" ? "संपादित करा" : language === "hi" ? "संपादित करें" : "Edit"}
                        </Button>
                        <Link href="/admin/queries">
                          <Button size="sm" variant="outline" className="gap-1.5 text-xs h-8">
                            <MessageSquare className="w-3.5 h-3.5" />
                            {language === "mr" ? "प्रश्न" : language === "hi" ? "सवाल" : "Queries"}
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetError(null)
                            setResetTarget(item)
                            setResetPasswordVal(generateTempPassword())
                          }}
                          className="gap-1.5 text-xs h-8"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {language === "mr" ? "पासवर्ड रीसेट" : language === "hi" ? "पासवर्ड रीसेट" : "Reset Password"}
                        </Button>
                        <Button
                          size="sm"
                          variant={item.is_active ? "outline" : "default"}
                          onClick={() => setConfirmTarget(item)}
                          disabled={togglingId === item.id}
                          className={`gap-1.5 text-xs h-8 ${
                            item.is_active ? "text-destructive border-destructive/30 hover:bg-destructive/10" : ""
                          }`}
                        >
                          {togglingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : item.is_active ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {item.is_active
                            ? language === "mr"
                              ? "थांबवा"
                              : language === "hi"
                                ? "रोकें"
                                : "Suspend"
                            : language === "mr"
                              ? "सक्रिय करा"
                              : language === "hi"
                                ? "सक्रिय करें"
                                : "Activate"}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Extension Officer Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card pr-7">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "नवीन कृषी अधिकारी जोडा"
                  : language === "hi"
                    ? "नया कृषि अधिकारी जोड़ें"
                    : "Add Agricultural Officer"}
              </DialogTitle>
              <DialogDescription>
                {language === "mr"
                  ? "अधिकाऱ्यासाठी ईमेल, मोबाईल आणि जिल्हा निवडा."
                  : language === "hi"
                    ? "अधिकारी के लिए ईमेल, मोबाइल और कार्यक्षेत्र जिला चुनें।"
                    : "Create verified login credentials and assign a district."}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateOfficer} className="space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="off-name">
                    {language === "mr" ? "पूर्ण नाव" : language === "hi" ? "पूरा नाम" : "Full Name"}
                  </Label>
                  <Input
                    id="off-name"
                    placeholder={
                      language === "mr"
                        ? "उदा. डॉ. राजेश देशमुख"
                        : language === "hi"
                          ? "उदा. डॉ. राजेश देशमुख"
                          : "e.g. Dr. Rajesh Deshmukh"
                    }
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="off-dept">
                    {language === "mr"
                      ? "विभाग / KVK आयडी"
                      : language === "hi"
                        ? "विभाग / KVK आईडी"
                        : "Dept / KVK ID (Optional)"}
                  </Label>
                  <Input
                    id="off-dept"
                    placeholder="e.g. KVK-AMR-01"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="off-email">
                    {language === "mr" ? "अधिकृत ईमेल" : language === "hi" ? "आधिकारिक ईमेल" : "Official Email"}
                  </Label>
                  <Input
                    id="off-email"
                    type="email"
                    placeholder="officer.amravati@krishimitra.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="off-phone">
                    {language === "mr" ? "मोबाईल क्रमांक" : language === "hi" ? "मोबाइल नंबर" : "Mobile Number"}
                  </Label>
                  <Input
                    id="off-phone"
                    type="tel"
                    placeholder={
                      language === "mr" ? "१० अंकी मोबाईल" : language === "hi" ? "10 अंकों का नंबर" : "10-digit mobile"
                    }
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <MaharashtraLocationFields
                language={language}
                district={district}
                taluka={taluka}
                village={village}
                onDistrictChange={setDistrict}
                onTalukaChange={setTaluka}
                onVillageChange={setVillage}
              />

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>
                    {language === "mr" ? "प्राधान्य भाषा" : language === "hi" ? "पसंदीदा भाषा" : "Preferred Language"}
                  </Label>
                  <Select value={preferredLang} onValueChange={(v) => setPreferredLang(v as "mr" | "hi" | "en")}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mr">मराठी</SelectItem>
                      <SelectItem value="hi">हिंदी</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="off-pass">
                      {language === "mr" ? "तात्पुरता पासवर्ड" : language === "hi" ? "अस्थायी पासवर्ड" : "Temp Password"}
                    </Label>
                    <button
                      type="button"
                      onClick={() => setPassword(generateTempPassword())}
                      className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      {language === "mr" ? "नवीन बनवा" : language === "hi" ? "नया बनाएं" : "Generate"}
                    </button>
                  </div>
                  <Input
                    id="off-pass"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  {language === "mr" ? "रद्द करा" : language === "hi" ? "रद्द करें" : "Cancel"}
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {language === "mr"
                    ? "अधिकारी खाते तयार करा"
                    : language === "hi"
                      ? "अधिकारी खाता बनाएं"
                      : "Create Officer Account"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Extension Officer Dialog */}
        <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card pr-7">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "अधिकारी माहिती व कार्यक्षेत्र बदला"
                  : language === "hi"
                    ? "अधिकारी विवरण व कार्यक्षेत्र बदलें"
                    : "Edit Extension Officer"}
              </DialogTitle>
              <DialogDescription>
                {editTarget ? `${editTarget.name} (${editTarget.department_id || editTarget.phone})` : ""}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-off-name">
                    {language === "mr" ? "पूर्ण नाव" : language === "hi" ? "पूरा नाम" : "Full Name"}
                  </Label>
                  <Input
                    id="edit-off-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-off-dept">
                    {language === "mr" ? "विभाग / KVK आयडी" : language === "hi" ? "विभाग / KVK आईडी" : "Dept / KVK ID"}
                  </Label>
                  <Input
                    id="edit-off-dept"
                    value={editDeptId}
                    onChange={(e) => setEditDeptId(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-off-email">
                    {language === "mr" ? "अधिकृत ईमेल" : language === "hi" ? "आधिकारिक ईमेल" : "Official Email"}
                  </Label>
                  <Input
                    id="edit-off-email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-off-phone">
                    {language === "mr" ? "मोबाईल क्रमांक" : language === "hi" ? "मोबाइल नंबर" : "Mobile Number"}
                  </Label>
                  <Input
                    id="edit-off-phone"
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <MaharashtraLocationFields
                language={language}
                district={editDistrict}
                taluka={editTaluka}
                village={editVillage}
                onDistrictChange={setEditDistrict}
                onTalukaChange={setEditTaluka}
                onVillageChange={setEditVillage}
              />

              <div className="space-y-1.5">
                <Label>
                  {language === "mr" ? "प्राधान्य भाषा" : language === "hi" ? "पसंदीदा भाषा" : "Preferred Language"}
                </Label>
                <Select value={editLang} onValueChange={(v) => setEditLang(v as "mr" | "hi" | "en")}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mr">मराठी</SelectItem>
                    <SelectItem value="hi">हिंदी</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                  {language === "mr" ? "रद्द करा" : language === "hi" ? "रद्द करें" : "Cancel"}
                </Button>
                <Button type="submit" disabled={editing}>
                  {editing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {language === "mr" ? "बदल जतन करा" : language === "hi" ? "बदलाव सहेजें" : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Reset Officer Password Dialog */}
        <Dialog
          open={!!resetTarget}
          onOpenChange={(open) => {
            if (!open) {
              setResetTarget(null)
              setResetError(null)
            }
          }}
        >
          <DialogContent className="sm:max-w-md bg-card">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "अधिकारी पासवर्ड रीसेट करा"
                  : language === "hi"
                    ? "अधिकारी पासवर्ड रीसेट करें"
                    : "Reset Officer Password"}
              </DialogTitle>
              <DialogDescription>
                {resetTarget ? `${resetTarget.name} (${resetTarget.email || resetTarget.phone})` : ""}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleResetPassword} className="space-y-4">
              {resetError && (
                <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="reset-off-pw">
                    {language === "mr"
                      ? "नवीन तात्पुरता पासवर्ड"
                      : language === "hi"
                        ? "नया अस्थायी पासवर्ड"
                        : "New Temporary Password"}
                  </Label>
                  <button
                    type="button"
                    onClick={() => setResetPasswordVal(generateTempPassword())}
                    className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    {language === "mr" ? "नवीन बनवा" : language === "hi" ? "नया बनाएं" : "Generate"}
                  </button>
                </div>
                <Input
                  id="reset-off-pw"
                  type="text"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                  {language === "mr" ? "रद्द करा" : language === "hi" ? "रद्द करें" : "Cancel"}
                </Button>
                <Button type="submit" disabled={resetting}>
                  {resetting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {language === "mr" ? "पासवर्ड अपडेट करा" : language === "hi" ? "पासवर्ड अपडेट करें" : "Update Password"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Suspend / Reactivate Confirmation Dialog */}
        <AlertDialog open={Boolean(confirmTarget)} onOpenChange={(open) => !open && setConfirmTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmTarget?.is_active
                  ? language === "mr"
                    ? "अधिकारी खाते निलंबित करायचे का?"
                    : language === "hi"
                      ? "क्या अधिकारी खाता निलंबित करें?"
                      : "Suspend Extension Officer account?"
                  : language === "mr"
                    ? "अधिकारी खाते पुन्हा सक्रिय करायचे का?"
                    : language === "hi"
                      ? "क्या अधिकारी खाता फिर से सक्रिय करें?"
                      : "Activate Extension Officer account?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmTarget?.is_active
                  ? language === "mr"
                    ? `${confirmTarget?.name || ""} तात्पुरते पोर्टलवर लॉगिन करू शकणार नाहीत. त्यांनी दिलेली जुनी उत्तरे सुरक्षित राहतील.`
                    : language === "hi"
                      ? `${confirmTarget?.name || ""} अस्थायी रूप से लॉगिन नहीं कर पाएंगे। उनके द्वारा दिए गए पुराने उत्तर सुरक्षित रहेंगे।`
                      : `${confirmTarget?.name || ""} will temporarily lose access to the Officer Desk. Historical answers and tickets remain intact.`
                  : language === "mr"
                    ? `${confirmTarget?.name || ""} यांना पुन्हा लॉगिन करून शेतकऱ्यांचे प्रश्न सोडवता येतील.`
                    : language === "hi"
                      ? `${confirmTarget?.name || ""} फिर से लॉगिन करके किसानों के सवाल हल कर सकेंगे।`
                      : `${confirmTarget?.name || ""} will regain access to review and answer farmer queries.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={togglingId !== null}>
                {t("common.cancel", "Cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={executeToggleStatus}
                disabled={togglingId !== null}
                className={confirmTarget?.is_active ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}
              >
                {togglingId !== null && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
                {confirmTarget?.is_active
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
