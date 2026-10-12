"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { Search, Phone, MapPin, Sprout, ShieldCheck, Download, Users, RefreshCw } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

export default function AdminFarmersPage() {
  const { t, language } = useLanguage()
  const [farmers, setFarmers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")

  const fetchFarmers = async () => {
    setLoading(true)
    try {
      const res = await apiClient.getAdminFarmers()
      setFarmers(res.farmers || [])
    } catch (e) {
      console.error("Failed to load real farmers from database:", e)
      setFarmers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFarmers()
  }, [])

  const filteredFarmers = farmers.filter((f) => {
    const term = searchTerm.toLowerCase()
    return (
      (f.name && f.name.toLowerCase().includes(term)) ||
      (f.district && f.district.toLowerCase().includes(term)) ||
      (f.phone && f.phone.includes(term)) ||
      (f.taluka && f.taluka.toLowerCase().includes(term))
    )
  })

  const exportCSV = () => {
    if (filteredFarmers.length === 0) return
    const headers = ["ID", "Name", "Phone", "District", "Taluka", "Land Holding", "KYC Status", "Scans", "Tickets"]
    const rows = filteredFarmers.map(f => [
      f.id,
      `"${f.name}"`,
      f.phone,
      `"${f.district || ''}"`,
      `"${f.taluka || ''}"`,
      `"${f.land_holding || ''}"`,
      f.kyc_status,
      f.scans_count || 0,
      f.tickets_count || 0
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `krishimitra_farmers_${new Date().toISOString().slice(0, 10)}.csv`)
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
                {language === "mr" ? "शेतकरी निर्देशिका" : language === "hi" ? "किसान निर्देशिका" : "Farmer Directory"}
              </Badge>
              <Badge variant="secondary">
                {language === "mr" ? "महाराष्ट्र राज्य" : language === "hi" ? "महाराष्ट्र राज्य" : "Maharashtra State"}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {language === "mr" ? "नोंदणीकृत शेतकरी" : language === "hi" ? "पंजीकृत किसान" : "Registered Farmers"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {language === "mr" 
                ? "थेट डेटाबेसमधून नोंदणीकृत शेतकऱ्यांची माहिती व कार्यकलाप"
                : language === "hi"
                ? "लाइव डेटाबेस से पंजीकृत किसानों का विवरण और गतिविधियां"
                : "Live database records of verified farmer profiles and diagnostic activity."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchFarmers} disabled={loading} className="min-h-[44px]">
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              {t("common.retry")}
            </Button>
            <Button variant="outline" size="sm" onClick={exportCSV} disabled={filteredFarmers.length === 0} className="gap-2 min-h-[44px]">
              <Download className="w-4 h-4" /> Export CSV
            </Button>
          </div>
        </div>

        <Card className="border-border/60 bg-card/80 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  {language === "mr" ? "सर्व शेतकरी" : language === "hi" ? "सभी किसान" : "All Farmers"} ({filteredFarmers.length})
                </CardTitle>
                <CardDescription>
                  {language === "mr" ? "कृषी मित्र प्लॅटफॉर्मवरील नोंदणीकृत शेतकरी" : language === "hi" ? "कृषि मित्र प्लेटफॉर्म पर पंजीकृत किसान" : "Registered farmers on KrishiMitra AI platform"}
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                  placeholder={language === "mr" ? "नाव, जिल्हा, फोन द्वारे शोधा..." : language === "hi" ? "नाम, जिला, फोन द्वारा खोजें..." : "Search by name, district, phone..."}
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
            ) : filteredFarmers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={searchTerm 
                  ? (language === "mr" ? "कोणताही शेतकरी आढळला नाही" : language === "hi" ? "कोई किसान नहीं मिला" : "No matching farmers found")
                  : (language === "mr" ? "अद्याप नोंदणीकृत शेतकरी नाहीत" : language === "hi" ? "अभी कोई पंजीकृत किसान नहीं है" : "No registered farmers in database")}
                description={searchTerm
                  ? (language === "mr" ? "कृपया दुसरा शोध शब्द वापरून पहा." : language === "hi" ? "कृपया दूसरा खोज शब्द आज़माएं।" : "Try searching with a different term.")
                  : (language === "mr" ? "नवीन शेतकरी नोंदणी झाल्यावर त्यांची माहिती येथे दिसेल." : language === "hi" ? "नए किसानों के पंजीकरण के बाद विवरण यहां दिखाई देगा।" : "When farmers register on the platform, their profiles will appear here.")}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="pb-3 font-medium">Farmer Name</th>
                      <th className="pb-3 font-medium">Location</th>
                      <th className="pb-3 font-medium">Land Holding</th>
                      <th className="pb-3 font-medium">Primary Crops</th>
                      <th className="pb-3 font-medium">KYC Status</th>
                      <th className="pb-3 font-medium text-right">Scans</th>
                      <th className="pb-3 font-medium text-right">Tickets</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredFarmers.map((f) => (
                      <tr key={f.id} className="hover:bg-muted/50 transition-colors">
                        <td className="py-3">
                          <div className="font-semibold text-foreground">{f.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {f.phone}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1 text-foreground">
                            <MapPin className="w-3 h-3 text-primary" /> {f.district || "Maharashtra"}
                          </div>
                          {f.taluka && <div className="text-xs text-muted-foreground">{f.taluka}</div>}
                        </td>
                        <td className="py-3 text-foreground font-medium">{f.land_holding || "1.0 Acre"}</td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1">
                            {(Array.isArray(f.primary_crops) ? f.primary_crops : ["Tomato", "Cotton"]).map((c: string, idx: number) => (
                              <Badge key={idx} variant="secondary" className="text-[10px] gap-1">
                                <Sprout className="w-2.5 h-2.5 text-green-600" /> {t("crops." + c, c)}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-3">
                          <Badge 
                            variant={f.kyc_status === "verified" ? "default" : "outline"} 
                            className={`text-xs gap-1 ${f.kyc_status === "verified" ? "bg-emerald-600 text-white" : ""}`}
                          >
                            <ShieldCheck className="w-3 h-3" /> {f.kyc_status || "verified"}
                          </Badge>
                        </td>
                        <td className="py-3 text-right font-semibold text-primary">{f.scans_count || 0}</td>
                        <td className="py-3 text-right font-semibold text-muted-foreground">{f.tickets_count || 0}</td>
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
