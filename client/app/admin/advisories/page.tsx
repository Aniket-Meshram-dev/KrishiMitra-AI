"use client"

import { useState, useEffect, useCallback, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Bell, AlertTriangle, Send, CheckCircle2, RefreshCw, Trash2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"

const ADVISORY_TYPES = [
  "Official Broadcast",
  "Disease Alert",
  "Weather Warning",
  "Spray Advisory",
  "Market Update",
]

const ADVISORY_CROPS = [
  "All Crops",
  "Orange",
  "Cotton",
  "Soybean",
  "Onion",
  "Tomato",
  "Grape",
  "Pomegranate",
  "Sugarcane",
  "Wheat",
  "Rice",
  "Chickpea",
  "Turmeric",
  "Banana",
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

function AdminAdvisoriesInner() {
  const { language, t } = useLanguage()
  const searchParams = useSearchParams()
  const districtParam = searchParams.get("district")
  const [advisories, setAdvisories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState("")
  const [district, setDistrict] = useState(() => resolveAdvisoryDistrict(districtParam))
  const [crop, setCrop] = useState("All Crops")
  const [advisoryType, setAdvisoryType] = useState("Official Broadcast")
  const [content, setContent] = useState("")
  const [published, setPublished] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (districtParam) {
      setDistrict(resolveAdvisoryDistrict(districtParam))
    }
  }, [districtParam])

  const loadAdvisories = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient.getAdvisories(undefined, true)
      setAdvisories(res?.advisories || [])
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to load advisories")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAdvisories()
  }, [loadAdvisories])

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSubmitting(true)
    setErrorMsg(null)
    try {
      const created = await apiClient.createAdvisory({
        title: title.trim(),
        district: district.trim() || "All Maharashtra",
        crop: crop.trim() || "All Crops",
        content: content.trim(),
        advisory_type: advisoryType,
      })
      setAdvisories((prev) => [created, ...prev])
      setTitle("")
      setContent("")
      setPublished(true)
      window.dispatchEvent(new Event("adminUpdated"))
      setTimeout(() => setPublished(false), 4000)
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to publish advisory")
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggle = async (id: number) => {
    try {
      const updated = await apiClient.toggleAdvisory(id)
      setAdvisories((prev) => prev.map((a) => (a.id === id ? updated : a)))
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to update advisory")
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiClient.deleteAdvisory(id)
      setAdvisories((prev) => prev.filter((a) => a.id !== id))
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to delete advisory")
    }
  }

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="border-primary text-primary font-medium">
              {language === "mr" ? "शेतकरी सूचना" : language === "hi" ? "किसान सूचनाएं" : "Farmer Alerts"}
            </Badge>
            <Badge variant="secondary">
              {language === "mr" ? "अधिकारी व प्रशासक" : language === "hi" ? "अधिकारी व एडमिन" : "Officer & Admin Sync"}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {language === "mr" ? "पीक व हवामान सूचना" : language === "hi" ? "फसल व मौसम सलाह" : "Crop & Weather Alerts"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {language === "mr"
              ? "नोंदणीकृत शेतकऱ्यांच्या होम स्क्रीनवर थेट हवामान, फवारणी व रोग इशारे पाठवा."
              : language === "hi"
                ? "किसानों की होम स्क्रीन पर सीधे मौसम, छिड़काव और रोग की सूचनाएं भेजें।"
                : "Send district weather warnings, spray tips, and crop alerts straight to farmer dashboards."}
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 border border-destructive/30 text-destructive rounded-2xl text-sm">
            {errorMsg}
          </div>
        )}

        {published && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-2xl flex items-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            {language === "mr"
              ? "सल्लागार संदेश यशस्वीरीत्या प्रसारित करण्यात आला!"
              : language === "hi"
                ? "सलाहकार संदेश सफलतापूर्वक प्रसारित किया गया!"
                : "Advisory published and synced to matching farmers on the Farmer Portal!"}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-1">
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
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    {language === "mr" ? "सल्ला प्रकार" : language === "hi" ? "सलाह प्रकार" : "Alert Type"}
                  </label>
                  <Select value={advisoryType} onValueChange={setAdvisoryType}>
                    <SelectTrigger className="rounded-xl h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADVISORY_TYPES.map((tp) => (
                        <SelectItem key={tp} value={tp}>
                          {tp}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    {language === "mr" ? "सल्ला शीर्षक" : language === "hi" ? "सलाह शीर्षक" : "Advisory Headline"}
                  </label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "उदा. टोमॅटो करपा रोगाचा प्रादुर्भाव टाळण्यासाठी सल्ला"
                        : language === "hi"
                          ? "उदा. टमाटर झुलसा रोकथाम सलाह"
                          : "e.g. Preventive Copper Spray Alert for Citrus Orchards"
                    }
                    className="rounded-xl h-10"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">
                      {language === "mr" ? "जिल्हा" : language === "hi" ? "जिला" : "Target District"}
                    </label>
                    <Select value={district} onValueChange={setDistrict}>
                      <SelectTrigger className="rounded-xl h-10">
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
                    <label className="text-xs font-semibold text-foreground mb-1 block">
                      {language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Target Crop"}
                    </label>
                    <Select value={crop} onValueChange={setCrop}>
                      <SelectTrigger className="rounded-xl h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {ADVISORY_CROPS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c === "All Crops" ? c : t("crops." + c, c)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    {language === "mr" ? "सविस्तर मार्गदर्शन" : language === "hi" ? "विस्तृत मार्गदर्शन" : "Detailed Instructions"}
                  </label>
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
                <Button type="submit" disabled={submitting} className="w-full gap-2 min-h-[44px] rounded-xl">
                  <Send className="w-4 h-4" />
                  {language === "mr" ? "सल्ला प्रसारित करा" : language === "hi" ? "सलाह प्रसारित करें" : "Broadcast Advisory"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    {language === "mr" ? "सक्रिय प्रसारित संदेश" : language === "hi" ? "सक्रिय प्रसारित संदेश" : "Broadcast Advisories"} (
                    {advisories.filter((a) => a.is_active !== false).length})
                  </CardTitle>
                  <CardDescription>
                    {language === "mr"
                      ? "शेतकऱ्यांच्या डॅशबोर्डवर थेट दिसणारे सक्रिय संदेश"
                      : language === "hi"
                        ? "किसान डैशबोर्ड पर सीधे दिखाई देने वाले सक्रिय संदेश"
                        : "Saved and shown live on matching farmer dashboards"}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={loadAdvisories} disabled={loading}>
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {advisories.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title={language === "mr" ? "कोणताही सक्रिय सल्ला नाही" : language === "hi" ? "कोई सक्रिय सलाह नहीं है" : "No active broadcast advisories"}
                  description={
                    language === "mr"
                      ? "डावीकडील फॉर्म वापरून शेतकऱ्यांसाठी पहिला सल्ला किंवा इशारा प्रसारित करा."
                      : language === "hi"
                        ? "बाईं ओर दिए गए फॉर्म का उपयोग करके किसानों के लिए पहली सलाह जारी करें।"
                        : "Use the form on the left to broadcast your first advisory or weather alert to farmers."
                  }
                />
              ) : (
                advisories.map((a) => (
                  <div
                    key={a.id}
                    className={`p-4 rounded-xl border transition-all space-y-2 ${
                      a.is_active === false ? "opacity-60 border-border/40 bg-muted/20" : "border-border/70 bg-card/50 hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="border-amber-500 text-amber-600 gap-1 text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> {a.type}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {a.district}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {a.crop === "All Crops" ? a.crop : t("crops." + a.crop, a.crop)}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">{a.date}</span>
                        <Button size="sm" variant="ghost" className="h-7 text-[11px] px-2" onClick={() => handleToggle(a.id)}>
                          {a.is_active === false ? "Activate" : "Archive"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(a.id)}
                          title="Delete Advisory"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    <h4 className="font-semibold text-foreground text-sm">{a.title}</h4>
                    {a.content && <p className="text-xs text-muted-foreground leading-relaxed">{a.content}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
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
