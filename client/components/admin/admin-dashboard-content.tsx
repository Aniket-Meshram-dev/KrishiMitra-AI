"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table"
import { 
  Users, 
  MessageSquare, 
  Camera, 
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Clock,
  BarChart3,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export function AdminDashboardContent() {
  const { t, language } = useLanguage()
  const [stats, setStats] = useState<any>(null)
  const [recentTickets, setRecentTickets] = useState<any[]>([])
  const [farmersList, setFarmersList] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      const [s, tData, fData] = await Promise.all([
        apiClient.getPublicStats().catch(() => null),
        apiClient.getConsultationTickets().catch(() => []),
        apiClient.getAdminFarmers().catch(() => ({ farmers: [] }))
      ])
      setStats(s)
      setRecentTickets(Array.isArray(tData) ? tData.slice(0, 5) : [])
      setFarmersList(Array.isArray(fData.farmers) ? fData.farmers.slice(0, 5) : [])
    } catch (e) {
      console.error("Failed to load real admin data:", e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const statsCards = [
    {
      title: t("admin.farmersCount"),
      value: stats?.farmers_count ?? stats?.total_farmers ?? 0,
      icon: Users,
      color: "bg-blue-500/10 text-blue-500",
      description: language === "mr" ? "सत्यापित शेतकरी खाती" : language === "hi" ? "सत्यापित किसान खाते" : "Registered farmer profiles"
    },
    {
      title: t("admin.queriesCount"),
      value: stats?.tickets_count ?? stats?.total_tickets ?? 0,
      icon: MessageSquare,
      color: "bg-primary/10 text-primary",
      description: language === "mr" ? "कृषी सल्लागार प्रश्न" : language === "hi" ? "परामर्श प्रश्न" : "Escalated consultation tickets"
    },
    {
      title: t("sidebar.diseaseDetection"),
      value: stats?.scans_count ?? stats?.total_scans ?? 0,
      icon: Camera,
      color: "bg-amber-500/10 text-amber-500",
      description: language === "mr" ? "नोंदवलेली पीक रोग निदाने" : language === "hi" ? "फसल रोग निदान" : "Model-diagnosed scans"
    },
    {
      title: t("sidebar.soilHealth"),
      value: stats?.soil_records_count ?? stats?.total_soil_records ?? 0,
      icon: FileSpreadsheet,
      color: "bg-emerald-500/10 text-emerald-500",
      description: language === "mr" ? "मृदा आरोग्य विश्लेषणे" : language === "hi" ? "मृदा स्वास्थ्य विश्लेषण" : "Soil Health Card records"
    }
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="border-primary text-primary font-medium">
              {language === "mr" ? "प्रशासक नियंत्रण कक्ष" : language === "hi" ? "प्रशासक नियंत्रण कक्ष" : "Admin Command Center"}
            </Badge>
            <Badge variant="secondary">
              {language === "mr" ? "थेट डेटाबेस" : language === "hi" ? "लाइव डेटाबेस" : "Live Database"}
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {t("admin.title")}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("admin.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchDashboardData} disabled={loading} className="min-h-[44px]">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
          <Link href="/admin/reports">
            <Button variant="outline" size="sm" className="gap-2 min-h-[44px]">
              <BarChart3 className="w-4 h-4" />
              {t("admin.btnReports")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Real Stats Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <Card key={index} className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">{stat.title}</span>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  {loading ? (
                    <Skeleton className="h-9 w-20 rounded-lg" />
                  ) : (
                    <p className="text-3xl font-bold text-foreground">{stat.value}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Main Grid: Recent Tickets & Registered Farmers */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Recent Tickets */}
        <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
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
                title={language === "mr" ? "कोणतेही प्रलंबित प्रश्न नाहीत" : language === "hi" ? "कोई लंबित प्रश्न नहीं है" : "No pending consultation tickets"}
                description={language === "mr" 
                  ? "शेतकऱ्यांनी प्रश्न विचारल्यावर ते येथे व्यवस्थापनासाठी दिसतील."
                  : language === "hi"
                  ? "किसानों द्वारा पूछे गए प्रश्न यहां दिखाई देंगे।"
                  : "When farmers escalate queries to agronomists, they will appear here."}
              />
            ) : (
              <div className="space-y-3">
                {recentTickets.map((q) => (
                  <div key={q.id} className="flex items-start justify-between p-3.5 rounded-xl border border-border/70 bg-card/50 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start gap-3">
                      <Avatar className="w-9 h-9 mt-0.5">
                        <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                          {q.farmer_name ? q.farmer_name.slice(0, 2).toUpperCase() : "KM"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm text-foreground">
                            {q.farmer_name || (language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : "Farmer")}
                          </p>
                          <Badge variant="secondary" className="text-[10px]">{t("crops." + q.crop, q.crop)}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{q.subject}</p>
                        <span className="text-[10px] text-muted-foreground">{formatDate(q.created_at, language)}</span>
                      </div>
                    </div>
                    <Badge variant={q.status === "resolved" ? "default" : "outline"} className={`text-[10px] ${q.status === "resolved" ? "bg-emerald-600 text-white" : "text-amber-600 border-amber-300"}`}>
                      {q.status === "resolved" ? t("statuses.resolved") : t("statuses.pending")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Registered Farmers */}
        <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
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
            ) : farmersList.length === 0 ? (
              <EmptyState
                icon={Users}
                title={language === "mr" ? "नोंदणीकृत शेतकरी आढळले नाहीत" : language === "hi" ? "कोई पंजीकृत किसान नहीं मिला" : "No registered farmers in database"}
                description={language === "mr" 
                  ? "प्लॅटफॉर्मवर नवीन शेतकऱ्यांनी खाते उघडल्यावर त्यांची माहिती येथे दिसेल."
                  : language === "hi"
                  ? "नए किसानों द्वारा खाता खोलने के बाद विवरण यहां दिखाई देगा।"
                  : "When new farmers register an account, their activity overview will display here."}
              />
            ) : (
              <div className="space-y-3">
                {farmersList.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card/50 hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-9 h-9">
                        <AvatarFallback className="bg-blue-500/10 text-blue-600 font-bold text-xs">
                          {f.name ? f.name.slice(0, 2).toUpperCase() : "MH"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-sm text-foreground">{f.name}</p>
                        <p className="text-xs text-muted-foreground">{f.district || "Maharashtra"} • {f.phone}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-semibold text-primary">{f.scans_count || 0} {language === "mr" ? "तपासण्या" : language === "hi" ? "जांच" : "Scans"}</span>
                      <p className="text-[10px] text-muted-foreground">{f.tickets_count || 0} {language === "mr" ? "प्रश्न" : language === "hi" ? "प्रश्न" : "Tickets"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
