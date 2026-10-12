"use client"

import { useState, useRef } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  FileSpreadsheet, 
  Upload, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle, 
  Sprout, 
  ShieldCheck,
  Edit3,
  Sparkles,
  X
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

export default function SoilHealthPage() {
  const { t, language } = useLanguage()
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Manual entry states
  const [showManualForm, setShowManualForm] = useState(false)
  const [manualN, setManualN] = useState("")
  const [manualP, setManualP] = useState("")
  const [manualK, setManualK] = useState("")
  const [manualPh, setManualPh] = useState("")
  const [manualOc, setManualOc] = useState("")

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

  const handleParse = async () => {
    if (!selectedFile) return
    setIsParsing(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.parseSoilCard(selectedFile)
      setResult(data)
      if (data.status === "unreadable") {
        setShowManualForm(true)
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

    const oc = manualOc.trim() ? parseFloat(manualOc) : undefined

    setIsCalculating(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.calculateSoilCard({
        nitrogen_kg_ha: n,
        phosphorus_kg_ha: p,
        potassium_kg_ha: k,
        ph: ph,
        organic_carbon_percent: oc
      })
      setResult(data)
    } catch (e: any) {
      setErrorMsg(e.message || t("common.error"))
    } finally {
      setIsCalculating(false)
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
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge variant="outline" className="text-primary border-primary">
              {t("soil.badge")}
            </Badge>
            <Badge variant="secondary">
              {t("soil.schemeBadge")}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {t("soil.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
            {t("soil.subtitle")}
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm">
            {errorMsg}
          </div>
        )}

        {/* UNREADABLE CARD SAFETY WARNING BANNER */}
        {result?.status === "unreadable" && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <span>{t("soil.unreadableTitle")}</span>
            </div>
            <p className="text-xs leading-relaxed">
              {t("soil.unreadableDesc")}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" variant="default" onClick={() => setShowManualForm(true)}>
                <Edit3 className="w-3.5 h-3.5 mr-1" />
                {t("soil.btnEnterManual")}
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload Card */}
          <div className="space-y-6">
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-lg">{t("soil.uploadTitle")}</CardTitle>
                <CardDescription>
                  {t("soil.uploadDesc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!selectedImage ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-border hover:border-primary/50 rounded-2xl p-8 text-center cursor-pointer transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                      className="hidden"
                    />
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <FileSpreadsheet className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">
                      {t("soil.uploadPrompt")}
                    </h3>
                    <p className="text-xs text-muted-foreground mb-4">
                      JPEG, PNG
                    </p>
                    <Button variant="outline" size="sm" type="button">
                      <Upload className="w-4 h-4 mr-2" />
                      {t("soil.selectFile")}
                    </Button>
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

            {/* Manual Entry Form */}
            {(showManualForm || !selectedImage) && (
              <Card className="border-border">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-primary" />
                      {t("soil.manualTitle")}
                    </CardTitle>
                  </div>
                  <CardDescription>
                    {t("soil.manualSubtitle")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputN")}</Label>
                      <Input value={manualN} onChange={(e) => setManualN(e.target.value)} placeholder="210.0" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputP")}</Label>
                      <Input value={manualP} onChange={(e) => setManualP(e.target.value)} placeholder="16.5" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputK")}</Label>
                      <Input value={manualK} onChange={(e) => setManualK(e.target.value)} placeholder="295.0" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputPh")}</Label>
                      <Input value={manualPh} onChange={(e) => setManualPh(e.target.value)} placeholder="7.6" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">{t("soil.inputOc")}</Label>
                      <Input value={manualOc} onChange={(e) => setManualOc(e.target.value)} placeholder="0.48" className="h-8 text-xs" />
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

          {/* Analysis Results */}
          <div>
            {result && result.status === "success" && result.extracted_values ? (
              <Card className="border-primary/50 shadow-sm space-y-4 p-5">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div>
                    <span className="text-xs text-muted-foreground">{t("soil.cardRecordType")}</span>
                    <h3 className="font-bold text-foreground text-base">{result.card_number}</h3>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={
                      String(result.card_number).toLowerCase().includes("manual")
                        ? "bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-700"
                        : "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700"
                    }
                  >
                    <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                    {String(result.card_number).toLowerCase().includes("manual")
                      ? t("soil.badgeManual")
                      : t("soil.badgeVerified")}
                  </Badge>
                </div>

                {/* Nutrients Grid */}
                <div>
                  <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                    {t("soil.testedNutrients")}
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.nitrogen")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.nitrogen_kg_ha} kg/ha</p>
                      <span className="text-[10px] text-amber-600 font-semibold">{result.soil_rating?.nitrogen}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.phosphorus")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.phosphorus_kg_ha} kg/ha</p>
                      <span className="text-[10px] text-amber-600 font-semibold">{result.soil_rating?.phosphorus}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.potassium")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.potassium_kg_ha} kg/ha</p>
                      <span className="text-[10px] text-green-600 font-semibold">{result.soil_rating?.potassium}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.ph")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.ph}</p>
                      <span className="text-[10px] text-foreground font-semibold">{result.soil_rating?.ph}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.oc")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.organic_carbon_percent}%</p>
                      <span className="text-[10px] text-amber-600 font-semibold">{result.soil_rating?.organic_carbon}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      <span className="text-[11px] text-muted-foreground">{t("soil.ec")}</span>
                      <p className="font-bold text-sm text-foreground">{result.extracted_values.ec || 0.45} dS/m</p>
                      <span className="text-[10px] text-green-600 font-semibold">{t("soil.normal")}</span>
                    </div>
                  </div>
                </div>

                {/* Amendments */}
                {result.recommended_amendments && result.recommended_amendments.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      {t("soil.amendmentsTitle")}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                      {result.recommended_amendments.map((a: string, i: number) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Suggested Crops */}
                {result.suggested_crops && result.suggested_crops.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      {t("soil.suitableCropsTitle")}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {result.suggested_crops.map((c: string, i: number) => {
                        const cleanCrop = c.split(" - ")[0].split(" ")[0].trim()
                        return (
                          <Badge key={i} variant="outline" className="text-xs font-normal">
                            <Sprout className="w-3 h-3 mr-1 text-primary" />
                            {c}
                          </Badge>
                        )
                      })}
                    </div>
                  </div>
                )}
              </Card>
            ) : (
              <Card className="border-border border-dashed h-full min-h-[300px] flex items-center justify-center text-center p-8">
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <h3 className="font-semibold text-foreground text-sm">{t("soil.emptyTitle")}</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">
                    {t("soil.emptyDesc")}
                  </p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
