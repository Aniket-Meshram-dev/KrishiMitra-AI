"use client"

import { useState, useEffect, useCallback } from "react"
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
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export default function AdminQueriesPage() {
  const { t, language } = useLanguage()
  const [tickets, setTickets] = useState<any[]>([])
  const [officers, setOfficers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  // Triage Modal
  const [selectedTicket, setSelectedTicket] = useState<any>(null)
  const [assignOfficerId, setAssignOfficerId] = useState<string>("unassigned")
  const [assigning, setAssigning] = useState(false)
  const [replyText, setReplyText] = useState("")
  const [submittingReply, setSubmittingReply] = useState(false)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [tRes, oRes] = await Promise.all([
        apiClient.getConsultationTickets().catch(() => []),
        apiClient.getAdminOfficers().catch(() => ({ officers: [] })),
      ])
      setTickets(Array.isArray(tRes) ? tRes : [])
      const staff = (oRes?.officers || []).filter((u: any) => u.role === "officer" && u.is_active)
      setOfficers(staff)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openTriage = (ticket: any) => {
    setSelectedTicket(ticket)
    setAssignOfficerId(ticket.assigned_officer_id ? String(ticket.assigned_officer_id) : "unassigned")
    setReplyText(ticket.officer_response || "")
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
      setSelectedTicket(updated)
      setTickets((prev) => prev.map((tk) => (tk.id === updated.id ? updated : tk)))
      window.dispatchEvent(new Event("adminUpdated"))
      setActionMsg(
        language === "mr"
          ? "कृषी अधिकारी यशस्वीरीत्या नियुक्त केले गेले."
          : language === "hi"
            ? "कृषि अधिकारी सफलतापूर्वक आवंटित किए गए।"
            : "Extension Officer assignment updated."
      )
    } catch (e: any) {
      setActionMsg(e?.message || "Assignment failed")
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
      const updated = await apiClient.reviewTicket(selectedTicket.id, replyText.trim())
      setSelectedTicket(updated)
      setTickets((prev) => prev.map((tk) => (tk.id === updated.id ? updated : tk)))
      window.dispatchEvent(new Event("adminUpdated"))
      setActionMsg(
        language === "mr"
          ? "तज्ज्ञ सल्ला जतन केला आणि प्रश्न सोडवला गेला!"
          : language === "hi"
            ? "विशेषज्ञ सलाह सहेजी गई और टिकट सुलझाया गया!"
            : "Prescription saved and farmer ticket marked resolved."
      )
    } catch (e: any) {
      setActionMsg(e?.message || "Failed to save prescription")
    } finally {
      setSubmittingReply(false)
    }
  }

  const filteredQueries = tickets.filter((q) => {
    const term = searchTerm.toLowerCase().trim()
    const matchesSearch =
      !term ||
      (q.farmer_name && q.farmer_name.toLowerCase().includes(term)) ||
      (q.farmer_phone && q.farmer_phone.includes(term)) ||
      (q.district && q.district.toLowerCase().includes(term)) ||
      (q.crop && q.crop.toLowerCase().includes(term)) ||
      (q.subject && q.subject.toLowerCase().includes(term)) ||
      (q.id && String(q.id).includes(term))

    const st = (q.status || "pending").toLowerCase()
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "resolved" && (st === "resolved" || st === "answered")) ||
      (statusFilter === "in_progress" && st === "in_progress") ||
      (statusFilter === "pending" && (st === "pending" || st === "open"))

    return matchesSearch && matchesStatus
  })

  const resolvedCount = tickets.filter((t) => ["resolved", "answered"].includes((t.status || "").toLowerCase())).length
  const assignedCount = tickets.filter((t) => (t.status || "").toLowerCase() === "in_progress").length
  const pendingCount = tickets.filter((t) => ["pending", "open", ""].includes((t.status || "").toLowerCase())).length

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="border-primary text-primary font-medium">
                {t("consult.deskBadge")}
              </Badge>
              <Badge variant="secondary">{t("roles.officer")}</Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("consult.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr"
                ? "शेतकऱ्यांच्या तक्रारी तपासा, जिल्हा कृषी अधिकाऱ्यांकडे सोपवा किंवा थेट सल्ला द्या."
                : language === "hi"
                  ? "किसानों के परामर्श जांचें, जिला कृषि अधिकारियों को आवंटित करें या सीधा समाधान लिखें।"
                  : "Triage escalated farmer queries, assign Extension Officers by district, or submit prescriptions directly."}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="min-h-[42px]">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
        </div>

        <Card className="border-border/60 bg-card/85 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant={statusFilter === "all" ? "default" : "outline"}
                  onClick={() => setStatusFilter("all")}
                  className="min-h-[36px]"
                >
                  {t("common.all")} ({tickets.length})
                </Button>
                <Button
                  size="sm"
                  variant={statusFilter === "pending" ? "default" : "outline"}
                  onClick={() => setStatusFilter("pending")}
                  className="min-h-[36px]"
                >
                  {t("statuses.pending")} ({pendingCount})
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
                  {t("statuses.resolved")} ({resolvedCount})
                </Button>
              </div>
              <div className="relative w-full md:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    language === "mr"
                      ? "शेतकरी, जिल्हा, पीक शोधा..."
                      : language === "hi"
                        ? "किसान, जिला, फसल खोजें..."
                        : "Search farmer, district, crop, subject..."
                  }
                  className="pl-9 h-10 rounded-xl"
                />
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
                  searchTerm
                    ? language === "mr"
                      ? "कोणताही प्रश्न आढळला नाही"
                      : language === "hi"
                        ? "कोई प्रश्न नहीं मिला"
                        : "No matching tickets found"
                    : language === "mr"
                      ? "अद्याप कोणतेही प्रश्न दाखल केलेले नाहीत"
                      : language === "hi"
                        ? "अभी कोई प्रश्न दर्ज नहीं है"
                        : "No consultation tickets submitted yet"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांनी विचारलेले प्रश्न व तज्ज्ञ सल्ले येथे नोंदवले जातील."
                    : language === "hi"
                      ? "किसानों द्वारा पूछे गए प्रश्न और विशेषज्ञ सलाह यहां दिखाई देंगे।"
                      : "Farmer consultation escalations and agronomist reviews will appear here."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground text-xs">
                      <th className="pb-3 font-medium">ID</th>
                      <th className="pb-3 font-medium">{t("roles.farmer")}</th>
                      <th className="pb-3 font-medium">{t("consult.cropLabel")}</th>
                      <th className="pb-3 font-medium">{t("consult.subjectLabel")}</th>
                      <th className="pb-3 font-medium">{t("roles.officer")}</th>
                      <th className="pb-3 font-medium">{t("common.status")}</th>
                      <th className="pb-3 font-medium text-right">
                        {language === "mr" ? "कृती" : language === "hi" ? "कार्रवाई" : "Triage"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredQueries.map((q) => {
                      const st = (q.status || "pending").toLowerCase()
                      return (
                        <tr key={q.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-3 pr-2 font-mono font-bold text-xs text-primary">TKT-{q.id}</td>
                          <td className="py-3 pr-3">
                            <div className="font-medium text-foreground">{q.farmer_name || `Farmer #${q.farmer_id}`}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {q.district || "Maharashtra"} {q.farmer_phone ? `· ${q.farmer_phone}` : ""}
                            </div>
                          </td>
                          <td className="py-3 pr-2">
                            <Badge variant="secondary" className="text-xs">
                              {t("crops." + q.crop, q.crop)}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 max-w-xs truncate text-foreground font-medium">{q.subject}</td>
                          <td className="py-3 pr-3 text-xs">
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
                          <td className="py-3 pr-2">
                            <Badge
                              variant={st === "resolved" || st === "answered" ? "default" : "outline"}
                              className={
                                st === "resolved" || st === "answered"
                                  ? "bg-emerald-600 text-white text-[11px]"
                                  : st === "in_progress"
                                    ? "text-blue-600 border-blue-300 text-[11px]"
                                    : "text-amber-600 border-amber-300 text-[11px]"
                              }
                            >
                              {st === "resolved" || st === "answered" ? (
                                t("statuses.resolved")
                              ) : st === "in_progress" ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> Assigned
                                </span>
                              ) : (
                                t("statuses.pending")
                              )}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <Button size="sm" variant="outline" onClick={() => openTriage(q)} className="h-8 text-xs gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              {language === "mr" ? "व्यवस्थापन" : language === "hi" ? "प्रबंधन" : "Manage"}
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Triage & Officer Assignment Modal */}
        <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-card">
            <DialogHeader>
              <DialogTitle>
                TKT-{selectedTicket?.id} — {selectedTicket?.subject}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-3 pt-1">
                <span>{selectedTicket?.farmer_name || "Farmer"}</span>
                {selectedTicket?.farmer_phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {selectedTicket.farmer_phone}
                  </span>
                )}
                {selectedTicket?.district && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {selectedTicket.district}
                  </span>
                )}
                <span>· {formatDate(selectedTicket?.created_at, language)}</span>
              </DialogDescription>
            </DialogHeader>

            {selectedTicket && (
              <div className="space-y-4">
                {actionMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{actionMsg}</span>
                  </div>
                )}

                {selectedTicket.image_url && (
                  <img
                    src={selectedTicket.image_url}
                    alt={selectedTicket.subject}
                    className="max-h-56 w-auto rounded-xl border border-border object-cover"
                  />
                )}

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs leading-relaxed">
                  <span className="font-semibold block mb-1 text-foreground">Farmer Symptom Details:</span>
                  {selectedTicket.description}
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
                        <SelectValue placeholder="Select an active Extension Officer" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned (Open Queue)</SelectItem>
                        {officers.map((off) => (
                          <SelectItem key={off.id} value={String(off.id)}>
                            {off.name} ({off.district} · {off.department_id || off.phone})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {assigning && <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />}
                  </div>
                </div>

                {/* Direct Admin / Officer Prescription Box */}
                <form onSubmit={handleSubmitPrescription} className="space-y-3">
                  <Label htmlFor="triage-reply" className="text-xs font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    {language === "mr"
                      ? "थेट तज्ज्ञ सल्ला व औषधोपचार लिहा"
                      : language === "hi"
                        ? "सीधा विशेषज्ञ परामर्श व उपचार लिखें"
                        : "Official Agronomic Prescription"}
                  </Label>
                  <Textarea
                    id="triage-reply"
                    rows={4}
                    placeholder="Enter crop diagnosis, organic/chemical spray dosage per liter, and safety interval..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    required
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setSelectedTicket(null)}>
                      Close
                    </Button>
                    <Button type="submit" disabled={submittingReply || !replyText.trim()} className="gap-1.5">
                      {submittingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      {language === "mr" ? "सल्ला जतन करा" : language === "hi" ? "सलाह सहेजें" : "Submit & Mark Resolved"}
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
