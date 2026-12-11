"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import { Bell, AlertTriangle, Send, CheckCircle2, RefreshCw } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

export default function AdminAdvisoriesPage() {
  const { t, language } = useLanguage()
  const [advisories, setAdvisories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState("")
  const [district, setDistrict] = useState("Nashik")
  const [crop, setCrop] = useState("Tomato")
  const [content, setContent] = useState("")
  const [published, setPublished] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const loadAdvisories = async () => {
    setLoading(true)
    try {
      const res = await apiClient.getAdvisories(undefined, true)
      setAdvisories(res?.advisories || [])
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to load advisories")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdvisories()
  }, [])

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
        advisory_type: "Official Broadcast",
      })
      setAdvisories((prev) => [created, ...prev])
      setTitle("")
      setContent("")
      setPublished(true)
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
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to update advisory")
    }
  }

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="border-primary text-primary font-medium">
              {language === "mr" ? "कृषी प्रसारण" : language === "hi" ? "कृषि प्रसारण" : "Agronomic Broadcast"}
            </Badge>
            <Badge variant="secondary">
              {language === "mr" ? "प्रशासकीय कक्ष" : language === "hi" ? "प्रशासनिक कक्ष" : "Officer Desk"}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {language === "mr" ? "कृषी सल्लागार व इशारे" : language === "hi" ? "कृषि सलाह व चेतावनी" : "Agricultural Advisories & Alerts"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {language === "mr"
              ? "नोंदणीकृत शेतकऱ्यांच्या डॅशबोर्डवर अधिकृत हवामान, फवारणी व रोग इशारे प्रसारित करा."
              : language === "hi"
              ? "पंजीकृत किसानों के डैशबोर्ड पर मौसम, छिड़काव और रोग चेतावनी प्रसारित करें।"
              : "Broadcast official weather, disease warning, and spray advisories to registered farmers."}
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
              : "Advisory successfully published and broadcasted to farmers in selected districts!"}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                {language === "mr" ? "नवीन सल्ला प्रसारित करा" : language === "hi" ? "नई सलाह प्रसारित करें" : "Publish New Advisory"}
              </CardTitle>
              <CardDescription>
                {language === "mr" ? "जिल्हास्तरीय तातडीचे कृषी संदेश" : language === "hi" ? "जिला स्तरीय कृषि संदेश" : "Issue district-level advisories"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublish} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    {language === "mr" ? "सल्ला शीर्षक" : language === "hi" ? "सलाह शीर्षक" : "Advisory Headline"}
                  </label>
                  <Input 
                    value={title} 
                    onChange={(e) => setTitle(e.target.value)} 
                    placeholder={language === "mr" ? "उदा. टोमॅटो करपा रोगाचा प्रादुर्भाव टाळण्यासाठी सल्ला" : language === "hi" ? "उदा. टमाटर झुलसा रोकथाम सलाह" : "e.g. Weather warning for grape vineyards"} 
                    className="rounded-xl h-10"
                    required 
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">
                      {language === "mr" ? "जिल्हा" : language === "hi" ? "जिला" : "District"}
                    </label>
                    <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Nashik, Pune" className="rounded-xl h-10" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">
                      {language === "mr" ? "पीक" : language === "hi" ? "फसल" : "Crop"}
                    </label>
                    <Input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="Tomato, Grape" className="rounded-xl h-10" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    {language === "mr" ? "सविस्तर मार्गदर्शन" : language === "hi" ? "विस्तृत मार्गदर्शन" : "Detailed Instructions"}
                  </label>
                  <Textarea 
                    value={content} 
                    onChange={(e) => setContent(e.target.value)} 
                    placeholder={language === "mr" ? "सविस्तर शिफारस, औषधांचे प्रमाण व उपाय लिहा..." : language === "hi" ? "विस्तृत सिफारिश, दवा की मात्रा और उपाय लिखें..." : "Enter guidance notes, chemical dosage, or spray precautions..."} 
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

          <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    {language === "mr" ? "सक्रिय प्रसारित संदेश" : language === "hi" ? "सक्रिय प्रसारित संदेश" : "Broadcast Advisories"} ({advisories.filter((a) => a.is_active !== false).length})
                  </CardTitle>
                  <CardDescription>
                    {language === "mr" ? "डेटाबेसमधून शेतकऱ्यांच्या डॅशबोर्डवर थेट दिसणारे संदेश" : language === "hi" ? "डेटाबेस से किसान डैशबोर्ड पर दिखाई देने वाले संदेश" : "Persisted in database & broadcasted to farmer dashboards"}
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
                  description={language === "mr" 
                    ? "डावीकडील फॉर्म वापरून शेतकऱ्यांसाठी पहिला सल्ला किंवा इशारा प्रसारित करा."
                    : language === "hi"
                    ? "बाईं ओर दिए गए फॉर्म का उपयोग करके किसानों के लिए पहली सलाह जारी करें।"
                    : "Use the form on the left to broadcast your first advisory or weather alert to farmers."}
                />
              ) : (
                advisories.map((a) => (
                  <div key={a.id} className={`p-4 rounded-xl border transition-all space-y-2 ${a.is_active === false ? "opacity-60 border-border/40 bg-muted/20" : "border-border/70 bg-card/50 hover:bg-muted/30"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="border-amber-500 text-amber-600 gap-1 text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> {a.type}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">{a.district}</Badge>
                        <Badge variant="outline" className="text-[10px]">{a.crop}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{a.date}</span>
                        <Button size="sm" variant="ghost" className="h-6 text-[11px] px-2" onClick={() => handleToggle(a.id)}>
                          {a.is_active === false ? "Activate" : "Archive"}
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
