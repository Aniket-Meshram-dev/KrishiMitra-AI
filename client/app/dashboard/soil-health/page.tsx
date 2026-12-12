"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  FileSpreadsheet,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sprout,
  ShieldCheck,
  Edit3,
  ArrowRight,
  X,
  Award,
  Camera,
  Volume2,
  VolumeX,
  History,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { useSpeechTts } from "@/lib/use-speech-tts"
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"

export default function SoilHealthPage() {
  const router = useRouter()
  const { t, language } = useLanguage()
  const [districts, setDistricts] = useState<any[]>(MAHARASHTRA_DISTRICTS_LIST)
  const [selectedDistrict, setSelectedDistrict] = useState("Nashik")
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const prevLangRef = useRef(language)
  const [recentSoilQueries, setRecentSoilQueries] = useState<any[]>([])
  const [farmProfile, setFarmProfile] = useState<any>(null)
  const tts = useSpeechTts(language)
  const isSpeaking = tts.speakingId === "soil-result"

  // Manual entry states (Macronutrients + Micronutrients)
  const [showManualForm, setShowManualForm] = useState(false)
  const [manualN, setManualN] = useState("")
  const [manualP, setManualP] = useState("")
  const [manualK, setManualK] = useState("")
  const [manualPh, setManualPh] = useState("")
  const [manualOc, setManualOc] = useState("")
  const [manualEc, setManualEc] = useState("")
  const [manualS, setManualS] = useState("")
  const [manualZn, setManualZn] = useState("")
  const [manualFe, setManualFe] = useState("")
  const [manualB, setManualB] = useState("")

  useEffect(() => {
    if (prevLangRef.current !== language) {
      prevLangRef.current = language
      if (result) {
        const hasManual =
          !isNaN(parseFloat(manualN)) &&
          !isNaN(parseFloat(manualP)) &&
          !isNaN(parseFloat(manualK)) &&
          !isNaN(parseFloat(manualPh))
        if (hasManual && !isCalculating) {
          handleManualCalculate()
        } else if (selectedFile && !isParsing) {
          handleParse()
        }
      }
    }
  }, [language])

  useEffect(() => {
    const hydrateFromProfile = () => {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("krishimitra_user")
        if (stored) {
          try {
            const u = JSON.parse(stored)
            if (u?.district) {
              const rawD = String(u.district).trim()
              const matched = MAHARASHTRA_DISTRICTS_LIST.find(
                (d) => d.name.toLowerCase() === rawD.toLowerCase() || d.key === rawD.toLowerCase()
              )
              setSelectedDistrict(matched ? matched.name : rawD)
            }
            if (u?.farm) setFarmProfile(u.farm)
          } catch {}
        }
      }
      apiClient.getFullProfile(language).then((fp) => {
        if (fp?.district) {
          const rawD = String(fp.district).trim()
          const matched = MAHARASHTRA_DISTRICTS_LIST.find(
            (d) => d.name.toLowerCase() === rawD.toLowerCase() || d.key === rawD.toLowerCase()
          )
          setSelectedDistrict(matched ? matched.name : rawD)
        }
        if (fp?.farm) setFarmProfile(fp.farm)
      }).catch(() => {})
    }

    hydrateFromProfile()
    apiClient.getDistricts().then((res) => {
      if (res?.districts?.length) setDistricts(res.districts)
    }).catch(() => {})
    loadRecentSoilQueries()

    if (typeof window !== "undefined") {
      window.addEventListener("profileUpdated", hydrateFromProfile)
      return () => window.removeEventListener("profileUpdated", hydrateFromProfile)
    }
  }, [])

  const loadRecentSoilQueries = async () => {
    try {
      const res = await apiClient.getAllQueries(language, "soil")
      if (Array.isArray(res?.queries)) setRecentSoilQueries(res.queries.slice(0, 4))
    } catch {}
  }

  useEffect(() => {
    loadRecentSoilQueries()
  }, [language])

  const toggleSpeakSoil = () => {
    if (!result) return
    const parts: string[] = []
    if (result.soil_health_score != null) {
      parts.push(
        language === "mr"
          ? `मृदा आरोग्य गुणांक ${result.soil_health_score} पैकी १००. ${result.health_grade || ""}`
          : language === "hi"
          ? `मृदा स्वास्थ्य स्कोर ${result.soil_health_score} में से 100. ${result.health_grade || ""}`
          : `Soil Health Score ${result.soil_health_score} out of 100. ${result.health_grade || ""}`
      )
    }
    if (Array.isArray(result.recommended_amendments) && result.recommended_amendments.length > 0) {
      parts.push(`${t("soil.amendmentsTitle")} ${result.recommended_amendments.join(". ")}`)
    }
    if (Array.isArray(result.suggested_crops) && result.suggested_crops.length > 0) {
      parts.push(`${t("soil.suitableCropsTitle")} ${result.suggested_crops.join(", ")}`)
    }
    tts.speak("soil-result", parts.join(". "))
  }

  const handleFile = (file: File) => {
    setSelectedFile(file)
    setErrorMsg(null)
    const reader = new FileReader()
    reader.onloadend = () => {
      setSelectedImage(reader.result as string)
      setResult(null)
    }
    reader.readAsDataURL(file)
  }

  const populateFormFromValues = (vals: any) => {
    if (!vals) return
    setManualN(vals.nitrogen_kg_ha != null ? String(vals.nitrogen_kg_ha) : "")
    setManualP(vals.phosphorus_kg_ha != null ? String(vals.phosphorus_kg_ha) : "")
    setManualK(vals.potassium_kg_ha != null ? String(vals.potassium_kg_ha) : "")
    setManualPh(vals.ph != null ? String(vals.ph) : "")
    setManualOc(vals.organic_carbon_percent != null ? String(vals.organic_carbon_percent) : "")
    setManualEc(vals.ec != null ? String(vals.ec) : "")
    setManualS(vals.sulphur_ppm != null ? String(vals.sulphur_ppm) : "")
    setManualZn(vals.zinc_ppm != null ? String(vals.zinc_ppm) : "")
    setManualFe(vals.iron_ppm != null ? String(vals.iron_ppm) : "")
    setManualB(vals.boron_ppm != null ? String(vals.boron_ppm) : "")
  }

  const getNutrientToneClass = (kind: "n" | "p" | "k" | "ph" | "oc" | "ec", val?: number | null) => {
    if (val === null || val === undefined) return "text-muted-foreground"
    if (kind === "n") return val >= 280 && val <= 560 ? "text-emerald-600" : val >= 180 ? "text-amber-600" : "text-red-600"
    if (kind === "p") return val >= 23 && val <= 56 ? "text-emerald-600" : val >= 12 ? "text-amber-600" : "text-red-600"
    if (kind === "k") return val >= 140 ? "text-emerald-600" : "text-red-600"
    if (kind === "ph") return val >= 6.5 && val <= 7.5 ? "text-emerald-600" : val >= 6.0 && val <= 8.0 ? "text-amber-600" : "text-red-600"
    if (kind === "oc") return val >= 0.75 ? "text-emerald-600" : val >= 0.5 ? "text-amber-600" : "text-red-600"
    return val <= 1.0 ? "text-emerald-600" : val <= 2.0 ? "text-amber-600" : "text-red-600"
  }

  const handleParse = async () => {
    if (!selectedFile) return
    setIsParsing(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.parseSoilCard(selectedFile, selectedDistrict, language)
      setResult(data)
      loadRecentSoilQueries()
      if (data.status === "unreadable") {
        setShowManualForm(true)
      } else if (data.extracted_values) {
        populateFormFromValues(data.extracted_values)
        const ev = data.extracted_values
        if (ev.nitrogen_kg_ha == null || ev.phosphorus_kg_ha == null || ev.potassium_kg_ha == null) {
          setShowManualForm(true)
        }
      }
    } catch (e: any) {
      setErrorMsg(e.message || t("common.error"))
    } finally {
      setIsParsing(false)
    }
  }

  const handleManualCalculate = async () => {
    const n = parseFloat(manualN)
    const p = parseFloat(manualP)
    const k = parseFloat(manualK)
    const ph = parseFloat(manualPh)

    if (isNaN(n) || isNaN(p) || isNaN(k) || isNaN(ph)) {
      setErrorMsg(
        language === "mr"
          ? "कृपया किमान नत्र (N), स्फुरद (P), पालाश (K) आणि सामू (pH) चे वैध आकडे भरा."
          : language === "hi"
          ? "कृपया कम से कम नाइट्रोजन (N), फास्फोरस (P), पोटाश (K) और पीएच (pH) के मान्य मान भरें।"
          : "Please enter valid numbers for Nitrogen (N), Phosphorus (P), Potassium (K), and pH."
      )
      return
    }

    setIsCalculating(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.calculateSoilCard(
        {
          nitrogen_kg_ha: n,
          phosphorus_kg_ha: p,
          potassium_kg_ha: k,
          ph: ph,
          ec: manualEc.trim() ? parseFloat(manualEc) : undefined,
          organic_carbon_percent: manualOc.trim() ? parseFloat(manualOc) : undefined,
          sulphur_ppm: manualS.trim() ? parseFloat(manualS) : undefined,
          zinc_ppm: manualZn.trim() ? parseFloat(manualZn) : undefined,
          iron_ppm: manualFe.trim() ? parseFloat(manualFe) : undefined,
          boron_ppm: manualB.trim() ? parseFloat(manualB) : undefined,
          district: selectedDistrict,
        },
        language
      )
      setResult(data)
      loadRecentSoilQueries()
    } catch (e: any) {
      setErrorMsg(e.message || t("common.error"))
    } finally {
      setIsCalculating(false)
    }
  }

  const syncToCropRecommendation = () => {
    if (result?.crop_reco_prefill && typeof window !== "undefined") {
      sessionStorage.setItem("krishimitra_soil_prefill", JSON.stringify(result.crop_reco_prefill))
      router.push("/dashboard/crop-recommendation")
    }
  }

  const reset = () => {
    setSelectedImage(null)
    setSelectedFile(null)
    setResult(null)
    setErrorMsg(null)
    setShowManualForm(false)
    setManualN("")
    setManualP("")
    setManualK("")
    setManualPh("")
    setManualOc("")
    setManualEc("")
    setManualS("")
    setManualZn("")
    setManualFe("")
    setManualB("")
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="outline" className="text-primary border-primary">
                {t("soil.smartReaderBadge")}
              </Badge>
              <Badge variant="secondary">{t("soil.schemeBadge")}</Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("soil.title")}</h1>
            <p className="text-muted-foreground text-sm mt-1 leading-relaxed">{t("soil.subtitle")}</p>
          </div>
          <Select value={selectedDistrict} onValueChange={setSelectedDistrict}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(districts.length > 0 ? districts : [{ key: "nashik", name: "Nashik", mr: "नाशिक", hi: "नासिक", en: "Nashik" }]).map((d: any) => (
                <SelectItem key={d.key} value={d.name}>
                  {language === "mr" ? d.mr : language === "hi" ? d.hi : d.en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm">
            {errorMsg}
          </div>
        )}

        {result?.status === "unreadable" && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <span>{t("soil.unreadableTitle")}</span>
            </div>
            <p className="text-xs leading-relaxed">{result.message || t("soil.unreadableDesc")}</p>
            <Button size="sm" variant="default" onClick={() => setShowManualForm(true)}>
              <Edit3 className="w-3.5 h-3.5 mr-1" />
              {t("soil.btnEnterManual")}
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left: Upload + Manual Entry */}
          <div className="space-y-6">
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-lg">{t("soil.uploadTitle")}</CardTitle>
                <CardDescription>{t("soil.uploadDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  className="hidden"
                />
                {!selectedImage ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-border hover:border-primary/50 rounded-2xl p-8 text-center cursor-pointer transition-colors"
                  >
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <FileSpreadsheet className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">{t("soil.uploadPrompt")}</h3>
                    <p className="text-xs text-muted-foreground mb-4">JPEG, PNG, WEBP</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          cameraInputRef.current?.click()
                        }}
                      >
                        <Camera className="w-4 h-4 mr-1.5" />
                        {t("soil.cameraCapture")}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          fileInputRef.current?.click()
                        }}
                      >
                        <Upload className="w-4 h-4 mr-1.5" />
                        {t("soil.selectFile")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/5 border border-border">
                      <img src={selectedImage} alt={t("soil.uploadTitle")} className="w-full h-full object-contain" />
                      <Button variant="destructive" size="icon" className="absolute top-2 right-2 rounded-full w-8 h-8" onClick={reset}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="flex gap-2">
                      <Button className="flex-1" onClick={handleParse} disabled={isParsing}>
                        {isParsing ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            {t("soil.readingOcr")}
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            {t("soil.extractAdvise")}
                          </>
                        )}
                      </Button>
                      <Button variant="outline" onClick={reset} disabled={isParsing}>
                        {t("common.cancel")}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {(showManualForm || !selectedImage) && (
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-primary" />
                    {t("soil.manualTitle")}
                  </CardTitle>
                  <CardDescription>{t("soil.manualSubtitle")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputN")} *</Label>
                      <Input value={manualN} onChange={(e) => setManualN(e.target.value)} placeholder="210" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputP")} *</Label>
                      <Input value={manualP} onChange={(e) => setManualP(e.target.value)} placeholder="16.5" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputK")} *</Label>
                      <Input value={manualK} onChange={(e) => setManualK(e.target.value)} placeholder="295" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputPh")} *</Label>
                      <Input value={manualPh} onChange={(e) => setManualPh(e.target.value)} placeholder="7.2" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputOc")}</Label>
                      <Input value={manualOc} onChange={(e) => setManualOc(e.target.value)} placeholder="0.48" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">EC (dS/m)</Label>
                      <Input value={manualEc} onChange={(e) => setManualEc(e.target.value)} placeholder="0.45" className="h-8 text-xs" />
                    </div>
                  </div>

                  {/* Micronutrients */}
                  <div>
                    <p className="text-[11px] font-semibold text-muted-foreground mb-2">
                      {language === "mr" ? "सूक्ष्म अन्नद्रव्ये (ऐच्छिक - ppm)" : language === "hi" ? "सूक्ष्म पोषक तत्व (वैकल्पिक - ppm)" : "Micronutrients (Optional - ppm)"}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <Input value={manualS} onChange={(e) => setManualS(e.target.value)} placeholder={t("soil.placeholderS")} className="h-8 text-xs" />
                      <Input value={manualZn} onChange={(e) => setManualZn(e.target.value)} placeholder={t("soil.placeholderZn")} className="h-8 text-xs" />
                      <Input value={manualFe} onChange={(e) => setManualFe(e.target.value)} placeholder={t("soil.placeholderFe")} className="h-8 text-xs" />
                      <Input value={manualB} onChange={(e) => setManualB(e.target.value)} placeholder={t("soil.placeholderB")} className="h-8 text-xs" />
                    </div>
                  </div>

                  <Button className="w-full text-xs" onClick={handleManualCalculate} disabled={isCalculating}>
                    {isCalculating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                    {t("soil.btnCalculate")}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: Analysis Results */}
          <div>
            {result && result.status === "success" && result.extracted_values ? (
              <Card className="border-primary/50 shadow-sm space-y-5 p-5">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-border">
                  <div>
                    <span className="text-xs text-muted-foreground">{result.ocr_engine || t("soil.cardRecordType")}</span>
                    <h3 className="font-bold text-foreground text-base">{result.card_number}</h3>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs rounded-full gap-1"
                      onClick={toggleSpeakSoil}
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-destructive" />
                          {t("soil.stopAudio")}
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-primary" />
                          {t("soil.listenAudio")}
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => {
                        populateFormFromValues(result.extracted_values)
                        setShowManualForm(true)
                      }}
                    >
                      <Edit3 className="w-3 h-3 mr-1" />
                      {language === "mr" ? "तपासा / बदला" : language === "hi" ? "सत्यापित / संपादित करें" : "Verify / Edit"}
                    </Button>
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                      {result.health_grade || t("soil.badgeVerified")}
                    </Badge>
                  </div>
                </div>

                {/* Soil Health Score 0-100 + Breakdown */}
                {result.soil_health_score !== null && result.soil_health_score !== undefined && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-emerald-500/5 border border-primary/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-primary" />
                        {language === "mr" ? "मृदा आरोग्य निर्देशांक" : language === "hi" ? "मृदा स्वास्थ्य स्कोर" : "Soil Health Score"}
                      </span>
                      <span className="text-2xl font-black text-primary">{result.soil_health_score} / 100</span>
                    </div>
                    <Progress value={result.soil_health_score} className="h-2.5" />
                    {Array.isArray(result.score_breakdown) && result.score_breakdown.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                        {result.score_breakdown.map((item: any, idx: number) => {
                          const rawParam = String(item.parameter || "")
                          const shortParam = rawParam.toLowerCase().includes("electrical conductivity")
                            ? "EC (Salinity)"
                            : rawParam
                          return (
                          <div key={idx} className="flex items-center justify-between px-2 py-1 rounded bg-background/70 text-[11px] border border-border/50 gap-1">
                            <span className="truncate font-medium text-foreground">{shortParam}</span>
                            <span
                              className={
                                item.status === "optimal"
                                  ? "font-bold text-emerald-600 flex-shrink-0"
                                  : item.status === "moderate"
                                  ? "font-bold text-amber-600 flex-shrink-0"
                                  : "font-bold text-red-600 flex-shrink-0"
                              }
                            >
                              {item.earned}/{item.possible}
                            </span>
                          </div>
                        )})}
                      </div>
                    )}
                  </div>
                )}

                {/* Macronutrients Grid */}
                <div>
                  <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                    {t("soil.testedNutrients")}
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.nitrogen")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.nitrogen_kg_ha != null ? `${result.extracted_values.nitrogen_kg_ha} kg/ha` : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("n", result.extracted_values.nitrogen_kg_ha)}`}>
                        {result.soil_rating?.nitrogen}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.phosphorus")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.phosphorus_kg_ha != null ? `${result.extracted_values.phosphorus_kg_ha} kg/ha` : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("p", result.extracted_values.phosphorus_kg_ha)}`}>
                        {result.soil_rating?.phosphorus}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.potassium")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.potassium_kg_ha != null ? `${result.extracted_values.potassium_kg_ha} kg/ha` : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("k", result.extracted_values.potassium_kg_ha)}`}>
                        {result.soil_rating?.potassium}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.ph")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.ph != null ? result.extracted_values.ph : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("ph", result.extracted_values.ph)}`}>
                        {result.soil_rating?.ph}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.oc")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.organic_carbon_percent != null ? `${result.extracted_values.organic_carbon_percent}%` : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("oc", result.extracted_values.organic_carbon_percent)}`}>
                        {result.soil_rating?.organic_carbon}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.ec")}</span>
                      <p className="font-bold text-sm text-foreground">
                        {result.extracted_values.ec != null ? `${result.extracted_values.ec} dS/m` : "—"}
                      </p>
                      <span className={`text-[10px] font-semibold ${getNutrientToneClass("ec", result.extracted_values.ec)}`}>
                        {result.soil_rating?.ec}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Micronutrient Status */}
                {result.micronutrient_status && Object.keys(result.micronutrient_status).length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      {language === "mr" ? "सूक्ष्म अन्नद्रव्ये" : language === "hi" ? "सूक्ष्म पोषक तत्व" : "Micronutrients"}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(result.micronutrient_status).map(([k, v]: any) => (
                        <Badge key={k} variant="secondary" className="text-xs">
                          {k}: {v}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Amendments */}
                {result.recommended_amendments?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      {t("soil.amendmentsTitle")}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                      {result.recommended_amendments.map((a: string, i: number) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                    {farmProfile && (Number(farmProfile.land_area_acres) > 0 || farmProfile.soil_type) && (
                      <p className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {language === "mr"
                          ? `तुमचे शेत (${farmProfile.farm_name || "प्रोफाइल"}): ${Number(farmProfile.land_area_acres) > 0 ? `${farmProfile.land_area_acres} एकर` : ""}${Number(farmProfile.land_area_acres) > 0 && farmProfile.soil_type ? " · " : ""}${farmProfile.soil_type || ""}`
                          : language === "hi"
                          ? `आपका खेत (${farmProfile.farm_name || "प्रोफ़ाइल"}): ${Number(farmProfile.land_area_acres) > 0 ? `${farmProfile.land_area_acres} एकड़` : ""}${Number(farmProfile.land_area_acres) > 0 && farmProfile.soil_type ? " · " : ""}${farmProfile.soil_type || ""}`
                          : `Saved Farm Profile (${farmProfile.farm_name || "Profile"}): ${Number(farmProfile.land_area_acres) > 0 ? `${farmProfile.land_area_acres} acres` : ""}${Number(farmProfile.land_area_acres) > 0 && farmProfile.soil_type ? " · " : ""}${farmProfile.soil_type || ""}`}
                      </p>
                    )}
                  </div>
                )}

                {/* Dynamic Suitable Crops + Sync Button */}
                {result.suggested_crops?.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {t("soil.suitableCropsTitle")}
                      </h4>
                      {(result.agro_zone || result.dominant_soil) && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          {result.agro_zone}
                          {result.agro_zone && result.dominant_soil ? " · " : ""}
                          {result.dominant_soil}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.suggested_crops.map((c: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs font-normal">
                          <Sprout className="w-3 h-3 mr-1 text-primary" />
                          {c}
                        </Badge>
                      ))}
                    </div>
                    {result.crop_reco_prefill && (
                      <Button className="w-full" onClick={syncToCropRecommendation}>
                        <Sprout className="w-4 h-4 mr-2" />
                        {language === "mr"
                          ? "या मातीनुसार अचूक पीक व खत योजना पहा"
                          : language === "hi"
                          ? "इस मिट्टी के अनुसार फसल और उर्वरक योजना देखें"
                          : "Find Best Crops & Fertilizer Plan for This Soil"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            ) : (
              <Card className="border-border border-dashed min-h-[300px] flex items-center justify-center p-6 sm:p-8">
                <div className="space-y-4 max-w-sm w-full">
                  <div className="text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                      <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <h3 className="font-semibold text-foreground text-sm">{t("soil.emptyTitle")}</h3>
                  </div>
                  <div className="space-y-2.5 text-left text-xs text-muted-foreground">
                    {[t("soil.howStep1"), t("soil.howStep2"), t("soil.howStep3")].map((stepText, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-muted/40 border border-border/50">
                        <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{stepText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>

        {recentSoilQueries.length > 0 && (
          <Card className="border-border">
            <CardHeader className="py-3.5 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <History className="w-4 h-4 text-primary" />
                {t("soil.recentTitle")}
              </CardTitle>
              <Link
                href="/dashboard/queries?type=soil"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                {t("dashboard.viewAllQueries")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="pt-0 pb-4 grid sm:grid-cols-2 gap-2.5">
              {recentSoilQueries.map((item: any, idx: number) => (
                <Link
                  key={item.id || idx}
                  href={`/dashboard/queries?id=${encodeURIComponent(item.id)}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 hover:border-primary/40 transition-colors text-xs group"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{item.subtitle}</p>
                  </div>
                  <Badge
                    variant={item.status === "healthy" ? "success" : "warning"}
                    className="flex-shrink-0 text-[10px]"
                  >
                    {item.status_label || t("statuses.resolved")}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
