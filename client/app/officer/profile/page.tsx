"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { OfficerLayout } from "@/components/officer/officer-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MaharashtraLocationFields } from "@/components/location/maharashtra-location-fields"
import {
  UserCheck,
  Shield,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  KeyRound,
  Mail,
  Phone,
  Building2,
  RefreshCw,
  LayoutDashboard,
  Eye,
  EyeOff,
  MapPin,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { Language } from "@/lib/i18n"

export default function OfficerProfilePage() {
  const { language, setLanguage } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedBanner, setSavedBanner] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [departmentId, setDepartmentId] = useState("")
  const [district, setDistrict] = useState("Amravati")
  const [districtLabel, setDistrictLabel] = useState("")
  const [agroZone, setAgroZone] = useState("")
  const [kvkHelpline, setKvkHelpline] = useState("")
  const [taluka, setTaluka] = useState("")
  const [village, setVillage] = useState("")
  const [preferredLang, setPreferredLang] = useState<Language>("mr")

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState("")
  const [pwErr, setPwErr] = useState("")

  const loadOfficer = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMsg("")
      const ov = await apiClient.getOfficerOverview(language)
      const off = ov?.officer
      if (off) {
        setName(off.name || "")
        setEmail(off.email || "")
        setPhone(off.phone || "")
        setDepartmentId(off.department_id || "")
        setDistrict(off.district || "Amravati")
        setDistrictLabel(off.district_label || off.district || "")
        setAgroZone(off.agro_zone || "")
        setKvkHelpline(off.kvk_helpline || "")
        setTaluka(off.taluka || "")
        setVillage(off.village || "")
        if (off.preferred_language === "mr" || off.preferred_language === "hi" || off.preferred_language === "en") {
          setPreferredLang(off.preferred_language)
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load officer profile")
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => {
    loadOfficer()
  }, [loadOfficer])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setErrorMsg("")
      setSavedBanner(false)
      await apiClient.updateProfile({
        name: name.trim(),
        district,
        taluka,
        village,
        preferred_language: preferredLang,
      })
      setLanguage(preferredLang)
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("krishimitra_user")
          if (raw) {
            const parsed = JSON.parse(raw)
            localStorage.setItem(
              "krishimitra_user",
              JSON.stringify({ ...parsed, name: name.trim(), district, taluka, village, preferred_language: preferredLang })
            )
          }
        } catch {}
        window.dispatchEvent(new Event("profileUpdated"))
        window.dispatchEvent(new Event("officerUpdated"))
      }
      setSavedBanner(true)
      setTimeout(() => setSavedBanner(false), 3500)
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save profile")
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      setPwErr(
        language === "mr"
          ? "नवीन पासवर्ड किमान ६ अक्षरांचा असावा."
          : language === "hi"
            ? "नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।"
            : "New password must be at least 6 characters."
      )
      return
    }
    try {
      setPwSaving(true)
      setPwErr("")
      setPwMsg("")
      await apiClient.changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setPwMsg(
        language === "mr"
          ? "पासवर्ड यशस्वीरीत्या बदलला गेला!"
          : language === "hi"
            ? "पासवर्ड सफलतापूर्वक बदल दिया गया!"
            : "Password updated successfully!"
      )
    } catch (err: any) {
      setPwErr(err?.message || "Could not change password")
    } finally {
      setPwSaving(false)
    }
  }

  return (
    <OfficerLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Soft Emerald Header Card aligned with all Officer & Admin pages */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-background shadow-sm"
        >
          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-primary/40 bg-background/80 text-primary font-medium">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === "mr" ? "अधिकारी खाते व सुरक्षा" : language === "hi" ? "अधिकारी खाता व सुरक्षा" : "Officer Account"}
                </Badge>
                {departmentId && (
                  <Badge variant="secondary" className="text-xs font-mono">
                    {departmentId}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {language === "mr" ? "कृषी अधिकारी प्रोफाइल" : language === "hi" ? "कृषि अधिकारी प्रोफ़ाइल" : "Extension Officer Profile"}
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base">
                {language === "mr"
                  ? "तुमचे नाव, नेमलेले कार्यक्षेत्र (जिल्हा / तालुका), भाषा आणि पासवर्ड व्यवस्थापित करा."
                  : language === "hi"
                    ? "अपना नाम, कार्यक्षेत्र (ज़िला / तहसील), भाषा और लॉगिन पासवर्ड अपडेट करें।"
                    : "Manage your officer identity, assigned service district, language preference, and password."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={loadOfficer}
                disabled={loading}
                className="min-h-[40px] bg-background/80 hover:bg-background"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {language === "mr" ? "रीफ्रेश करा" : language === "hi" ? "रीफ्रेश" : "Refresh"}
              </Button>
              <Link href="/officer">
                <Button size="sm" className="min-h-[40px] font-semibold gap-1.5 shadow-sm">
                  <LayoutDashboard className="w-4 h-4" />
                  {language === "mr" ? "अधिकारी कक्ष" : language === "hi" ? "अधिकारी डेस्क" : "Officer Desk"}
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedBanner && (
          <div className="p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {language === "mr"
                ? "अधिकारी प्रोफाइल यशस्वीरीत्या जतन केले गेले!"
                : language === "hi"
                  ? "अधिकारी प्रोफ़ाइल सफलतापूर्वक सहेजा गया!"
                  : "Officer profile updated successfully!"}
            </span>
          </div>
        )}

        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-primary" />
              {language === "mr" ? "अधिकारी तपशील व कार्यक्षेत्र" : language === "hi" ? "अधिकारी विवरण व कार्यक्षेत्र" : "Official Identity & Jurisdiction"}
            </CardTitle>
            <CardDescription>
              {language === "mr"
                ? "ईमेल, मोबाईल किंवा KVK आयडी बदलण्यासाठी प्रशासकाशी संपर्क साधा."
                : language === "hi"
                  ? "ईमेल, मोबाइल या विभाग आईडी बदलने के लिए एडमिन से संपर्क करें।"
                  : "Email, phone, and Department ID are provisioned by Platform Administrators."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="off-prof-name">{language === "mr" ? "पूर्ण नाव" : language === "hi" ? "पूरा नाम" : "Full Name"}</Label>
                  <Input
                    id="off-prof-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{language === "mr" ? "प्राधान्य भाषा" : language === "hi" ? "पसंदीदा भाषा" : "Preferred Language"}</Label>
                  <Select value={preferredLang} onValueChange={(v) => setPreferredLang(v as Language)}>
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
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-muted-foreground flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    {language === "mr" ? "अधिकृत ईमेल" : language === "hi" ? "आधिकारिक ईमेल" : "Official Email"}
                  </p>
                  <p className="font-semibold text-foreground truncate">{email || "—"}</p>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-muted-foreground flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {language === "mr" ? "मोबाईल" : language === "hi" ? "मोबाइल" : "Mobile"}
                  </p>
                  <p className="font-semibold text-foreground truncate">{phone || "—"}</p>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-muted-foreground flex items-center gap-1">
                    <Building2 className="w-3 h-3" />
                    {language === "mr" ? "विभाग / KVK आयडी" : language === "hi" ? "विभाग / KVK आईडी" : "Dept / KVK ID"}
                  </p>
                  <p className="font-semibold font-mono text-foreground truncate">{departmentId || "—"}</p>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {language === "mr" ? "कृषी हवामान विभाग" : language === "hi" ? "कृषि जलवायु क्षेत्र" : "Agro-Zone & KVK"}
                  </p>
                  <p className="font-semibold text-foreground truncate">
                    {agroZone || districtLabel || district}
                    {kvkHelpline ? ` · ${kvkHelpline}` : ""}
                  </p>
                </div>
              </div>

              <MaharashtraLocationFields
                language={language}
                district={district}
                taluka={taluka}
                village={village}
                onDistrictChange={setDistrict}
                onTalukaChange={setTaluka}
                onVillageChange={setVillage}
              />

              <div className="flex justify-end">
                <Button type="submit" disabled={saving || loading} className="gap-2">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {language === "mr" ? "बदल जतन करा" : language === "hi" ? "बदलाव सहेजें" : "Save Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/85 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-primary" />
              {language === "mr" ? "पासवर्ड बदला" : language === "hi" ? "पासवर्ड बदलें" : "Change Password"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              {pwErr && (
                <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pwErr}</span>
                </div>
              )}
              {pwMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{pwMsg}</span>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cur-pw">{language === "mr" ? "सध्याचा पासवर्ड" : language === "hi" ? "वर्तमान पासवर्ड" : "Current Password"}</Label>
                  <div className="relative">
                    <Input
                      id="cur-pw"
                      type={showCurrentPw ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-pw">{language === "mr" ? "नवीन पासवर्ड" : language === "hi" ? "नया पासवर्ड" : "New Password"}</Label>
                  <div className="relative">
                    <Input
                      id="new-pw"
                      type={showNewPw ? "text" : "password"}
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="outline" disabled={pwSaving} className="gap-2">
                  {pwSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  {language === "mr" ? "पासवर्ड बदला" : language === "hi" ? "पासवर्ड अपडेट करें" : "Update Password"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </OfficerLayout>
  )
}
