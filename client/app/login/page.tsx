"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  Shield,
  Loader2,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Languages,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"
import { BrandLogo } from "@/components/brand-logo"
import { getSafeRedirectTarget } from "@/lib/auth-utils"

export default function LoginPage() {
  const router = useRouter()
  const { t, language, setLanguage } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [showPassword, setShowPassword] = useState(false)
  const [userType, setUserType] = useState<"farmer" | "admin" | "officer">("farmer")

  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [deletedBanner, setDeletedBanner] = useState(false)
  const [nextParam, setNextParam] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
    const nextVal = params?.get("next") || null
    setNextParam(nextVal)
    if (params?.get("deleted") === "1") {
      setDeletedBanner(true)
    }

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsLoading(true)

    const cleanPhone = phone.replace(/\s+/g, "").replace(/^(\+91)/, "")
    if (!cleanPhone) {
      setErrorMsg(t("auth.errPhone"))
      setIsLoading(false)
      return
    }
    if (!password) {
      setErrorMsg(t("auth.errPassword"))
      setIsLoading(false)
      return
    }

    try {
      const res = await apiClient.login(cleanPhone, password)
      const role = res?.user?.role || "farmer"
      router.replace(getSafeRedirectTarget(nextParam, role))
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

  const registerHref = nextParam ? `/register?next=${encodeURIComponent(nextParam)}` : "/register"

  return (
    <div className="min-h-screen flex bg-background relative overflow-x-clip">
      {/* Left Panel — Nano Banana Visual + SaaS Brand Experience */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-1/2 relative overflow-hidden bg-emerald-950 text-white">
        <img
          src="/images/landing-hero-farm.webp"
          alt="Maharashtra precision orchard farming"
          className="absolute inset-0 w-full h-full object-cover opacity-55 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/92 via-emerald-900/80 to-primary/70" />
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
              {t("auth.welcomeBack")}
            </h1>
            <p className="text-base text-emerald-100/85 leading-relaxed text-pretty">
              {t("auth.welcomeBackDesc")}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {[
                t("sidebar.diseaseDetection"),
                t("sidebar.weatherMandi"),
                t("sidebar.cropRecommendation"),
                t("sidebar.schemes"),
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
                ? "सुरक्षित JWT लॉगिन · किसान कॉल सेंटर: १८००-१८०-१५५१"
                : language === "hi"
                  ? "सुरक्षित JWT लॉगिन · किसान कॉल सेंटर: 1800-180-1551"
                  : "Encrypted JWT Auth · Kisan Call Centre: 1800-180-1551"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* Right Panel — Login Card */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 bg-gradient-to-b from-primary/[0.03] via-background to-background">
        {/* Top Bar: Home Back Link + Language Selector */}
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
            <CardHeader className="text-center pb-3 space-y-1.5">
              <CardTitle className="text-2xl font-bold tracking-tight">{t("nav.signIn")}</CardTitle>
              <CardDescription>{t("auth.signInSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-4">
              {nextParam && (
                <div className="p-3 bg-primary/10 text-primary text-xs font-medium rounded-xl flex items-center gap-2 border border-primary/20">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "mr"
                      ? "पुढे जाण्यासाठी कृपया तुमच्या शेतकरी खात्यात लॉगिन करा."
                      : language === "hi"
                        ? "आगे बढ़ने के लिए कृपया अपने किसान खाते में लॉगिन करें।"
                        : "Please sign in with your account to access the Farmer Portal."}
                  </span>
                </div>
              )}

              {deletedBanner && (
                <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium rounded-xl flex items-center gap-2 border border-emerald-500/25">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "mr"
                      ? "तुमचे खाते आणि शेताचा सर्व डेटा कायमचा हटवला गेला आहे."
                      : language === "hi"
                        ? "आपका खाता और खेत का पूरा डेटा स्थायी रूप से हटा दिया गया है।"
                        : "Your account and all associated farm data have been permanently deleted."}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-destructive/10 text-destructive text-xs font-medium rounded-xl flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <Tabs
                value={userType}
                onValueChange={(value) => {
                  setUserType(value as "farmer" | "admin" | "officer")
                  setErrorMsg(null)
                }}
              >
                <TabsList className="grid w-full grid-cols-3 mb-4 rounded-xl p-1 h-auto">
                  <TabsTrigger value="farmer" className="flex-col sm:flex-row text-[11px] sm:text-xs gap-1 sm:gap-1.5 py-2 px-1.5 rounded-lg min-w-0 leading-tight whitespace-normal text-center">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-full">{t("auth.roleFarmer")}</span>
                  </TabsTrigger>
                  <TabsTrigger value="officer" className="flex-col sm:flex-row text-[11px] sm:text-xs gap-1 sm:gap-1.5 py-2 px-1.5 rounded-lg min-w-0 leading-tight whitespace-normal text-center">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-full">{t("auth.roleOfficer")}</span>
                  </TabsTrigger>
                  <TabsTrigger value="admin" className="flex-col sm:flex-row text-[11px] sm:text-xs gap-1 sm:gap-1.5 py-2 px-1.5 rounded-lg min-w-0 leading-tight whitespace-normal text-center">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-full">{t("auth.roleAdmin")}</span>
                  </TabsTrigger>
                </TabsList>

                <form onSubmit={handleLogin} className="space-y-4">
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

                  <Button type="submit" className="w-full h-11 rounded-xl font-semibold shadow-md shadow-primary/20" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {t("auth.verifying")}
                      </>
                    ) : (
                      <>
                        {t("auth.signInAs")} {t("roles." + userType, userType)}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>
                </form>
              </Tabs>

              <div className="relative my-4">
                <Separator />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2.5 text-xs text-muted-foreground">
                  {t("auth.noAccount")}
                </span>
              </div>

              <Button asChild variant="outline" className="w-full h-11 rounded-xl font-semibold">
                <Link href={registerHref}>{t("auth.createAccount")}</Link>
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
