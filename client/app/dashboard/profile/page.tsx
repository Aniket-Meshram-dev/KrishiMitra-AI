"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  User,
  Phone,
  MapPin,
  Sprout,
  Droplets,
  Layers,
  Save,
  CheckCircle2,
  AlertTriangle,
  Crosshair,
  Building2,
  PhoneCall,
  KeyRound,
  TrendingUp,
  Sparkles,
  Loader2,
  Calendar,
  Trash2,
  ShieldAlert,
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { formatDate, Language } from "@/lib/i18n"

interface CropItem {
  key: string
  value: string
  label: string
  search_text?: string
}

interface DistrictItem {
  key: string
  name: string
  mr: string
  hi: string
  en: string
}

interface OptionItem {
  value: string
  label: string
}

export default function FarmerProfilePage() {
  const router = useRouter()
  const { lang, setLanguage } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveErr, setSaveErr] = useState<string | null>(null)
  const [gpsDetecting, setGpsDetecting] = useState(false)

  // Account & Identity (hydrated strictly from DB / real user record)
  const [phone, setPhone] = useState("")
  const [role, setRole] = useState("")
  const [createdAt, setCreatedAt] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [preferredLang, setPreferredLang] = useState<Language>(lang)

  // Location
  const [district, setDistrict] = useState("")
  const [taluka, setTaluka] = useState("")
  const [village, setVillage] = useState("")
  const [customVillage, setCustomVillage] = useState("")
  const [districtsList, setDistrictsList] = useState<DistrictItem[]>([])
  const [talukasList, setTalukasList] = useState<string[]>([])
  const [villagesList, setVillagesList] = useState<string[]>([])

  // Farm Details (strictly real DB values + backend-provided option catalogs)
  const [farmName, setFarmName] = useState("")
  const [landAreaAcres, setLandAreaAcres] = useState("")
  const [soilType, setSoilType] = useState("")
  const [irrigationSource, setIrrigationSource] = useState("")
  const [croppingSeason, setCroppingSeason] = useState("")
  const [preferredApmc, setPreferredApmc] = useState("")
  const [districtMarkets, setDistrictMarkets] = useState<string[]>([])
  const [soilOptions, setSoilOptions] = useState<OptionItem[]>([])
  const [irrigationOptions, setIrrigationOptions] = useState<OptionItem[]>([])
  const [seasonOptions, setSeasonOptions] = useState<OptionItem[]>([])

  // Crops & Reference Info
  const [selectedCrops, setSelectedCrops] = useState<string[]>([])
  const [supportedCrops, setSupportedCrops] = useState<CropItem[]>([])
  const [cropFilter, setCropFilter] = useState("")
  const [regionalDesk, setRegionalDesk] = useState<{
    district_label?: string
    agro_zone?: string
    recommended_soil?: string
    recommended_crops?: CropItem[]
    kvk_helpline?: string
  } | null>(null)

  const sameCrop = (a: string, b: string, key?: string) => {
    const al = (a || "").trim().toLowerCase()
    const bl = (b || "").trim().toLowerCase()
    const abase = al.split("(")[0].trim()
    const bbase = bl.split("(")[0].trim()
    return al === bl || (key ? al === key.toLowerCase() : false) || (abase.length >= 3 && abase === bbase)
  }

  // Password Change
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [pwdLoading, setPwdLoading] = useState(false)
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // Permanent Account Deletion
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState("")
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteErr, setDeleteErr] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    // Instant paint from cached profile + catalog metadata so ALL 39 crops & dropdowns render in 0ms
    if (typeof window !== "undefined") {
      try {
        const rawU = localStorage.getItem("krishimitra_user")
        const rawPlace = localStorage.getItem("krishimitra_weather_place")
        const rawMeta = localStorage.getItem(`krishimitra_profile_meta_${lang}`)
        const rawDist = localStorage.getItem("krishimitra_districts_cache_v1")
        const u = rawU ? JSON.parse(rawU) : null
        const sp = rawPlace ? JSON.parse(rawPlace) : null
        const cachedMeta = rawMeta ? JSON.parse(rawMeta) : null
        const cachedDist = rawDist ? JSON.parse(rawDist) : null

        if (Array.isArray(cachedDist) && cachedDist.length > 0) setDistrictsList(cachedDist)
        if (cachedMeta) {
          if (Array.isArray(cachedMeta.supported_crops)) setSupportedCrops(cachedMeta.supported_crops)
          if (cachedMeta.farm_options) {
            if (Array.isArray(cachedMeta.farm_options.soil_types)) setSoilOptions(cachedMeta.farm_options.soil_types)
            if (Array.isArray(cachedMeta.farm_options.irrigation_sources)) setIrrigationOptions(cachedMeta.farm_options.irrigation_sources)
            if (Array.isArray(cachedMeta.farm_options.seasons)) setSeasonOptions(cachedMeta.farm_options.seasons)
          }
          if (cachedMeta.regional_desk) setRegionalDesk(cachedMeta.regional_desk)
          if (Array.isArray(cachedMeta.district_markets)) setDistrictMarkets(cachedMeta.district_markets)
        }

        if (u) {
          if (u.phone) setPhone(u.phone)
          if (u.role) setRole(u.role)
          if (u.name) setName(u.name)
          if (u.district) setDistrict(u.district)
          if (u.taluka) setTaluka(u.taluka)
          if (u.village || sp?.village) setVillage(u.village || sp?.village || "")
          if (Array.isArray(u.crops) && u.crops.length > 0) setSelectedCrops(u.crops)
          else if (u.primary_crop) setSelectedCrops([u.primary_crop])
          if (u.farm) {
            if (u.farm.farm_name) setFarmName(u.farm.farm_name)
            if (u.farm.land_area_acres != null) setLandAreaAcres(String(u.farm.land_area_acres))
            if (u.farm.soil_type) setSoilType(u.farm.soil_type)
            if (u.farm.irrigation_source) setIrrigationSource(u.farm.irrigation_source)
            if (u.farm.cropping_season) setCroppingSeason(u.farm.cropping_season)
            if (u.farm.preferred_apmc) setPreferredApmc(u.farm.preferred_apmc)
          }
          setLoading(false)
        }
      } catch {
        // fallback to API loader
      }
    }

    const init = async () => {
      try {
        const [prof, distRes] = await Promise.all([
          apiClient.getFullProfile(lang).catch(() => null),
          apiClient.getDistricts().catch(() => ({ districts: [] })),
        ])
        if (!active) return
        if (Array.isArray(distRes?.districts) && distRes.districts.length > 0) {
          setDistrictsList(distRes.districts)
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem("krishimitra_districts_cache_v1", JSON.stringify(distRes.districts))
            } catch {}
          }
        }

        if (prof) {
          setPhone(prof.phone || "")
          setRole(prof.role || "")
          setCreatedAt(prof.created_at || null)
          setName(prof.name || "")
          setDistrict(prof.district || "")
          setTaluka(prof.taluka || "")

          let resolvedVillage = prof.village || ""
          if (!resolvedVillage && typeof window !== "undefined") {
            try {
              const sp = JSON.parse(localStorage.getItem("krishimitra_weather_place") || "null")
              if (sp?.village && (!sp?.district || sp.district.toLowerCase() === (prof.district || "").toLowerCase())) {
                resolvedVillage = sp.village
              }
            } catch {}
          }
          setVillage(resolvedVillage)
          setPreferredLang((prof.preferred_language as Language) || lang)

          const rawCrops: string[] = Array.isArray(prof.crops) ? prof.crops : []
          const catalog: CropItem[] = Array.isArray(prof.supported_crops) ? prof.supported_crops : []
          if (catalog.length > 0) setSupportedCrops(catalog)
          const normalizedCrops = rawCrops.map((rc) => {
            const found = catalog.find((sc) => sameCrop(rc, sc.value, sc.key))
            return found ? found.value : rc
          })
          setSelectedCrops(Array.from(new Set(normalizedCrops)))

          if (prof.farm_options) {
            if (Array.isArray(prof.farm_options.soil_types)) setSoilOptions(prof.farm_options.soil_types)
            if (Array.isArray(prof.farm_options.irrigation_sources)) setIrrigationOptions(prof.farm_options.irrigation_sources)
            if (Array.isArray(prof.farm_options.seasons)) setSeasonOptions(prof.farm_options.seasons)
          }

          if (prof.regional_desk) setRegionalDesk(prof.regional_desk)
          if (Array.isArray(prof.district_markets)) {
            setDistrictMarkets(prof.district_markets)
          }
          if (prof.farm) {
            setFarmName(prof.farm.farm_name || "")
            setLandAreaAcres(prof.farm.land_area_acres != null ? String(prof.farm.land_area_acres) : "")
            setSoilType(prof.farm.soil_type || "")
            setIrrigationSource(prof.farm.irrigation_source || "")
            setCroppingSeason(prof.farm.cropping_season || "")
            setPreferredApmc(prof.farm.preferred_apmc || "")
          }
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(
                `krishimitra_profile_meta_${lang}`,
                JSON.stringify({
                  supported_crops: catalog,
                  farm_options: prof.farm_options,
                  regional_desk: prof.regional_desk,
                  district_markets: prof.district_markets || [],
                })
              )
            } catch {}
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [lang])

  // Load talukas instantly when district changes (no external Mandi API wait on profile load!)
  useEffect(() => {
    if (!district) return
    let active = true
    apiClient.getTalukas(district).then((res) => {
      if (!active) return
      const rawT = Array.isArray(res?.talukas) ? res.talukas : []
      const normalized = Array.from(
        new Set(
          rawT
            .map((t: any) => (typeof t === "string" ? t : t?.name || ""))
            .map((s: string) => s.trim())
            .filter(Boolean)
        )
      ) as string[]
      setTalukasList(normalized)
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [district])

  // Load villages when district + taluka change
  useEffect(() => {
    if (!district || !taluka) {
      setVillagesList([])
      return
    }
    let active = true
    apiClient.getVillages(district, taluka).then((res) => {
      if (!active) return
      const rawV = Array.isArray(res?.villages) ? res.villages : []
      const normalized = Array.from(
        new Set(
          rawV
            .map((v: any) => (typeof v === "string" ? v : v?.name || ""))
            .map((s: string) => s.trim())
            .filter(Boolean)
        )
      ) as string[]
      setVillagesList(normalized)
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [district, taluka])

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist)
    setTaluka("")
    setVillage("")
    setCustomVillage("")
    setPreferredApmc("")
    apiClient.getMandiPrices(nextDist, lang).then((res) => {
      if (Array.isArray(res?.available_markets)) {
        setDistrictMarkets(Array.from(new Set(res.available_markets.map((m: any) => String(m).trim()).filter(Boolean))))
      }
    }).catch(() => {})
  }

  const handleAutoDetectGps = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return
    setGpsDetecting(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const w = await apiClient.getWeather(
            district,
            pos.coords.latitude,
            pos.coords.longitude,
            lang,
            false
          )
          if (w?.canonical_district) setDistrict(w.canonical_district)
          if (w?.taluka) setTaluka(w.taluka)
          if (w?.village) setVillage(w.village)
        } catch {
          // ignore GPS fallback
        } finally {
          setGpsDetecting(false)
        }
      },
      () => setGpsDetecting(false),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    )
  }

  const toggleCrop = (cropValue: string, cropKey?: string) => {
    setSelectedCrops((prev) => {
      const exists = prev.some((c) => sameCrop(c, cropValue, cropKey))
      if (exists) {
        return prev.filter((c) => !sameCrop(c, cropValue, cropKey))
      }
      if (prev.length >= 6) return prev
      return [...prev, cropValue]
    })
  }

  const makePrimaryCrop = (cropValue: string) => {
    setSelectedCrops((prev) => [cropValue, ...prev.filter((c) => !sameCrop(c, cropValue))])
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSaveErr(null)
    setSaveSuccess(false)

    const effectiveVillage = village === "__other__" ? customVillage.trim() : village.trim()
    const parsedAcres = parseFloat(landAreaAcres)
    const numericAcres =
      Number.isFinite(parsedAcres) && parsedAcres > 0
        ? Math.min(500, Math.max(0.25, parsedAcres))
        : undefined

    try {
      const updated = await apiClient.updateProfile({
        name: name.trim() || undefined,
        district: district || undefined,
        taluka: taluka || "",
        village: effectiveVillage || "",
        preferred_language: preferredLang,
        crops: selectedCrops,
        farm_name: farmName.trim() || undefined,
        land_area_acres: numericAcres,
        soil_type: soilType || undefined,
        irrigation_source: irrigationSource || undefined,
        cropping_season: croppingSeason || undefined,
        preferred_apmc: preferredApmc,
      })

      if (typeof window !== "undefined") {
        const oldRaw = localStorage.getItem("krishimitra_user")
        let oldObj: any = {}
        try {
          if (oldRaw) oldObj = JSON.parse(oldRaw)
        } catch {}

        const nextUser = {
          ...oldObj,
          id: updated.id,
          phone: updated.phone,
          name: updated.name,
          role: updated.role,
          district: updated.district,
          taluka: updated.taluka,
          village: updated.village || effectiveVillage,
          preferred_language: updated.preferred_language,
          crops: updated.crops || selectedCrops,
          primary_crop: (updated.crops && updated.crops[0]) || selectedCrops[0] || "",
          farm: updated.farm,
        }
        localStorage.setItem("krishimitra_user", JSON.stringify(nextUser))
        localStorage.setItem(
          "krishimitra_weather_place",
          JSON.stringify({
            district: updated.district || district,
            taluka: updated.taluka || taluka || "",
            village: updated.village || effectiveVillage || "",
          })
        )
        window.dispatchEvent(new Event("profileUpdated"))
      }

      if (preferredLang !== lang) {
        setLanguage(preferredLang)
      }
      if (updated?.regional_desk) setRegionalDesk(updated.regional_desk)
      setSaveSuccess(true)
    } catch (err: any) {
      setSaveErr(err?.message || "Failed to update farmer profile")
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || newPassword.length < 6) return
    setPwdLoading(true)
    setPwdMsg(null)
    try {
      await apiClient.changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setPwdMsg({
        ok: true,
        text:
          lang === "mr"
            ? "पासवर्ड यशस्वीरित्या बदलला गेला!"
            : lang === "hi"
              ? "पासवर्ड सफलतापूर्वक बदल दिया गया!"
              : "Password updated successfully!",
      })
    } catch (err: any) {
      setPwdMsg({
        ok: false,
        text: err?.message || "Could not update password",
      })
    } finally {
      setPwdLoading(false)
    }
  }

  const handleDeleteOpenChange = (open: boolean) => {
    if (deletingAccount && !open) return
    setDeleteOpen(open)
    if (!open) {
      setDeletePassword("")
      setDeleteConfirmText("")
      setDeleteErr(null)
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deletePassword || deleteConfirmText.trim().toUpperCase() !== "DELETE") return
    setDeletingAccount(true)
    setDeleteErr(null)
    try {
      await apiClient.deleteAccount(deletePassword, deleteConfirmText.trim())
      if (typeof window !== "undefined") {
        if ("speechSynthesis" in window) {
          try {
            window.speechSynthesis.cancel()
          } catch {}
        }
        const savedLang = localStorage.getItem("krishimitra_lang")
        Object.keys(localStorage)
          .filter((k) => k.startsWith("krishimitra_") && k !== "krishimitra_lang")
          .forEach((k) => localStorage.removeItem(k))
        if (savedLang) localStorage.setItem("krishimitra_lang", savedLang)
        window.dispatchEvent(new Event("profileUpdated"))
      }
      setDeleteOpen(false)
      router.replace("/login?deleted=1")
    } catch (err: any) {
      setDeleteErr(
        err?.message ||
          (lang === "mr"
            ? "खाते हटवणे अयशस्वी झाले. पासवर्ड तपासा."
            : lang === "hi"
              ? "खाता हटाना विफल रहा। कृपया पासवर्ड जांचें।"
              : "Failed to delete account. Please check your password.")
      )
    } finally {
      setDeletingAccount(false)
    }
  }

  const filteredSupportedCrops = useMemo(() => {
    const q = cropFilter.trim().toLowerCase()
    if (!q) return supportedCrops
    return supportedCrops.filter((c) => {
      const hay = `${c.label} ${c.value} ${c.key} ${c.search_text || ""}`.toLowerCase()
      return hay.includes(q)
    })
  }, [supportedCrops, cropFilter])

  const completenessPct = useMemo(() => {
    const checks = [
      Boolean(name.trim()),
      Boolean(district),
      Boolean(taluka),
      Boolean(village || customVillage),
      Boolean(farmName.trim()),
      Number(landAreaAcres) > 0,
      Boolean(soilType),
      Boolean(irrigationSource),
      Boolean(croppingSeason),
      selectedCrops.length > 0,
    ]
    return Math.round((checks.filter(Boolean).length / checks.length) * 100)
  }, [name, district, taluka, village, customVillage, farmName, landAreaAcres, soilType, irrigationSource, croppingSeason, selectedCrops])

  const initials = (name || "KM")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  const parsedArea = parseFloat(landAreaAcres)
  const hectares = Number.isFinite(parsedArea) && parsedArea > 0 ? (parsedArea * 0.404686).toFixed(2) : null
  const guntha = Number.isFinite(parsedArea) && parsedArea > 0 ? Math.round(parsedArea * 40) : null

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-36 rounded-2xl" />
            <div className="grid lg:grid-cols-2 gap-6">
              <Skeleton className="h-80 rounded-2xl" />
              <Skeleton className="h-80 rounded-2xl" />
            </div>
          </div>
        ) : (
          <>
            {/* Top Profile Summary Hero */}
            <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background">
              <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold shadow-sm shrink-0">
                    {initials || "KM"}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-xl sm:text-2xl font-bold text-foreground">{name}</h1>
                      {role && (
                        <Badge variant="outline" className="capitalize border-primary/40 text-primary text-xs">
                          {role}
                        </Badge>
                      )}
                      {phone && (
                        <Badge variant="secondary" className="text-xs gap-1">
                          <Phone className="w-3 h-3" />
                          {phone}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3.5 h-3.5 text-primary" />
                      <span>
                        {[village === "__other__" ? customVillage : village, taluka, district].filter(Boolean).join(", ") || "—"}
                      </span>
                      {createdAt && (
                        <span className="inline-flex items-center gap-1 ml-2 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {lang === "mr" ? "सदस्य:" : lang === "hi" ? "सदस्य:" : "Joined:"} {formatDate(createdAt, lang)}
                        </span>
                      )}
                    </p>
                    {regionalDesk?.agro_zone && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                        {regionalDesk.agro_zone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Profile Completeness Meter + Quick Save */}
                <div className="min-w-[230px] space-y-2 bg-background/80 p-3.5 rounded-xl border border-border/60">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>
                      {lang === "mr" ? "प्रोफाइल पूर्णता" : lang === "hi" ? "प्रोफ़ाइल पूर्णता" : "Profile Completeness"}
                    </span>
                    <span className="text-primary">{completenessPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${completenessPct}%` }}
                    />
                  </div>
                  <Button type="submit" form="farmer-profile-form" size="sm" disabled={saving} className="w-full h-8 text-xs gap-1.5">
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : saveSuccess ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                    {saveSuccess
                      ? lang === "mr" ? "सेव्ह झाले ✓" : lang === "hi" ? "सेव हो गया ✓" : "Saved ✓"
                      : lang === "mr" ? "प्रोफाइल जतन करा" : lang === "hi" ? "प्रोफ़ाइल सहेजें" : "Save Profile"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {saveSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "mr"
                    ? "शेतकरी आणि शेताची माहिती यशस्वीरित्या सेव्ह झाली!"
                    : lang === "hi"
                      ? "किसान और खेत की जानकारी सफलतापूर्वक सेव हो गई!"
                      : "Farmer & Farm profile saved and synced across the portal!"}
                </span>
              </div>
            )}

            {saveErr && (
              <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{saveErr}</span>
              </div>
            )}

            <form id="farmer-profile-form" onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* 1. Identity & Location */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <User className="w-4 h-4 text-primary" />
                      {lang === "mr" ? "शेतकरी माहिती व नेमके ठिकाण" : lang === "hi" ? "किसान विवरण व सटीक स्थान" : "Identity & Pinpoint Farm Location"}
                    </CardTitle>
                    <CardDescription>
                      {lang === "mr"
                        ? "हवामान, APMC दर आणि KVK मार्गदर्शनासाठी अचूक गाव व तालुका निवडा."
                        : lang === "hi"
                          ? "मौसम, मंडी भाव और KVK सलाह के लिए सटीक गाँव और तालुका चुनें।"
                          : "Used automatically across Live Weather, Mandi APMC, Advisory & Consultation."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          {lang === "mr" ? "पूर्ण नाव" : lang === "hi" ? "पूरा नाम" : "Full Name"}
                        </label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} required />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          {lang === "mr" ? "मोबाईल नंबर (सत्यापित)" : lang === "hi" ? "मोबाइल नंबर (सत्यापित)" : "Mobile Number (Verified)"}
                        </label>
                        <Input value={phone} disabled className="bg-muted/60 cursor-not-allowed" />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold">
                        {lang === "mr" ? "पसंतीची भाषा" : lang === "hi" ? "पसंदीदा भाषा" : "Preferred App Language"}
                      </label>
                      <Select value={preferredLang} onValueChange={(v) => setPreferredLang(v as Language)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mr">मराठी (Marathi)</SelectItem>
                          <SelectItem value="hi">हिंदी (Hindi)</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-semibold text-muted-foreground">
                        {lang === "mr" ? "जिल्हा / तालुका / गाव" : lang === "hi" ? "जिला / तालुका / गाँव" : "District / Taluka / Village"}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={handleAutoDetectGps}
                        disabled={gpsDetecting}
                      >
                        {gpsDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Crosshair className="w-3 h-3 text-primary" />}
                        {lang === "mr" ? "GPS ने निवडा" : lang === "hi" ? "GPS से पहचानें" : "Auto-Detect GPS"}
                      </Button>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          {lang === "mr" ? "जिल्हा" : lang === "hi" ? "जिला" : "District"}
                        </label>
                        <Select value={district} onValueChange={handleDistrictChange}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="District" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {districtsList.map((d) => (
                              <SelectItem key={d.key} value={d.name}>
                                {(d as any)[lang] || d.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          {lang === "mr" ? "तालुका" : lang === "hi" ? "तालुका" : "Taluka"}
                        </label>
                        <Select value={taluka} onValueChange={(v) => { setTaluka(v); setVillage("") }}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select Taluka" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {taluka && !talukasList.includes(taluka) && (
                              <SelectItem key={`cur-t-${taluka}`} value={taluka}>{taluka}</SelectItem>
                            )}
                            {talukasList.map((tk) => (
                              <SelectItem key={tk} value={tk}>
                                {tk}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          {lang === "mr" ? "गाव" : lang === "hi" ? "गाँव" : "Village"}
                        </label>
                        <Select value={village} onValueChange={setVillage}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select Village" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {village && village !== "__other__" && !villagesList.includes(village) && (
                              <SelectItem key={`cur-v-${village}`} value={village}>{village}</SelectItem>
                            )}
                            {villagesList.map((vg) => (
                              <SelectItem key={vg} value={vg}>
                                {vg}
                              </SelectItem>
                            ))}
                            <SelectItem key="__other__" value="__other__">
                              {lang === "mr" ? "इतर गाव लिहा..." : lang === "hi" ? "अन्य गाँव लिखें..." : "Other village..."}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {village === "__other__" && (
                      <Input
                        value={customVillage}
                        onChange={(e) => setCustomVillage(e.target.value)}
                        placeholder={lang === "mr" ? "तुमच्या गावाचे नाव लिहा" : lang === "hi" ? "अपने गाँव का नाम लिखें" : "Enter your village name"}
                      />
                    )}
                  </CardContent>
                </Card>

                {/* 2. Farm Land, Soil, Irrigation & Preferred APMC */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Layers className="w-4 h-4 text-primary" />
                      {lang === "mr" ? "शेत जमीन, माती, सिंचन व मंडी" : lang === "hi" ? "खेत, मिट्टी, सिंचाई और मंडी" : "Farm Specs, Soil, Irrigation & APMC"}
                    </CardTitle>
                    <CardDescription>
                      {lang === "mr"
                        ? "एकरी खत मात्रा, सिंचन सल्ला व मंडी प्राधान्य यासाठी वापरले जाते."
                        : lang === "hi"
                          ? "खाद की मात्रा, सिंचाई सलाह और मंडी प्राथमिकता के लिए उपयोगी।"
                          : "Powers acreage fertilizer totals, irrigation advice & preferred Mandi."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          {lang === "mr" ? "शेताचे / बागेचे नाव" : lang === "hi" ? "खेत / बगीचे का नाम" : "Farm / Orchard Name"}
                        </label>
                        <Input
                          value={farmName}
                          onChange={(e) => setFarmName(e.target.value)}
                          placeholder={lang === "mr" ? "शेताचे नाव लिहा" : lang === "hi" ? "खेत का नाम लिखें" : "Enter farm / orchard name"}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold flex items-center justify-between">
                          <span>{lang === "mr" ? "एकूण क्षेत्र (एकर)" : lang === "hi" ? "कुल क्षेत्रफल (एकड़)" : "Land Area (Acres)"}</span>
                          {hectares && (
                            <span className="text-[11px] font-normal text-primary">≈ {hectares} ha · {guntha}R</span>
                          )}
                        </label>
                        <Input
                          type="number"
                          step="0.25"
                          min="0.25"
                          max="500"
                          value={landAreaAcres}
                          onChange={(e) => setLandAreaAcres(e.target.value)}
                          placeholder="0.0"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          {lang === "mr" ? "जमिनीचा प्रकार" : lang === "hi" ? "मिट्टी का प्रकार" : "Dominant Soil Type"}
                        </label>
                        <Select value={soilType} onValueChange={setSoilType}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={lang === "mr" ? "माती निवडा" : lang === "hi" ? "मिट्टी चुनें" : "Select soil type"} />
                          </SelectTrigger>
                          <SelectContent>
                            {soilType && !soilOptions.some((o) => o.value === soilType) && (
                              <SelectItem value={soilType}>{soilType}</SelectItem>
                            )}
                            {soilOptions.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-sky-500" />
                          {lang === "mr" ? "सिंचन स्रोत" : lang === "hi" ? "सिंचाई का स्रोत" : "Irrigation Source"}
                        </label>
                        <Select value={irrigationSource} onValueChange={setIrrigationSource}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={lang === "mr" ? "सिंचन निवडा" : lang === "hi" ? "सिंचाई चुनें" : "Select irrigation"} />
                          </SelectTrigger>
                          <SelectContent>
                            {irrigationSource && !irrigationOptions.some((o) => o.value === irrigationSource) && (
                              <SelectItem value={irrigationSource}>{irrigationSource}</SelectItem>
                            )}
                            {irrigationOptions.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          {lang === "mr" ? "मुख्य हंगाम / बहार" : lang === "hi" ? "मुख्य सीजन / बहार" : "Season / Bahar Focus"}
                        </label>
                        <Select value={croppingSeason} onValueChange={setCroppingSeason}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={lang === "mr" ? "हंगाम निवडा" : lang === "hi" ? "सीजन चुनें" : "Select season"} />
                          </SelectTrigger>
                          <SelectContent>
                            {croppingSeason && !seasonOptions.some((o) => o.value === croppingSeason) && (
                              <SelectItem value={croppingSeason}>{croppingSeason}</SelectItem>
                            )}
                            {seasonOptions.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                          {lang === "mr" ? "आवडती APMC मंडी" : lang === "hi" ? "पसंदीदा APMC मंडी" : "Preferred APMC Market"}
                        </label>
                        <Select value={preferredApmc || "__all__"} onValueChange={(v) => setPreferredApmc(v === "__all__" ? "" : v)}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="All district markets" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            <SelectItem value="__all__">
                              {lang === "mr" ? "जिल्ह्यातील सर्व मंड्या" : lang === "hi" ? "जिले की सभी मंडियाँ" : "All District APMCs"}
                            </SelectItem>
                            {preferredApmc && !districtMarkets.includes(preferredApmc) && (
                              <SelectItem value={preferredApmc}>{preferredApmc}</SelectItem>
                            )}
                            {districtMarkets.map((mkt) => (
                              <SelectItem key={mkt} value={mkt}>
                                {mkt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {regionalDesk?.recommended_soil && (
                      <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/15 text-[11px] text-muted-foreground">
                        <strong className="text-foreground">
                          {lang === "mr" ? "प्रादेशिक माहिती:" : lang === "hi" ? "क्षेत्रीय नोट:" : "Zone Soil Profile:"}
                        </strong>{" "}
                        {regionalDesk.recommended_soil}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 3. Multi-Select Cultivated Crops (39 Supported Maharashtra Crops) */}
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Sprout className="w-4 h-4 text-primary" />
                        {lang === "mr" ? "तुमची पिके व फळबागा निवडा (६ पर्यंत)" : lang === "hi" ? "अपनी फसलें व बागवानी चुनें (अधिकतम 6)" : "Cultivated Crops & Orchards (Up to 6)"}
                      </CardTitle>
                      <CardDescription>
                        {lang === "mr"
                          ? "पहिले निवडलेले पीक तुमचे मुख्य पीक म्हणून मंडी, स्कॅनर आणि AI चॅटमध्ये दिसेल."
                          : lang === "hi"
                            ? "पहली चुनी गई फसल मंडी, स्कैनर और AI चैट में मुख्य फसल के रूप में दिखेगी।"
                            : "First crop is treated as your #1 primary crop across Mandi, Scanner & AI Chat."}
                      </CardDescription>
                    </div>
                    <div className="relative sm:w-72 shrink-0">
                      <Input
                        value={cropFilter}
                        onChange={(e) => setCropFilter(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.preventDefault()
                        }}
                        placeholder={lang === "mr" ? "३९ पिके शोधा (उदा. संत्रा)..." : lang === "hi" ? "39 फसलें खोजें (जैसे संतरा)..." : "Search 39 crops (e.g. Orange)..."}
                        className="h-9 text-xs pr-8"
                      />
                      {cropFilter && (
                        <button
                          type="button"
                          onClick={() => setCropFilter("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                          aria-label="Clear crop filter"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Selected Crops Bar */}
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-xs font-semibold text-muted-foreground mr-1">
                      {lang === "mr" ? "निवडलेली पिके:" : lang === "hi" ? "चुनी गई फसलें:" : "Selected:"}
                    </span>
                    {selectedCrops.length === 0 ? (
                      <span className="text-xs text-muted-foreground italic">
                        {lang === "mr" ? "खालील यादीतून पिके निवडा" : lang === "hi" ? "नीचे दी गई सूची से चुनें" : "Click crops below to add"}
                      </span>
                    ) : (
                      selectedCrops.map((c, idx) => {
                        const meta = supportedCrops.find(
                          (sc) => sc.value.toLowerCase() === c.toLowerCase() || sc.key === c.toLowerCase()
                        )
                        return (
                          <Badge
                            key={c}
                            variant={idx === 0 ? "default" : "secondary"}
                            className="text-xs py-1 px-2.5 gap-1.5 cursor-pointer"
                            onClick={() => (idx > 0 ? makePrimaryCrop(c) : toggleCrop(c))}
                            title={idx === 0 ? "Click to remove" : "Click to set as #1 primary crop"}
                          >
                            {idx === 0 && <Sparkles className="w-3 h-3" />}
                            {idx === 0 ? `#1 ${meta?.label || c}` : meta?.label || c}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleCrop(c)
                              }}
                              className="ml-1 opacity-75 hover:opacity-100"
                            >
                              ×
                            </button>
                          </Badge>
                        )
                      })
                    )}
                  </div>

                  {/* All 39 Crops Selector */}
                  <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto p-1">
                    {supportedCrops.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">
                        {lang === "mr" ? "पिकांची यादी लोड होत आहे..." : lang === "hi" ? "फसलों की सूची लोड हो रही है..." : "Loading 39 Maharashtra crops..."}
                      </p>
                    ) : filteredSupportedCrops.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">
                        {lang === "mr" ? `"${cropFilter}" साठी कोणतेही पीक सापडले नाही.` : lang === "hi" ? `"${cropFilter}" के लिए कोई फसल नहीं मिली।` : `No crops match "${cropFilter}".`}
                      </p>
                    ) : (
                      filteredSupportedCrops.map((c) => {
                        const active = selectedCrops.some((sc) => sameCrop(sc, c.value, c.key))
                        return (
                          <Button
                            key={c.key}
                            type="button"
                            size="sm"
                            variant={active ? "default" : "outline"}
                            onClick={() => toggleCrop(c.value, c.key)}
                            className="h-8 text-xs rounded-full"
                          >
                            {c.label}
                          </Button>
                        )
                      })
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={saving} className="gap-2 px-6">
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saveSuccess ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                      {saveSuccess
                        ? lang === "mr" ? "सेव्ह झाले ✓" : lang === "hi" ? "सेव हो गया ✓" : "Saved ✓"
                        : lang === "mr" ? "प्रोफाइल जतन करा" : lang === "hi" ? "प्रोफ़ाइल सहेजें" : "Save Profile"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </form>

            {/* 4. Regional KVK Desk + Account Security */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    {lang === "mr" ? "प्रादेशिक KVK आणि कृषी विद्यापीठ मदत" : lang === "hi" ? "क्षेत्रीय KVK व कृषि विश्वविद्यालय सहायता" : "Regional KVK & University Support"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {regionalDesk?.agro_zone && (
                    <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
                      <p className="font-semibold text-foreground">{regionalDesk.district_label || district}</p>
                      <p className="text-muted-foreground">{regionalDesk.agro_zone}</p>
                    </div>
                  )}
                  {regionalDesk?.kvk_helpline && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/50">
                      <span className="flex items-center gap-2 font-medium">
                        <PhoneCall className="w-4 h-4 text-primary" />
                        {lang === "mr" ? "किसान कॉल सेंटर (टोल-फ्री)" : lang === "hi" ? "किसान कॉल सेंटर (टोल-फ्री)" : "Kisan Call Centre (Toll-Free)"}
                      </span>
                      <Badge variant="outline" className="font-mono">
                        {regionalDesk.kvk_helpline}
                      </Badge>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-primary" />
                    {lang === "mr" ? "पासवर्ड बदला (खाते सुरक्षा)" : lang === "hi" ? "पासवर्ड बदलें (खाता सुरक्षा)" : "Account Security (Change Password)"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handlePasswordChange} className="space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder={lang === "mr" ? "सध्याचा पासवर्ड" : lang === "hi" ? "वर्तमान पासवर्ड" : "Current password"}
                        required
                      />
                      <Input
                        type="password"
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={lang === "mr" ? "नवीन पासवर्ड (किमान ६ अक्षरे)" : lang === "hi" ? "नया पासवर्ड (न्यूनतम 6 अक्षर)" : "New password (min 6 chars)"}
                        required
                      />
                    </div>
                    {pwdMsg && (
                      <p className={`text-xs font-medium ${pwdMsg.ok ? "text-emerald-600" : "text-destructive"}`}>
                        {pwdMsg.text}
                      </p>
                    )}
                    <Button type="submit" variant="outline" size="sm" disabled={pwdLoading} className="gap-1.5">
                      {pwdLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {lang === "mr" ? "पासवर्ड अपडेट करा" : lang === "hi" ? "पासवर्ड अपडेट करें" : "Update Password"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* 5. Danger Zone — Permanent Account Deletion */}
            <Card className="border-destructive/35 bg-destructive/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-destructive">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  {lang === "mr"
                    ? "खाते कायमचे हटवा (Danger Zone)"
                    : lang === "hi"
                      ? "खाता स्थायी रूप से हटाएं (Danger Zone)"
                      : "Permanent Account Deletion (Danger Zone)"}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {lang === "mr"
                    ? "तुमचे खाते हटवल्यास तुमचे शेत प्रोफाइल, सर्व पीक रोग स्कॅन, मृदा आरोग्य पत्रिका, पीक शिफारशी, AI चॅट इतिहास आणि कृषी सल्ला नोंदी कायमच्या नष्ट होतील. ही क्रिया परत फिरवता येत नाही."
                    : lang === "hi"
                      ? "अपना खाता हटाने पर आपकी खेत प्रोफ़ाइल, सभी रोग स्कैन, मृदा स्वास्थ्य कार्ड, फसल अनुशंसाएं, AI चैट इतिहास और परामर्श टिकट स्थायी रूप से मिट जाएंगे। इसे वापस नहीं लाया जा सकता।"
                      : "Permanently erases your farmer account, farm profile, disease scans, soil health records, crop advisories, AI chat history, and consultation tickets. This action cannot be undone."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-0">
                <p className="text-xs text-muted-foreground">
                  {lang === "mr"
                    ? `खाते: ${name || ""} (${phone || ""})`
                    : lang === "hi"
                      ? `खाता: ${name || ""} (${phone || ""})`
                      : `Account: ${name || ""} (${phone || ""})`}
                </p>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                  className="gap-1.5 w-full sm:w-auto shrink-0 scroll-mb-24"
                >
                  <Trash2 className="w-4 h-4" />
                  {lang === "mr"
                    ? "माझे खाते कायमचे हटवा"
                    : lang === "hi"
                      ? "मेरा खाता स्थायी रूप से हटाएं"
                      : "Delete Account Permanently"}
                </Button>
              </CardContent>
            </Card>

            <AlertDialog open={deleteOpen} onOpenChange={handleDeleteOpenChange}>
              <AlertDialogContent>
                <form onSubmit={handleDeleteAccount} className="space-y-4">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                      <ShieldAlert className="w-5 h-5 shrink-0" />
                      {lang === "mr"
                        ? "तुमचे खाते कायमचे हटवायचे आहे का?"
                        : lang === "hi"
                          ? "क्या आप अपना खाता स्थायी रूप से हटाना चाहते हैं?"
                          : "Delete Your Account Permanently?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-xs leading-relaxed">
                      {lang === "mr"
                        ? `खाते (${phone}) मधील सर्व डेटा कायमचा मिटवला जाईल. पुष्टी करण्यासाठी तुमचा पासवर्ड टाका आणि खाली DELETE टाइप करा.`
                        : lang === "hi"
                          ? `खाते (${phone}) से जुड़ा पूरा डेटा हमेशा के लिए मिटा दिया जाएगा। पुष्टि के लिए अपना पासवर्ड डालें और नीचे DELETE लिखें।`
                          : `All farm data linked to ${phone} will be permanently removed and cannot be recovered. Enter your password and type DELETE below to confirm.`}
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label htmlFor="delete-acct-password" className="text-xs font-semibold text-foreground">
                        {lang === "mr" ? "सध्याचा पासवर्ड" : lang === "hi" ? "वर्तमान पासवर्ड" : "Current Password"}
                      </label>
                      <Input
                        id="delete-acct-password"
                        type="password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder={lang === "mr" ? "पासवर्ड टाका" : lang === "hi" ? "पासवर्ड दर्ज करें" : "Enter your password"}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="delete-acct-confirm" className="text-xs font-semibold text-foreground">
                        {lang === "mr"
                          ? "पुष्टीसाठी DELETE टाइप करा"
                          : lang === "hi"
                            ? "पुष्टि के लिए DELETE लिखें"
                            : "Type DELETE to confirm"}
                      </label>
                      <Input
                        id="delete-acct-confirm"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder="DELETE"
                        autoComplete="off"
                        required
                      />
                    </div>

                    {deleteErr && (
                      <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive font-medium flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{deleteErr}</span>
                      </div>
                    )}
                  </div>

                  <AlertDialogFooter>
                    <AlertDialogCancel type="button" disabled={deletingAccount}>
                      {lang === "mr" ? "रद्द करा" : lang === "hi" ? "रद्द करें" : "Cancel"}
                    </AlertDialogCancel>
                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={
                        deletingAccount ||
                        !deletePassword ||
                        deleteConfirmText.trim().toUpperCase() !== "DELETE"
                      }
                      className="gap-1.5"
                    >
                      {deletingAccount ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                      {deletingAccount
                        ? lang === "mr"
                          ? "हटवत आहे..."
                          : lang === "hi"
                            ? "हटाया जा रहा है..."
                            : "Deleting..."
                        : lang === "mr"
                          ? "कायमचे हटवा"
                          : lang === "hi"
                            ? "स्थायी रूप से हटाएं"
                            : "Confirm Permanent Delete"}
                    </Button>
                  </AlertDialogFooter>
                </form>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
