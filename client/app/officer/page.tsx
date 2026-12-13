"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { OfficerLayout } from "@/components/officer/officer-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Stethoscope,
  RefreshCw,
  Bell,
  MessageSquare,
  CheckCircle2,
  Clock,
  Users,
  Camera,
  ShieldAlert,
  CloudSun,
  TrendingUp,
  ArrowRight,
  Sparkles,
  AlertCircle,
  MapPin,
  Droplets,
  Wind,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export default function OfficerOverviewPage() {
  const { language, t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [overview, setOverview] = useState<any>(null)
  const [weather, setWeather] = useState<any>(null)
  const [mandi, setMandi] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  const loadDesk = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const data = await apiClient.getOfficerOverview(language)
      setOverview(data)
      const dist = data?.officer?.district || "Amravati"
      const tal = data?.officer?.taluka || ""
      const vil = data?.officer?.village || ""
      const [wRes, mRes] = await Promise.all([
        apiClient.getWeather(dist, undefined, undefined, language, false, tal, vil).catch(() => null),
        apiClient.getMandiPrices(dist, language).catch(() => null),
      ])
      if (wRes) setWeather(wRes)
      if (mRes) setMandi(mRes)
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === "mr"
            ? "अधिकारी कक्ष माहिती लोड करता आली नाही."
            : language === "hi"
              ? "अधिकारी डेस्क डेटा लोड नहीं हो सका।"
              : "Could not load Extension Officer desk data.")
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadDesk()
    window.addEventListener("officerUpdated", loadDesk)
    return () => window.removeEventListener("officerUpdated", loadDesk)
  }, [loadDesk])

  const officer = overview?.officer || {}
  const kpis = overview?.kpis || {
    assigned_to_me: 0,
    assigned_pending: 0,
    assigned_resolved: 0,
    officer_resolution_rate_pct: 0,
    district_pending_unassigned: 0,
    district_total_tickets: 0,
    district_farmers_count: 0,
    district_total_scans: 0,
    district_infected_scans: 0,
    district_uncertain_scans: 0,
    district_soil_cards: 0,
    district_active_advisories: 0,
  }
  const priorityTickets: any[] = overview?.priority_tickets || []
  const topDiseases: any[] = overview?.top_district_diseases || []
  const recentAdvisories: any[] = overview?.recent_advisories || []
  const topMandiRates: any[] = (mandi?.commodities || []).slice(0, 3)

  return (
    <OfficerLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Soft Emerald Officer Header Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-background shadow-sm"
        >
          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-primary/40 bg-background/80 text-primary font-medium gap-1">
                  <Stethoscope className="w-3 h-3" />
                  {language === "mr" ? "कृषी विस्तार अधिकारी कक्ष" : language === "hi" ? "कृषि विस्तार अधिकारी डेस्क" : "Extension Officer Desk"}
                </Badge>
                <Badge variant="secondary" className="text-xs gap-1">
                  <MapPin className="w-3 h-3" />
                  {officer.district_label || officer.district || "Maharashtra"}
                  {officer.department_id ? ` · ${officer.department_id}` : ""}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr"
                  ? `नमस्कार, ${officer.name || "अधिकारी"}`
                  : language === "hi"
                    ? `नमस्ते, ${officer.name || "अधिकारी"}`
                    : `Welcome, ${officer.name || "Extension Officer"}`}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {officer.agro_zone
                  ? `${officer.district_label || officer.district} (${officer.agro_zone})`
                  : language === "mr"
                    ? "जिल्ह्यातील शेतकऱ्यांच्या प्रश्नांना उत्तरे द्या, पीक रोग पहा आणि वेळेवर सूचना पाठवा."
                    : language === "hi"
                      ? "अपने जिले के किसानों के सवालों का जवाब दें, रोग स्थिति देखें और समय पर सलाह भेजें।"
                      : "Respond to farmer consultations, monitor district crop health, and broadcast timely advisories."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadDesk}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {t("admin.refreshBtn", "Refresh")}
              </Button>
              <Link href="/officer/advisories">
                <Button variant="outline" size="sm" className="min-h-[40px] gap-1.5 bg-background/80 hover:bg-background">
                  <Bell className="w-4 h-4" />
                  {language === "mr" ? "सूचना पाठवा" : language === "hi" ? "सूचना भेजें" : "Broadcast Alert"}
                </Button>
              </Link>
              <Link href="/officer/queries">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <MessageSquare className="w-4 h-4" />
                  {language === "mr" ? "शेतकरी प्रश्न पहा" : language === "hi" ? "किसान सवाल देखें" : "Answer Questions"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadDesk} className="shrink-0">
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {/* 4 Real Officer KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/officer/queries" className="group block">
            <Card className="h-full border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm hover:border-primary/40 transition-all">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                    {language === "mr" ? "मला नेमलेले प्रश्न" : language === "hi" ? "मुझे सौंपे सवाल" : "Assigned to Me"}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  {loading ? <Skeleton className="h-7 w-16 rounded-lg" /> : <p className="text-xl sm:text-2xl font-bold">{kpis.assigned_to_me}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpis.assigned_pending}{" "}
                    {language === "mr" ? "उत्तर बाकी" : language === "hi" ? "जवाब बाकी" : "awaiting reply"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/officer/queries" className="group block">
            <Card className="h-full border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm hover:border-primary/40 transition-all">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                    {language === "mr" ? "जिल्ह्यातील नवीन प्रश्न" : language === "hi" ? "जिले के प्रतीक्षारत सवाल" : "District Unassigned"}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  {loading ? (
                    <Skeleton className="h-7 w-16 rounded-lg" />
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold text-amber-600">{kpis.district_pending_unassigned}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpis.district_total_tickets}{" "}
                    {language === "mr" ? "एकूण जिल्हा प्रश्न" : language === "hi" ? "कुल जिले के सवाल" : "total in district"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "मी सोडवलेले प्रश्न" : language === "hi" ? "मैंने सुलझाए सवाल" : "Resolved by Me"}
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5">
                {loading ? (
                  <Skeleton className="h-7 w-16 rounded-lg" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">{kpis.assigned_resolved}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {kpis.officer_resolution_rate_pct}%{" "}
                  {language === "mr" ? "समाधान दर" : language === "hi" ? "समाधान दर" : "resolution rate"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Link href="/officer/surveillance" className="group block">
            <Card className="h-full border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm hover:border-primary/40 transition-all">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                    {language === "mr" ? "जिल्हा पीक तपासण्या" : language === "hi" ? "जिला फसल जांच" : "District Leaf Scans"}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  {loading ? <Skeleton className="h-7 w-16 rounded-lg" /> : <p className="text-xl sm:text-2xl font-bold">{kpis.district_total_scans}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpis.district_infected_scans}{" "}
                    {language === "mr" ? "रोगग्रस्त" : language === "hi" ? "संक्रमित" : "infected"} ·{" "}
                    {kpis.district_farmers_count}{" "}
                    {language === "mr"
                      ? "शेतकरी"
                      : language === "hi"
                        ? "किसान"
                        : kpis.district_farmers_count === 1
                          ? "farmer"
                          : "farmers"}
                  </p>
                  {kpis.district_uncertain_scans > 0 && (
                    <p className="text-[11px] font-medium text-amber-600 mt-0.5">
                      {kpis.district_uncertain_scans}{" "}
                      {language === "mr"
                        ? "अनिश्चित तपासण्या"
                        : language === "hi"
                          ? "अनिश्चित जांच"
                          : kpis.district_uncertain_scans === 1
                            ? "uncertain scan"
                            : "uncertain scans"}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Live District Weather & Top APMC Mandi Field Reference */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <CloudSun className="w-4 h-4 text-sky-600" />
                  {language === "mr"
                    ? `${officer.district_label || "जिल्हा"} हवामान व फवारणी स्थिती`
                    : language === "hi"
                      ? `${officer.district_label || "जिला"} मौसम व छिड़काव स्थिति`
                      : `${officer.district_label || "District"} Field Weather & Spray`}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "शेतकऱ्यांना फवारणी सल्ला देण्यापूर्वी आजचे थेट हवामान पहा."
                    : language === "hi"
                      ? "किसानों को छिड़काव सलाह देने से पहले आज का लाइव मौसम देखें।"
                      : "Live district weather conditions before recommending foliar sprays."}
                </CardDescription>
              </div>
              <Link href="/dashboard/weather">
                <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                  {language === "mr" ? "सविस्तर" : language === "hi" ? "विस्तृत" : "Full Forecast"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {weather?.current ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-xl bg-muted/40 border border-border/60">
                    <div>
                      <p className="text-2xl font-bold text-foreground">
                        {weather.current.temp !== undefined
                          ? Math.round(weather.current.temp)
                          : weather.current.temperature !== undefined
                            ? Math.round(weather.current.temperature)
                            : "—"}
                        °C
                      </p>
                      <p className="text-xs text-muted-foreground">{weather.current.condition}</p>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Droplets className="w-3.5 h-3.5 text-sky-600" />
                        {weather.current.humidity}%
                      </span>
                      <span className="flex items-center gap-1">
                        <Wind className="w-3.5 h-3.5 text-emerald-600" />
                        {weather.current.wind_speed_kmh} km/h
                      </span>
                    </div>
                  </div>
                  {weather.spray_advisory && (
                    <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl">
                      {weather.spray_advisory}
                    </p>
                  )}
                </>
              ) : (
                <Skeleton className="h-24 w-full rounded-xl" />
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  {language === "mr"
                    ? `${officer.district_label || "जिल्हा"} आजचे APMC बाजारभाव`
                    : language === "hi"
                      ? `${officer.district_label || "जिला"} आज के APMC मंडी भाव`
                      : `${officer.district_label || "District"} Live APMC Rates`}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "शेतकऱ्यांच्या काढणी व विक्री नियोजनासाठी थेट बाजार दर."
                    : language === "hi"
                      ? "किसानों की कटाई व बिक्री सलाह के लिए ताज़ा मंडी भाव।"
                      : "Live APMC modal prices for harvest and market advisories."}
                </CardDescription>
              </div>
              <Link href="/dashboard/mandi">
                <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                  {language === "mr" ? "सर्व भाव" : language === "hi" ? "सभी भाव" : "All Markets"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {topMandiRates.length > 0 ? (
                topMandiRates.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/60 bg-background/60 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{item.crop || item.commodity}</p>
                      <p className="text-muted-foreground truncate">{item.market}</p>
                    </div>
                    <p className="font-bold text-emerald-600 shrink-0">₹{item.modal_price}/q</p>
                  </div>
                ))
              ) : loading ? (
                <Skeleton className="h-24 w-full rounded-xl" />
              ) : (
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "आजचे भाव उपलब्ध नाहीत." : language === "hi" ? "आज के भाव उपलब्ध नहीं।" : "No live APMC quotes right now."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Priority Consultation Queue */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                {language === "mr" ? "प्राधान्य शेतकरी प्रश्न रांग" : language === "hi" ? "प्राथमिकता किसान सवाल कतार" : "Priority Consultation Queue"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "तुम्हाला नेमलेले किंवा तुमच्या जिल्ह्यातील प्रलंबित प्रश्न — तात्काळ उत्तर द्या."
                  : language === "hi"
                    ? "आपको सौंपे गए या आपके जिले के लंबित सवाल — तुरंत सलाह दें।"
                    : "Tickets assigned to you or waiting in your district needing expert guidance."}
              </CardDescription>
            </div>
            <Link href="/officer/queries">
              <Button variant="outline" size="sm" className="gap-1.5 shrink-0">
                {language === "mr" ? "सर्व पहा" : language === "hi" ? "सभी देखें" : "View Queue"}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : priorityTickets.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title={
                  language === "mr"
                    ? "सर्व प्रलंबित प्रश्न पूर्ण झाले आहेत"
                    : language === "hi"
                      ? "सभी लंबित सवाल हल हो चुके हैं"
                      : "All caught up — no pending farmer queries"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांनी नवीन प्रश्न विचारताच किंवा प्रशासकाने प्रश्न सोपवताच ते येथे दिसतील."
                    : language === "hi"
                      ? "किसानों के नए सवाल आने या एडमिन द्वारा सौंपे जाने पर वे यहाँ दिखेंगे।"
                      : "New district questions or escalations assigned by Admin will appear here right away."
                }
              />
            ) : (
              priorityTickets.map((q) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl border border-border/60 bg-background/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[11px] font-mono">
                        TKT-{q.id}
                      </Badge>
                      <Badge variant="secondary" className="text-[11px]">
                        {q.crop_label || q.crop}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[11px] border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      >
                        {q.status_label || q.status}
                      </Badge>
                      {q.assigned_officer_id === officer.id && (
                        <Badge className="text-[11px] bg-primary/15 text-primary border-0">
                          {language === "mr" ? "तुम्हाला नेमलेले" : language === "hi" ? "आपको आवंटित" : "Assigned to You"}
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold text-sm text-foreground truncate">{q.subject}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {q.farmer_name || `Farmer #${q.farmer_id}`} ·{" "}
                      {[q.farmer_village, q.farmer_taluka, q.district_label || q.district].filter(Boolean).join(", ")} ·{" "}
                      {formatDate(q.created_at, language)}
                    </p>
                  </div>
                  <Link href={`/officer/queries?ticket=${q.id}`} className="shrink-0">
                    <Button size="sm" className="gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {language === "mr" ? "उत्तर द्या" : language === "hi" ? "जवाब दें" : "Reply Now"}
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* District Disease Hotspots & Active Advisories */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-500" />
                  {language === "mr" ? "जिल्ह्यातील प्रमुख पीक रोग" : language === "hi" ? "जिले के प्रमुख फसल रोग" : "Top Diseases in District"}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "तुमच्या जिल्ह्यातील शेतकऱ्यांच्या तपासण्यांवरून आढळलेले रोग."
                    : language === "hi"
                      ? "आपके जिले के किसानों के स्कैन से पाए गए रोग।"
                      : "Most detected diseases across leaf scans in your district."}
                </CardDescription>
              </div>
              <Link href="/officer/surveillance">
                <Button variant="ghost" size="sm" className="text-xs gap-1">
                  {language === "mr" ? "पाहणी पहा" : language === "hi" ? "निगरानी देखें" : "Surveillance"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {topDiseases.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {language === "mr" ? "अद्याप रोग नोंदी नाहीत." : language === "hi" ? "अभी कोई रोग रिकॉर्ड नहीं।" : "No disease detections in your district yet."}
                </p>
              ) : (
                topDiseases.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-border/60 bg-background/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{row.crop_label || row.crop}</p>
                      <p className="text-rose-600 font-medium truncate">{row.disease_label || row.disease}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline">
                        {row.count} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "scans"} ({row.avg_confidence}%)
                      </Badge>
                      <Link
                        href={`/officer/advisories?crop=${encodeURIComponent(row.crop)}&disease=${encodeURIComponent(row.disease_label || row.disease)}`}
                        title={language === "mr" ? "रोग सूचना पाठवा" : language === "hi" ? "रोग चेतावनी भेजें" : "Issue Alert"}
                      >
                        <Button size="sm" variant="secondary" className="h-7 px-2 text-[11px] gap-1">
                          <Bell className="w-3 h-3 text-primary" />
                          <span className="hidden sm:inline">
                            {language === "mr" ? "सूचना" : language === "hi" ? "चेतावनी" : "Alert"}
                          </span>
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Bell className="w-4 h-4 text-primary" />
                  {language === "mr" ? "सक्रिय जिल्हा सूचना" : language === "hi" ? "सक्रिय जिला सूचनाएं" : "Active District Alerts"}
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "शेतकऱ्यांच्या डॅशबोर्डवर सध्या दिसणाऱ्या सूचना."
                    : language === "hi"
                      ? "किसान डैशबोर्ड पर वर्तमान में दिखने वाली सलाह।"
                      : "Official advisories currently live for farmers in your district."}
                </CardDescription>
              </div>
              <Link href="/officer/advisories">
                <Button variant="ghost" size="sm" className="text-xs gap-1">
                  {language === "mr" ? "सूचना पहा" : language === "hi" ? "सूचनाएं देखें" : "Manage Alerts"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentAdvisories.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {language === "mr"
                    ? "सध्या जिल्ह्यासाठी कोणतीही सक्रिय सूचना नाही."
                    : language === "hi"
                      ? "जिले के लिए अभी कोई सक्रिय सूचना नहीं है।"
                      : "No active district advisories published right now."}
                </p>
              ) : (
                recentAdvisories.map((adv) => (
                  <div key={adv.id} className="p-3 rounded-xl border border-border/60 bg-background/60 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground truncate">{adv.title}</span>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {adv.crop_label || adv.crop}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{adv.content}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </OfficerLayout>
  )
}
