"use client"

import { useState, useEffect, useCallback } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Shield, Cpu, Database, RefreshCw, Save, CheckCircle2, Cloud, AlertCircle, Loader2 } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"

export default function AdminSettingsPage() {
  const { language } = useLanguage()
  const [settingsData, setSettingsData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedBanner, setSavedBanner] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [threshold, setThreshold] = useState("0.90")
  const [helpline, setHelpline] = useState("1800-180-1551")
  const [announcement, setAnnouncement] = useState("")
  const [autoEscalate, setAutoEscalate] = useState(true)

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const s = await apiClient.getAdminSettings()
      setSettingsData(s)
      if (s?.disease_confidence_threshold !== undefined) {
        setThreshold(String(s.disease_confidence_threshold))
      }
      if (s?.kisan_helpline) setHelpline(s.kisan_helpline)
      setAnnouncement(s?.portal_announcement || "")
      setAutoEscalate(Boolean(s?.auto_escalate_uncertain ?? true))
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to load settings")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrorMsg(null)
    setSavedBanner(false)
    try {
      const numThresh = Math.min(0.99, Math.max(0.5, Number(threshold) || 0.9))
      const updated = await apiClient.updateAdminSettings({
        disease_confidence_threshold: numThresh,
        kisan_helpline: helpline.trim() || "1800-180-1551",
        portal_announcement: announcement.trim(),
        auto_escalate_uncertain: autoEscalate,
      })
      setSettingsData(updated)
      setThreshold(String(updated.disease_confidence_threshold))
      setSavedBanner(true)
      setTimeout(() => setSavedBanner(false), 4000)
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save configuration")
    } finally {
      setSaving(false)
    }
  }

  const runtime = settingsData?.runtime || {}

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="border-primary text-primary font-medium">
                {language === "mr" ? "प्रणाली संरचना" : language === "hi" ? "प्रणाली संरचना" : "System Config"}
              </Badge>
              <Badge variant="secondary">
                {language === "mr" ? "सुरक्षा निकष" : language === "hi" ? "सुरक्षा मानदंड" : "Production Safeguards"}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {language === "mr" ? "प्रणाली सेटिंग्ज" : language === "hi" ? "प्लेटफॉर्म सेटिंग्स" : "Platform Settings"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr"
                ? "AI सुरक्षा निकष, किसान हेल्पलाइन, शेतकरी सूचना आणि मॉडेल स्थिती नियंत्रित करा."
                : language === "hi"
                  ? "AI सुरक्षा मानक, किसान हेल्पलाइन, पोर्टल घोषणा और मॉडल स्थिति नियंत्रित करें।"
                  : "Configure persisted AI safety thresholds, helpline numbers, portal announcements, and runtime health."}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadSettings} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            {language === "mr" ? "रीफ्रेश" : language === "hi" ? "रीफ्रेश" : "Refresh"}
          </Button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-destructive/10 text-destructive text-xs font-medium rounded-xl flex items-center gap-2 border border-destructive/20">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedBanner && (
          <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium rounded-xl flex items-center gap-2 border border-emerald-500/25">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {language === "mr"
                ? "सेटिंग्ज यशस्वीरीत्या डेटाबेसमध्ये जतन केल्या गेल्या!"
                : language === "hi"
                  ? "सेटिंग्स सफलतापूर्वक डेटाबेस में सहेजी गईं!"
                  : "Settings persisted in PostgreSQL and synced to active Farmer & AI runtime."}
            </span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                {language === "mr"
                  ? "AI सुरक्षा गेट व शेतकरी सूचना"
                  : language === "hi"
                    ? "AI सुरक्षा गेट व किसान सूचना"
                    : "AI Safety Threshold & Farmer Broadcast Banner"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "येथे बदललेले नियम सर्व शेतकरी पोर्टल व रोग तपासणीवर त्वरित लागू होतात."
                  : language === "hi"
                    ? "यहाँ सहेजे गए नियम पूरे किसान पोर्टल व रोग पहचान पर तुरंत लागू होते हैं।"
                    : "Saved in PostgreSQL and applied immediately across Disease Detection and Farmer Dashboard."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="conf-thresh">
                    {language === "mr"
                      ? "रोग निदान खात्री मर्यादा (0.50 – 0.99)"
                      : language === "hi"
                        ? "रोग निदान सुरक्षा सीमा (0.50 – 0.99)"
                        : "Disease Confidence Threshold (0.50 – 0.99)"}
                  </Label>
                  <Input
                    id="conf-thresh"
                    type="number"
                    step="0.01"
                    min="0.50"
                    max="0.99"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {language === "mr"
                      ? "या मर्यादेपेक्षा कमी खात्री असल्यास तज्ज्ञ सल्ल्याची शिफारस केली जाते."
                      : language === "hi"
                        ? "इस सीमा से कम स्कोर पर विशेषज्ञ अधिकारी को रेफर करने का सुझाव दिया जाता है।"
                        : "Predictions below this confidence trigger secondary review / officer escalation."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="kisan-helpline">
                    {language === "mr"
                      ? "किसान कॉल सेंटर हेल्पलाइन"
                      : language === "hi"
                        ? "किसान कॉल सेंटर हेल्पलाइन"
                        : "Kisan Call Centre Helpline"}
                  </Label>
                  <Input
                    id="kisan-helpline"
                    value={helpline}
                    onChange={(e) => setHelpline(e.target.value)}
                    placeholder="1800-180-1551"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Shown across Farmer Help Guide, Consultations, and Login support footer.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="portal-announcement">
                  {language === "mr"
                    ? "शेतकरी डॅशबोर्ड मुख्य सूचना (ऐच्छिक)"
                    : language === "hi"
                      ? "किसान डैशबोर्ड मुख्य सूचना (वैकल्पिक)"
                      : "Farmer Portal Announcement Banner (Optional)"}
                </Label>
                <Input
                  id="portal-announcement"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder={
                    language === "mr"
                      ? "उदा. रब्बी पीक विमा नोंदणी ३१ डिसेंबरपर्यंत सुरू आहे."
                      : language === "hi"
                        ? "उदा. रबी फसल बीमा पंजीकरण 31 दिसंबर तक खुला है।"
                        : "e.g. Heavy monsoon wind alert across Vidarbha — avoid foliar spraying today."
                  }
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-muted/20">
                <div>
                  <Label className="text-sm font-medium">
                    {language === "mr"
                      ? "अनिश्चित रोग स्कॅनसाठी अधिकारी सल्ला सुचवा"
                      : language === "hi"
                        ? "अनिश्चित रोग स्कैन पर अधिकारी परामर्श सुझाएं"
                        : "Prompt Extension Officer Escalation on Uncertain Scans"}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically display one-click officer escalation when leaf scan confidence falls below threshold.
                  </p>
                </div>
                <Switch checked={autoEscalate} onCheckedChange={setAutoEscalate} />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={saving || loading} className="gap-2">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {language === "mr" ? "सेटिंग्ज जतन करा" : language === "hi" ? "सेटिंग्स सहेजें" : "Save Settings"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Cpu className="w-4 h-4 text-primary" />
                {language === "mr" ? "सक्रिय AI मॉडेल व क्लाउड स्थिती" : language === "hi" ? "सक्रिय AI मॉडल व क्लाउड स्थिति" : "Active AI Runtime & Infrastructure"}
              </CardTitle>
              <CardDescription>Live health metadata read directly from FastAPI & PostgreSQL</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">
                    Disease Classifier ({runtime.disease_model_arch || "ConvNeXt-Tiny"})
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    best_disease_model.pth + Orange Specialist · {runtime.disease_classes ?? "—"} Unique Disease Classes
                  </p>
                </div>
                <Badge
                  variant={runtime.disease_model_status?.includes("loaded") ? "default" : "secondary"}
                  className={runtime.disease_model_status?.includes("loaded") ? "bg-emerald-600 text-white text-xs" : "text-xs"}
                >
                  {runtime.disease_model_status?.includes("loaded")
                    ? "Loaded & Active"
                    : runtime.disease_model_status || (loading ? "Checking..." : "Offline")}
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-primary" /> Primary Database & Crops Coverage
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    PostgreSQL / Neon Serverless · {runtime.districts_covered ?? 36} Districts · {runtime.supported_crops ?? 39} Crops
                  </p>
                </div>
                <Badge variant="outline" className="text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                  {runtime.database_status || (loading ? "Checking..." : "Connected")}
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 text-primary" /> Free Cloud Media Storage (Cloudinary)
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Signed/Unsigned HTTPS upload for Leaf Scans & Soil Health Cards (Zero S3 dependency)
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {runtime.cloudinary_configured ? "Configured" : "Optional (.env)"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </AdminLayout>
  )
}
