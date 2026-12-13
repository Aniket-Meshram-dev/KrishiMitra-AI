"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Send,
  HelpCircle,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  ShieldCheck,
  Building2,
  ImagePlus,
  X,
  PhoneCall,
  Volume2,
  VolumeX,
  MapPin
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"
import { useSpeechTts } from "@/lib/use-speech-tts"

interface CropOption {
  key: string
  value: string
  label: string
}

interface DistrictOption {
  key: string
  name: string
  mr: string
  hi: string
  en: string
}

function ConsultationContent() {
  const { lang, t } = useLanguage()
  const searchParams = useSearchParams()
  const initialCropParam = searchParams.get("crop") || ""
  const initialSubject = searchParams.get("subject") || ""

  const [crop, setCrop] = useState(initialCropParam || "Orange")
  const [subject, setSubject] = useState(initialSubject)
  const [description, setDescription] = useState("")
  const [district, setDistrict] = useState("Amravati")
  const [districtsList, setDistrictsList] = useState<DistrictOption[]>([])
  const [cropsList, setCropsList] = useState<CropOption[]>([])
  const [deskInfo, setDeskInfo] = useState<{ agro_zone?: string; soil_type?: string; kvk_helpline?: string } | null>(null)
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [reviewResponses, setReviewResponses] = useState<Record<number, string>>({})
  const [reviewingId, setReviewingId] = useState<number | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { speakingId, speak, stop } = useSpeechTts(lang)

  useEffect(() => {
    let active = true
    let resolvedDistrict = "Amravati"
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          const u = JSON.parse(stored)
          setCurrentUser(u)
          if (u?.district) {
            resolvedDistrict = u.district
            setDistrict(u.district)
          }
          if (!initialCropParam) {
            const firstCrop = Array.isArray(u?.crops) && u.crops.length > 0 ? u.crops[0] : u?.primary_crop
            if (firstCrop) setCrop(firstCrop)
          }
        } catch {
          // ignore
        }
      }
    }

    // Also pull backend farmer-stats so real primary_crops (e.g. Orange) auto-fill even if localStorage lacks crops[]
    apiClient.getFarmerDashboardStats(lang)
      .then((stats: any) => {
        if (!active || !stats) return
        if (stats.district) {
          resolvedDistrict = stats.district
          setDistrict(stats.district)
        }
        if (!initialCropParam && Array.isArray(stats.primary_crops) && stats.primary_crops.length > 0) {
          setCrop(stats.primary_crops[0])
        }
      })
      .catch(() => {})

    loadTickets()
    return () => {
      active = false
    }
  }, [])

  // Load all 36 Maharashtra districts + district KVK desk & all 39 crops
  useEffect(() => {
    let active = true
    apiClient.getDistricts()
      .then((res) => {
        if (!active) return
        if (Array.isArray(res?.districts)) setDistrictsList(res.districts)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [lang])

  useEffect(() => {
    let active = true
    apiClient.getConsultationDesk(district, lang)
      .then((desk) => {
        if (!active || !desk) return
        setDeskInfo({
          agro_zone: desk.agro_zone,
          soil_type: desk.soil_type,
          kvk_helpline: desk.kvk_helpline,
        })
        if (Array.isArray(desk.supported_crops)) {
          setCropsList(desk.supported_crops)
          // Snap current crop string to canonical supported_crops value if prefix matches (e.g. "Orange" -> "Orange (Nagpur Santra)")
          setCrop((prev) => {
            const pLow = (prev || "").trim().toLowerCase()
            if (!pLow) return desk.supported_crops[0]?.value || "Orange"
            const exact = desk.supported_crops.find((c: CropOption) => c.value.toLowerCase() === pLow)
            if (exact) return exact.value
            const pref = desk.supported_crops.find(
              (c: CropOption) => c.key === pLow || c.value.toLowerCase().startsWith(pLow)
            )
            return pref ? pref.value : prev
          })
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [district, lang])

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

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setPreviewUrl(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) return
    setLoading(true)
    setErrorMsg(null)
    setSubmittedSuccess(false)

    const cleanSubject = subject.trim() || `${crop} Advisory Request`
    try {
      if (selectedFile) {
        const fd = new FormData()
        fd.append("crop", crop)
        fd.append("subject", cleanSubject)
        fd.append("description", description.trim())
        fd.append("district", district)
        fd.append("file", selectedFile)
        await apiClient.createConsultationWithImage(fd)
      } else {
        await apiClient.createConsultation({
          crop,
          subject: cleanSubject,
          description: description.trim(),
          district
        })
      }
      setSubmittedSuccess(true)
      setDescription("")
      setSubject("")
      setSelectedFile(null)
      setPreviewUrl(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
      await loadTickets()
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to submit consultation")
    } finally {
      setLoading(false)
    }
  }

  const selectedCropLabel = cropsList.find((c) => c.value === crop)?.label || t(`crops.${crop}`, crop) || crop
  const subjectPlaceholder =
    lang === "mr"
      ? `उदा. ${selectedCropLabel} झाडावर पिवळे डाग किंवा फळगळ दिसत आहे`
      : lang === "hi"
        ? `उदा. ${selectedCropLabel} की पत्तियों पर धब्बे या फल झड़ने की समस्या`
        : `e.g. Leaf spots, curling, or fruit drop observed on ${selectedCropLabel}`

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge variant="outline" className="text-primary border-primary">
              {t("consult.deskBadge")}
            </Badge>
            {currentUser?.role === "officer" && (
              <Badge className="bg-emerald-600 text-white text-xs">
                {lang === "mr" ? "अधिकारी कक्ष" : lang === "hi" ? "अधिकारी समीक्षा डेस्क" : "Extension Officer Review Mode"}
              </Badge>
            )}
            {currentUser?.role === "admin" && (
              <Link href="/admin/queries">
                <Badge variant="secondary" className="text-xs cursor-pointer hover:bg-secondary/80">
                  ← {lang === "mr" ? "प्रशासक तक्रार कक्ष" : lang === "hi" ? "एडमिन टिकट डेस्क" : "Back to Admin Triage"}
                </Badge>
              </Link>
            )}
            {deskInfo?.agro_zone && (
              <Badge variant="secondary" className="text-xs gap-1 whitespace-normal text-left h-auto py-1 max-w-full">
                <MapPin className="w-3 h-3 text-primary shrink-0" />
                <span>{deskInfo.agro_zone}</span>
              </Badge>
            )}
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">{t("consult.cropLabel")}</label>
                    {cropsList.length > 0 ? (
                      <Select value={crop} onValueChange={setCrop}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select crop" />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                          {!cropsList.some((c) => c.value === crop) && crop && (
                            <SelectItem value={crop}>{crop}</SelectItem>
                          )}
                          {cropsList.map((c) => (
                            <SelectItem key={c.key} value={c.value}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input value={crop} onChange={(e) => setCrop(e.target.value)} required />
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">{t("consult.districtLabel")}</label>
                    {districtsList.length > 0 ? (
                      <Select value={district} onValueChange={setDistrict}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select district" />
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                          {!districtsList.some((d) => d.name === district) && district && (
                            <SelectItem value={district}>{district}</SelectItem>
                          )}
                          {districtsList.map((d) => (
                            <SelectItem key={d.key} value={d.name}>
                              {(d as any)[lang] || d.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input value={district} onChange={(e) => setDistrict(e.target.value)} required />
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("consult.subjectLabel")}</label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={subjectPlaceholder}
                    required
                  />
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

                {/* Optional Field/Leaf Photo Upload */}
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImagePick}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs gap-1.5"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      {lang === "mr"
                        ? "शेताचा / पानाचा फोटो जोडा (ऐच्छिक)"
                        : lang === "hi"
                          ? "खेत / पत्ती की फोटो जोड़ें (वैकल्पिक)"
                          : "Attach Field / Leaf Photo (Optional)"}
                    </Button>
                    {previewUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs text-destructive h-7 px-2"
                        onClick={() => {
                          setSelectedFile(null)
                          setPreviewUrl(null)
                          if (fileInputRef.current) fileInputRef.current.value = ""
                        }}
                      >
                        <X className="w-3.5 h-3.5 mr-1" />
                        {lang === "mr" ? "काढा" : lang === "hi" ? "हटाएं" : "Remove"}
                      </Button>
                    )}
                  </div>
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Selected field symptom"
                      className="h-24 w-auto rounded-lg border border-border object-cover"
                    />
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  <Send className="w-4 h-4 mr-2" />
                  {loading ? t("consult.submitting") : t("consult.submitBtn")}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Right Column: Regional Desk Info + Existing Tickets */}
          <div className="space-y-4">
            {deskInfo && (
              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Building2 className="w-4 h-4 text-primary shrink-0" />
                      <span>
                        {lang === "mr"
                          ? `${district} कृषी विज्ञान केंद्र (KVK) डेस्क`
                          : lang === "hi"
                            ? `${district} कृषि विज्ञान केंद्र (KVK) डेस्क`
                            : `${district} Regional KVK & SAU Desk`}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[11px] bg-background gap-1">
                      <PhoneCall className="w-3 h-3 text-primary" />
                      {deskInfo.kvk_helpline || "1800-180-1551"}
                    </Badge>
                  </div>
                  {deskInfo.agro_zone && (
                    <p className="text-xs text-muted-foreground">{deskInfo.agro_zone}</p>
                  )}
                  {deskInfo.soil_type && (
                    <p className="text-[11px] text-muted-foreground">
                      <strong className="text-foreground">
                        {lang === "mr" ? "प्रमुख माती:" : lang === "hi" ? "प्रमुख मिट्टी:" : "Dominant Soil:"}
                      </strong>{" "}
                      {deskInfo.soil_type}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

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
                const cropDisplayName = ticket.crop_label || t(`crops.${ticket.crop}`, ticket.crop) || ticket.crop
                const statusBadgeText =
                  ticket.status_label || (ticket.status === "resolved" ? t("statuses.resolved") : t("statuses.pending"))
                const districtDisplayName = ticket.district_label || ticket.district
                const ttsKey = `ticket-${ticket.id}`
                const isSpeakingTicket = speakingId === ttsKey

                return (
                  <Card key={ticket.id} className="border-border p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="text-xs">
                            {cropDisplayName}
                          </Badge>
                          {districtDisplayName && (
                            <Badge variant="secondary" className="text-[11px]">
                              {districtDisplayName}
                            </Badge>
                          )}
                          {(currentUser?.role === "officer" || currentUser?.role === "admin") && ticket.farmer_name && (
                            <Badge variant="outline" className="text-[10px]">
                              {ticket.farmer_name}{ticket.farmer_phone ? ` · ${ticket.farmer_phone}` : ""}
                            </Badge>
                          )}
                          {ticket.assigned_officer_id && ticket.assigned_officer_id === currentUser?.id && (
                            <Badge className="bg-primary text-primary-foreground text-[10px]">
                              {lang === "mr" ? "तुमच्याकडे सोपवलेला" : lang === "hi" ? "आपको आवंटित" : "Assigned to You"}
                            </Badge>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {formatDate(ticket.created_at, lang)}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm text-foreground mt-1">{ticket.subject}</h4>
                      </div>
                      <Badge variant={ticket.status === "resolved" ? "default" : "secondary"} className="text-[11px]">
                        {ticket.status === "in_progress"
                          ? (lang === "mr" ? "अधिकारी नेमलेले" : lang === "hi" ? "आवंटित" : "Assigned")
                          : statusBadgeText}
                      </Badge>
                    </div>

                    {ticket.image_url && (
                      <img
                        src={ticket.image_url}
                        alt={ticket.subject}
                        className="max-h-40 w-auto rounded-lg border border-border object-cover"
                      />
                    )}

                    <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg leading-relaxed">
                      {ticket.description}
                    </p>

                    {ticket.officer_response ? (
                      <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-primary">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>{t("consult.prescriptionTitle")}</span>
                            {ticket.assigned_officer_name && (
                              <Badge variant="outline" className="text-[10px] font-medium bg-background/80 text-foreground border-primary/30">
                                {ticket.assigned_officer_name}
                                {ticket.assigned_officer_department_id ? ` · ${ticket.assigned_officer_department_id}` : ""}
                              </Badge>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() =>
                              isSpeakingTicket
                                ? stop()
                                : speak(ttsKey, `${ticket.subject}. ${ticket.officer_response}`)
                            }
                            title={lang === "mr" ? "सल्ला ऐका" : lang === "hi" ? "सलाह सुनें" : "Listen prescription"}
                          >
                            {isSpeakingTicket ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </Button>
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

