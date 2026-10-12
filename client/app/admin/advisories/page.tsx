"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import { Bell, CloudRain, AlertTriangle, Send, CheckCircle2 } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export default function AdminAdvisoriesPage() {
  const { t, language } = useLanguage()
  const [advisories, setAdvisories] = useState<any[]>([])
  const [title, setTitle] = useState("")
  const [district, setDistrict] = useState("Nashik")
  const [crop, setCrop] = useState("Tomato")
  const [content, setContent] = useState("")
  const [published, setPublished] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_admin_advisories")
      if (stored) {
        try {
          setAdvisories(JSON.parse(stored))
        } catch {
          setAdvisories([])
        }
      }
    }
  }, [])

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const newAdv = {
      id: Date.now(),
      title: title.trim(),
      district: district.trim(),
      crop: crop.trim(),
      content: content.trim(),
      type: "Official Broadcast",
      date: new Date().toLocaleDateString(language === "mr" ? "mr-IN" : "en-GB"),
      active: true
    }
    const updated = [newAdv, ...advisories]
    setAdvisories(updated)
    if (typeof window !== "undefined") {
      localStorage.setItem("krishimitra_admin_advisories", JSON.stringify(updated))
    }
    setTitle("")
    setContent("")
    setPublished(true)
    setTimeout(() => setPublished(false), 4000)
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
                <Button type="submit" className="w-full gap-2 min-h-[44px] rounded-xl">
                  <Send className="w-4 h-4" />
                  {language === "mr" ? "सल्ला प्रसारित करा" : language === "hi" ? "सलाह प्रसारित करें" : "Broadcast Advisory"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                {language === "mr" ? "सक्रिय प्रसारित संदेश" : language === "hi" ? "सक्रिय प्रसारित संदेश" : "Active Broadcast Advisories"} ({advisories.length})
              </CardTitle>
              <CardDescription>
                {language === "mr" ? "शेतकऱ्यांच्या मोबाईल डॅशबोर्डवर थेट दिसणारे संदेश" : language === "hi" ? "किसान डैशबोर्ड पर दिखाई देने वाले संदेश" : "Currently broadcasted to farmer dashboards"}
              </CardDescription>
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
                  <div key={a.id} className="p-4 rounded-xl border border-border/70 bg-card/50 hover:bg-muted/30 transition-all space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="border-amber-500 text-amber-600 gap-1 text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> {a.type}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">{a.district}</Badge>
                        <Badge variant="outline" className="text-[10px]">{a.crop}</Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">{a.date}</span>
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
