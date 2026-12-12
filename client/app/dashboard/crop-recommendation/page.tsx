"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sprout,
  Sparkles,
  Droplets,
  Thermometer,
  Wind,
  Leaf,
  Loader2,
  Sliders,
  MapPin,
  CloudSun,
  FlaskConical,
  CheckCircle2,
  History,
  ArrowRight,
  FileSpreadsheet,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

const PRESETS = [
  { id: "presetGrape", values: { nitrogen: 30, phosphorus: 130, potassium: 200, temperature: 28, humidity: 82, ph: 6.2, rainfall: 70 } },
  { id: "presetMaize", values: { nitrogen: 85, phosphorus: 50, potassium: 25, temperature: 26, humidity: 65, ph: 7.2, rainfall: 95 } },
  { id: "presetCotton", values: { nitrogen: 110, phosphorus: 45, potassium: 20, temperature: 25, humidity: 78, ph: 7.5, rainfall: 80 } },
  { id: "presetCoastal", values: { nitrogen: 95, phosphorus: 75, potassium: 50, temperature: 27, humidity: 80, ph: 5.8, rainfall: 110 } },
]

export default function CropRecommendationPage() {
  const { lang, t } = useLanguage()
  const [districts, setDistricts] = useState<any[]>([])
  const [selectedDistrict, setSelectedDistrict] = useState("Nashik")
  const [n, setN] = useState<number>(90)
  const [p, setP] = useState<number>(45)
  const [k, setK] = useState<number>(40)
  const [temp, setTemp] = useState<number>(27.5)
  const [humidity, setHumidity] = useState<number>(68)
  const [ph, setPh] = useState<number>(6.8)
  const [rainfall, setRainfall] = useState<number>(120)

  const [isWeatherFilling, setIsWeatherFilling] = useState(false)
  const [soilSyncBanner, setSoilSyncBanner] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Dynamic Season, Irrigation, Soil Card kg/ha accuracy & Fertilizer Plan state
  const [season, setSeason] = useState("all")
  const [irrigation, setIrrigation] = useState("all")
  const [rawShcNpk, setRawShcNpk] = useState<{ n: number; p: number; k: number } | null>(null)
  const [selectedFertCrop, setSelectedFertCrop] = useState<{ crop: string; displayName: string } | null>(null)
  const [fertStage, setFertStage] = useState("basal")
  const [soilType, setSoilType] = useState("Black Soil")
  const [fertLoading, setFertLoading] = useState(false)
  const [fertPlan, setFertPlan] = useState<any>(null)
  const [farmAcres, setFarmAcres] = useState<number | null>(null)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const [recentQueries, setRecentQueries] = useState<any[]>([])
  const prevLangRef = useRef(lang)

  useEffect(() => {
    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang
      if (result && !isLoading) {
        handleRecommend()
      }
    }
  }, [lang])

  useEffect(() => {
    apiClient.getDistricts().then((res) => {
      if (res?.districts?.length) {
        setDistricts(res.districts)
      }
    }).catch(() => {})

    // Auto-sync user profile district & farm preferences first, then Soil Health Card prefill if present
    let profileDist = "Nashik"
    let hasPrefill = false
    const applyFarmProfile = (farm: any) => {
      if (!farm) return
      if (farm.land_area_acres && Number(farm.land_area_acres) > 0) {
        setFarmAcres(Number(farm.land_area_acres))
      }
      const irr = String(farm.irrigation_source || "").toLowerCase()
      if (irr.includes("rainfed")) setIrrigation("rainfed")
      else if (irr.includes("drip") || irr.includes("sprinkler") || irr.includes("well") || irr.includes("canal")) setIrrigation("irrigated")

      const seas = String(farm.cropping_season || "").toLowerCase()
      if (seas.includes("kharif")) setSeason("kharif")
      else if (seas.includes("rabi")) setSeason("rabi")
      else if (seas.includes("summer") || seas.includes("zaid")) setSeason("summer")

      const st = String(farm.soil_type || "").toLowerCase()
      if (st.includes("black")) setSoilType("Black Soil")
      else if (st.includes("sandy") || st.includes("laterite")) setSoilType("Sandy Soil")
      else if (st.includes("loam") || st.includes("alluvial")) setSoilType("Loamy Soil")
    }

    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("krishimitra_user")
      if (storedUser) {
        try {
          const u = JSON.parse(storedUser)
          if (u?.district) {
            profileDist = u.district
            setSelectedDistrict(u.district)
          }
          if (u?.farm) applyFarmProfile(u.farm)
        } catch {}
      }
      apiClient.getFullProfile(lang).then((prof: any) => {
        if (prof?.farm) applyFarmProfile(prof.farm)
      }).catch(() => {})
      const saved = sessionStorage.getItem("krishimitra_soil_prefill")
      if (saved) {
        try {
          const parsed = JSON.parse(saved)
          hasPrefill = true
          if (parsed.nitrogen !== undefined) setN(parsed.nitrogen)
          if (parsed.phosphorus !== undefined) setP(parsed.phosphorus)
          if (parsed.potassium !== undefined) setK(parsed.potassium)
          if (parsed.ph !== undefined) setPh(parsed.ph)
          if (parsed.temperature !== undefined) setTemp(parsed.temperature)
          if (parsed.humidity !== undefined) setHumidity(parsed.humidity)
          if (parsed.rainfall !== undefined) setRainfall(parsed.rainfall)
          if (parsed.district) setSelectedDistrict(parsed.district)
          if (parsed.raw_n_kg_ha != null && parsed.raw_p_kg_ha != null && parsed.raw_k_kg_ha != null) {
            setRawShcNpk({
              n: Number(parsed.raw_n_kg_ha),
              p: Number(parsed.raw_p_kg_ha),
              k: Number(parsed.raw_k_kg_ha),
            })
          }
          setSoilSyncBanner(true)
          sessionStorage.removeItem("krishimitra_soil_prefill")
        } catch {}
      }
      if (!hasPrefill && profileDist) {
        autoFillWeather(profileDist)
      }
    }
    loadRecentCropQueries()
  }, [])

  const loadRecentCropQueries = async () => {
    try {
      const res = await apiClient.getAllQueries(lang, "crop")
      if (Array.isArray(res?.queries)) setRecentQueries(res.queries.slice(0, 4))
    } catch {}
  }

  useEffect(() => {
    loadRecentCropQueries()
  }, [lang])

  const autoFillWeather = async (dist: string) => {
    setSelectedDistrict(dist)
    setIsWeatherFilling(true)
    try {
      const w = await apiClient.getWeather(dist, undefined, undefined, lang)
      if (w?.current) {
        setTemp(Number(w.current.temp))
        setHumidity(Number(w.current.humidity))
      }
      const match = districts.find((d) => d.name === dist || d.en === dist || d.key === dist.toLowerCase())
      if (match?.rainfall_mm) {
        // Convert annual district rainfall to seasonal crop-cycle rainfall (mm)
        const seasonal = Math.round(Math.min(280, Math.max(35, match.rainfall_mm / 8)))
        setRainfall(seasonal)
      }
    } catch {
      // ignore silently
    } finally {
      setIsWeatherFilling(false)
    }
  }

  const applyPreset = (presetId: string, presetVals: any) => {
    setActivePreset(presetId)
    setRawShcNpk(null)
    setSoilSyncBanner(false)
    setN(presetVals.nitrogen)
    setP(presetVals.phosphorus)
    setK(presetVals.potassium)
    setTemp(presetVals.temperature)
    setHumidity(presetVals.humidity)
    setPh(presetVals.ph)
    setRainfall(presetVals.rainfall)
    setResult(null)
    setSelectedFertCrop(null)
    setFertPlan(null)
  }

  const handleRecommend = async () => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiClient.getCropRecommendation(
        {
          nitrogen: Number(n),
          phosphorus: Number(p),
          potassium: Number(k),
          temperature: Number(temp),
          humidity: Number(humidity),
          ph: Number(ph),
          rainfall: Number(rainfall),
          season,
          irrigation,
          district: selectedDistrict,
        },
        lang
      )
      setResult(res)
      loadRecentCropQueries()
      if (res?.top_crop) {
        setSelectedFertCrop({ crop: res.top_crop, displayName: res.display_name || res.top_crop })
        calculateFertilizerForCrop(res.top_crop, fertStage, soilType)
      }
    } catch (e: any) {
      setErrorMsg(e.message || t("common.error"))
    } finally {
      setIsLoading(false)
    }
  }

  const calculateFertilizerForCrop = async (cropName: string, stage: string, sType: string) => {
    setFertLoading(true)
    try {
      const useShc = rawShcNpk !== null
      const plan = await apiClient.getFertilizerPlan(
        {
          crop: cropName,
          growth_stage: stage,
          nitrogen: useShc ? rawShcNpk.n : Number(n),
          phosphorus: useShc ? rawShcNpk.p : Number(p),
          potassium: useShc ? rawShcNpk.k : Number(k),
          soil_type: sType,
          input_unit: useShc ? "kg_ha" : "index",
        },
        lang
      )
      setFertPlan(plan)
    } catch {
      // ignore
    } finally {
      setFertLoading(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="outline" className="text-primary border-primary">
              <span>
                {lang === "mr"
                  ? "३९ पिके व फळे · NARP कृषी विभाग + ICAR खत सल्ला"
                  : lang === "hi"
                  ? "39 फसलें व फल · NARP कृषि क्षेत्र + ICAR उर्वरक सलाह"
                  : "39 Crops & Fruits · NARP Agro-Zones + ICAR Fertilizer"}
              </span>
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("cropReco.title")}</h1>
          <p className="text-muted-foreground text-sm">{t("cropReco.subtitle")}</p>
        </div>

        {soilSyncBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>
              {lang === "mr"
                ? "मृदा आरोग्य पत्रिकेतील N, P, K आणि pH मूल्ये आपोआप भरली आहेत!"
                : lang === "hi"
                ? "मृदा स्वास्थ्य कार्ड के N, P, K और pH मान अपने आप भर दिए गए हैं!"
                : "Pre-filled N, P, K, and pH directly from your Soil Health Card analysis!"}
            </span>
          </div>
        )}

        {/* District Live Weather Auto-Fill + Quick Presets */}
        <div className="space-y-3 p-4 rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <CloudSun className="w-4 h-4 text-primary" />
                {lang === "mr" ? "जिल्ह्याचे थेट हवामान भरा:" : lang === "hi" ? "जिले का लाइव मौसम भरें:" : "Auto-fill District Weather:"}
              </span>
              <Select value={selectedDistrict} onValueChange={autoFillWeather}>
                <SelectTrigger className="w-48 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(districts.length > 0
                    ? districts
                    : [{ key: "nashik", name: "Nashik", mr: "नाशिक", hi: "नासिक", en: "Nashik" }]
                  ).map((d: any) => (
                    <SelectItem key={d.key} value={d.name}>
                      {lang === "mr" ? d.mr : lang === "hi" ? d.hi : d.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="secondary" size="sm" className="h-8 text-xs gap-1" onClick={() => autoFillWeather(selectedDistrict)} disabled={isWeatherFilling}>
                {isWeatherFilling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
                {lang === "mr" ? "हवामान आणा" : lang === "hi" ? "मौसम भरें" : "Sync Weather"}
              </Button>
            </div>
            <Link href="/dashboard/soil-health">
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 rounded-xl">
                <FileSpreadsheet className="w-3.5 h-3.5 text-primary" />
                {t("cropReco.useSoilCardBtn")}
              </Button>
            </Link>
          </div>

          <div className="pt-2.5 border-t border-border/50 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground mr-1">
              {t("cropReco.presetsTitle")}
            </span>
            {PRESETS.map((preset) => (
              <Button
                key={preset.id}
                variant={activePreset === preset.id ? "default" : "outline"}
                size="sm"
                onClick={() => applyPreset(preset.id, preset.values)}
                className="text-xs h-7 rounded-full"
              >
                {t(`cropReco.${preset.id}`)}
              </Button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Input Form */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sliders className="w-5 h-5 text-primary" />
                {t("cropReco.formTitle")}
              </CardTitle>
              <CardDescription>{t("cropReco.formDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputN")}</label>
                  <Input
                    type="number"
                    value={n}
                    onChange={(e) => {
                      setRawShcNpk(null)
                      setN(Number(e.target.value))
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputP")}</label>
                  <Input
                    type="number"
                    value={p}
                    onChange={(e) => {
                      setRawShcNpk(null)
                      setP(Number(e.target.value))
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputK")}</label>
                  <Input
                    type="number"
                    value={k}
                    onChange={(e) => {
                      setRawShcNpk(null)
                      setK(Number(e.target.value))
                    }}
                  />
                </div>
              </div>

              {/* Season & Irrigation Constraints */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    {lang === "mr" ? "हंगाम (Season)" : lang === "hi" ? "मौसम / सीजन" : "Cropping Season"}
                  </label>
                  <Select value={season} onValueChange={setSeason}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{lang === "mr" ? "सर्व हंगाम" : lang === "hi" ? "सभी सीजन" : "All Seasons"}</SelectItem>
                      <SelectItem value="kharif">{lang === "mr" ? "खरीप (Kharif)" : lang === "hi" ? "खरीफ (Kharif)" : "Kharif (Monsoon)"}</SelectItem>
                      <SelectItem value="rabi">{lang === "mr" ? "रब्बी (Rabi)" : lang === "hi" ? "रबी (Rabi)" : "Rabi (Winter)"}</SelectItem>
                      <SelectItem value="summer">{lang === "mr" ? "उन्हाळी (Summer)" : lang === "hi" ? "जायद / गर्मी (Summer)" : "Summer / Zaid"}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    {lang === "mr" ? "पाण्याची उपलब्धता" : lang === "hi" ? "सिंचाई की सुविधा" : "Irrigation Type"}
                  </label>
                  <Select value={irrigation} onValueChange={setIrrigation}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{lang === "mr" ? "कोणतेही" : lang === "hi" ? "कोई भी" : "Any"}</SelectItem>
                      <SelectItem value="irrigated">{lang === "mr" ? "बागायती (Irrigated)" : lang === "hi" ? "सिंचित (Irrigated)" : "Irrigated (Canal / Borewell)"}</SelectItem>
                      <SelectItem value="rainfed">{lang === "mr" ? "जिरायत (फक्त पाऊस)" : lang === "hi" ? "वर्षा आधारित (Rainfed)" : "Rainfed (Dryland)"}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                    {t("cropReco.inputTemp")}
                  </label>
                  <Input type="number" step="0.5" value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-blue-500" />
                    {t("cropReco.inputHumidity")}
                  </label>
                  <Input type="number" value={humidity} onChange={(e) => setHumidity(Number(e.target.value))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputPh")}</label>
                  <Input type="number" step="0.1" value={ph} onChange={(e) => setPh(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-cyan-500" />
                    {t("cropReco.inputRainfall")}
                  </label>
                  <Input type="number" value={rainfall} onChange={(e) => setRainfall(Number(e.target.value))} />
                </div>
              </div>

              <Button className="w-full mt-2" onClick={handleRecommend} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t("cropReco.calculating")}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    {t("cropReco.btnCalculate")}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Result Display */}
          <div className="space-y-4">
            {result ? (
              <Card className="border-primary/50 shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge variant="secondary" className="text-xs">{t("cropReco.bestMatch")}</Badge>
                        {result.season && <Badge variant="outline" className="text-xs">{result.season}</Badge>}
                        {result.duration && <Badge variant="outline" className="text-xs">{result.duration}</Badge>}
                        {result.agro_zone && (
                          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <MapPin className="w-3 h-3 mr-1" />
                            {result.agro_zone}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-2xl text-primary flex items-center gap-2">
                        <Sprout className="w-6 h-6" />
                        {result.display_name || result.top_crop}
                      </CardTitle>
                      {result.top_mandi_rate && (
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                          APMC {result.top_mandi_rate.market}: ₹{result.top_mandi_rate.modal_price}/q ({result.top_mandi_rate.arrival_date})
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-muted-foreground">{t("cropReco.confidence")}</span>
                      <p className="text-2xl font-black text-foreground">{(result.confidence * 100).toFixed(1)}%</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="p-3.5 rounded-xl bg-muted/50 border border-border text-sm leading-relaxed text-foreground">
                    <p className="font-semibold text-primary mb-1 text-xs flex items-center gap-1">
                      <Leaf className="w-3.5 h-3.5" /> {t("cropReco.adviceTitle")}
                    </p>
                    {result.agronomic_advice}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      {t("cropReco.rankingsTitle")}
                    </h4>
                    <div className="space-y-2">
                      {result.rankings?.map((r: any, idx: number) => {
                        const isSelected = selectedFertCrop?.crop === r.crop
                        return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => {
                            setSelectedFertCrop({ crop: r.crop, displayName: r.displayName || r.crop })
                            calculateFertilizerForCrop(r.crop, fertStage, soilType)
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between text-xs gap-2 transition-colors ${
                            isSelected ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-foreground">
                              #{idx + 1} {r.displayName || r.crop}
                            </span>
                            {r.season && <span className="text-[11px] text-muted-foreground ml-2">({r.season})</span>}
                            {r.match_reason && (
                              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 truncate mt-0.5">
                                {r.match_reason}
                              </p>
                            )}
                            {r.mandi_price && (
                              <p className="text-[10px] text-amber-700 dark:text-amber-400 font-medium truncate mt-0.5">
                                {r.mandi_price.market}: ₹{r.mandi_price.modal_price}/q ({r.mandi_price.arrival_date})
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            <span className="font-bold text-primary">{(r.probability * 100).toFixed(1)}%</span>
                            <div className="w-20 bg-muted rounded-full h-1.5 overflow-hidden">
                              <div className="bg-primary h-full rounded-full" style={{ width: `${r.probability * 100}%` }} />
                            </div>
                          </div>
                        </button>
                      )})}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border border-dashed min-h-[300px] flex items-center justify-center p-6 sm:p-8">
                <div className="space-y-4 max-w-sm w-full">
                  <div className="text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                      <Sprout className="w-6 h-6" />
                    </div>
                    <h3 className="font-semibold text-foreground text-sm">{t("cropReco.resultTitle")}</h3>
                  </div>
                  <div className="space-y-2.5 text-left text-xs text-muted-foreground">
                    {[t("cropReco.howStep1"), t("cropReco.howStep2"), t("cropReco.howStep3")].map((stepText, idx) => (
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

        {/* Dynamic ICAR Fertilizer Calculator */}
        {result?.top_crop && (
          <Card className="border-border">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FlaskConical className="w-5 h-5 text-emerald-600" />
                    {lang === "mr"
                      ? `${selectedFertCrop?.displayName || result.display_name} — अचूक खत मात्रा (ICAR STCR)`
                      : lang === "hi"
                      ? `${selectedFertCrop?.displayName || result.display_name} — सटीक उर्वरक खुराक (ICAR STCR)`
                      : `${selectedFertCrop?.displayName || result.display_name} — Dynamic Fertilizer Plan (ICAR STCR)`}
                  </CardTitle>
                  <CardDescription>{fertPlan?.notes || ""}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={fertStage}
                    onValueChange={(val) => {
                      setFertStage(val)
                      calculateFertilizerForCrop(selectedFertCrop?.crop || result.top_crop, val, soilType)
                    }}
                  >
                    <SelectTrigger className="w-36 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basal">{lang === "mr" ? "पेरणी / बेसल" : lang === "hi" ? "बुवाई / बेसल" : "Basal / Sowing"}</SelectItem>
                      <SelectItem value="vegetative">{lang === "mr" ? "वाढीची अवस्था" : lang === "hi" ? "वानस्पतिक अवस्था" : "Vegetative"}</SelectItem>
                      <SelectItem value="flowering">{lang === "mr" ? "फुलोरा" : lang === "hi" ? "फूल अवस्था" : "Flowering"}</SelectItem>
                      <SelectItem value="fruiting">{lang === "mr" ? "फळधारणा" : lang === "hi" ? "फल अवस्था" : "Fruiting"}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={soilType}
                    onValueChange={(val) => {
                      setSoilType(val)
                      calculateFertilizerForCrop(selectedFertCrop?.crop || result.top_crop, fertStage, val)
                    }}
                  >
                    <SelectTrigger className="w-36 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Black Soil">{t("cropReco.soilBlack")}</SelectItem>
                      <SelectItem value="Loamy Soil">{t("cropReco.soilLoamy")}</SelectItem>
                      <SelectItem value="Sandy Soil">{t("cropReco.soilSandy")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {fertLoading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> {t("cropReco.calculatingDose")}
                </div>
              ) : fertPlan ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(fertPlan.deficit || {}).map(([nut, status]: any) => (
                      <Badge key={nut} variant="outline" className="text-xs">
                        {nut}: <span className="font-bold ml-1">{status}</span>
                      </Badge>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {fertPlan.fertilizer_plan?.map((dose: any, idx: number) => (
                      <div key={idx} className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-foreground">{dose.fertilizer}</span>
                          <Badge className="bg-emerald-600 text-white font-mono">
                            {dose.quantity_kg_per_acre} kg/acre
                          </Badge>
                        </div>
                        {dose.bags_label && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{dose.bags_label}</p>
                        )}
                        {farmAcres && farmAcres > 0 && (
                          <p className="text-[11px] font-medium text-primary">
                            {lang === "mr"
                              ? `तुमच्या ${farmAcres} एकरसाठी एकूण: ${(dose.quantity_kg_per_acre * farmAcres).toFixed(1)} किलो`
                              : lang === "hi"
                                ? `आपकी ${farmAcres} एकड़ ज़मीन हेतु कुल: ${(dose.quantity_kg_per_acre * farmAcres).toFixed(1)} किग्रा`
                                : `Farm Total (${farmAcres} ac): ${(dose.quantity_kg_per_acre * farmAcres).toFixed(1)} kg`}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">{dose.timing}</p>
                        {dose.nutrient_supplied && (
                          <p className="text-[11px] font-mono text-primary">{dose.nutrient_supplied}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        )}

        {recentQueries.length > 0 && (
          <Card className="border-border">
            <CardHeader className="py-3.5 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <History className="w-4 h-4 text-primary" />
                {t("cropReco.recentTitle")}
              </CardTitle>
              <Link
                href="/dashboard/queries?type=crop"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                {t("dashboard.viewAllQueries")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="pt-0 pb-4 grid sm:grid-cols-2 gap-2.5">
              {recentQueries.map((item: any, idx: number) => (
                <Link
                  key={item.id || idx}
                  href={`/dashboard/queries?id=${encodeURIComponent(item.id)}`}
                  className="min-w-0 flex items-center justify-between gap-3 p-3 rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 hover:border-primary/40 transition-colors text-xs group"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{item.subtitle}</p>
                  </div>
                  <Badge variant="success" className="flex-shrink-0 text-[10px]">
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
