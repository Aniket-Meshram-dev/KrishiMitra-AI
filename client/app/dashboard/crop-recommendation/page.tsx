"use client"

import { useState } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { 
  Sprout, 
  Sparkles, 
  Droplets, 
  Thermometer, 
  Wind, 
  Leaf, 
  Loader2, 
  Sliders,
  MapPin
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

const PRESETS = [
  {
    id: "presetGrape",
    values: { nitrogen: 30, phosphorus: 130, potassium: 200, temperature: 28, humidity: 82, ph: 6.2, rainfall: 70 }
  },
  {
    id: "presetMaize",
    values: { nitrogen: 85, phosphorus: 50, potassium: 25, temperature: 26, humidity: 65, ph: 7.2, rainfall: 95 }
  },
  {
    id: "presetCotton",
    values: { nitrogen: 110, phosphorus: 45, potassium: 20, temperature: 25, humidity: 78, ph: 7.5, rainfall: 80 }
  },
  {
    id: "presetCoastal",
    values: { nitrogen: 95, phosphorus: 75, potassium: 50, temperature: 27, humidity: 80, ph: 5.8, rainfall: 110 }
  }
]

export default function CropRecommendationPage() {
  const { lang, t } = useLanguage()
  const [n, setN] = useState<number>(90)
  const [p, setP] = useState<number>(45)
  const [k, setK] = useState<number>(40)
  const [temp, setTemp] = useState<number>(27.5)
  const [humidity, setHumidity] = useState<number>(68)
  const [ph, setPh] = useState<number>(6.8)
  const [rainfall, setRainfall] = useState<number>(180)

  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const applyPreset = (presetVals: any) => {
    setN(presetVals.nitrogen)
    setP(presetVals.phosphorus)
    setK(presetVals.potassium)
    setTemp(presetVals.temperature)
    setHumidity(presetVals.humidity)
    setPh(presetVals.ph)
    setRainfall(presetVals.rainfall)
    setResult(null)
  }

  const handleRecommend = async () => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiClient.getCropRecommendation({
        nitrogen: Number(n),
        phosphorus: Number(p),
        potassium: Number(k),
        temperature: Number(temp),
        humidity: Number(humidity),
        ph: Number(ph),
        rainfall: Number(rainfall)
      })
      setResult(res)
    } catch (e: any) {
      setErrorMsg(e.message || t("common.error"))
    } finally {
      setIsLoading(false)
    }
  }

  const getLocalizedCropName = (cropName: string) => {
    // Strip historical parentheses if present
    const cleanCrop = cropName.replace(/\s*\([^)]*\)/g, "").trim()
    return t(`crops.${cleanCrop}`) || cleanCrop
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="text-primary border-primary">
              {t("cropReco.badge")}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {t("cropReco.title")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("cropReco.subtitle")}
          </p>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">{t("cropReco.presetsTitle")}</span>
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              variant="outline"
              size="sm"
              onClick={() => applyPreset(preset.values)}
              className="text-xs h-8"
            >
              <MapPin className="w-3 h-3 mr-1 text-primary" />
              {t(`cropReco.${preset.id}`)}
            </Button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input Form */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sliders className="w-5 h-5 text-primary" />
                {t("cropReco.title")}
              </CardTitle>
              <CardDescription>
                {t("cropReco.subtitle")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputN")}</label>
                  <Input type="number" value={n} onChange={(e) => setN(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputP")}</label>
                  <Input type="number" value={p} onChange={(e) => setP(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">{t("cropReco.inputK")}</label>
                  <Input type="number" value={k} onChange={(e) => setK(Number(e.target.value))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                    {t("cropReco.inputTemp")}
                  </label>
                  <Input type="number" value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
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
                      <Badge variant="secondary" className="mb-1 text-xs">
                        #1
                      </Badge>
                      <CardTitle className="text-2xl text-primary flex items-center gap-2">
                        <Sprout className="w-6 h-6" />
                        {getLocalizedCropName(result.display_name || result.top_crop)}
                      </CardTitle>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-muted-foreground">{t("cropReco.confidence")}</span>
                      <p className="text-2xl font-black text-foreground">
                        {(result.confidence * 100).toFixed(1)}%
                      </p>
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
                      {result.rankings?.map((r: any, idx: number) => (
                        <div key={idx} className="p-2.5 rounded-lg border border-border bg-card flex items-center justify-between text-xs">
                          <span className="font-semibold text-foreground">
                            #{idx + 1} {getLocalizedCropName(r.displayName || r.crop)}
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-primary">{(r.probability * 100).toFixed(1)}%</span>
                            <div className="w-20 bg-muted rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-primary h-full rounded-full"
                                style={{ width: `${r.probability * 100}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border border-dashed h-full min-h-[300px] flex items-center justify-center text-center p-8">
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                    <Sprout className="w-6 h-6" />
                  </div>
                  <h3 className="font-semibold text-foreground text-sm">{t("cropReco.resultTitle")}</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">
                    {t("cropReco.subtitle")}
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
