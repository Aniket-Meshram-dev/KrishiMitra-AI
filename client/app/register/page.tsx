"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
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
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Languages,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"
import { MaharashtraLocationFields } from "@/components/location/maharashtra-location-fields"
import { BrandLogo } from "@/components/brand-logo"
import { getSafeRedirectTarget } from "@/lib/auth-utils"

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
  const shouldReduceMotion = useReducedMotion()

  const [showPassword, setShowPassword] = useState(false)
  const [step, setStep] = useState(1)
  const [checkingSession, setCheckingSession] = useState(true)
  const [nextParam, setNextParam] = useState<string | null>(null)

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

  useEffect(() => {
    let active = true
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
    const nextVal = params?.get("next") || null
    setNextParam(nextVal)

    const token = typeof window !== "undefined" ? localStorage.getItem("krishimitra_token") : null
    if (!token) {
      setCheckingSession(false)
      return
    }

    apiClient
      .getMe()
      .then((me) => {
        if (!active) return
        if (me?.role) {
          router.replace(getSafeRedirectTarget(nextVal, me.role))
        } else {
          setCheckingSession(false)
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false)
      })

    return () => {
      active = false
    }
  }, [router])

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const cleanPhone = phone.replace(/\s+/g, "").replace(/^(\+91)/, "")
    if (!name.trim()) {
      setErrorMsg(t("auth.errName"))
      return
    }
    if (cleanPhone.length < 10) {
      setErrorMsg(t("auth.errPhoneInvalid"))
      return
    }
    if (password.length < 6) {
      setErrorMsg(t("auth.errPassLen"))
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
        password,
        role: "farmer",
        district: district.trim(),
        taluka: taluka.trim(),
        village: village.trim() || undefined,
        preferred_language: language,
        crops: [resolvedCrop],
      }

      const res = await apiClient.register(payload)
      if (res.access_token) {
        localStorage.setItem("krishimitra_token", res.access_token)
        localStorage.setItem(
          "krishimitra_user",
          JSON.stringify({ ...res.user, village: village.trim() || res.user?.village || undefined })
        )
        localStorage.setItem(
          "krishimitra_weather_place",
          JSON.stringify({
            district: district.trim(),
            taluka: taluka.trim(),
            village: village.trim(),
          })
        )
        window.dispatchEvent(new Event("profileUpdated"))
        router.replace(getSafeRedirectTarget(nextParam, res?.user?.role || "farmer"))
      } else {
        router.replace("/login")
      }
    } catch (err: any) {
      setErrorMsg(err.message || t("common.error"))
    } finally {
      setIsLoading(false)
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 gap-4">
        <BrandLogo size="lg" />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>
            {language === "mr" ? "तपासत आहे..." : language === "hi" ? "जांच हो रही है..." : "Checking session..."}
          </span>
        </div>
      </div>
    )
  }

  const loginHref = nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : "/login"

  return (
    <div className="min-h-screen flex bg-background relative overflow-x-clip">
      {/* Left Panel — Nano Banana Harvest Visual + Onboarding Highlight */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-1/2 relative overflow-hidden bg-emerald-950 text-white">
        <img
          src="/images/landing-mandi-field.webp"
          alt="Freshly harvested Nagpur Santra oranges and farm produce at Maharashtra APMC"
          className="absolute inset-0 w-full h-full object-cover opacity-50 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/92 via-emerald-900/82 to-primary/70" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:48px_48px]" />

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative z-10 flex flex-col justify-between p-10 xl:p-14 w-full"
        >
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex hover:opacity-90 transition-opacity">
              <BrandLogo size="xl" inverted />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-xs font-medium text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t("nav.home")}</span>
            </Link>
          </div>

          <div className="space-y-6 max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold text-emerald-100">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t("landing.badge")}</span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight leading-tight text-balance">
              {t("auth.registerTitle")}
            </h1>
            <p className="text-base text-emerald-100/85 leading-relaxed text-pretty">
              {t("auth.registerSubtitle")}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {[
                t("sidebar.diseaseDetection"),
                t("sidebar.cropRecommendation"),
                t("sidebar.soilHealth"),
                t("sidebar.weatherMandi"),
              ].map((feature, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-xs font-medium text-white"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span className="truncate">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-200/80">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              {language === "mr"
                ? "१००% मोफत शेतकरी खाते · ३६ जिल्हे व ३९ पिके"
                : language === "hi"
                  ? "100% निःशुल्क किसान खाता · 36 जिले व 39 फसलें"
                  : "100% Free Farmer Portal · 36 Districts & 39 Crops"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* Right Panel — Smooth 2-Step Registration Form */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 bg-gradient-to-b from-primary/[0.03] via-background to-background">
        <div className="flex items-center justify-between w-full max-w-md mx-auto pb-4">
          <Link href="/" className="lg:hidden inline-flex">
            <BrandLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t("nav.home")}</span>
          </Link>

          <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
            <SelectTrigger className="w-auto min-w-[128px] h-9 px-3 gap-1.5 bg-card shadow-xs text-xs border-border rounded-xl">
              <Languages className="w-3.5 h-3.5 text-primary shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mr">मराठी</SelectItem>
              <SelectItem value="hi">हिंदी</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md mx-auto my-auto py-4"
        >
          <Card className="border-border/60 shadow-xl rounded-3xl bg-card/95 backdrop-blur-md">
            <CardHeader className="text-center pb-3 space-y-2">
              <div className="flex justify-center items-center gap-2">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    step === 1 ? "bg-primary text-primary-foreground shadow-sm" : "bg-emerald-500/15 text-emerald-700"
                  }`}
                >
                  {step > 1 ? "✓" : "1"}
                </span>
                <span className={`w-10 h-0.5 rounded-full transition-colors ${step === 2 ? "bg-primary" : "bg-border"}`} />
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    step === 2 ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground"
                  }`}
                >
                  2
                </span>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight">
                {step === 1 ? t("auth.step1Title") : t("auth.step2Title")}
              </CardTitle>
              <CardDescription>{t("auth.registerSubtitle")}</CardDescription>
            </CardHeader>

            <CardContent className="pt-2 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-destructive/10 text-destructive text-xs font-medium rounded-xl flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {step === 1 ? (
                  <motion.form
                    key="register-step-1"
                    initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, x: 12 }}
                    transition={{ duration: 0.22 }}
                    onSubmit={handleNextStep}
                    className="space-y-4"
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="name">{t("auth.fullName")}</Label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10 pointer-events-none" />
                        <Input
                          id="name"
                          type="text"
                          placeholder={t("auth.namePlaceholder")}
                          className="pl-10 h-11 rounded-xl"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="phone">{t("auth.phoneLabel")}</Label>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10 pointer-events-none" />
                        <Input
                          id="phone"
                          type="tel"
                          placeholder={t("auth.phonePlaceholder")}
                          className="pl-10 h-11 rounded-xl"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="password">{t("auth.passwordLabel")}</Label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10 pointer-events-none" />
                        <Input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          placeholder={t("auth.passwordPlaceholder")}
                          className="pl-10 pr-10 h-11 rounded-xl"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirmPassword">{t("auth.confirmPassword")}</Label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10 pointer-events-none" />
                        <Input
                          id="confirmPassword"
                          type={showPassword ? "text" : "password"}
                          placeholder={t("auth.confirmPassword")}
                          className="pl-10 pr-10 h-11 rounded-xl"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <Button type="submit" className="w-full h-11 rounded-xl font-semibold shadow-md shadow-primary/20">
                      <span>{t("auth.continueBtn")}</span>
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="register-step-2"
                    initial={shouldReduceMotion ? false : { opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, x: -12 }}
                    transition={{ duration: 0.22 }}
                    onSubmit={handleRegister}
                    className="space-y-4"
                  >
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

                    <div className="space-y-1.5">
                      <Label htmlFor="crop">{t("auth.primaryCropLabel")}</Label>
                      <Select value={primaryCrop} onValueChange={setPrimaryCrop}>
                        <SelectTrigger className="w-full h-11 rounded-xl">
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
                        <SelectContent className="max-h-72">
                          {MAHARASHTRA_CROPS.map((c) => (
                            <SelectItem key={c} value={c}>
                              <span>{t("crops." + c, c)}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="lang">{t("auth.preferredLangLabel")}</Label>
                      <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
                        <SelectTrigger className="w-full h-11 rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mr">मराठी</SelectItem>
                          <SelectItem value="hi">हिंदी</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex gap-2.5 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1 h-11 rounded-xl"
                        onClick={() => setStep(1)}
                        disabled={isLoading}
                      >
                        <span>{t("auth.backBtn")}</span>
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1 h-11 rounded-xl font-semibold shadow-md shadow-primary/20"
                        disabled={isLoading}
                      >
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
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="relative my-4">
                <Separator />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2.5 text-xs text-muted-foreground">
                  {t("auth.alreadyAccount")}
                </span>
              </div>

              <Button asChild variant="outline" className="w-full h-11 rounded-xl font-semibold">
                <Link href={loginHref}>{t("auth.signInLink")}</Link>
              </Button>
            </CardContent>
          </Card>

          <p className="text-center text-xs text-muted-foreground mt-5 leading-relaxed">
            {t("auth.termsNotice")}
          </p>
        </motion.div>

        <div className="h-4" />
      </div>
    </div>
  )
}
