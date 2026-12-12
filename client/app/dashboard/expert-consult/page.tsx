"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { 
  Send, 
  HelpCircle, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  MessageSquare,
  ShieldCheck,
  Building2
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

function ConsultationContent() {
  const { lang, t } = useLanguage()
  const searchParams = useSearchParams()
  const initialCrop = searchParams.get("crop") || "Tomato"
  const initialSubject = searchParams.get("subject") || ""

  const [crop, setCrop] = useState(initialCrop)
  const [subject, setSubject] = useState(initialSubject)
  const [description, setDescription] = useState("")
  const [district, setDistrict] = useState("Nashik")
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [reviewResponses, setReviewResponses] = useState<Record<number, string>>({})
  const [reviewingId, setReviewingId] = useState<number | null>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          const u = JSON.parse(stored)
          setCurrentUser(u)
          if (u?.district) setDistrict(u.district)
          if (!searchParams.get("crop")) {
            const firstCrop = Array.isArray(u?.crops) && u.crops.length > 0 ? u.crops[0] : u?.primary_crop
            if (firstCrop) setCrop(firstCrop)
          }
        } catch {
          // ignore
        }
      }
    }
    loadTickets()
  }, [])

  const loadTickets = async () => {
    try {
      const data = await apiClient.getConsultationTickets()
      setTickets(data || [])
    } catch {
      // ignore
    }
  }

  const handleReviewSubmit = async (ticketId: number) => {
    const respText = reviewResponses[ticketId]
    if (!respText || !respText.trim()) return
    setReviewingId(ticketId)

    try {
      await apiClient.reviewTicket(ticketId, respText.trim())
      setReviewResponses((prev) => ({ ...prev, [ticketId]: "" }))
      await loadTickets()
    } catch (e: any) {
      alert(e.message || "Failed to submit review")
    } finally {
      setReviewingId(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) return
    setLoading(true)
    setErrorMsg(null)

    try {
      await apiClient.createConsultation({
        crop,
        subject: subject || `${crop} Advisory Request`,
        description,
        district
      })
      setSubmittedSuccess(true)
      setDescription("")
      setSubject("")
      loadTickets()
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to submit consultation")
    } finally {
      setLoading(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="text-primary border-primary">
              {t("consult.deskBadge")}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {t("consult.title")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("consult.subtitle")}
          </p>
        </div>

        {submittedSuccess && (
          <div className="p-4 bg-green-500/10 text-green-700 dark:text-green-400 rounded-xl border border-green-500/20 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{t("consult.successMsg")}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Submit Question */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary" />
                {t("consult.newQueryTitle")}
              </CardTitle>
              <CardDescription>
                {t("consult.newQueryDesc")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">{t("consult.cropLabel")}</label>
                    <Input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="Tomato, Grape..." required />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">{t("consult.districtLabel")}</label>
                    <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Nashik, Pune..." required />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("consult.subjectLabel")}</label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t("consult.subjectPlaceholder")} required />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("consult.descLabel")}</label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("consult.descPlaceholder")}
                    rows={4}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  <Send className="w-4 h-4 mr-2" />
                  {loading ? t("consult.submitting") : t("consult.submitBtn")}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Existing Tickets */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-primary" />
              {t("consult.historyTitle")}
            </h3>

            {tickets.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={t("consult.noTickets")}
                description={
                  lang === "mr"
                    ? "कृषी तज्ज्ञांकडे विचारलेले प्रश्न व त्यांची उत्तरे येथे जतन केली जातात."
                    : lang === "hi"
                    ? "कृषि विशेषज्ञों से पूछे गए प्रश्न और उनके उत्तर यहां दिखाई देंगे।"
                    : "Your submitted queries to agricultural officers and their prescriptions will appear here."
                }
              />
            ) : (
              tickets.map((ticket) => {
                const cropDisplayName = t(`crops.${ticket.crop}`, ticket.crop) || ticket.crop
                const statusBadgeText = ticket.status === "resolved" ? t("statuses.resolved") : t("statuses.pending")

                return (
                  <Card key={ticket.id} className="border-border p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {cropDisplayName}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {formatDate(ticket.created_at, lang)}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm text-foreground mt-1">{ticket.subject}</h4>
                      </div>
                      <Badge variant={ticket.status === "resolved" ? "default" : "secondary"} className="text-[11px]">
                        {statusBadgeText}
                      </Badge>
                    </div>

                    <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg leading-relaxed">
                      {ticket.description}
                    </p>

                    {ticket.officer_response ? (
                      <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                          <ShieldCheck className="w-4 h-4" />
                          {t("consult.prescriptionTitle")}
                        </div>
                        <p className="text-xs text-foreground leading-relaxed pl-5">
                          {ticket.officer_response}
                        </p>
                      </div>
                    ) : (currentUser?.role === "officer" || currentUser?.role === "admin") ? (
                      <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-500/20 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                          <Building2 className="w-4 h-4" />
                          {t("consult.reviewDeskTitle")}
                        </div>
                        <Textarea
                          placeholder={t("consult.reviewPlaceholder")}
                          className="text-xs"
                          rows={2}
                          value={reviewResponses[ticket.id] || ""}
                          onChange={(e) => setReviewResponses((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                        />
                        <Button
                          size="sm"
                          className="text-xs h-7 bg-primary hover:bg-primary/90"
                          disabled={reviewingId === ticket.id}
                          onClick={() => handleReviewSubmit(ticket.id)}
                        >
                          {reviewingId === ticket.id ? t("consult.submitting") : t("consult.submitReviewBtn")}
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-[11px] text-amber-600">
                        <Clock className="w-3.5 h-3.5" />
                        {t("consult.statusPending")}
                      </div>
                    )}
                  </Card>
                )
              })
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function ExpertConsultationPage() {
  const { t } = useLanguage()

  return (
    <Suspense fallback={
      <DashboardLayout>
        <div className="p-8 text-center text-sm text-muted-foreground">
          {t("common.loading")}
        </div>
      </DashboardLayout>
    }>
      <ConsultationContent />
    </Suspense>
  )
}
