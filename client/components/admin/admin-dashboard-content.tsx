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
} from "lucide-react"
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
            : `${counts.active_farmers_count ?? 0} active farmer profiles`,
    },
    {
      title: t("admin.officersLink", "Extension Officers"),
      value: counts.total_officers ?? 0,
      href: "/admin/officers",
      icon: UserCheck,
      color: "bg-emerald-500/10 text-emerald-600",
      description:
        language === "mr"
          ? `${counts.active_officers ?? 0} कार्यरत अधिकारी`
          : language === "hi"
            ? `${counts.active_officers ?? 0} सक्रिय अधिकारी`
            : `${counts.active_officers ?? 0} active KVK staff`,
    },
    {
      title: t("admin.queriesCount"),
      value: counts.total_tickets ?? 0,
      href: "/admin/queries",
      icon: MessageSquare,
      color: "bg-amber-500/10 text-amber-600",
      description:
        language === "mr"
          ? `${counts.pending_tickets ?? 0} प्रलंबित · ${counts.resolved_tickets ?? 0} सोडवलेले`
          : language === "hi"
            ? `${counts.pending_tickets ?? 0} लंबित · ${counts.resolved_tickets ?? 0} सुलझाए`
            : `${counts.pending_tickets ?? 0} pending · ${counts.resolved_tickets ?? 0} resolved`,
    },
    {
      title: t("sidebar.diseaseDetection"),
      value: counts.scans_count ?? 0,
      href: "/admin/reports",
      icon: Camera,
      color: "bg-rose-500/10 text-rose-600",
      description:
        language === "mr"
          ? `${counts.infected_scans ?? 0} रोगबाधित · ${counts.healthy_scans ?? 0} निरोगी`
          : language === "hi"
            ? `${counts.infected_scans ?? 0} संक्रमित · ${counts.healthy_scans ?? 0} स्वस्थ`
            : `${counts.infected_scans ?? 0} infected · ${counts.healthy_scans ?? 0} healthy`,
    },
    {
      title: t("sidebar.soilHealth"),
      value: counts.soil_records_count ?? 0,
      href: "/admin/reports",
      icon: FileSpreadsheet,
      color: "bg-teal-500/10 text-teal-600",
      description:
        language === "mr"
          ? `${counts.crop_recommendations_count ?? 0} पीक शिफारसी`
          : language === "hi"
            ? `${counts.crop_recommendations_count ?? 0} फसल अनुशंसाएं`
            : `${counts.crop_recommendations_count ?? 0} crop advisories generated`,
    },
    {
      title: t("admin.advisoriesCount"),
      value: counts.advisories_active_count ?? 0,
      href: "/admin/advisories",
      icon: Bell,
      color: "bg-primary/10 text-primary",
      description:
        language === "mr"
          ? "शेतकरी डॅशबोर्डवर प्रसारित"
          : language === "hi"
            ? "किसान डैशबोर्ड पर प्रसारित"
            : "Live broadcasts on Farmer Portal",
    },
  ]

  const maxDiseaseCount = Math.max(1, ...topDiseases.map((d) => Number(d.count || 0)))

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Unified SaaS Hero Command Banner with Nano Banana Art */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-3xl border border-primary/20 shadow-sm bg-emerald-950 text-white"
      >
        <img
          src="/images/admin-command-banner.webp"
          alt="Maharashtra precision agriculture command overview"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/95 via-emerald-900/85 to-emerald-800/75" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-white/15 hover:bg-white/20 text-emerald-100 border border-white/20 backdrop-blur-md">
                <Sparkles className="w-3 h-3 mr-1" />
                {language === "mr"
                  ? "प्रशासक नियंत्रण कक्ष"
                  : language === "hi"
                    ? "प्रशासक नियंत्रण कक्ष"
                    : "Admin Command Center"}
              </Badge>
              <Badge variant="outline" className="border-emerald-300/40 text-emerald-100 bg-emerald-950/40">
                {language === "mr" ? "थेट डेटाबेस" : language === "hi" ? "लाइव डेटाबेस" : "Live Database"}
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
              {t("common.retry")}
            </Button>
            <Link href="/admin/officers">
              <Button size="sm" className="min-h-[42px] bg-white text-emerald-950 hover:bg-emerald-50 font-semibold gap-1.5">
                <UserCheck className="w-4 h-4" />
                {t("admin.officersLink", "Extension Officers")}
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

      {/* Connected Surveillance Strip: Top Diseases & District Hotspots */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="border-border/60 bg-card/85 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                {language === "mr"
                  ? "प्रमुख पिकांचे रोग निरीक्षण"
                  : language === "hi"
                    ? "प्रमुख फसल रोग निगरानी"
                    : "Top Detected Crop Diseases"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "शेतकरी स्कॅनमधून सर्वाधिक आढळलेले रोग"
                  : language === "hi"
                    ? "किसान स्कैन में सर्वाधिक पाए गए रोग"
                    : "Most frequent non-healthy diagnoses across farmer leaf scans"}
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
                      : "No active disease outbreaks logged"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांच्या स्कॅनमध्ये रोग आढळल्यास येथे प्राधान्यक्रम दिसेल."
                    : language === "hi"
                      ? "किसान स्कैन में रोग पाए जाने पर यहां प्राथमिकता दिखेगी।"
                      : "Confirmed non-healthy crop scans will rank automatically here."
                }
              />
            ) : (
              <div className="space-y-3">
                {topDiseases.map((item, idx) => {
                  const pct = Math.round((Number(item.count || 0) / maxDiseaseCount) * 100)
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="truncate text-foreground pr-2">{item.label}</span>
                        <span className="text-rose-600 font-bold shrink-0">{item.count} scans</span>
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
                  ? "सक्रिय जिल्हा केंद्रे"
                  : language === "hi"
                    ? "सक्रिय जिला केंद्र"
                    : "Active District Activity"}
              </CardTitle>
              <CardDescription>
                {language === "mr"
                  ? "जिल्हानिहाय शेतकरी, तपासण्या व सल्ला विनंत्या"
                  : language === "hi"
                    ? "जिलावार किसान, स्कैन और परामर्श टिकट"
                    : "Live farmer engagement & diagnostic load by Maharashtra district"}
              </CardDescription>
            </div>
            <Link href="/admin/advisories">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                {t("admin.advisoriesLink")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {topDistricts.map((d) => (
                  <div
                    key={d.district}
                    className="p-3 rounded-xl border border-border/70 bg-muted/20 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{d.district}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {d.farmers} {language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : "farmers"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge variant="secondary" className="text-[10px]">
                        {d.scans} {language === "mr" ? "स्कॅन" : language === "hi" ? "स्कैन" : "scans"}
                      </Badge>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{d.tickets} tickets</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Recent Tickets & Registered Farmers */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Consultation Tickets */}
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
                      ? "कोई लंबित प्रश्न नहीं है"
                      : "No pending consultation tickets"
                }
                description={
                  language === "mr"
                    ? "शेतकऱ्यांनी प्रश्न विचारल्यावर ते येथे कृषी अधिकाऱ्यांना नेमण्यासाठी दिसतील."
                    : language === "hi"
                      ? "किसानों द्वारा पूछे गए प्रश्न यहां अधिकारियों को आवंटित करने हेतु दिखेंगे।"
                      : "When farmers escalate queries to Extension Officers, they appear here for assignment."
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

        {/* Registered Farmers Overview */}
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
                      : "No registered farmers in database"
                }
                description={
                  language === "mr"
                    ? "प्लॅटफॉर्मवर नवीन शेतकऱ्यांनी खाते उघडल्यावर त्यांची माहिती येथे दिसेल."
                    : language === "hi"
                      ? "नए किसानों द्वारा खाता खोलने के बाद विवरण यहां दिखाई देगा।"
                      : "When new farmers register an account, their activity overview will display here."
                }
              />
            ) : (
              <div className="space-y-3">
                {recentFarmers.map((f) => (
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
                        {f.scans_count || 0} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "Scans"}
                      </span>
                      <p className="text-[10px] text-muted-foreground">
                        {f.tickets_count || 0} {language === "mr" ? "प्रश्न" : language === "hi" ? "प्रश्न" : "Tickets"}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
