"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { OfficerLayout } from "@/components/officer/officer-layout"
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
  Bell,
  Send,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Sparkles,
  Search,
  X,
  Users,
  Archive,
  MessageSquare,
  AlertCircle,
  Loader2,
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
  created_at?: string | null
}

const TYPE_OPTIONS = [
  { value: "Official Broadcast", mr: "अधिकृत सूचना", hi: "आधिकारिक सूचना", en: "Official Broadcast" },
  { value: "Disease Alert", mr: "रोग सतर्कता", hi: "रोग चेतावनी", en: "Disease Alert" },
  { value: "Weather & Spray", mr: "हवामान व फवारणी", hi: "मौसम व छिड़काव", en: "Weather & Spray" },
  { value: "Mandi & Harvest", mr: "बाजार व काढणी", hi: "मंडी व कटाई", en: "Mandi & Harvest" },
]

export default function OfficerAdvisoriesPage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [officerInfo, setOfficerInfo] = useState<any>(null)
  const [advisories, setAdvisories] = useState<AdvisoryItem[]>([])
  const [summary, setSummary] = useState({ total: 0, active: 0, archived: 0, active_farmers_total: 0 })
  const [cropsCatalog, setCropsCatalog] = useState<{ key: string; value: string; label: string }[]>([])

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")
  const [published, setPublished] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const [title, setTitle] = useState("")
  const [district, setDistrict] = useState("")
  const [crop, setCrop] = useState("All Crops")
  const [advisoryType, setAdvisoryType] = useState("Disease Alert")
  const [content, setContent] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "archived">("all")

  const loadAdvisories = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const [ov, advRes, deskRes] = await Promise.all([
        apiClient.getOfficerOverview(language).catch(() => null),
        apiClient.getAdvisories(undefined, true, language),
        apiClient.getConsultationDesk("Amravati", language).catch(() => null),
      ])
      if (ov?.officer) {
        setOfficerInfo(ov.officer)
        setDistrict((prev) => prev || ov.officer.district || "Amravati")
      }
      setAdvisories(advRes?.advisories || [])
      if (advRes?.summary) setSummary(advRes.summary)
      if (Array.isArray(deskRes?.supported_crops)) {
        setCropsCatalog(deskRes.supported_crops)
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "सूचना लोड करता आल्या नाहीत."
            : language === "hi"
              ? "सूचनाएं लोड नहीं हो सकीं।"
              : "Could not load advisories.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadAdvisories()
  }, [loadAdvisories])

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    try {
      setPublishing(true)
      setErrorMsg("")
      setPublished(false)
      await apiClient.createAdvisory(
        {
          title: title.trim(),
          district: district || officerInfo?.district || "All Maharashtra",
          crop,
          content: content.trim(),
          advisory_type: advisoryType,
        },
        language
      )
      setTitle("")
      setContent("")
      setPublished(true)
      setTimeout(() => setPublished(false), 4000)
      await loadAdvisories()
      window.dispatchEvent(new Event("officerUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to publish advisory")
    } finally {
      setPublishing(false)
    }
  }

  const handleToggle = async (id: number) => {
    try {
      await apiClient.toggleAdvisory(id, language)
      await loadAdvisories()
      window.dispatchEvent(new Event("officerUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to toggle advisory")
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteAdvisory(id)
      await loadAdvisories()
      window.dispatchEvent(new Event("officerUpdated"))
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to delete advisory")
    }
  }

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return advisories.filter((a) => {
      if (statusFilter === "active" && !a.is_active) return false
      if (statusFilter === "archived" && a.is_active) return false
      if (!q) return true
      return [a.title, a.content, a.district_label || a.district, a.crop_label || a.crop, a.created_by_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [advisories, statusFilter, searchTerm])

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
                  {language === "mr" ? "जिल्हा सूचना प्रसारण" : language === "hi" ? "जिला सूचना प्रसारण" : "District Advisories"}
                </Badge>
                {officerInfo?.district_label && (
                  <Badge variant="secondary" className="text-xs">
                    {officerInfo.district_label}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr" ? "पीक व हवामान सूचना" : language === "hi" ? "फसल व मौसम सलाह" : "Crop & Weather Alerts"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "शेतकऱ्यांच्या होम स्क्रीनवर थेट रोग सतर्कता, हवामान व फवारणी मार्गदर्शन पाठवा."
                  : language === "hi"
                    ? "किसानों की होम स्क्रीन पर सीधे रोग चेतावनी, मौसम और छिड़काव सलाह भेजें।"
                    : "Send district weather warnings, spray timings, and crop outbreak alerts directly to farmer dashboards."}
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
              <Link href="/officer/queries">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <MessageSquare className="w-4 h-4" />
                  {language === "mr" ? "शेतकरी प्रश्न" : language === "hi" ? "किसान सवाल" : "Farmer Questions"}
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
            <Button size="sm" variant="outline" onClick={loadAdvisories}>
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {published && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-2xl flex items-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              {language === "mr"
                ? "सूचना प्रसारित केली गेली आणि शेतकऱ्यांच्या डॅशबोर्डवर दिसत आहे!"
                : language === "hi"
                  ? "सलाह सफलतापूर्वक प्रसारित की गई और किसानों के डैशबोर्ड पर दिख रही है!"
                  : "Advisory published and live on matching farmer dashboards!"}
            </span>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "एकूण सूचना" : language === "hi" ? "कुल सूचनाएं" : "Total Alerts"}
                </span>
                <Bell className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : summary.total}</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "सक्रिय सूचना" : language === "hi" ? "सक्रिय सूचनाएं" : "Active on Portal"}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600 mt-2">{loading ? "—" : summary.active}</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "संग्रहित" : language === "hi" ? "संग्रहीत" : "Archived"}
                </span>
                <Archive className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-xl sm:text-2xl font-bold mt-2">{loading ? "—" : summary.archived}</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "पात्र शेतकरी" : language === "hi" ? "सक्रिय किसान" : "Reachable Farmers"}
                </span>
                <Users className="w-4 h-4 text-primary" />
              </div>
              <p className="text-xl sm:text-2xl font-bold text-primary mt-2">
                {loading ? "—" : summary.active_farmers_total}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Publish Form + Advisories Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <Card className="lg:col-span-2 border-border/60 bg-card/85 rounded-2xl shadow-sm h-fit">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" />
                {language === "mr" ? "नवीन सूचना पाठवा" : language === "hi" ? "नई सलाह जारी करें" : "Publish New Alert"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "शेतकऱ्यांच्या होम स्क्रीनवर ही सूचना त्वरित दिसेल."
                  : language === "hi"
                    ? "किसानों की होम स्क्रीन पर यह सूचना तुरंत दिखेगी।"
                    : "Published alerts appear immediately on matching Farmer Dashboards."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublish} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{language === "mr" ? "शीर्षक" : language === "hi" ? "शीर्षक" : "Alert Title"}</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "उदा. संत्र्यावरील खैऱ्या रोगापासून बचाव उपाय"
                        : language === "hi"
                          ? "उदा. संतरे में कैंकर रोग से बचाव की सलाह"
                          : "e.g. Preventive copper spray advisory for Citrus Canker"
                    }
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>{language === "mr" ? "जिल्हा" : language === "hi" ? "ज़िला" : "Target District"}</Label>
                    <Select value={district || "All Maharashtra"} onValueChange={setDistrict}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All Maharashtra">
                          {language === "mr" ? "सर्व महाराष्ट्र" : language === "hi" ? "पूरा महाराष्ट्र" : "All Maharashtra"}
                        </SelectItem>
                        {MAHARASHTRA_DISTRICTS_LIST.map((d) => (
                          <SelectItem key={d.key} value={d.name}>
                            {language === "mr" ? d.mr : language === "hi" ? d.hi : d.en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>{language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Crop"}</Label>
                    <Select value={crop} onValueChange={setCrop}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All Crops">
                          {language === "mr" ? "सर्व पिके" : language === "hi" ? "सभी फसलें" : "All Crops"}
                        </SelectItem>
                        {cropsCatalog.map((c) => (
                          <SelectItem key={c.key} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>{language === "mr" ? "सूचनेचा प्रकार" : language === "hi" ? "सूचना प्रकार" : "Alert Category"}</Label>
                  <Select value={advisoryType} onValueChange={setAdvisoryType}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TYPE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt[language]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{language === "mr" ? "सविस्तर मार्गदर्शन" : language === "hi" ? "विस्तृत संदेश" : "Advisory Message"}</Label>
                  <Textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "शेतकऱ्यांसाठी सोपे उपाय, औषधाचे प्रमाण आणि सुरक्षित वेळ लिहा..."
                        : language === "hi"
                          ? "किसानों के लिए सरल उपाय, दवा की मात्रा व सुरक्षित समय लिखें..."
                          : "Write clear spray dosage, safe timing, and crop guidance for farmers..."
                    }
                    required
                  />
                </div>

                <Button type="submit" disabled={publishing} className="w-full gap-2">
                  {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {language === "mr" ? "सूचना प्रसारित करा" : language === "hi" ? "सूचना जारी करें" : "Publish Advisory"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-3 space-y-4">
            <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
              <CardContent className="p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "active", "archived"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={statusFilter === st ? "default" : "outline"}
                      onClick={() => setStatusFilter(st)}
                      className="rounded-xl text-xs"
                    >
                      {st === "all"
                        ? (language === "mr" ? "सर्व" : language === "hi" ? "सभी" : "All")
                        : st === "active"
                          ? (language === "mr" ? "सक्रिय" : language === "hi" ? "सक्रिय" : "Active")
                          : (language === "mr" ? "संग्रहित" : language === "hi" ? "संग्रहीत" : "Archived")}
                    </Button>
                  ))}
                </div>
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={language === "mr" ? "सूचना शोधा..." : language === "hi" ? "सूचना खोजें..." : "Search alerts..."}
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
              </CardContent>
            </Card>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : filtered.length === 0 ? (
              <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm p-6">
                <EmptyState
                  icon={Bell}
                  title={language === "mr" ? "अद्याप सूचना नाहीत" : language === "hi" ? "अभी कोई सूचना नहीं" : "No advisories found"}
                  description={
                    language === "mr"
                      ? "डावीकडील फॉर्ममधून शेतकऱ्यांसाठी पहिली जिल्हा सूचना प्रसारित करा."
                      : language === "hi"
                        ? "बाएं फॉर्म से किसानों के लिए पहली जिला सलाह जारी करें।"
                        : "Use the form on the left to publish an alert to matching farmers."
                  }
                />
              </Card>
            ) : (
              <div className="space-y-3">
                {filtered.map((adv) => (
                  <Card key={adv.id} className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
                    <CardContent className="p-4 sm:p-5 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={adv.is_active ? "default" : "secondary"} className="text-[11px]">
                              {adv.type_label || adv.type}
                            </Badge>
                            <Badge variant="outline" className="text-[11px]">
                              {adv.district_label || adv.district}
                            </Badge>
                            <Badge variant="outline" className="text-[11px]">
                              {adv.crop_label || adv.crop}
                            </Badge>
                          </div>
                          <h3 className="font-bold text-sm sm:text-base text-foreground">{adv.title}</h3>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button size="sm" variant="outline" onClick={() => handleToggle(adv.id)} className="text-xs">
                            {adv.is_active
                              ? (language === "mr" ? "थांबवा" : language === "hi" ? "रोकें" : "Pause")
                              : (language === "mr" ? "सक्रिय करा" : language === "hi" ? "सक्रिय करें" : "Activate")}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(adv.id)}
                            className="text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line">{adv.content}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1">
                        <span>
                          {adv.created_by_name ? `${adv.created_by_name} · ` : ""}
                          {formatDate(adv.created_at, language)}
                        </span>
                        {typeof adv.target_farmers_count === "number" && (
                          <span>
                            {adv.target_farmers_count}{" "}
                            {language === "mr" ? "शेतकऱ्यांपर्यंत पोहोच" : language === "hi" ? "किसानों तक पहुँच" : "farmers reached"}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </OfficerLayout>
  )
}
