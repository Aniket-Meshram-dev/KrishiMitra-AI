"use client"

import { useState, useEffect } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Shield, Cpu, Database, RefreshCw } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"

export default function AdminSettingsPage() {
  const [runtimeStats, setRuntimeStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const loadRuntime = async () => {
    setLoading(true)
    try {
      const s = await apiClient.getPublicStats()
      setRuntimeStats(s)
    } catch {
      setRuntimeStats(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRuntime()
  }, [])

  const { language } = useLanguage()

  return (
    <AdminLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-5xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="border-primary text-primary font-medium">
              {language === "mr" ? "प्रणाली संरचना" : language === "hi" ? "प्रणाली संरचना" : "System Config"}
            </Badge>
            <Badge variant="secondary">
              {language === "mr" ? "सुरक्षा निकष" : language === "hi" ? "सुरक्षा मानदंड" : "Production Safeguards"}
            </Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
            {language === "mr" ? "प्रणाली सेटिंग्ज" : language === "hi" ? "प्लेटफॉर्म सेटिंग्स" : "Platform Settings"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {language === "mr"
              ? "AI सुरक्षा निकष, मॉडेल पॅरामीटर्स आणि डेटाबेस स्थितीचे व्यवस्थापन करा."
              : language === "hi"
              ? "AI सुरक्षा मानक, मॉडल पैरामीटर्स और डेटाबेस स्थिति का प्रबंधन करें।"
              : "Configure AI safety thresholds, model runtime parameters, and database sync."}
          </p>
        </div>

        <div className="space-y-6">
          <Card className="border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="w-4 h-4 text-primary" /> AI Model Safety Guards
                  </CardTitle>
                  <CardDescription>Live backend confidence & OOD safety parameters</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={loadRuntime} disabled={loading}>
                  <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">Disease Confidence Threshold (Escalation Cutoff)</label>
                  <Input
                    value={runtimeStats?.confidence_threshold !== undefined ? String(runtimeStats.confidence_threshold) : "—"}
                    readOnly
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">Predictions below this score trigger Gemini Vision second-opinion / officer escalation.</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">District & Agro-Zone Coverage</label>
                  <Input
                    value={`${runtimeStats?.districts_covered ?? 36} Maharashtra Districts`}
                    readOnly
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">Backed by 9 NARP Agro-Climatic Zones & Open-Meteo / Agmarknet feeds.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Cpu className="w-4 h-4 text-primary" /> Active Model Runtime Status
              </CardTitle>
              <CardDescription>Live health and metadata read directly from FastAPI runtime</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">
                    Disease Classifier ({runtimeStats?.disease_model_arch || "ConvNeXt-Tiny"})
                  </h4>
                    <p className="text-xs text-muted-foreground">
                    best_disease_model.pth + Orange Specialist • {runtimeStats?.disease_classes ?? "—"} Unique Disease Classes
                  </p>
                </div>
                <Badge
                  variant={runtimeStats?.disease_model_status?.includes("loaded") ? "default" : "secondary"}
                  className={runtimeStats?.disease_model_status?.includes("loaded") ? "bg-emerald-600 text-white text-xs" : "text-xs"}
                >
                  {runtimeStats?.disease_model_status?.includes("loaded")
                    ? "Loaded & Active"
                    : runtimeStats?.disease_model_status || (loading ? "Checking..." : "Offline")}
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Crop & Soil Advisory (Random Forest + NARP Agro-Zones)</h4>
                  <p className="text-xs text-muted-foreground">
                    crop_model.joblib • {runtimeStats?.supported_crops ?? 39} Maharashtra Crops & Fruits
                  </p>
                </div>
                <Badge variant="default" className="bg-emerald-600 text-white text-xs">
                  {runtimeStats ? "Loaded & Active" : (loading ? "Checking..." : "Offline")}
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-primary" /> Primary Database
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    PostgreSQL / Neon Serverless • {runtimeStats?.farmers_count ?? 0} Farmers, {runtimeStats?.scans_count ?? 0} Scans
                  </p>
                </div>
                <Badge variant="outline" className="text-xs">
                  {runtimeStats?.database_status || (loading ? "Checking..." : "Unreachable")}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
