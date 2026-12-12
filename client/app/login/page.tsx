"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
  Leaf, 
  Lock, 
  Eye, 
  EyeOff, 
  User, 
  Phone,
  ArrowRight,
  Shield,
  Loader2,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Languages
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"

export default function LoginPage() {
  const router = useRouter()
  const { t, language, setLanguage } = useLanguage()
  const [showPassword, setShowPassword] = useState(false)
  const [userType, setUserType] = useState<"farmer" | "admin" | "officer">("farmer")
  
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [deletedBanner, setDeletedBanner] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("deleted") === "1") {
        setDeletedBanner(true)
      }
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsLoading(true)

    let cleanPhone = phone.replace(/\s+/g, "").replace(/^(\+91)/, "")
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
      
      if (role === "admin") {
        router.push("/admin")
      } else if (role === "officer") {
        router.push("/dashboard/expert-consult")
      } else {
        router.push("/dashboard")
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
      <div className="hidden lg:flex lg:w-1/2 bg-primary relative overflow-hidden">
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
            {t("auth.welcomeBack")}
          </h1>
          <p className="text-lg text-primary-foreground/80 mb-8 text-pretty leading-relaxed">
            {t("auth.welcomeBackDesc")}
          </p>
          
          <div className="space-y-4">
            {[
              t("sidebar.diseaseDetection"),
              t("sidebar.weatherMandi"),
              t("sidebar.cropRecommendation"),
              t("sidebar.schemes")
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

      {/* Right Panel - Login Form */}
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
              <CardTitle className="text-2xl">{t("nav.signIn")}</CardTitle>
              <CardDescription>
                {t("auth.signInSubtitle")}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {deletedBanner && (
                <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm rounded-lg flex items-center gap-2 border border-emerald-500/25">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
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
                <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <Tabs value={userType} onValueChange={(value) => {
                setUserType(value as any)
                setErrorMsg(null)
              }}>
                <TabsList className="grid w-full grid-cols-3 mb-4">
                  <TabsTrigger value="farmer" className="text-xs gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    {t("auth.roleFarmer")}
                  </TabsTrigger>
                  <TabsTrigger value="officer" className="text-xs gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" />
                    {t("auth.roleOfficer")}
                  </TabsTrigger>
                  <TabsTrigger value="admin" className="text-xs gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    {t("auth.roleAdmin")}
                  </TabsTrigger>
                </TabsList>

                {/* Form Logic */}
                <form onSubmit={handleLogin} className="space-y-4">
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
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">{t("auth.passwordLabel")}</Label>
                    </div>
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

                  <Button 
                    type="submit" 
                    className="w-full bg-primary hover:bg-primary/90" 
                    disabled={isLoading}
                  >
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
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
                  {t("auth.noAccount")}
                </span>
              </div>

              <Link href="/register">
                <Button variant="outline" className="w-full">
                  {t("auth.createAccount")}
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
