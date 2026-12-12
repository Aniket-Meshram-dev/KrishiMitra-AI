"use client"

import { useState, useEffect, useCallback, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Search,
  Phone,
  MapPin,
  Sprout,
  ShieldCheck,
  Download,
  Users,
  RefreshCw,
  Eye,
  XCircle,
  CheckCircle2,
  Camera,
  FileSpreadsheet,
  MessageSquare,
  Loader2,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"

function AdminFarmersInner() {
  const { t, language } = useLanguage()
  const searchParams = useSearchParams()
  const inspectParam = searchParams.get("id")

  const [farmers, setFarmers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [districtFilter, setDistrictFilter] = useState("all")

  // Activity Drawer/Modal
  const [inspectOpen, setInspectOpen] = useState(false)
  const [inspectLoading, setInspectLoading] = useState(false)
  const [inspectData, setInspectData] = useState<any>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const fetchFarmers = useCallback(async () => {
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
  }, [])

  const openInspectFarmer = useCallback(async (farmerId: number) => {
    setInspectOpen(true)
    setInspectLoading(true)
    setInspectData(null)
    try {
      const res = await apiClient.getAdminFarmerActivity(farmerId)
      setInspectData(res)
    } catch (e) {
      console.error("Failed to inspect farmer:", e)
    } finally {
      setInspectLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchFarmers()
  }, [fetchFarmers])

  useEffect(() => {
    if (inspectParam && /^\d+$/.test(inspectParam)) {
      openInspectFarmer(Number(inspectParam))
    }
  }, [inspectParam, openInspectFarmer])

  const uniqueDistricts = Array.from(
    new Set(farmers.map((f) => (f.district || "Maharashtra").trim()).filter(Boolean))
  ).sort()

  const filteredFarmers = farmers.filter((f) => {
    const term = searchTerm.toLowerCase().trim()
    const matchesDistrict = districtFilter === "all" || (f.district || "Maharashtra") === districtFilter
    if (!matchesDistrict) return false
    if (!term) return true
    return (
      (f.name && f.name.toLowerCase().includes(term)) ||
      (f.district && f.district.toLowerCase().includes(term)) ||
      (f.phone && f.phone.includes(term)) ||
      (f.taluka && f.taluka.toLowerCase().includes(term)) ||
      (Array.isArray(f.crops) && f.crops.some((c: string) => c.toLowerCase().includes(term)))
    )
  })

  const handleToggleFarmerStatus = async (f: any) => {
    setTogglingId(f.id)
    try {
      await apiClient.updateFarmerStatus(f.id, f.is_active === false)
      await fetchFarmers()
      if (inspectData?.farmer?.id === f.id) {
        await openInspectFarmer(f.id)
      }
      window.dispatchEvent(new Event("adminUpdated"))
    } catch (e) {
      console.error("Failed to toggle farmer status:", e)
    } finally {
      setTogglingId(null)
    }
  }

  const exportCSV = () => {
    if (filteredFarmers.length === 0) return
    const headers = ["ID", "Name", "Phone", "District", "Taluka", "Land Area", "Crops", "Status", "Scans", "Soil Cards", "Tickets"]
    const rows = filteredFarmers.map((f) => [
      f.id,
      `"${f.name || ""}"`,
      f.phone,
      `"${f.district || ""}"`,
      `"${f.taluka || ""}"`,
      `"${f.land || ""}"`,
      `"${Array.isArray(f.crops) ? f.crops.join("; ") : ""}"`,
      f.is_active !== false ? "Active" : "Suspended",
      f.scans_count || 0,
      f.soil_count || 0,
      f.tickets_count || 0,
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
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
                ? "शेतकऱ्यांची शेती माहिती, पिके, तपासणी नोंदी आणि खाते स्थिती येथे पहा."
                : language === "hi"
                  ? "किसानों की खेती जानकारी, फसलें, जांच रिकॉर्ड और खाता स्थिति यहां देखें।"
                  : "View farmer profiles, planted crops, field checks, and account status."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchFarmers} disabled={loading} className="min-h-[42px]">
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              {t("admin.refreshBtn", "Refresh")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={exportCSV}
              disabled={filteredFarmers.length === 0}
              className="gap-2 min-h-[42px]"
            >
              <Download className="w-4 h-4" />
              {language === "mr" ? "CSV डाउनलोड" : language === "hi" ? "CSV डाउनलोड" : "Export CSV"}
            </Button>
          </div>
        </div>

        <Card className="border-border/60 bg-card/85 backdrop-blur-sm shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  {language === "mr" ? "सर्व शेतकरी" : language === "hi" ? "सभी किसान" : "All Farmers"} ({filteredFarmers.length})
                </CardTitle>
                <CardDescription>
                  {language === "mr"
                    ? "कोणत्याही शेतकऱ्यावर क्लिक करून संपूर्ण शेती इतिहास पहा"
                    : language === "hi"
                      ? "किसी भी किसान पर क्लिक करके पूरा खेती इतिहास देखें"
                      : "Click 'View Details' on any farmer to check their farm info, scans, soil cards, and questions."}
                </CardDescription>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                <Select value={districtFilter} onValueChange={setDistrictFilter}>
                  <SelectTrigger className="w-full sm:w-44 h-10 rounded-xl">
                    <SelectValue placeholder="All Districts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {language === "mr" ? "सर्व जिल्हे" : language === "hi" ? "सभी जिले" : "All Districts"}
                    </SelectItem>
                    {uniqueDistricts.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={
                      language === "mr"
                        ? "नाव, जिल्हा, पीक, फोन..."
                        : language === "hi"
                          ? "नाम, जिला, फसल, फोन..."
                          : "Search name, district, crop, phone..."
                    }
                    className="pl-9 h-10 rounded-xl"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3 p-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : filteredFarmers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={
                  searchTerm
                    ? language === "mr"
                      ? "कोणताही शेतकरी आढळला नाही"
                      : language === "hi"
                        ? "कोई किसान नहीं मिला"
                        : "No matching farmers found"
                    : language === "mr"
                      ? "अद्याप नोंदणीकृत शेतकरी नाहीत"
                      : language === "hi"
                        ? "अभी कोई पंजीकृत किसान नहीं है"
                        : "No registered farmers in database"
                }
                description={
                  language === "mr"
                    ? "नवीन शेतकरी नोंदणी झाल्यावर त्यांची माहिती येथे दिसेल."
                    : language === "hi"
                      ? "नए किसानों के पंजीकरण के बाद विवरण यहां दिखाई देगा।"
                      : "When farmers register on the platform, their verified profiles appear here."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground text-xs">
                      <th className="pb-3 font-medium">{t("admin.colName")}</th>
                      <th className="pb-3 font-medium">{t("admin.colDistrict")}</th>
                      <th className="pb-3 font-medium">
                        {language === "mr" ? "जमीन व पिके" : language === "hi" ? "भूमि व फसलें" : "Farm & Crops"}
                      </th>
                      <th className="pb-3 font-medium">{t("common.status")}</th>
                      <th className="pb-3 font-medium text-right">
                        {language === "mr" ? "नोंदी" : language === "hi" ? "रिकॉर्ड्स" : "Activity"}
                      </th>
                      <th className="pb-3 font-medium text-right">
                        {language === "mr" ? "कृती" : language === "hi" ? "कार्रवाई" : "Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredFarmers.map((f) => {
                      const cropsArr = Array.isArray(f.crops) && f.crops.length > 0 ? f.crops : []
                      const isActive = f.is_active !== false
                      return (
                        <tr key={f.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-foreground">{f.name}</div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {f.phone}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-1 text-foreground">
                              <MapPin className="w-3 h-3 text-primary shrink-0" /> {f.district || "Maharashtra"}
                            </div>
                            {f.taluka && f.taluka !== "-" && (
                              <div className="text-xs text-muted-foreground">{f.taluka}</div>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="text-xs font-medium text-foreground mb-1">{f.land || "2 Acres"}</div>
                            <div className="flex flex-wrap gap-1">
                              {cropsArr.slice(0, 3).map((c: string, idx: number) => (
                                <Badge key={idx} variant="secondary" className="text-[10px] gap-1">
                                  <Sprout className="w-2.5 h-2.5 text-emerald-600" /> {t("crops." + c, c)}
                                </Badge>
                              ))}
                              {cropsArr.length > 3 && (
                                <Badge variant="outline" className="text-[10px]">
                                  +{cropsArr.length - 3}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <Badge
                              variant={isActive ? "outline" : "destructive"}
                              className={
                                isActive
                                  ? "text-xs gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "text-xs gap-1"
                              }
                            >
                              <ShieldCheck className="w-3 h-3" />
                              {isActive
                                ? language === "mr"
                                  ? "सक्रिय"
                                  : language === "hi"
                                    ? "सक्रिय"
                                    : "Active"
                                : language === "mr"
                                  ? "निलंबित"
                                  : language === "hi"
                                    ? "निलंबित"
                                    : "Suspended"}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 text-right">
                            <div className="text-xs font-semibold text-primary">
                              {f.scans_count || 0} {language === "mr" ? "स्कॅन" : language === "hi" ? "स्कैन" : f.scans_count === 1 ? "Scan" : "Scans"}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {f.soil_count || 0} Soil · {f.tickets_count || 0} {language === "mr" ? "प्रश्न" : language === "hi" ? "प्रश्न" : f.tickets_count === 1 ? "Question" : "Questions"}
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => openInspectFarmer(f.id)} className="h-8 text-xs gap-1">
                                <Eye className="w-3.5 h-3.5" />
                                {language === "mr" ? "पहा" : language === "hi" ? "देखें" : "View Details"}
                              </Button>
                              <Button
                                size="sm"
                                variant={isActive ? "ghost" : "default"}
                                onClick={() => handleToggleFarmerStatus(f)}
                                disabled={togglingId === f.id}
                                className="h-8 text-xs gap-1"
                                title={isActive ? "Suspend Farmer Account" : "Activate Farmer Account"}
                              >
                                {togglingId === f.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : isActive ? (
                                  <XCircle className="w-3.5 h-3.5 text-destructive" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Farmer Activity Inspection Dialog */}
        <Dialog open={inspectOpen} onOpenChange={setInspectOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto bg-card">
            <DialogHeader>
              <DialogTitle>
                {inspectData?.farmer?.name || (language === "mr" ? "शेतकरी तपशील" : language === "hi" ? "किसान विवरण" : "Farmer Activity Profile")}
              </DialogTitle>
              <DialogDescription>
                {inspectData?.farmer
                  ? `${inspectData.farmer.district || ""}${inspectData.farmer.taluka ? `, ${inspectData.farmer.taluka}` : ""} · ${inspectData.farmer.phone}`
                  : "Loading live farm records..."}
              </DialogDescription>
            </DialogHeader>

            {inspectLoading ? (
              <div className="space-y-3 py-4">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : inspectData?.farmer ? (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-muted-foreground block">Land Area</span>
                    <span className="font-semibold">{inspectData.farmer.land_area_acres || 2} Acres</span>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-muted-foreground block">Soil Type</span>
                    <span className="font-semibold">{inspectData.farmer.soil_type || "—"}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-muted-foreground block">Irrigation</span>
                    <span className="font-semibold">{inspectData.farmer.irrigation_source || "—"}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-muted-foreground block">Joined</span>
                    <span className="font-semibold">{formatDate(inspectData.farmer.created_at, language)}</span>
                  </div>
                </div>

                {/* Recent Scans */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-primary" /> Recent Disease Scans ({inspectData.scans?.length || 0})
                  </h4>
                  {(inspectData.scans || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No disease scans yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {inspectData.scans.slice(0, 5).map((s: any) => (
                        <div key={s.id} className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between text-xs">
                          <span>
                            <strong>{s.crop}</strong> — {s.disease}
                          </span>
                          <Badge variant={s.is_uncertain ? "outline" : "secondary"} className="text-[10px]">
                            {s.confidence}%
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Soil Records */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-primary" /> Soil Health Records ({inspectData.soil_records?.length || 0})
                  </h4>
                  {(inspectData.soil_records || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No soil cards logged yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {inspectData.soil_records.slice(0, 4).map((sr: any) => (
                        <div key={sr.id} className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between text-xs">
                          <span>
                            N:{sr.n ?? "—"} · P:{sr.p ?? "—"} · K:{sr.k ?? "—"} · pH:{sr.ph ?? "—"}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            Score: {sr.score ?? "—"}/100
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Tickets */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-primary" /> Consultation Tickets ({inspectData.tickets?.length || 0})
                  </h4>
                  {(inspectData.tickets || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No consultations submitted.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {inspectData.tickets.slice(0, 4).map((tk: any) => (
                        <div key={tk.id} className="p-2.5 rounded-xl border border-border/60 flex items-center justify-between text-xs gap-2">
                          <span className="truncate">
                            <strong>{tk.crop}:</strong> {tk.subject}
                          </span>
                          <Badge variant="secondary" className="text-[10px] shrink-0">
                            {tk.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  )
}

export default function AdminFarmersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>}>
      <AdminFarmersInner />
    </Suspense>
  )
}
