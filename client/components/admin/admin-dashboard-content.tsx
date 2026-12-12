"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Users,
  UserCheck,
  MessageSquare,
  Camera,
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  RefreshCw,
  Bell,
  MapPin,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Clock,
  Send,
  TrendingUp,
} from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export function AdminDashboardContent() {
  const { t, language } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const [overview, setOverview] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchDashboardData = useCallback(async () => {
    setLoading(true)
    try {
      const ov = await apiClient.getAdminOverview()
      setOverview(ov)
    } catch (e) {
      console.error("Failed to load live admin overview:", e)
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const counts = overview?.counts || {}
  const recentTickets: any[] = overview?.recent_tickets || []
  const recentFarmers: any[] = overview?.recent_farmers || []
  const topDiseases: any[] = overview?.top_diseases || []
  const topDistricts: any[] = overview?.top_districts || []
  const dailyActivity: any[] = overview?.daily_activity || []
  const unlinkedScans: number = Number(counts.unlinked_scans || 0)

  const statsCards = [
    {
      title: t("admin.farmersCount"),
      value: counts.farmers_count ?? 0,
      href: "/admin/farmers",
      icon: Users,
      color: "bg-blue-500/10 text-blue-600",
      description:
        language === "mr"
          ? `${counts.active_farmers_count ?? 0} सक्रिय शेतकरी`
          : language === "hi"
            ? `${counts.active_farmers_count ?? 0} सक्रिय किसान`
            : `${counts.active_farmers_count ?? 0} active farmer ${counts.active_farmers_count === 1 ? "account" : "accounts"}`,
    },
    {
      title: t("admin.officersLink", "Agricultural Officers"),
      value: counts.total_officers ?? 0,
      href: "/admin/officers",
      icon: UserCheck,
      color: "bg-emerald-500/10 text-emerald-600",
      description:
        language === "mr"
          ? `${counts.active_officers ?? 0} कार्यरत अधिकारी`
          : language === "hi"
            ? `${counts.active_officers ?? 0} सक्रिय अधिकारी`
            : `${counts.active_officers ?? 0} active field staff`,
    },
    {
      title: t("admin.queriesCount"),
      value: counts.total_tickets ?? 0,
      href: "/admin/queries",
      icon: MessageSquare,
      color: "bg-amber-500/10 text-amber-600",
      description:
        language === "mr"
          ? `${counts.pending_tickets ?? 0} प्रतीक्षेत · ${counts.resolved_tickets ?? 0} सोडवलेले`
          : language === "hi"
            ? `${counts.pending_tickets ?? 0} प्रतीक्षारत · ${counts.resolved_tickets ?? 0} सुलझाए`
            : `${counts.pending_tickets ?? 0} waiting · ${counts.resolved_tickets ?? 0} answered`,
    },
    {
      title: t("sidebar.diseaseDetection"),
      value: counts.scans_count ?? 0,
      href: "/admin/reports",
      icon: Camera,
      color: "bg-rose-500/10 text-rose-600",
      description:
        language === "mr"
          ? `${counts.infected_scans ?? 0} रोग आढळले · ${counts.healthy_scans ?? 0} निरोगी · ${counts.uncertain_scans ?? 0} अस्पष्ट फोटो`
          : language === "hi"
            ? `${counts.infected_scans ?? 0} रोग मिले · ${counts.healthy_scans ?? 0} स्वस्थ · ${counts.uncertain_scans ?? 0} अस्पष्ट फोटो`
            : `${counts.infected_scans ?? 0} disease · ${counts.healthy_scans ?? 0} healthy · ${counts.uncertain_scans ?? 0} unclear`,
    },
    {
      title: t("sidebar.soilHealth"),
      value: counts.soil_records_count ?? 0,
      href: "/admin/reports",
      icon: FileSpreadsheet,
      color: "bg-teal-500/10 text-teal-600",
      description:
        language === "mr"
          ? `${counts.crop_recommendations_count ?? 0} पीक सल्ले दिले`
          : language === "hi"
            ? `${counts.crop_recommendations_count ?? 0} फसल सलाह दी गई`
            : `${counts.crop_recommendations_count ?? 0} crop suggestions saved`,
    },
    {
      title: t("admin.advisoriesCount"),
      value: counts.advisories_active_count ?? 0,
      href: "/admin/advisories",
      icon: Bell,
      color: "bg-primary/10 text-primary",
      description:
        language === "mr"
          ? "शेतकरी पोर्टलवर सक्रिय सूचना"
          : language === "hi"
            ? "किसान पोर्टल पर सक्रिय सूचनाएं"
            : "Live alerts shown to farmers",
    },
  ]

  const maxDiseaseCount = Math.max(1, ...topDiseases.map((d) => Number(d.count || 0)))

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Unified SaaS Hero Banner with Nano Banana Art */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-primary/20 shadow-sm bg-emerald-950 text-white"
      >
        <img
          src="/images/admin-command-banner.webp"
          alt="Maharashtra farms overview"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/95 via-emerald-900/85 to-emerald-800/75" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-white/15 hover:bg-white/20 text-emerald-100 border border-white/20 backdrop-blur-md">
                <Sparkles className="w-3 h-3 mr-1" />
                {language === "mr"
                  ? "व्यवस्थापन पोर्टल"
                  : language === "hi"
                    ? "प्रबंधन पोर्टल"
                    : "Management Portal"}
              </Badge>
              <Badge variant="outline" className="border-emerald-300/40 text-emerald-100 bg-emerald-950/40">
                {language === "mr" ? "थेट माहिती" : language === "hi" ? "ताज़ा आंकड़े" : "Live Summary"}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t("admin.title")}</h1>
            <p className="text-emerald-100/85 text-sm sm:text-base">{t("admin.subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchDashboardData}
              disabled={loading}
              className="min-h-[42px] bg-white/10 hover:bg-white/20 text-white border-white/25"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              {t("admin.refreshBtn", "Refresh")}
            </Button>
            <Link href="/admin/advisories">
              <Button size="sm" className="min-h-[42px] bg-white text-emerald-950 hover:bg-emerald-50 font-semibold gap-1.5">
                <Send className="w-4 h-4" />
                {language === "mr" ? "सूचना पाठवा" : language === "hi" ? "सूचना भेजें" : "Send Alert"}
              </Button>
            </Link>
            <Link href="/admin/officers">
              <Button
                variant="outline"
                size="sm"
                className="min-h-[42px] gap-1.5 bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <UserCheck className="w-4 h-4" />
                {t("admin.officersLink", "Agricultural Officers")}
              </Button>
            </Link>
            <Link href="/admin/reports">
              <Button
                variant="outline"
                size="sm"
                className="min-h-[42px] gap-2 bg-white/10 hover:bg-white/20 text-white border-white/25"
              >
                <BarChart3 className="w-4 h-4" />
                {t("admin.btnReports")}
              </Button>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Real-Time KPI Cards Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statsCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <Link key={index} href={stat.href} className="group block">
              <Card className="h-full border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm hover:shadow-md hover:border-primary/40 transition-all">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                      {stat.title}
                    </span>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    {loading ? (
                      <Skeleton className="h-8 w-20 rounded-lg" />
                    ) : (
                      <p className="text-3xl font-bold text-foreground">{stat.value}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Last 7-Day Activity Strip */}
      <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              {language === "mr"
                ? "गेल्या ७ दिवसांचे कामकाज"
                : language === "hi"
                  ? "पिछले 7 दिनों की गतिविधि"
                  : "Activity Over Last 7 Days"}
            </CardTitle>
            <CardDescription>
              {language === "mr"
                ? "रोजच्या पानांच्या तपासण्या, माती कार्ड आणि शेतकरी प्रश्न"
                : language === "hi"
                  ? "दैनिक फसल जांच, मिट्टी कार्ड और किसान प्रश्न"
                  : "Daily crop scans, soil card checks, and farmer help requests"}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyActivity} margin={{ top: 6, right: 12, left: -16, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="scans"
                    name={language === "mr" ? "पीक तपासण्या" : language === "hi" ? "फसल जांच" : "Crop Scans"}
                    fill="#15803d"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="soil"
                    name={language === "mr" ? "माती कार्ड" : language === "hi" ? "मिट्टी कार्ड" : "Soil Cards"}
                    fill="#0d9488"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="questions"
                    name={language === "mr" ? "शेतकरी प्रश्न" : language === "hi" ? "किसान प्रश्न" : "Questions"}
                    fill="#d97706"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Disease Summary & District Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                {language === "mr"
                  ? "आढळलेले प्रमुख पीक रोग"
                  : language === "hi"
                    ? "पाए गए प्रमुख फसल रोग"
                    : "Common Crop Diseases Found"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "शेतकऱ्यांच्या पानांच्या फोटो तपासणीतून दिसलेले रोग"
                  : language === "hi"
                    ? "किसानों की पत्तियों की जांच में सबसे ज्यादा मिले रोग"
                    : "Top crop problems spotted across leaf scans"}
              </CardDescription>
            </div>
            <Link href="/admin/reports">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                {t("common.viewAll")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-full rounded-xl" />
                <Skeleton className="h-8 w-full rounded-xl" />
              </div>
            ) : topDiseases.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title={
                  language === "mr"
                    ? "सध्या कोणताही रोग प्रादुर्भाव नाही"
                    : language === "hi"
                      ? "अभी कोई रोग प्रकोप दर्ज नहीं है"
                      : "No active crop diseases logged"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांच्या तपासणीत रोग आढळल्यास येथे माहिती दिसेल."
                    : language === "hi"
                      ? "किसान जांच में रोग मिलने पर यहां विवरण दिखेगा।"
                      : "Confirmed disease scans will rank automatically here."
                }
              />
            ) : (
              <div className="space-y-3">
                {topDiseases.map((item, idx) => {
                  const cnt = Number(item.count || 0)
                  const pct = Math.round((cnt / maxDiseaseCount) * 100)
                  const unit = language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : cnt === 1 ? "scan" : "scans"
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="truncate text-foreground pr-2">{item.label}</span>
                        <span className="text-rose-600 font-bold shrink-0">
                          {cnt} {unit}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-rose-500/80 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                {language === "mr"
                  ? "जिल्हानिहाय कामकाज"
                  : language === "hi"
                    ? "जिलावार गतिविधि"
                    : "Activity by District"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "महाराष्ट्रातील सक्रिय जिल्ह्यांमधील शेतकरी व तपासण्या"
                  : language === "hi"
                    ? "महाराष्ट्र के जिलों में सक्रिय किसान और जांच संख्या"
                    : "Farmers, crop scans, and help requests across active districts"}
              </CardDescription>
            </div>
            <Link href="/admin/advisories">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                {t("admin.advisoriesLink")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : topDistricts.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title={language === "mr" ? "जिल्हा आकडेवारी उपलब्ध नाही" : language === "hi" ? "जिला डेटा उपलब्ध नहीं" : "No district activity yet"}
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {topDistricts.map((d) => {
                    const fCnt = Number(d.farmers || 0)
                    const sCnt = Number(d.scans || 0)
                    const tCnt = Number(d.tickets || 0)
                    return (
                      <div
                        key={d.district}
                        className="p-3 rounded-xl border border-border/70 bg-muted/20 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">{d.district}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {fCnt} {language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : fCnt === 1 ? "farmer" : "farmers"}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <Badge variant="secondary" className="text-[10px]">
                            {sCnt} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : sCnt === 1 ? "scan" : "scans"}
                          </Badge>
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {tCnt} {language === "mr" ? "प्रश्न" : language === "hi" ? "प्रश्न" : tCnt === 1 ? "question" : "questions"}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {unlinkedScans > 0 && (
                  <p className="text-[11px] text-muted-foreground pt-1">
                    {language === "mr"
                      ? `टीप: ${unlinkedScans} जुने स्कॅन खाते जोडण्यापूर्वीचे (अतिथी तपासण्या) आहेत.`
                      : language === "hi"
                        ? `नोट: ${unlinkedScans} पुराने स्कैन बिना लॉगिन (अतिथि जांच) के समय के हैं।`
                        : `Note: ${unlinkedScans} earlier pre-login guest scans are not linked to a district.`}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Latest Questions & Recently Joined Farmers */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">{t("admin.recentQueries")}</CardTitle>
              <CardDescription>{t("admin.recentQueriesDesc")}</CardDescription>
            </div>
            <Link href="/admin/queries">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                {t("common.viewAll")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : recentTickets.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={
                  language === "mr"
                    ? "कोणतेही प्रलंबित प्रश्न नाहीत"
                    : language === "hi"
                      ? "कोई प्रतीक्षारत प्रश्न नहीं है"
                      : "No pending farmer questions"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांनी अधिकाऱ्यांकडे प्रश्न पाठवल्यावर ते येथे दिसतील."
                    : language === "hi"
                      ? "किसानों द्वारा अधिकारियों को भेजे गए प्रश्न यहां दिखेंगे।"
                      : "When farmers ask an Agricultural Officer for help, their questions appear here."
                }
              />
            ) : (
              <div className="space-y-3">
                {recentTickets.map((q) => {
                  const statusLow = (q.status || "pending").toLowerCase()
                  return (
                    <Link
                      key={q.id}
                      href="/admin/queries"
                      className="flex items-start justify-between p-3.5 rounded-xl border border-border/70 bg-card/50 hover:bg-muted/30 transition-colors gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Avatar className="w-9 h-9 mt-0.5 shrink-0">
                          <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                            {q.farmer_name ? q.farmer_name.slice(0, 2).toUpperCase() : "KM"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-sm text-foreground truncate">{q.farmer_name}</p>
                            <Badge variant="secondary" className="text-[10px]">
                              {t("crops." + q.crop, q.crop)}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{q.subject}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            <span>{formatDate(q.created_at, language)}</span>
                            {q.assigned_officer_name && (
                              <span className="text-primary font-medium">• {q.assigned_officer_name}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={statusLow === "resolved" ? "default" : "outline"}
                        className={`text-[10px] shrink-0 ${
                          statusLow === "resolved"
                            ? "bg-emerald-600 text-white"
                            : statusLow === "in_progress"
                              ? "text-blue-600 border-blue-300"
                              : "text-amber-600 border-amber-300"
                        }`}
                      >
                        {statusLow === "resolved" ? (
                          t("statuses.resolved")
                        ) : statusLow === "in_progress" ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> Assigned
                          </span>
                        ) : (
                          t("statuses.pending")
                        )}
                      </Badge>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">{t("admin.farmersOverview")}</CardTitle>
              <CardDescription>{t("admin.farmersOverviewDesc")}</CardDescription>
            </div>
            <Link href="/admin/farmers">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                {t("common.viewAll")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : recentFarmers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={
                  language === "mr"
                    ? "नोंदणीकृत शेतकरी आढळले नाहीत"
                    : language === "hi"
                      ? "कोई पंजीकृत किसान नहीं मिला"
                      : "No registered farmers yet"
                }
                description={
                  language === "mr"
                    ? "नवीन शेतकऱ्यांनी खाते उघडल्यावर त्यांची माहिती येथे दिसेल."
                    : language === "hi"
                      ? "नए किसानों द्वारा खाता खोलने के बाद विवरण यहां दिखेगा।"
                      : "When farmers register an account, their details appear here."
                }
              />
            ) : (
              <div className="space-y-3">
                {recentFarmers.map((f) => {
                  const sCnt = Number(f.scans_count || 0)
                  const tCnt = Number(f.tickets_count || 0)
                  return (
                    <Link
                      key={f.id}
                      href={`/admin/farmers?id=${f.id}`}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card/50 hover:bg-muted/30 transition-colors gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="w-9 h-9 shrink-0">
                          <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                            {f.name ? f.name.slice(0, 2).toUpperCase() : "MH"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-sm text-foreground truncate">{f.name}</p>
                            {f.is_active === false && (
                              <Badge variant="destructive" className="text-[10px]">
                                Suspended
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {f.district || "Maharashtra"} • {f.phone}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-semibold text-primary">
                          {sCnt} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : sCnt === 1 ? "Scan" : "Scans"}
                        </span>
                        <p className="text-[10px] text-muted-foreground">
                          {tCnt} {language === "mr" ? "प्रश्न" : language === "hi" ? "प्रश्न" : tCnt === 1 ? "Question" : "Questions"}
                        </p>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
