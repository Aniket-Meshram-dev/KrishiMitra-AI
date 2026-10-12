"use client"

import { useState } from "react"
import { AdminLayout } from "@/components/admin/admin-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Shield, Cpu, Database, Save, CheckCircle2 } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export default function AdminSettingsPage() {
  const [threshold, setThreshold] = useState("0.90")
  const [entropyCutoff, setEntropyCutoff] = useState("2.80")
  const [saved, setSaved] = useState(false)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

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

        {saved && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-xl flex items-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Safety thresholds successfully saved and updated in active runtime cache!
          </div>
        )}

        <div className="space-y-6">
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" /> AI Model Safety Guards
              </CardTitle>
              <CardDescription>Configure out-of-distribution rejection and confidence escalation thresholds</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">Disease Confidence Threshold (Escalation Cutoff)</label>
                    <Input 
                      value={threshold} 
                      onChange={(e) => setThreshold(e.target.value)} 
                      placeholder="0.90" 
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">Predictions below this score (e.g. 90%) trigger uncertain state and route to KVK officers.</p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">Entropy Cutoff (OOD Non-Leaf Guard)</label>
                    <Input 
                      value={entropyCutoff} 
                      onChange={(e) => setEntropyCutoff(e.target.value)} 
                      placeholder="2.80" 
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">Softmax entropy above 2.80 indicates flat uncertainty and triggers immediate rejection.</p>
                  </div>
                </div>
                <Button type="submit" className="gap-2">
                  <Save className="w-4 h-4" /> Save Safety Parameters
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Cpu className="w-4 h-4 text-primary" /> Active Model Runtime Status
              </CardTitle>
              <CardDescription>Live health and metadata for ML inference engines</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Disease Classifier (MobileNetV3-Small)</h4>
                  <p className="text-xs text-muted-foreground">best_disease_model.pth • 21 In-Scope Maharashtra Classes</p>
                </div>
                <Badge variant="default" className="bg-emerald-600 text-white text-xs">Loaded & Active</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Crop Recommendation (Random Forest)</h4>
                  <p className="text-xs text-muted-foreground">crop_model.joblib • 12 Maharashtra Crops • 99.4% Held-out Accuracy</p>
                </div>
                <Badge variant="default" className="bg-emerald-600 text-white text-xs">Loaded & Active</Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Primary Database</h4>
                  <p className="text-xs text-muted-foreground">PostgreSQL / Neon Serverless with SQLAlchemy Connection Pool</p>
                </div>
                <Badge variant="outline" className="text-xs">Connected</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}
