"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { BarChart3, TrendingUp, AlertTriangle, ShieldCheck, RefreshCw } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

export default function AdminReportsPage() {
  const { t, language } = useLanguage()
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchStats = async () => {
    setLoading(true)
    try {
      const data = await apiClient.getPublicStats()
      setStats(data)
    } catch (e) {
      console.error("Failed to load real stats:", e)
      setStats(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="border-primary text-primary font-medium">
                {language === "mr" ? "कृषी बुद्धिमत्ता" : language === "hi" ? "कृषि बुद्धिमत्ता" : "Agronomic Intelligence"}
              </Badge>
              <Badge variant="secondary">
                {language === "mr" ? "जिल्हास्तरीय निरीक्षण" : language === "hi" ? "जिला स्तरीय निगरानी" : "District Surveillance"}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {language === "mr" ? "रोग प्रादुर्भाव अहवाल" : language === "hi" ? "रोग निगरानी रिपोर्ट" : "Disease Surveillance Reports"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr"
                ? "थेट डेटाबेसमधून पीक रोग तपासण्या, संदेहास्पद प्रकरणे आणि कृषी निवारण आकडेवारी."
                : language === "hi"
                ? "लाइव डेटाबेस से फसल रोग जांच, संदिग्ध मामले और निवारण आंकड़े।"
                : "Aggregated disease scans, threshold escalations, and regional prevalence metrics computed from live database records."}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchStats} disabled={loading} className="min-h-[44px]">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "एकूण नोंदवलेल्या तपासण्या" : language === "hi" ? "कुल पंजीकृत जांच" : "Total Real Scans"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{stats?.scans_count ?? stats?.total_scans ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr"
                    ? `${stats?.supported_crops ?? 39} महाराष्ट्र पिके व फळे`
                    : language === "hi"
                    ? `${stats?.supported_crops ?? 39} महाराष्ट्र फसलें व फल`
                    : `${stats?.supported_crops ?? 39} Maharashtra In-Scope Crops & Fruits`}
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "तज्ज्ञ सल्ल्यासाठी पाठवलेले प्रश्न" : language === "hi" ? "अधिकारियों को भेजे गए प्रश्न" : "Escalated Consultation Tickets"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-amber-600">{stats?.tickets_count ?? stats?.total_tickets ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "कृषी अधिकाऱ्यांकडे थेट वर्ग केलेले" : language === "hi" ? "कृषि अधिकारियों को प्रेषित" : "Routed to Agricultural Officers"}
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {language === "mr" ? "नोंदणीकृत शेतकरी संख्या" : language === "hi" ? "पंजीकृत किसान संख्या" : "Registered Farmers"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-emerald-600">{stats?.farmers_count ?? stats?.total_farmers ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "mr" ? "सत्यापित शेतकरी खाती" : language === "hi" ? "सत्यापित किसान खाते" : "Active verified user records"}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        <Card className="border-border/60 bg-card/80 backdrop-blur-sm rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              {language === "mr" ? "जिल्हास्तरीय पीक रोग स्थिती" : language === "hi" ? "जिलावार फसल रोग स्थिति" : "District-Wise Crop Disease Status"}
            </CardTitle>
            <CardDescription>
              {language === "mr" 
                ? "प्रत्यक्ष शेतकरी स्कॅननुसार नोंदवले गेलेले रोग प्रादुर्भाव"
                : language === "hi"
                ? "वास्तविक किसान स्कैन के आधार पर दर्ज रोग"
                : "Real disease detections aggregated across Maharashtra districts"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(stats?.scans_count ?? stats?.total_scans ?? 0) === 0 ? (
              <EmptyState
                icon={BarChart3}
                title={language === "mr" ? "अद्याप रोग स्कॅन नोंदवलेले नाहीत" : language === "hi" ? "अभी कोई रोग स्कैन दर्ज नहीं है" : "No disease scans recorded in database"}
                description={language === "mr" 
                  ? "शेतकऱ्यांनी पानांचे फोटो स्कॅन केल्यावर प्रादुर्भाव विश्लेषण येथे आपोआप तयार होईल."
                  : language === "hi"
                  ? "किसानों द्वारा पत्तियों की जांच के बाद यहां विश्लेषण दिखाई देगा।"
                  : "When farmers upload leaves for diagnostic inference, real district statistics will be aggregated here."}
              />
            ) : (
              <div className="p-4 text-sm text-muted-foreground text-center">
                {language === "mr" 
                  ? `${stats?.scans_count ?? stats?.total_scans ?? 0} प्रत्यक्ष तपासण्या यशस्वीरीत्या नोंदवल्या आहेत.`
                  : language === "hi"
                  ? `${stats?.scans_count ?? stats?.total_scans ?? 0} वास्तविक जांच सफलतापूर्वक दर्ज की गई हैं।`
                  : `${stats?.scans_count ?? stats?.total_scans ?? 0} verified field scans logged in live database.`}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  )
}
