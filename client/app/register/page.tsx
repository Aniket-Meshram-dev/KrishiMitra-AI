"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { 
  Leaf, 
  Lock, 
  Eye, 
  EyeOff, 
  User, 
  Phone, 
  ArrowRight, 
  Loader2, 
  AlertCircle,
  Languages
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"
import { MaharashtraLocationFields } from "@/components/location/maharashtra-location-fields"

const MAHARASHTRA_CROPS = [
  "Orange",
  "Mosambi",
  "Pomegranate",
  "Banana",
  "Mango",
  "Grape",
  "Guava",
  "Papaya",
  "Custard Apple",
  "Chikoo",
  "Watermelon",
  "Muskmelon",
  "Lemon",
  "Strawberry",
  "Coconut",
  "Cotton",
  "Soybean",
  "Onion",
  "Tomato",
  "Sugarcane",
  "Wheat",
  "Rice",
  "Jowar",
  "Bajra",
  "Chickpea",
  "Pigeonpeas",
  "Mungbean",
  "Blackgram",
  "Groundnut",
  "Maize",
  "Potato",
  "Turmeric",
  "Chilli",
  "Ginger",
]

export default function RegisterPage() {
  const router = useRouter()
  const { t, language, setLanguage } = useLanguage()
  const [showPassword, setShowPassword] = useState(false)
  const [step, setStep] = useState(1)

  // Form states (empty defaults so clear placeholders guide the farmer)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [district, setDistrict] = useState("")
  const [taluka, setTaluka] = useState("")
  const [village, setVillage] = useState("")
  const [primaryCrop, setPrimaryCrop] = useState("")

  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const cleanPhone = phone.replace(/\s+/g, "").replace(/^(\+91)/, "")
    if (!name.trim()) {
      setErrorMsg(t("auth.errName"))
      return
    }
    if (cleanPhone.length < 10) {
      setErrorMsg(t("auth.errPhone"))
      return
    }
    if (password.length < 6) {
      setErrorMsg(t("auth.errPassLength"))
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg(t("auth.errPassMatch"))
      return
    }

    setStep(2)
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!district.trim()) {
      setErrorMsg(
        language === "mr"
          ? "कृपया तुमचा जिल्हा निवडा."
          : language === "hi"
          ? "कृपया अपना ज़िला चुनें।"
          : "Please select your District."
      )
      return
    }
    if (!taluka.trim()) {
      setErrorMsg(
        language === "mr"
          ? "कृपया तुमचा तालुका निवडा."
          : language === "hi"
          ? "कृपया अपनी तहसील / तालुका चुनें।"
          : "Please select or enter your Taluka."
      )
      return
    }

    setIsLoading(true)
    const cleanPhone = phone.replace(/\s+/g, "").replace(/^(\+91)/, "")
    const resolvedCrop = primaryCrop || "Cotton"

    try {
      const payload = {
        name: name.trim(),
        phone: cleanPhone,
        password: password,
        role: "farmer",
        district: district.trim(),
        taluka: taluka.trim(),
        preferred_language: language,
        crops: [resolvedCrop]
      }

      const res = await apiClient.register(payload)
      if (res.access_token) {
        localStorage.setItem("krishimitra_token", res.access_token)
        localStorage.setItem(
          "krishimitra_user",
          JSON.stringify({ ...res.user, village: village.trim() || undefined })
        )
        localStorage.setItem(
          "krishimitra_weather_place",
          JSON.stringify({
            district: district.trim(),
            taluka: taluka.trim(),
            village: village.trim(),
          })
        )
        router.push("/dashboard")
      } else {
        router.push("/login")
      }
    } catch (err: any) {
      setErrorMsg(err.message || t("common.error"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex relative">
      {/* Top Language Switcher */}
      <div className="absolute top-4 right-4 z-50">
        <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
          <SelectTrigger className="w-28 h-9 bg-background/80 backdrop-blur-sm shadow-sm text-xs border-border">
            <Languages className="w-3.5 h-3.5 mr-1" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="mr">मराठी</SelectItem>
            <SelectItem value="hi">हिंदी</SelectItem>
            <SelectItem value="en">English</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary to-primary/80 relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="absolute top-20 -left-20 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 -right-20 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
        
        <div className="relative z-10 flex flex-col justify-center p-12 text-primary-foreground">
          <Link href="/" className="flex items-center gap-3 mb-12">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <Leaf className="w-8 h-8" />
            </div>
            <span className="text-3xl font-bold">KrishiMitra</span>
          </Link>
          
          <h1 className="text-4xl font-bold mb-4 text-balance">
            {t("auth.registerTitle")}
          </h1>
          <p className="text-lg text-primary-foreground/80 mb-8 text-pretty leading-relaxed">
            {t("auth.registerSubtitle")}
          </p>
          
          <div className="space-y-4">
            {[
              t("sidebar.diseaseDetection"),
              t("sidebar.cropRecommendation"),
              t("sidebar.soilHealth"),
              t("sidebar.weatherMandi")
            ].map((feature, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                  <ArrowRight className="w-3 h-3" />
                </div>
                <span className="text-primary-foreground/90 text-sm font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Registration Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <Link href="/" className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Leaf className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold">KrishiMitra</span>
          </Link>

          <Card className="border-border/50 shadow-xl">
            <CardHeader className="text-center pb-2">
              <div className="flex justify-center items-center gap-2 mb-2">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${step === 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>1</span>
                <span className="w-8 h-0.5 bg-border" />
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${step === 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>2</span>
              </div>
              <CardTitle className="text-2xl">
                <span>{step === 1 ? t("auth.step1Title") : t("auth.step2Title")}</span>
              </CardTitle>
              <CardDescription>
                {t("auth.registerSubtitle")}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div key="register-step-1" className={step === 1 ? "block" : "hidden"}>
                <form onSubmit={handleNextStep} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">{t("auth.fullName")}</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        id="name" 
                        type="text" 
                        placeholder={t("auth.namePlaceholder")}
                        className="pl-10"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">{t("auth.phoneLabel")}</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        id="phone" 
                        type="tel" 
                        placeholder={t("auth.phonePlaceholder")}
                        className="pl-10"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">{t("auth.passwordLabel")}</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        id="password" 
                        type={showPassword ? "text" : "password"} 
                        placeholder={t("auth.passwordPlaceholder")}
                        className="pl-10 pr-10"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">{t("auth.confirmPassword")}</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        id="confirmPassword" 
                        type={showPassword ? "text" : "password"} 
                        placeholder={t("auth.confirmPassword")}
                        className="pl-10 pr-10"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
                    <span>{t("auth.continueBtn")}</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </form>
              </div>

              <div key="register-step-2" className={step === 2 ? "block" : "hidden"}>
                <form onSubmit={handleRegister} className="space-y-4">
                  <MaharashtraLocationFields
                    language={language}
                    district={district}
                    taluka={taluka}
                    village={village}
                    onDistrictChange={setDistrict}
                    onTalukaChange={setTaluka}
                    onVillageChange={setVillage}
                    districtLabel={t("auth.districtLabel")}
                    talukaLabel={t("auth.talukaLabel")}
                  />

                  <div className="space-y-2">
                    <Label htmlFor="crop">{t("auth.primaryCropLabel")}</Label>
                    <Select value={primaryCrop} onValueChange={setPrimaryCrop}>
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            language === "mr"
                              ? "मुख्य पीक निवडा (उदा. कापूस, सोयाबीन)"
                              : language === "hi"
                              ? "मुख्य फसल चुनें (उदा. कपास, सोयाबीन)"
                              : "Select Primary Crop (e.g. Cotton, Soybean)"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {MAHARASHTRA_CROPS.map((c) => (
                          <SelectItem key={c} value={c}>
                            <span>{t("crops." + c, c)}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="lang">{t("auth.preferredLangLabel")}</Label>
                    <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mr">मराठी</SelectItem>
                        <SelectItem value="hi">हिंदी</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)} disabled={isLoading}>
                      <span>{t("auth.backBtn")}</span>
                    </Button>
                    <Button type="submit" className="flex-1 bg-primary hover:bg-primary/90" disabled={isLoading}>
                      {isLoading ? (
                        <span className="inline-flex items-center">
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          <span>{t("auth.creatingAccount")}</span>
                        </span>
                      ) : (
                        <span>{t("auth.registerBtn")}</span>
                      )}
                    </Button>
                  </div>
                </form>
              </div>

              <div className="relative my-4">
                <Separator />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
                  {t("auth.alreadyAccount")}
                </span>
              </div>

              <Link href="/login">
                <Button variant="outline" className="w-full">
                  {t("auth.signInLink")}
                </Button>
              </Link>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground mt-6 leading-relaxed">
            {t("auth.termsNotice")}
          </p>
        </div>
      </div>
    </div>
  )
}
