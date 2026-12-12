"use client"

import { useState, useEffect, useCallback } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  BarChart3,
  Download,
  RefreshCw,
  ShieldAlert,
  Sprout,
  UserCheck,
  CheckCircle2,
  FlaskConical,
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

export default function AdminReportsPage() {
  const { t, language } = useLanguage()
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiClient.getAdminReports()
      setReport(data)
    } catch (e) {
      console.error("Failed to load real surveillance report:", e)
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const summary = report?.summary || {}
  const districtData: any[] = report?.district_breakdown || []
  const topDiseases: any[] = report?.top_diseases || []
  const topCrops: any[] = report?.top_crops || []
  const officerPerf: any[] = report?.officer_performance || []

  const exportDistrictCSV = () => {
    if (districtData.length === 0) return
    const headers = ["District", "Farmers", "Disease Scans", "Infected Scans", "Consultation Tickets"]
    const rows = districtData.map((r) => [`"${r.district}"`, r.farmers, r.scans, r.infected, r.tickets])
    const csv = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csv))
    link.setAttribute("download", `krishimitra_surveillance_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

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
                {language === "mr" ? "जिल्हास्तरीय निरीक्षण" : language === "hi" ? "जिला स्तरीय निगरानी" : "Live PostgreSQL Telemetry"}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {language === "mr" ? "रोग प्रादुर्भाव व कामगिरी अहवाल" : language === "hi" ? "रोग निगरानी व प्रदर्शन रिपोर्ट" : "Disease Surveillance & Analytics"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr"
                ? "थेट डेटाबेसमधून पीक रोग तपासण्या, मृदा गुणवत्ता, अधिकारी निवारण आणि जिल्हानिहाय आकडेवारी."
                : language === "hi"
                  ? "लाइव डेटाबेस से फसल रोग जांच, मृदा स्कोर, अधिकारी समाधान दर और जिलावार विश्लेषण।"
                  : "Real-time disease prevalence, crop adoption, soil scores, and Extension Officer SLA metrics."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchReports} disabled={loading} className="min-h-[42px]">
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              {t("common.retry")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={exportDistrictCSV}
              disabled={districtData.length === 0}
              className="min-h-[42px] gap-2"
            >
              <Download className="w-4 h-4" />
              {language === "mr" ? "CSV अहवाल" : language === "hi" ? "CSV रिपोर्ट" : "Export Report"}
            </Button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{language === "mr" ? "निरोगी पिकांचे प्रमाण" : language === "hi" ? "स्वस्थ फसल दर" : "Crop Health Rate"}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              {loading ? <Skeleton className="h-8 w-20 mt-2" /> : <div className="text-3xl font-bold mt-2 text-emerald-600">{summary.health_rate_pct ?? 0}%</div>}
              <p className="text-[11px] text-muted-foreground mt-1">
                {summary.healthy_scans ?? 0} healthy / {summary.total_scans ?? 0} total scans
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{language === "mr" ? "रोगबाधित तपासण्या" : language === "hi" ? "संक्रमित जांच" : "Infected Detections"}</span>
                <ShieldAlert className="w-4 h-4 text-rose-500" />
              </div>
              {loading ? <Skeleton className="h-8 w-20 mt-2" /> : <div className="text-3xl font-bold mt-2 text-rose-600">{summary.infected_scans ?? 0}</div>}
              <p className="text-[11px] text-muted-foreground mt-1">
                {summary.uncertain_scans ?? 0} uncertain escalations
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{language === "mr" ? "सरासरी मृदा गुणांक" : language === "hi" ? "औसत मृदा स्कोर" : "Average Soil Score"}</span>
                <FlaskConical className="w-4 h-4 text-teal-600" />
              </div>
              {loading ? <Skeleton className="h-8 w-20 mt-2" /> : <div className="text-3xl font-bold mt-2">{summary.avg_soil_score ?? 0}/100</div>}
              <p className="text-[11px] text-muted-foreground mt-1">
                Across {summary.total_soil ?? 0} Soil Health Cards
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{language === "mr" ? "तक्रार निवारण दर" : language === "hi" ? "परामर्श समाधान दर" : "Ticket Resolution SLA"}</span>
                <UserCheck className="w-4 h-4 text-primary" />
              </div>
              {loading ? <Skeleton className="h-8 w-20 mt-2" /> : <div className="text-3xl font-bold mt-2 text-primary">{summary.resolution_rate_pct ?? 0}%</div>}
              <p className="text-[11px] text-muted-foreground mt-1">
                {summary.resolved_tickets ?? 0} resolved / {summary.total_tickets ?? 0} total tickets
              </p>
            </CardContent>
          </Card>
        </div>

        {/* District Bar Chart */}
        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              {language === "mr"
                ? "जिल्हानिहाय तपासण्या आणि सल्ला विश्लेषण"
                : language === "hi"
                  ? "जिलावार स्कैन और परामर्श विश्लेषण"
                  : "District-Wise Scans, Infections & Consultation Volume"}
            </CardTitle>
            <CardDescription>Live breakdown across active Maharashtra districts</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full rounded-xl" />
            ) : districtData.length === 0 ? (
              <EmptyState icon={BarChart3} title="No district telemetry available yet" />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={districtData.slice(0, 10)} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="scans" name="Total Scans" fill="#15803d" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="infected" name="Infected" fill="#e11d48" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="tickets" name="Tickets" fill="#d97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bottom 2 Panels: Top Detected Diseases & Top Crops / Officer SLA */}
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                {language === "mr" ? "प्रमुख रोग निदाने" : language === "hi" ? "शीर्ष पहचाने गए रोग" : "Top Disease Detections"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topDiseases.length === 0 ? (
                <p className="text-xs text-muted-foreground">No non-healthy detections recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="pb-2">Crop</th>
                        <th className="pb-2">Disease</th>
                        <th className="pb-2 text-right">Scans</th>
                        <th className="pb-2 text-right">Avg Conf.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {topDiseases.map((d, i) => (
                        <tr key={i}>
                          <td className="py-2 font-medium">{t("crops." + d.crop, d.crop)}</td>
                          <td className="py-2">{d.disease}</td>
                          <td className="py-2 text-right font-bold text-rose-600">{d.count}</td>
                          <td className="py-2 text-right text-muted-foreground">{d.avg_confidence}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sprout className="w-4 h-4 text-primary" />
                {language === "mr" ? "लोकप्रिय पिके व अधिकारी कामगिरी" : language === "hi" ? "प्रमुख फसलें व अधिकारी प्रदर्शन" : "Crop Adoption & Officer Performance"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {topCrops.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {topCrops.map((c) => (
                    <Badge key={c.crop} variant="secondary" className="text-xs gap-1.5">
                      <Sprout className="w-3 h-3 text-emerald-600" />
                      {t("crops." + c.crop, c.crop)} ({c.count})
                    </Badge>
                  ))}
                </div>
              )}

              <div className="border-t border-border pt-3">
                <h4 className="text-xs font-semibold text-muted-foreground mb-2">Extension Officer Ticket Resolution</h4>
                {officerPerf.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No Extension Officers provisioned yet.</p>
                ) : (
                  <div className="space-y-2">
                    {officerPerf.map((o) => (
                      <div key={o.id} className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-foreground">{o.name}</span>
                          <span className="text-muted-foreground ml-2">({o.district})</span>
                        </div>
                        <Badge variant="outline" className="text-[11px]">
                          {o.resolved}/{o.assigned} resolved
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
