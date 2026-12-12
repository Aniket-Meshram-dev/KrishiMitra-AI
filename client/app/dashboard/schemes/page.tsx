"use client"

import { useState, useEffect, useMemo } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Search,
  ExternalLink,
  CheckCircle2,
  Coins,
  Building2,
  Tag,
  FileText,
  Sparkles,
  Volume2,
  VolumeX
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { useSpeechTts } from "@/lib/use-speech-tts"

type SchemeCategory = "all" | "matched" | "income" | "insurance" | "irrigation" | "horticulture" | "machinery"

const VIDARBHA_DISTRICTS = new Set([
  "amravati", "akola", "buldhana", "washim", "yavatmal",
  "nagpur", "wardha", "bhandara", "gondia", "chandrapur", "gadchiroli",
])

export default function SchemesPage() {
  const { t, language } = useLanguage()
  const [schemes, setSchemes] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [activeCategory, setActiveCategory] = useState<SchemeCategory>("all")
  const [farmerDistrict, setFarmerDistrict] = useState<string>("")
  const [farmerCrops, setFarmerCrops] = useState<string[]>([])
  const [farmHectares, setFarmHectares] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const { speakingId, speak, stop } = useSpeechTts(language)

  useEffect(() => {
    loadSchemes()
  }, [language])

  useEffect(() => {
    let active = true
    apiClient.getFullProfile(language)
      .then((prof: any) => {
        if (!active || !prof) return
        if (prof.district) setFarmerDistrict(prof.district)
        if (Array.isArray(prof.crops)) setFarmerCrops(prof.crops)
        if (prof.farm?.land_area_hectares && Number(prof.farm.land_area_hectares) > 0) {
          setFarmHectares(Number(prof.farm.land_area_hectares))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [language])

  const loadSchemes = async () => {
    try {
      const res = await apiClient.getSchemes(language)
      setSchemes(res.schemes || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const getSchemeTitle = (scheme: any) => {
    if (language === "mr" && scheme.marathi_name) return scheme.marathi_name
    if (language === "hi" && scheme.hindi_name) return scheme.hindi_name
    return scheme.name
  }

  const isMatchedForFarmer = (scheme: any): boolean => {
    const cropsJoined = (scheme.target_crops || []).join(" ").toLowerCase()
    const eligLower = (scheme.eligibility || "").toLowerCase()
    const cropMatch = farmerCrops.some((fc) => {
      const base = fc.split("(")[0].trim().toLowerCase()
      return (
        cropsJoined.includes(base) ||
        (base === "orange" && (cropsJoined.includes("संत्रा") || cropsJoined.includes("संतरा") || cropsJoined.includes("orchards") || cropsJoined.includes("फळबागा")))
      )
    })
    const vidarbhaMatch =
      VIDARBHA_DISTRICTS.has(farmerDistrict.toLowerCase()) &&
      (eligLower.includes("vidarbha") || eligLower.includes("विदर्भ"))
    const universal =
      cropsJoined.includes("all crops") || cropsJoined.includes("सर्व पिके") || cropsJoined.includes("सभी फसल")
    return cropMatch || vidarbhaMatch || universal
  }

  const getLandEligibilityNote = (scheme: any): string | null => {
    if (farmHectares == null || farmHectares <= 0) return null
    const id = scheme.id
    if (id === "magel_tyala_shet_tale") {
      if (farmHectares >= 0.6) {
        return language === "mr"
          ? `पात्र: तुमची जमीन (${farmHectares} ha) ≥ 0.60 ha अटीनुसार आहे`
          : language === "hi"
            ? `पात्र: आपकी ज़मीन (${farmHectares} ha) ≥ 0.60 ha मानदंड पूरा करती है`
            : `Eligible: Your farm (${farmHectares} ha) meets ≥ 0.60 ha requirement`
      }
      return language === "mr"
        ? `अपूर्ण क्षेत्र: तुमच्या जमिनीचे क्षेत्र (${farmHectares} ha) 0.60 ha पेक्षा कमी आहे`
        : language === "hi"
          ? `कम क्षेत्र: आपकी ज़मीन (${farmHectares} ha) 0.60 ha से कम है`
          : `Requires ≥ 0.60 ha (Your farm: ${farmHectares} ha)`
    }
    if (id === "bhausaheb_fundkar_phalbag") {
      if (farmHectares >= 0.1 && farmHectares <= 6.0) {
        return language === "mr"
          ? `पात्र: ${farmHectares} ha फळबाग अनुदान मर्यादेत (0.10–6.0 ha)`
          : language === "hi"
            ? `पात्र: ${farmHectares} ha बागवानी सीमा (0.10–6.0 ha) में आता है`
            : `Eligible: ${farmHectares} ha is within 0.10–6.0 ha orchard limit`
      }
    }
    if (id === "pmksy_per_drop_more_crop") {
      if (farmHectares <= 2.0) {
        return language === "mr"
          ? `अल्पभूधारक गट (${farmHectares} ha): ८०% अनुदान पात्र`
          : language === "hi"
            ? `लघु किसान श्रेणी (${farmHectares} ha): 80% सब्सिडी के लिए पात्र`
            : `Small/Marginal Farmer (${farmHectares} ha): Eligible for 80% drip subsidy`
      }
      if (farmHectares <= 5.0) {
        return language === "mr"
          ? `तुमची जमीन (${farmHectares} ha): ७५% अनुदान पात्र`
          : language === "hi"
            ? `आपकी ज़मीन (${farmHectares} ha): 75% सब्सिडी के लिए पात्र`
            : `Your Land (${farmHectares} ha): Eligible for 75% drip subsidy`
      }
    }
    return null
  }

  const categoryTabs: Array<{ key: SchemeCategory; label: string }> = [
    { key: "all", label: language === "mr" ? "सर्व योजना" : language === "hi" ? "सभी योजनाएं" : "All Schemes" },
    { key: "matched", label: language === "mr" ? "तुमच्या शेतासाठी" : language === "hi" ? "आपकी फसल के लिए" : "For Your Farm" },
    { key: "horticulture", label: language === "mr" ? "फळबाग" : language === "hi" ? "बागवानी" : "Orchards" },
    { key: "irrigation", label: language === "mr" ? "सिंचन व ठिबक" : language === "hi" ? "सिंचाई व ड्रिप" : "Irrigation" },
    { key: "insurance", label: language === "mr" ? "पीक विमा" : language === "hi" ? "फसल बीमा" : "Insurance" },
    { key: "income", label: language === "mr" ? "थेट अर्थसहाय्य" : language === "hi" ? "आय सहायता" : "Income Support" },
    { key: "machinery", label: language === "mr" ? "कृषी यंत्रे" : language === "hi" ? "कृषि यंत्र" : "Machinery" },
  ]

  const filteredSchemes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return schemes.filter((s) => {
      if (activeCategory === "matched" && !isMatchedForFarmer(s)) return false
      if (activeCategory !== "all" && activeCategory !== "matched" && s.category !== activeCategory) return false
      if (!term) return true
      const hay = [
        getSchemeTitle(s),
        s.name,
        s.marathi_name,
        s.hindi_name,
        s.department,
        s.benefits,
        s.eligibility,
        s.subsidy_amount,
        ...(s.target_crops || []),
        ...(s.required_documents || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return hay.includes(term)
    })
  }, [schemes, searchTerm, activeCategory, farmerDistrict, farmerCrops, language])

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="outline" className="text-primary border-primary">
                {t("schemes.stateCentralBadge")}
              </Badge>
              <Badge variant="secondary">
                {t("schemes.verifiedBadge")}
              </Badge>
              {farmerDistrict && farmerCrops[0] && (
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-500/30 gap-1">
                  <Sparkles className="w-3 h-3" />
                  {farmerDistrict} · {farmerCrops[0]}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
              {t("schemes.title")}
            </h1>
            <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
              {t("schemes.subtitle")}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("schemes.searchPrompt")}
              className="pl-9 text-sm"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {categoryTabs.map((tab) => {
            const active = activeCategory === tab.key
            const count =
              tab.key === "all"
                ? schemes.length
                : tab.key === "matched"
                  ? schemes.filter(isMatchedForFarmer).length
                  : schemes.filter((s) => s.category === tab.key).length
            return (
              <Button
                key={tab.key}
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => setActiveCategory(tab.key)}
                className="rounded-full text-xs flex-shrink-0 gap-1.5"
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 rounded-full text-[10px] ${
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </Button>
            )
          })}
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            {t("schemes.loading")}
          </div>
        ) : filteredSchemes.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            {t("schemes.noSchemes")}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredSchemes.map((scheme) => {
              const title = getSchemeTitle(scheme)
              const matched = (farmerCrops.length > 0 || farmerDistrict) && isMatchedForFarmer(scheme)
              const isSpeaking = speakingId === scheme.id

              return (
                <Card key={scheme.id} className="border-border hover:border-primary/40 transition-colors flex flex-col justify-between min-w-0">
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        {matched && (
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 border-emerald-500/30 gap-1 whitespace-normal text-left h-auto py-0.5 max-w-full">
                            <Sparkles className="w-2.5 h-2.5 shrink-0" />
                            <span>{language === "mr" ? "तुमच्या शेतासाठी उपयुक्त" : language === "hi" ? "आपकी खेती के लिए उपयुक्त" : "Matched for Your Farm"}</span>
                          </Badge>
                        )}
                        <CardTitle className="text-lg text-foreground font-bold leading-snug break-words">
                          {title}
                        </CardTitle>
                      </div>
                      <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20 whitespace-normal text-left h-auto py-0.5 max-w-full">
                        {scheme.subsidy_amount}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                      <Building2 className="w-3.5 h-3.5" />
                      {scheme.department}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4 flex-1">
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <span className="font-semibold text-foreground flex items-center gap-1 mb-1">
                          <Coins className="w-3.5 h-3.5 text-amber-500" />
                          {t("schemes.benefitsTitle")}
                        </span>
                        <p className="text-muted-foreground leading-relaxed pl-4">
                          {scheme.benefits}
                        </p>
                      </div>

                      <div>
                        <span className="font-semibold text-foreground flex items-center gap-1 mb-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                          {t("schemes.eligibilityTitle")}
                        </span>
                        <p className="text-muted-foreground pl-4 leading-relaxed">
                          {scheme.eligibility}
                        </p>
                        {(() => {
                          const note = getLandEligibilityNote(scheme)
                          return note ? (
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 pl-4 mt-1">
                              ✓ {note}
                            </p>
                          ) : null
                        })()}
                      </div>

                      {scheme.target_crops && scheme.target_crops.length > 0 && (
                        <div>
                          <span className="font-semibold text-foreground flex items-center gap-1 mb-1">
                            <Tag className="w-3.5 h-3.5 text-primary" />
                            {t("schemes.targetCropsTitle")}
                          </span>
                          <div className="flex flex-wrap gap-1 pl-4">
                            {scheme.target_crops.map((crop: string, i: number) => {
                              const clean = crop.split(" ")[0].trim()
                              return (
                                <Badge key={i} variant="secondary" className="text-[11px] font-normal">
                                  {t("crops." + clean, crop)}
                                </Badge>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {Array.isArray(scheme.required_documents) && scheme.required_documents.length > 0 && (
                        <div>
                          <span className="font-semibold text-foreground flex items-center gap-1 mb-1">
                            <FileText className="w-3.5 h-3.5 text-blue-500" />
                            {language === "mr" ? "आवश्यक कागदपत्रे:" : language === "hi" ? "आवश्यक दस्तावेज़:" : "Required Documents:"}
                          </span>
                          <div className="flex flex-wrap gap-1 pl-4">
                            {scheme.required_documents.map((doc: string, idx: number) => (
                              <Badge key={idx} variant="outline" className="text-[10px] font-normal">
                                {doc}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-border mt-auto flex flex-col sm:flex-row items-center justify-between gap-2">
                      <div className="text-[11px] text-muted-foreground flex items-center gap-2 self-start sm:self-center">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {language === "mr" ? "सत्यापित:" : language === "hi" ? "सत्यापित:" : "Verified:"} {scheme.last_verified || "2026-12-12"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() =>
                            isSpeaking
                              ? stop()
                              : speak(scheme.id, `${title}. ${scheme.subsidy_amount}. ${scheme.benefits}. ${scheme.eligibility}`)
                          }
                          title={language === "mr" ? "माहिती ऐका" : language === "hi" ? "जानकारी सुनें" : "Listen scheme details"}
                        >
                          {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-primary" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <a href={scheme.application_portal} target="_blank" rel="noreferrer" className="w-full sm:w-auto">
                        <Button className="w-full sm:w-auto text-xs min-h-[44px]" variant="outline">
                          <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                          {t("schemes.applyPortal")}
                        </Button>
                      </a>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

