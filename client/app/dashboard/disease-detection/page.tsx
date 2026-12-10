"use client"

import { useState, useRef, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Camera,
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Leaf,
  Droplets,
  History,
  Info,
  ImageIcon,
  ShieldAlert,
  Sprout,
  Sparkles,
  Microscope,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

interface TopPred {
  label: string
  crop: string
  disease_name: string
  confidence: number
}

interface DiseaseResult {
  status: string
  crop: string
  disease_name: string
  marathi_name?: string
  hindi_name?: string
  confidence: number
  is_uncertain: boolean
  threshold_applied: number
  severity?: string
  affected_area_pct?: number | null
  symptoms: string[]
  causes: string[]
  organic_treatment: string[]
  chemical_treatment: string[]
  prevention: string[]
  message?: string
  model_engine?: string
  second_opinion_used?: boolean
  dual_ai_verified?: boolean
  image_url?: string
  top_predictions?: TopPred[]
}

const CROP_OPTIONS = [
  { key: "Auto", mr: "स्वयंचलित ओळख", hi: "स्वतः पहचानें", en: "Auto Detect" },
  { key: "Tomato", mr: "टोमॅटो", hi: "टमाटर", en: "Tomato" },
  { key: "Potato", mr: "बटाटा", hi: "आलू", en: "Potato" },
  { key: "Grape", mr: "द्राक्ष", hi: "अंगूर", en: "Grape" },
  { key: "Corn", mr: "मका", hi: "मक्का", en: "Maize / Corn" },
  { key: "Orange", mr: "संत्रा / मोसंबी", hi: "संतरा", en: "Orange / Citrus" },
  { key: "Soybean", mr: "सोयाबीन", hi: "सोयाबीन", en: "Soybean" },
  { key: "Chilli", mr: "मिरची", hi: "मिर्च", en: "Chilli / Pepper" },
  { key: "Strawberry", mr: "स्ट्रॉबेरी", hi: "स्ट्रॉबेरी", en: "Strawberry" },
  { key: "Apple", mr: "सफरचंद", hi: "सेब", en: "Apple" },
  { key: "Squash", mr: "भोपळा", hi: "कद्दू", en: "Squash" },
  { key: "Cotton", mr: "कापूस", hi: "कपास", en: "Cotton" },
  { key: "Rice", mr: "भात", hi: "धान", en: "Rice" },
  { key: "Wheat", mr: "गहू", hi: "गेहूं", en: "Wheat" },
  { key: "Sugarcane", mr: "ऊस", hi: "गन्ना", en: "Sugarcane" },
  { key: "Onion", mr: "कांदा", hi: "प्याज", en: "Onion" },
]

export default function DiseaseDetectionPage() {
  const { lang, t } = useLanguage()
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedCrop, setSelectedCrop] = useState<string>("Auto")
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [result, setResult] = useState<DiseaseResult | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [scanHistory, setScanHistory] = useState<any[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadHistory()
  }, [])

  const loadHistory = async () => {
    try {
      const history = await apiClient.getScanHistory()
      setScanHistory(history || [])
    } catch {
      // ignore
    }
  }

  const handleImageUpload = (file: File) => {
    setSelectedFile(file)
    setErrorMsg(null)
    const reader = new FileReader()
    reader.onloadend = () => {
      setSelectedImage(reader.result as string)
      setResult(null)
    }
    reader.readAsDataURL(file)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleImageUpload(file)
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0])
    }
  }

  const analyzeImage = async () => {
    if (!selectedFile) return
    setIsAnalyzing(true)
    setErrorMsg(null)

    try {
      const response = await apiClient.detectDisease(selectedFile, selectedCrop, lang)
      setResult(response)
      loadHistory()
    } catch (err: any) {
      setErrorMsg(err.message || t("common.error"))
    } finally {
      setIsAnalyzing(false)
    }
  }

  const resetAnalysis = () => {
    setSelectedImage(null)
    setSelectedFile(null)
    setResult(null)
    setErrorMsg(null)
  }

  const getLocalizedDiseaseName = (res: DiseaseResult) => {
    if (lang === "mr" && res.marathi_name) return res.marathi_name
    if (lang === "hi" && res.hindi_name) return res.hindi_name
    return res.disease_name
  }

  const severityBadgeColor = (sev?: string) => {
    if (sev === "critical" || sev === "high") return "bg-red-500/15 text-red-600 border-red-500/30"
    if (sev === "medium") return "bg-amber-500/15 text-amber-600 border-amber-500/30"
    if (sev === "none" || sev === "low") return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
    return "bg-muted text-muted-foreground"
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="outline" className="text-primary border-primary">
              ConvNeXt-Tiny (66 Classes / 19 Crops) + Gemini Vision
            </Badge>
            <Badge variant="secondary">{t("disease.safetyBadge")}</Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("disease.title")}</h1>
          <p className="text-muted-foreground text-sm">{t("disease.subtitle")}</p>
        </div>

        {/* Crop Selector Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">{t("disease.selectCrop")}</span>
          {CROP_OPTIONS.map((c) => (
            <Button
              key={c.key}
              variant={selectedCrop === c.key ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCrop(c.key)}
              className="text-xs h-8"
            >
              <Sprout className="w-3.5 h-3.5 mr-1" />
              {lang === "mr" ? c.mr : lang === "hi" ? c.hi : c.en}
            </Button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t("common.error")}</p>
              <p className="text-xs mt-0.5 opacity-90">{errorMsg}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload Area */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-lg">{t("disease.uploadTitle")}</CardTitle>
              <CardDescription>{t("disease.uploadDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!selectedImage ? (
                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors",
                    dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/50"
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileInput}
                    className="hidden"
                  />
                  <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto mb-3 border border-primary/20 shadow-sm bg-primary/5 flex items-center justify-center p-1">
                    <img
                      src="/images/empty_leaf_healthy.webp"
                      alt="Sample leaf"
                      className="w-full h-full object-cover rounded-xl"
                    />
                  </div>
                  <h3 className="font-semibold text-foreground mb-1">{t("disease.browsePhotos")}</h3>
                  <p className="text-sm text-muted-foreground mb-4">{t("disease.maxSizeNotice")}</p>
                  <Button variant="outline" size="sm" type="button">
                    <Upload className="w-4 h-4 mr-2" />
                    {t("disease.browsePhotos")}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/5 border border-border">
                    <img src={selectedImage} alt="Crop leaf preview" className="w-full h-full object-contain" />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 rounded-full w-8 h-8"
                      onClick={resetAnalysis}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={analyzeImage} disabled={isAnalyzing}>
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {t("disease.analyzing")}
                        </>
                      ) : (
                        <>
                          <Leaf className="w-4 h-4 mr-2" />
                          {t("disease.btnAnalyze")}
                        </>
                      )}
                    </Button>
                    <Button variant="outline" onClick={resetAnalysis} disabled={isAnalyzing}>
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              )}

              {/* Instructions */}
              <div className="p-4 rounded-xl bg-muted/50 border border-border space-y-2 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-primary" />
                  {t("disease.tipsTitle")}
                </p>
                <ul className="list-disc list-inside space-y-1">
                  <li>{t("disease.tip1")}</li>
                  <li>{t("disease.tip2")}</li>
                  <li>{t("disease.tip3")}</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Diagnostic Result */}
          <div className="space-y-6">
            {result ? (
              <Card
                className={cn(
                  "border-2 transition-all",
                  result.status === "rejected"
                    ? "border-destructive bg-destructive/5"
                    : result.is_uncertain
                    ? "border-amber-500 bg-amber-50/20"
                    : "border-primary/50"
                )}
              >
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={result.is_uncertain ? "destructive" : "default"}>
                          {result.crop}
                        </Badge>
                        <Badge variant="outline" className="font-mono font-bold">
                          {(result.confidence * 100).toFixed(1)}% {t("disease.confidence")}
                        </Badge>
                        {result.severity && result.severity !== "uncertain" && (
                          <Badge variant="outline" className={cn("capitalize text-xs", severityBadgeColor(result.severity))}>
                            {result.severity}
                          </Badge>
                        )}
                        {result.second_opinion_used && (
                          <Badge className="bg-purple-600 text-white text-xs gap-1">
                            <Sparkles className="w-3 h-3" />
                            Gemini Vision
                          </Badge>
                        )}
                        {result.dual_ai_verified && (
                          <Badge className="bg-emerald-600 text-white text-xs gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Dual-AI Verified
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl text-foreground pt-1">
                        {getLocalizedDiseaseName(result)}
                      </CardTitle>
                      {result.model_engine && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Microscope className="w-3 h-3" />
                          {result.model_engine}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Confidence Bar & Affected Leaf Area */}
                  <div className="mt-3 space-y-2.5">
                    <div>
                      <div className="flex justify-between text-xs mb-1 font-medium">
                        <span>{t("disease.confidence")}</span>
                        <span className={result.is_uncertain ? "text-amber-600 font-bold" : "text-emerald-600 font-bold"}>
                          {(result.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                      <Progress value={result.confidence * 100} className="h-2.5" />
                    </div>
                    {result.affected_area_pct !== null && result.affected_area_pct !== undefined && !result.is_uncertain && (
                      <div>
                        <div className="flex justify-between text-xs mb-1 font-medium">
                          <span>
                            {lang === "mr" ? "पानावरील बाधित क्षेत्र" : lang === "hi" ? "पत्ती का प्रभावित क्षेत्र" : "Estimated Affected Leaf Area"}
                          </span>
                          <span className="font-mono font-bold text-amber-600">{result.affected_area_pct}%</span>
                        </div>
                        <Progress value={result.affected_area_pct} className="h-2" />
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  {result.status === "rejected" ? (
                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
                        <span>{t("disease.nonLeafTitle")}</span>
                      </div>
                      <p className="text-xs leading-relaxed font-semibold">{result.message}</p>
                      <p className="text-xs opacity-90">{t("disease.nonLeafDesc")}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-destructive/40 text-destructive hover:bg-destructive/10 text-xs"
                        onClick={resetAnalysis}
                      >
                        <Camera className="w-3.5 h-3.5 mr-1" />
                        {t("disease.resetBtn")}
                      </Button>
                    </div>
                  ) : result.is_uncertain ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0" />
                        <span>{t("disease.uncertainTitle")}</span>
                      </div>
                      <p className="text-xs leading-relaxed">{result.message || t("disease.uncertainDesc")}</p>
                    </div>
                  ) : null}

                  {/* Top 3 Differential Predictions */}
                  {result.top_predictions && result.top_predictions.length > 1 && (
                    <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        {lang === "mr" ? "संभाव्य वर्गीकरण (Top 3)" : lang === "hi" ? "शीर्ष 3 संभावनाएं" : "Top 3 Differential Probabilities"}
                      </p>
                      {result.top_predictions.map((tp, i) => (
                        <div key={i} className="flex items-center justify-between text-xs gap-3">
                          <span className="truncate font-medium">
                            {tp.crop} — {tp.disease_name}
                          </span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="font-mono font-semibold">{(tp.confidence * 100).toFixed(1)}%</span>
                            <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div className="h-full bg-primary" style={{ width: `${tp.confidence * 100}%` }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {result.symptoms && result.symptoms.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Leaf className="w-4 h-4 text-primary" />
                        {t("disease.symptomsTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.symptoms.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.causes && result.causes.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Info className="w-4 h-4 text-amber-500" />
                        {lang === "mr" ? "रोगाची कारणे" : lang === "hi" ? "रोग के कारण" : "Causes"}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.causes.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.organic_treatment && result.organic_treatment.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Sprout className="w-4 h-4 text-green-600" />
                        {t("disease.organicTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.organic_treatment.map((tr, idx) => (
                          <li key={idx}>{tr}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.chemical_treatment && result.chemical_treatment.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Droplets className="w-4 h-4 text-blue-600" />
                        {t("disease.chemicalTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.chemical_treatment.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.prevention && result.prevention.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {t("disease.preventionTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.prevention.map((p, idx) => (
                          <li key={idx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border border-dashed h-full min-h-[300px] flex items-center justify-center text-center p-8">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <h3 className="font-semibold text-foreground text-sm">{t("disease.resultTitle")}</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">{t("disease.uploadDesc")}</p>
                </div>
              </Card>
            )}

            {scanHistory.length > 0 && (
              <Card className="border-border">
                <CardHeader className="py-3">
                  <CardTitle className="text-sm flex items-center gap-1.5">
                    <History className="w-4 h-4 text-primary" />
                    {t("disease.historyTitle")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="py-2 space-y-2">
                  {scanHistory.slice(0, 4).map((scan: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-muted/40 text-xs">
                      <div>
                        <span className="font-medium text-foreground">
                          {scan.crop} — {scan.disease_predicted}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {scan.is_uncertain
                            ? `⚠️ ${t("disease.uncertainTitle")}`
                            : `✓ ${(scan.confidence * 100).toFixed(0)}% ${t("disease.confidence")}`}
                        </p>
                      </div>
                      <Badge variant={scan.is_uncertain ? "outline" : "secondary"}>
                        {scan.is_uncertain ? t("statuses.pending") : t("statuses.resolved")}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
