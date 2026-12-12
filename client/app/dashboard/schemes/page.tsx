"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  Landmark, 
  Search, 
  ExternalLink, 
  CheckCircle2, 
  Coins, 
  Building2,
  Tag
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"

export default function SchemesPage() {
  const { t, language } = useLanguage()
  const [schemes, setSchemes] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadSchemes()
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

  const filteredSchemes = schemes.filter(s => {
    const title = getSchemeTitle(s).toLowerCase()
    const nameEn = (s.name || "").toLowerCase()
    const nameMr = (s.marathi_name || "").toLowerCase()
    const benefits = (s.benefits || "").toLowerCase()
    const term = searchTerm.toLowerCase()
    return title.includes(term) || nameEn.includes(term) || nameMr.includes(term) || benefits.includes(term)
  })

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
            {filteredSchemes.map((scheme) => (
              <Card key={scheme.id} className="border-border hover:border-primary/40 transition-colors flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-foreground font-bold leading-snug">
                        {getSchemeTitle(scheme)}
                      </CardTitle>
                    </div>
                    <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20 flex-shrink-0">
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
                  </div>

                    <div className="pt-3 border-t border-border mt-auto flex flex-col sm:flex-row items-center justify-between gap-2">
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 self-start sm:self-center">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          {language === "mr" ? "सत्यापित:" : language === "hi" ? "सत्यापित:" : "Verified:"} {scheme.last_verified || "31/03/2026"}
                        </span>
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
              ))}
            </div>
        )}
      </div>
    </DashboardLayout>
  )
}
