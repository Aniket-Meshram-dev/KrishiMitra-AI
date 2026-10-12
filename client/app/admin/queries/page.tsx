"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { Search, MessageSquare, Clock, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export default function AdminQueriesPage() {
  const { lang, t, language } = useLanguage()
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  const fetchTickets = async () => {
    setLoading(true)
    try {
      const data = await apiClient.getConsultationTickets()
      setTickets(Array.isArray(data) ? data : [])
    } catch (e) {
      console.error("Failed to fetch real consultation tickets:", e)
      setTickets([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTickets()
  }, [])

  const filteredQueries = tickets.filter((q) => {
    const term = searchTerm.toLowerCase()
    const matchesSearch =
      (q.farmer_name && q.farmer_name.toLowerCase().includes(term)) ||
      (q.crop && q.crop.toLowerCase().includes(term)) ||
      (q.subject && q.subject.toLowerCase().includes(term)) ||
      (q.ticket_id && String(q.ticket_id).toLowerCase().includes(term)) ||
      (q.id && String(q.id).toLowerCase().includes(term))

    const matchesStatus = statusFilter === "all" || q.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const resolvedCount = tickets.filter(t => t.status === "resolved").length
  const pendingCount = tickets.filter(t => t.status === "pending" || t.status === "in_progress" || !t.status).length

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="border-primary text-primary font-medium">
                {t("consult.deskBadge")}
              </Badge>
              <Badge variant="secondary">{t("roles.officer")}</Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("consult.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{t("consult.subtitle")}</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchTickets} disabled={loading} className="min-h-[44px]">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
        </div>

        <Card className="border-border/60 bg-card/80 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Button 
                  size="sm" 
                  variant={statusFilter === "all" ? "default" : "outline"}
                  onClick={() => setStatusFilter("all")}
                  className="min-h-[36px]"
                >
                  {t("common.all")} ({tickets.length})
                </Button>
                <Button 
                  size="sm" 
                  variant={statusFilter === "resolved" ? "default" : "outline"}
                  onClick={() => setStatusFilter("resolved")}
                  className="min-h-[36px]"
                >
                  {t("statuses.resolved")} ({resolvedCount})
                </Button>
                <Button 
                  size="sm" 
                  variant={statusFilter === "pending" ? "default" : "outline"}
                  onClick={() => setStatusFilter("pending")}
                  className="min-h-[36px]"
                >
                  {t("statuses.pending")} ({pendingCount})
                </Button>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                  placeholder={t("consult.newQueryTitle")}
                  className="pl-9 h-10 rounded-xl"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : filteredQueries.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={searchTerm 
                  ? (language === "mr" ? "कोणताही प्रश्न आढळला नाही" : language === "hi" ? "कोई प्रश्न नहीं मिला" : "No matching tickets found")
                  : (language === "mr" ? "अद्याप कोणतेही प्रश्न दाखल केलेले नाहीत" : language === "hi" ? "अभी कोई प्रश्न दर्ज नहीं है" : "No consultation tickets submitted yet")}
                description={searchTerm
                  ? (language === "mr" ? "कृपया दुसरा शोध शब्द निवडून पहा." : language === "hi" ? "कृपया दूसरा खोज शब्द आज़माएं।" : "Try searching with a different term.")
                  : (language === "mr" ? "शेतकऱ्यांनी विचारलेले प्रश्न व तज्ज्ञ सल्ले येथे नोंदवले जातील." : language === "hi" ? "किसानों द्वारा पूछे गए प्रश्न और विशेषज्ञ सलाह यहां दिखाई देंगे।" : "Farmer consultation escalations and agronomist reviews will appear here.")}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="pb-3 font-medium">ID</th>
                      <th className="pb-3 font-medium">{t("roles.farmer")}</th>
                      <th className="pb-3 font-medium">{t("consult.cropLabel")}</th>
                      <th className="pb-3 font-medium">{t("consult.subjectLabel")}</th>
                      <th className="pb-3 font-medium">{t("roles.officer")}</th>
                      <th className="pb-3 font-medium">{t("common.status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredQueries.map((q) => (
                      <tr key={q.id} className="hover:bg-muted/50 transition-colors">
                        <td className="py-3 font-mono font-bold text-xs text-primary">
                          {q.ticket_id || `TKT-${q.id}`}
                        </td>
                        <td className="py-3 font-medium text-foreground">
                          {q.farmer_name || q.farmer || (language === "mr" ? "शेतकरी" : language === "hi" ? "किसान" : "Farmer")}
                        </td>
                        <td className="py-3">
                          <Badge variant="secondary">{t("crops." + q.crop, q.crop)}</Badge>
                        </td>
                        <td className="py-3 max-w-xs truncate text-foreground font-medium">
                          {q.subject}
                        </td>
                        <td className="py-3 text-xs text-muted-foreground">
                          {q.officer_name || q.officer || (language === "mr" ? "अद्याप नेमलेले नाही" : language === "hi" ? "अनावंटित" : "Unassigned")}
                        </td>
                        <td className="py-3">
                          {q.status === "resolved" ? (
                            <Badge variant="default" className="bg-emerald-600 text-white gap-1 text-[11px]">
                              <CheckCircle2 className="w-3 h-3" /> {t("statuses.resolved")}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amber-500 text-amber-600 gap-1 text-[11px]">
                              <AlertCircle className="w-3 h-3" /> {t("statuses.pending")}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  )
}
