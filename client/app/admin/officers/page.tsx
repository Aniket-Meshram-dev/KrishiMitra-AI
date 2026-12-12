"use client"

import { useEffect, useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  taluka?: string
  preferred_language: string
  is_active: boolean
  must_change_password: boolean
  tickets_assigned: number
  tickets_resolved: number
  created_at?: string | null
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
  const tail = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  return `Krishi@${tail}`
}

export default function AdminOfficersPage() {
  const { language } = useLanguage()
  const [officers, setOfficers] = useState<OfficerItem[]>([])
  const [stats, setStats] = useState({ total: 0, total_officers: 0, active_officers: 0 })
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
  const [password, setPassword] = useState(generateTempPassword())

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
  const [resetting, setResetting] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const fetchOfficers = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiClient.getAdminOfficers()
      setOfficers(res.officers || [])
      setStats({
        total: res.total || 0,
        total_officers: res.total_officers || 0,
        active_officers: res.active_officers || 0,
      })
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to load officer directory")
      setOfficers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOfficers()
  }, [])

  const filteredOfficers = officers.filter((o) => {
    const q = searchTerm.toLowerCase().trim()
    if (!q) return true
    return (
      (o.name && o.name.toLowerCase().includes(q)) ||
      (o.email && o.email.toLowerCase().includes(q)) ||
      (o.phone && o.phone.includes(q)) ||
      (o.district && o.district.toLowerCase().includes(q)) ||
      (o.department_id && o.department_id.toLowerCase().includes(q))
    )
  })

  const handleOpenCreate = () => {
    setCreateError(null)
    setName("")
    setEmail("")
    setPhone("")
    setDistrict("Amravati")
    setTaluka("Amravati")
    setVillage("")
    setDepartmentId("")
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
        department_id: departmentId.trim() || undefined,
        preferred_language: language,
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

  const handleToggleStatus = async (officer: OfficerItem) => {
    setTogglingId(officer.id)
    setErrorMsg(null)
    try {
      await apiClient.updateOfficerStatus(officer.id, !officer.is_active)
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
    setErrorMsg(null)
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
      setErrorMsg(err?.message || "Failed to reset password")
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

  const resolvedTotal = officers.reduce((acc, o) => acc + (o.tickets_resolved || 0), 0)

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="border-primary text-primary font-medium">
                {language === "mr"
                  ? "प्रशासकीय नियंत्रण"
                  : language === "hi"
                    ? "प्रशासनिक नियंत्रण"
                    : "Admin Provisioned Access"}
              </Badge>
              <Badge variant="secondary">
                {language === "mr" ? "KVK व कृषी विभाग" : language === "hi" ? "KVK व कृषि विभाग" : "KVK & Dept Staff"}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {language === "mr"
                ? "कृषी विस्तार अधिकारी व्यवस्थापन"
                : language === "hi"
                  ? "कृषि विस्तार अधिकारी प्रबंधन"
                  : "Extension Officers Directory"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr"
                ? "अधिकाऱ्यांचे अधिकृत ईमेल व पासवर्ड खाते तयार करा, जिल्हा नेमून द्या आणि प्रवेश नियंत्रित करा."
                : language === "hi"
                  ? "अधिकारियों के आधिकारिक ईमेल व पासवर्ड खाते बनाएं, जिला आवंटित करें और एक्सेस नियंत्रित करें।"
                  : "Provision verified officer email & mobile credentials, assign districts, and control prescribing access."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchOfficers} disabled={loading} className="min-h-[42px]">
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              {language === "mr" ? "रीफ्रेश" : language === "hi" ? "रीफ्रेश" : "Refresh"}
            </Button>
            <Button size="sm" onClick={handleOpenCreate} className="min-h-[42px] gap-1.5 shadow-sm">
              <Plus className="w-4 h-4" />
              {language === "mr"
                ? "नवीन अधिकारी जोडा"
                : language === "hi"
                  ? "नया अधिकारी जोड़ें"
                  : "Add Extension Officer"}
            </Button>
          </div>
        </div>

        {/* One-time Provisioned Credentials Callout */}
        {createdCreds && (
          <Card className="border-emerald-500/40 bg-emerald-500/5 shadow-sm">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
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
                      : "Share these credentials with the officer once (they can update their password anytime):"}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono">
                  {createdCreds.email && (
                    <Badge variant="outline" className="bg-background max-w-full whitespace-normal break-all text-left">
                      Email: {createdCreds.email}
                    </Badge>
                  )}
                  <Badge variant="outline" className="bg-background max-w-full whitespace-normal break-all">
                    Mobile: {createdCreds.phone}
                  </Badge>
                  <Badge variant="outline" className="bg-background font-bold text-primary max-w-full whitespace-normal break-all">
                    Password: {createdCreds.password}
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
          <div className="p-3 bg-destructive/10 text-destructive text-xs font-medium rounded-xl flex items-center gap-2 border border-destructive/20">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  {language === "mr" ? "एकूण अधिकारी" : language === "hi" ? "कुल अधिकारी" : "Provisioned Officers"}
                </p>
                <p className="text-2xl font-bold mt-1">{stats.total_officers}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  {language === "mr" ? "सक्रिय अधिकारी" : language === "hi" ? "सक्रिय अधिकारी" : "Active Officers"}
                </p>
                <p className="text-2xl font-bold mt-1 text-emerald-600">{stats.active_officers}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  {language === "mr" ? "सोडवलेले सल्ला अर्ज" : language === "hi" ? "सुलझाए गए परामर्श" : "Tickets Resolved"}
                </p>
                <p className="text-2xl font-bold mt-1">{resolvedTotal}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search & Directory Table */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg">
                  {language === "mr" ? "स्टाफ व अधिकारी सूची" : language === "hi" ? "स्टाफ व अधिकारी सूची" : "Staff & Officer Roster"}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "अधिकृत ईमेल किंवा मोबाईल द्वारे प्रवेश असलेली सर्व खाती"
                    : language === "hi"
                      ? "आधिकारिक ईमेल या मोबाइल से एक्सेस वाले सभी खाते"
                      : "All verified Officer and Administrator accounts backed by Postgres."}
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={
                    language === "mr"
                      ? "नाव, ईमेल, जिल्हा शोधा..."
                      : language === "hi"
                        ? "नाम, ईमेल, जिला खोजें..."
                        : "Search name, email, district..."
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : filteredOfficers.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title={
                  language === "mr"
                    ? "अद्याप अधिकारी नोंदवलेले नाहीत"
                    : language === "hi"
                      ? "अभी कोई अधिकारी जोड़ा नहीं गया है"
                      : "No extension officers found"
                }
                description={
                  language === "mr"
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
                    <div className="space-y-1.5 min-w-0">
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
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {item.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-primary/70" />
                            {item.email}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-primary/70" />
                          {item.phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-primary/70" />
                          {item.district}
                          {item.taluka && item.taluka !== "-" ? `, ${item.taluka}` : ""}
                        </span>
                        {item.created_at && (
                          <span>
                            {language === "mr" ? "नोंदणी:" : language === "hi" ? "पंजीकृत:" : "Added:"}{" "}
                            {formatDate(item.created_at, language)}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.role === "officer" && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetTarget(item)
                            setResetPasswordVal(generateTempPassword())
                          }}
                          className="gap-1.5 text-xs"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {language === "mr" ? "पासवर्ड रीसेट" : language === "hi" ? "पासवर्ड रीसेट" : "Reset Password"}
                        </Button>
                        <Button
                          size="sm"
                          variant={item.is_active ? "outline" : "default"}
                          onClick={() => handleToggleStatus(item)}
                          disabled={togglingId === item.id}
                          className="gap-1.5 text-xs"
                        >
                          {togglingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : item.is_active ? (
                            <XCircle className="w-3.5 h-3.5 text-destructive" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {item.is_active
                            ? language === "mr"
                              ? "निलंबित करा"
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
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Extension Officer Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "नवीन कृषी विस्तार अधिकारी तयार करा"
                  : language === "hi"
                    ? "नया कृषि विस्तार अधिकारी बनाएं"
                    : "Provision Extension Officer Account"}
              </DialogTitle>
              <DialogDescription>
                {language === "mr"
                  ? "अधिकाऱ्यासाठी अधिकृत ईमेल, मोबाईल आणि जिल्हा नियुक्त करा."
                  : language === "hi"
                    ? "अधिकारी के लिए आधिकारिक ईमेल, मोबाइल और कार्यक्षेत्र जिला चुनें।"
                    : "Assign official email, mobile number, and jurisdiction. Officers never self-register publicly."}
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
                    placeholder="e.g. Dr. Rajesh Deshmukh"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="off-dept">
                    {language === "mr" ? "विभाग / KVK आयडी" : language === "hi" ? "विभाग / KVK आईडी" : "Dept / KVK ID (Optional)"}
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
                    placeholder="10-digit mobile"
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

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="off-pass">
                    {language === "mr" ? "तात्पुरता पासवर्ड" : language === "hi" ? "अस्थायी पासवर्ड" : "Temporary Password"}
                  </Label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateTempPassword())}
                    className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    {language === "mr" ? "नवीन पासवर्ड तयार करा" : language === "hi" ? "पासवर्ड बनाएं" : "Generate Strong"}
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

        {/* Reset Officer Password Dialog */}
        <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
          <DialogContent className="sm:max-w-md bg-card">
            <DialogHeader>
              <DialogTitle>
                {language === "mr"
                  ? "अधिकारी पासवर्ड रीसेट करा"
                  : language === "hi"
                    ? "अधिकारी पासवर्ड रीसेट करें"
                    : "Reset Officer Temporary Password"}
              </DialogTitle>
              <DialogDescription>
                {resetTarget ? `${resetTarget.name} (${resetTarget.email || resetTarget.phone})` : ""}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-off-pw">
                  {language === "mr" ? "नवीन तात्पुरता पासवर्ड" : language === "hi" ? "नया अस्थायी पासवर्ड" : "New Temporary Password"}
                </Label>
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
      </div>
    </AdminLayout>
  )
}
