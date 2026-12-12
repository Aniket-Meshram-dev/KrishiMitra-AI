"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Shield, Cpu, Database, RefreshCw, Save, CheckCircle2, Cloud, AlertCircle, Loader2, Sparkles, BarChart3, X } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"
import { formatDate } from "@/lib/i18n"

export default function AdminSettingsPage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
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
      setErrorMsg(
        e?.message ||
          (language === "mr"
            ? "सेटिंग्ज लोड करता आल्या नाहीत."
            : language === "hi"
              ? "सेटिंग्स लोड नहीं हो सकीं।"
              : "Failed to load settings")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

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
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "सेटिंग्ज जतन करता आल्या नाहीत."
            : language === "hi"
              ? "सेटिंग्स सहेजी नहीं जा सकीं।"
              : "Failed to save configuration")
      )
    } finally {
      setSaving(false)
    }
  }

  const runtime = settingsData?.runtime || {}

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Soft Emerald Header Card matching Farmer Portal & sibling Admin pages */}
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
                  {language === "mr" ? "ॲप सेटिंग्ज" : language === "hi" ? "ऐप सेटिंग्स" : "App Preferences"}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {language === "mr" ? "शेतकरी मदत" : language === "hi" ? "किसान मदद" : "Farmer Safety"}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr" ? "प्रणाली सेटिंग्ज" : language === "hi" ? "प्लेटफॉर्म सेटिंग्स" : "Platform Settings"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "रोग तपासणी नियम, किसान हेल्पलाइन, शेतकऱ्यांसाठी मुख्य सूचना आणि प्रणाली स्थिती व्यवस्थापित करा."
                  : language === "hi"
                    ? "फसल जांच नियम, किसान हेल्पलाइन, किसानों के लिए मुख्य सूचना और सिस्टम स्थिति संभालें।"
                    : "Manage scan accuracy limits, helpline number, farmer announcement banner, and service status."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadSettings}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Link href="/admin/reports">
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background"
                >
                  <BarChart3 className="w-4 h-4" />
                  {language === "mr" ? "अहवाल पहा" : language === "hi" ? "रिपोर्ट देखें" : "View Reports"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 bg-destructive/10 text-destructive text-sm font-medium rounded-2xl flex items-center justify-between gap-3 border border-destructive/30">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadSettings} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {savedBanner && (
          <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium rounded-xl flex items-center gap-2 border border-emerald-500/25">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {language === "mr"
                ? "सेटिंग्ज यशस्वीरीत्या जतन केल्या गेल्या आणि त्वरित लागू झाल्या!"
                : language === "hi"
                  ? "सेटिंग्स सफलतापूर्वक सहेजी गईं और तुरंत लागू हो गईं!"
                  : "Settings saved and applied across the Farmer Portal."}
            </span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                {language === "mr"
                  ? "तपासणी अचूकता व शेतकरी सूचना"
                  : language === "hi"
                    ? "जांच सटीकता व किसान सूचना"
                    : "Scan Quality & Farmer Notices"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "येथे केलेले बदल सर्व शेतकऱ्यांच्या पोर्टलवर त्वरित दिसतात."
                  : language === "hi"
                    ? "यहाँ किए गए बदलाव सभी किसानों के पोर्टल पर तुरंत लागू होते हैं।"
                    : "Changes saved here apply right away across Disease Scanner and Farmer Home."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="conf-thresh">
                    {language === "mr"
                      ? "किमान रोग ओळख खात्री (0.50 – 0.99)"
                      : language === "hi"
                        ? "न्यूनतम रोग पहचान सटीकता (0.50 – 0.99)"
                        : "Minimum Scan Confidence (0.50 – 0.99)"}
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
                      ? "या मर्यादेपेक्षा कमी खात्री असल्यास कृषी अधिकाऱ्यांचा सल्ला घेण्यास सुचवले जाते."
                      : language === "hi"
                        ? "इससे कम सटीकता होने पर कृषि अधिकारी से पूछने का सुझाव दिखाया जाता है।"
                        : "If scan confidence is below this score, farmers are advised to ask an Agricultural Officer."}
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
                    {language === "mr"
                      ? "शेतकरी मदत मार्गदर्शक, तज्ज्ञ सल्ला आणि लॉगिन मदतीमध्ये दिसते."
                      : language === "hi"
                        ? "किसान सहायता गाइड, परामर्श और लॉगिन सहायता में दिखाई देता है।"
                        : "Shown across Farmer Help Guide, Consultations, and Login support footer."}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="portal-announcement">
                    {language === "mr"
                      ? "शेतकरी डॅशबोर्ड मुख्य सूचना (ऐच्छिक)"
                      : language === "hi"
                        ? "किसान डैशबोर्ड मुख्य सूचना (वैकल्पिक)"
                        : "Farmer Portal Announcement Banner (Optional)"}
                  </Label>
                  <Badge
                    variant={announcement.trim() ? "default" : "secondary"}
                    className={announcement.trim() ? "bg-emerald-600 text-white text-[11px]" : "text-[11px]"}
                  >
                    {announcement.trim()
                      ? (language === "mr" ? "शेतकरी होमवर सक्रिय" : language === "hi" ? "किसान होम पर सक्रिय" : "Active on Farmer Home")
                      : (language === "mr" ? "बंद (रिकामे)" : language === "hi" ? "बंद (खाली)" : "Inactive (Empty)")}
                  </Badge>
                </div>
                <div className="relative flex items-center gap-2">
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
                  {announcement.trim().length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setAnnouncement("")}
                      aria-label={language === "mr" ? "सूचना पुसा" : language === "hi" ? "सूचना हटाएं" : "Clear announcement"}
                      className="shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-border/70 bg-muted/20">
                <div className="min-w-0">
                  <Label className="text-sm font-medium">
                    {language === "mr"
                      ? "अनिश्चित रोग स्कॅनसाठी अधिकारी सल्ला सुचवा"
                      : language === "hi"
                        ? "अनिश्चित रोग स्कैन पर अधिकारी परामर्श सुझाएं"
                        : "Prompt Extension Officer Escalation on Uncertain Scans"}
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {language === "mr"
                      ? "तपासणीची खात्री किमान मर्यादेपेक्षा कमी असल्यास एका क्लिकवर अधिकाऱ्यांना विचारण्याचा पर्याय दाखवा."
                      : language === "hi"
                        ? "स्कैन सटीकता तय सीमा से कम होने पर एक क्लिक में अधिकारी से सलाह लेने का विकल्प दिखाएं।"
                        : "Automatically display one-click officer escalation when leaf scan confidence falls below threshold."}
                  </p>
                </div>
                <Switch checked={autoEscalate} onCheckedChange={setAutoEscalate} className="shrink-0" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-muted-foreground">
                  {settingsData?.last_updated_at
                    ? `${language === "mr" ? "शेवटचा बदल:" : language === "hi" ? "अंतिम अपडेट:" : "Last saved:"} ${formatDate(settingsData.last_updated_at, language)}`
                    : ""}
                </p>
                <Button type="submit" disabled={saving || loading} className="gap-2 ml-auto">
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
                {language === "mr" ? "प्रणाली व सेवा स्थिती" : language === "hi" ? "सिस्टम और सेवा स्थिति" : "System Health Status"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "सध्याच्या सेवा आणि शेतकरी डेटाची थेट स्थिती"
                  : language === "hi"
                    ? "मौजूदा सेवाओं और किसान डेटा की ताज़ा स्थिति"
                    : "Live status of scanner, farm records, and cloud photo backup"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card">
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-foreground">
                    {language === "mr" ? "पीक रोग ओळख सेवा" : language === "hi" ? "फसल रोग पहचान सेवा" : "Leaf Disease Scanner"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {runtime.disease_classes ?? "142"} {language === "mr" ? "रोग प्रकार आणि संत्रा विशेष तपासणी तयार" : language === "hi" ? "फसल रोग प्रकार व संतरा विशेष जांच उपलब्ध" : "Crop Disease Classes Supported"}
                    {runtime.disease_model_arch ? ` · ${runtime.disease_model_arch}` : ""}
                  </p>
                </div>
                <Badge
                  variant={runtime.disease_model_status?.includes("loaded") ? "default" : "secondary"}
                  className={runtime.disease_model_status?.includes("loaded") ? "bg-emerald-600 text-white text-xs shrink-0" : "text-xs shrink-0"}
                >
                  {runtime.disease_model_status?.includes("loaded")
                    ? (language === "mr" ? "सक्रिय व तयार" : language === "hi" ? "सक्रिय व तैयार" : "Ready")
                    : loading
                      ? (language === "mr" ? "तपासत आहे..." : language === "hi" ? "जांच हो रही है..." : "Checking...")
                      : (language === "mr" ? "बंद" : language === "hi" ? "बंद" : "Offline")}
                </Badge>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card">
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-primary shrink-0" />
                    {language === "mr" ? "शेतकरी व शेती माहिती साठा" : language === "hi" ? "किसान व खेती डेटा भंडार" : "Farm Data Storage"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {runtime.database_dialect ? `${runtime.database_dialect} · ` : ""}
                    {runtime.districts_covered ?? 36} {language === "mr" ? "जिल्हे" : language === "hi" ? "जिले" : "Districts"} · {runtime.supported_crops ?? 39} {language === "mr" ? "पिके व फळे" : language === "hi" ? "फसलें व फल" : "Crops Supported"}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    runtime.database_status === "Offline"
                      ? "text-xs border-destructive/40 text-destructive shrink-0"
                      : "text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shrink-0"
                  }
                >
                  {runtime.database_status === "Offline"
                    ? (language === "mr" ? "बंद" : language === "hi" ? "बंद" : "Offline")
                    : loading
                      ? (language === "mr" ? "तपासत आहे..." : language === "hi" ? "जांच हो रही है..." : "Checking...")
                      : `${language === "mr" ? "जोडलेले" : language === "hi" ? "जुड़ा हुआ" : "Connected"}${runtime.database_latency_ms != null ? ` (${runtime.database_latency_ms} ms)` : ""}`}
                </Badge>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card">
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 text-primary shrink-0" />
                    {language === "mr" ? "पानांचे व माती कार्ड फोटो जतन" : language === "hi" ? "पत्ती व मृदा कार्ड फोटो भंडारण" : "Cloud Photo Backup"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {language === "mr"
                      ? "मोफत क्लाउड फोटो सेवा (शेतकरी स्कॅन आणि तज्ज्ञ सल्ल्यासाठी)"
                      : language === "hi"
                        ? "मुफ्त क्लाउड फोटो सेवा (किसान जांच और अधिकारी सलाह के लिए)"
                        : "Free cloud storage for leaf scan and soil card photos"}
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs shrink-0">
                  {runtime.cloudinary_configured
                    ? (language === "mr" ? "सक्रिय" : language === "hi" ? "सक्रिय" : "Active")
                    : (language === "mr" ? "ऐच्छिक सेटअप" : language === "hi" ? "वैकल्पिक सेटअप" : "Optional Setup")}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </AdminLayout>
  )
}
