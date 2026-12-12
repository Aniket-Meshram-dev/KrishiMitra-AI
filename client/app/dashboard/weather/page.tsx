"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ErrorState } from "@/components/ui/error-state"
import { Skeleton } from "@/components/ui/skeleton"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Cloud,
  Sun,
  Moon,
  CloudSun,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Wind,
  Droplets,
  Gauge,
  MapPin,
  Calendar,
  Leaf,
  RefreshCw,
  LocateFixed,
  ShieldAlert,
  Check,
  ChevronsUpDown,
  Loader2,
  X,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"
import { formatDate } from "@/lib/i18n"
import { MAHARASHTRA_DISTRICTS_LIST } from "@/lib/maharashtra-districts"

interface VillageOption {
  name: string
  lat?: number | null
  lon?: number | null
}

function WeatherGlyph({ icon, className }: { icon?: string; className?: string }) {
  switch (icon) {
    case "moon":
      return <Moon className={cn("text-indigo-400", className)} />
    case "cloud-sun":
    case "cloud-moon":
      return <CloudSun className={cn("text-amber-400", className)} />
    case "cloud":
      return <Cloud className={cn("text-slate-400", className)} />
    case "cloud-fog":
      return <CloudFog className={cn("text-slate-400", className)} />
    case "cloud-drizzle":
      return <CloudDrizzle className={cn("text-sky-400", className)} />
    case "cloud-rain":
      return <CloudRain className={cn("text-blue-500", className)} />
    case "cloud-lightning":
      return <CloudLightning className={cn("text-purple-500", className)} />
    default:
      return <Sun className={cn("text-amber-400", className)} />
  }
}

export default function WeatherPage() {
  const router = useRouter()
  const { t, language } = useLanguage()

  const [districts, setDistricts] = useState<any[]>(MAHARASHTRA_DISTRICTS_LIST)
  const [talukas, setTalukas] = useState<string[]>([])
  const [villages, setVillages] = useState<VillageOption[]>([])
  const [talukasLoading, setTalukasLoading] = useState(false)
  const [villagesLoading, setVillagesLoading] = useState(false)

  const [selectedDistrict, setSelectedDistrict] = useState<string>("")
  const [selectedTaluka, setSelectedTaluka] = useState<string>("")
  const [selectedVillage, setSelectedVillage] = useState<string>("")

  const [distOpen, setDistOpen] = useState(false)
  const [talukaOpen, setTalukaOpen] = useState(false)
  const [villageOpen, setVillageOpen] = useState(false)
  const [talukaQuery, setTalukaQuery] = useState("")
  const [villageQuery, setVillageQuery] = useState("")
  const [directoryNotice, setDirectoryNotice] = useState<string | null>(null)
  const [gpsNotice, setGpsNotice] = useState<string | null>(null)

  const [locationMode, setLocationMode] = useState<"detecting" | "gps" | "manual">("detecting")
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null)
  const [liveWeather, setLiveWeather] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)

  const requestSeqRef = useRef(0)
  const initializedRef = useRef(false)
  const watchIdRef = useRef<number | null>(null)
  const watchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const profilePlaceRef = useRef<{ district: string; taluka: string; village: string }>({
    district: "Nashik",
    taluka: "",
    village: "",
  })
  const savedPlaceRef = useRef<{ district: string; taluka: string; village: string }>({
    district: "Nashik",
    taluka: "",
    village: "",
  })

  const clearGeoWatch = useCallback(() => {
    if (watchTimerRef.current) {
      clearTimeout(watchTimerRef.current)
      watchTimerRef.current = null
    }
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearGeoWatch()
      initializedRef.current = false
    }
  }, [clearGeoWatch])

  const persistWeatherPlace = (district: string, taluka: string, village: string) => {
    savedPlaceRef.current = { district, taluka, village }
    if (typeof window === "undefined") return
    try {
      localStorage.setItem("krishimitra_weather_place", JSON.stringify({ district, taluka, village }))
    } catch {}
  }

  const loadTalukasFor = useCallback(
    async (district: string, ensureTaluka?: string) => {
      if (!district) {
        setTalukas([])
        return
      }
      setTalukasLoading(true)
      try {
        const res = await apiClient.getTalukas(district)
        if (res?.errorStatus === 404) {
          setDirectoryNotice(
            language === "mr"
              ? "बॅकएंड सर्व्हर जुन्या आवृत्तीवर चालू आहे — सर्व तालुके व गावे लोड करण्यासाठी पोर्ट 8000 वर uvicorn रीस्टार्ट करा."
              : language === "hi"
              ? "बैकएंड सर्वर पुराने संस्करण पर चल रहा है — सभी तहसील व गाँव लोड करने के लिए पोर्ट 8000 पर uvicorn रीस्टार्ट करें।"
              : "Backend server needs a restart on port 8000 to load the Taluka/Village directory — you can still type any name manually below."
          )
        } else if (res?.errorStatus) {
          setDirectoryNotice(
            language === "mr"
              ? "तालुका यादी लोड झाली नाही; तुम्ही स्वतःचे नाव टाइप करू शकता."
              : language === "hi"
              ? "तहसील सूची लोड नहीं हुई; आप अपना नाम मैन्युअल रूप से टाइप कर सकते हैं।"
              : "Could not load Taluka list from backend — you can still type your Taluka name manually."
          )
        } else {
          setDirectoryNotice(null)
        }
        const list: string[] = Array.isArray(res?.talukas) ? [...res.talukas] : []
        if (ensureTaluka && !list.some((x) => x.toLowerCase() === ensureTaluka.toLowerCase())) {
          list.unshift(ensureTaluka)
        }
        setTalukas(list)
      } catch {
        setTalukas(ensureTaluka ? [ensureTaluka] : [])
      } finally {
        setTalukasLoading(false)
      }
    },
    [language]
  )

  const loadVillagesFor = useCallback(
    async (district: string, taluka: string, ensureVillage?: string) => {
      if (!district || !taluka) {
        setVillages([])
        return
      }
      setVillagesLoading(true)
      try {
        const res = await apiClient.getVillages(district, taluka)
        if (res?.errorStatus === 404) {
          setDirectoryNotice(
            language === "mr"
              ? "बॅकएंड सर्व्हर जुन्या आवृत्तीवर चालू आहे — सर्व तालुके व गावे लोड करण्यासाठी पोर्ट 8000 वर uvicorn रीस्टार्ट करा."
              : language === "hi"
              ? "बैकएंड सर्वर पुराने संस्करण पर चल रहा है — सभी तहसील व गाँव लोड करने के लिए पोर्ट 8000 पर uvicorn रीस्टार्ट करें।"
              : "Backend server needs a restart on port 8000 to load the Taluka/Village directory — you can still type any village name manually below."
          )
        }
        const list: VillageOption[] = Array.isArray(res?.villages) ? [...res.villages] : []
        if (ensureVillage && !list.some((v) => v.name.toLowerCase() === ensureVillage.toLowerCase())) {
          list.unshift({ name: ensureVillage, lat: null, lon: null })
        }
        setVillages(list)
      } catch {
        setVillages(ensureVillage ? [{ name: ensureVillage, lat: null, lon: null }] : [])
      } finally {
        setVillagesLoading(false)
      }
    },
    [language]
  )

  const fetchWeather = useCallback(
    async (
      district: string,
      opts: {
        lat?: number
        lon?: number
        taluka?: string
        village?: string
        forceRefresh?: boolean
        syncFromGps?: boolean
      } = {}
    ) => {
      const seq = ++requestSeqRef.current
      setLoading(true)
      setFetchError(false)
      try {
        const w = await apiClient.getWeather(
          district || "Nashik",
          opts.lat,
          opts.lon,
          language,
          opts.forceRefresh ?? true,
          opts.lat === undefined ? opts.taluka : undefined,
          opts.lat === undefined ? opts.village : undefined
        )
        if (seq !== requestSeqRef.current) return
        setLiveWeather(w)
        if (opts.syncFromGps && w?.canonical_district) {
          const detDist = w.canonical_district
          const detTal = w.detected_taluka || ""
          const detVil = w.detected_village || ""
          setSelectedDistrict(detDist)
          setSelectedTaluka(detTal)
          setSelectedVillage(detVil)
          persistWeatherPlace(detDist, detTal, detVil)
          loadTalukasFor(detDist, detTal)
          if (detTal) loadVillagesFor(detDist, detTal, detVil)
        }
      } catch (e) {
        if (seq !== requestSeqRef.current) return
        console.warn("Weather service unreachable:", e)
        setFetchError(true)
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false)
        }
      }
    },
    [language, loadTalukasFor, loadVillagesFor]
  )

  const detectLocationAndLoad = useCallback(
    (explicitClick = false) => {
      clearGeoWatch()
      const saved = savedPlaceRef.current

      const loadSavedHierarchy = () => {
        setGpsCoords(null)
        setLocationMode("manual")
        setSelectedDistrict(saved.district)
        setSelectedTaluka(saved.taluka)
        setSelectedVillage(saved.village)
        loadTalukasFor(saved.district, saved.taluka)
        if (saved.taluka) loadVillagesFor(saved.district, saved.taluka, saved.village)
        fetchWeather(saved.district, {
          taluka: saved.taluka,
          village: saved.village,
          forceRefresh: true,
        })
      }

      // On auto-load, display saved District/Taluka/Village weather immediately (< 0.5s)
      // while checking GPS silently in background so page NEVER freezes on slow geolocation.
      if (!explicitClick) {
        loadSavedHierarchy()
      }

      if (typeof navigator === "undefined" || !navigator.geolocation) {
        if (explicitClick) loadSavedHierarchy()
        return
      }

      if (typeof window !== "undefined" && !window.isSecureContext) {
        if (explicitClick) {
          setGpsNotice(
            language === "mr"
              ? "ब्राउझर GPS साठी HTTPS (Vercel / Pinggy) आवश्यक आहे. सध्या जतन केलेले ठिकाण वापरत आहे."
              : language === "hi"
              ? "ब्राउज़र GPS के लिए HTTPS (Vercel / Pinggy) ज़रूरी है। अभी सहेजे गए स्थान का उपयोग कर रहे हैं।"
              : "Browser hardware GPS requires an HTTPS connection (Vercel / Pinggy). Using your selected village/district."
          )
          loadSavedHierarchy()
        }
        return
      }

      const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "")
      const gpsWatchMs = isMobileDevice ? (explicitClick ? 7500 : 4500) : (explicitClick ? 3600 : 2000)
      const instantLockMeters = isMobileDevice ? 500 : 250

      if (explicitClick) {
        setGpsNotice(null)
        setLocationMode("detecting")
        setLoading(true)
      }

      let bestPos: GeolocationPosition | null = null
      let lastGeoErrCode: number | null = null
      let settled = false
      const maxAcceptedAccuracyMeters = explicitClick ? 25000 : 5000

      const buildGpsUnavailableMessage = () => {
        if (lastGeoErrCode === 1) {
          return language === "mr"
            ? "ब्राउझरमध्ये लोकेशन परवानगी बंद आहे. कृपया साइट सेटिंग्जमधून Location Allow करा किंवा खालील यादीतून जिल्हा/तालुका/गाव निवडा."
            : language === "hi"
            ? "ब्राउज़र में लोकेशन अनुमति बंद है। कृपया साइट सेटिंग्स से Location Allow करें या नीचे से ज़िला/तहसील/गाँव चुनें।"
            : "Browser location permission is blocked. Allow location access in browser settings or pick your District / Taluka / Village below."
        }
        if (bestPos && (bestPos.coords.accuracy ?? 99999) > maxAcceptedAccuracyMeters) {
          const km = Math.round((bestPos.coords.accuracy ?? 0) / 1000)
          return language === "mr"
            ? `हे डिव्हाइस GPS ऐवजी अंदाजे नेटवर्क/ISP लोकेशन (±${km} किमी) देत आहे. अचूक हवामानासाठी खाली तुमचा जिल्हा/तालुका/गाव निवडा किंवा फोन GPS वापरा.`
            : language === "hi"
            ? `यह डिवाइस GPS के बजाय अनुमानित नेटवर्क/ISP लोकेशन (±${km} किमी) दे रहा है। सटीक मौसम के लिए नीचे अपना ज़िला/तहसील/गाँव चुनें या फ़ोन GPS उपयोग करें।`
            : `This device returned a coarse network/ISP estimate (±${km} km) instead of hardware GPS. Select your District / Taluka / Village below or use phone GPS.`
        }
        return language === "mr"
          ? "या डिव्हाइसवरून अचूक GPS सिग्नल मिळाला नाही. कृपया खाली तुमचा जिल्हा/तालुका/गाव निवडा."
          : language === "hi"
          ? "इस डिवाइस से सटीक GPS सिग्नल नहीं मिला। कृपया नीचे अपना ज़िला/तहसील/गाँव चुनें।"
          : "Accurate GPS signal unavailable on this device. Please select your District / Taluka / Village below."
      }

      const finishGeo = () => {
        if (settled) return
        settled = true
        clearGeoWatch()
        if (bestPos && (bestPos.coords.accuracy ?? 99999) <= maxAcceptedAccuracyMeters) {
          const coords = { lat: bestPos.coords.latitude, lon: bestPos.coords.longitude }
          const acc = typeof bestPos.coords.accuracy === "number" ? Math.round(bestPos.coords.accuracy) : null
          setGpsNotice(null)
          setGpsCoords(coords)
          setGpsAccuracyMeters(acc)
          setLocationMode("gps")
          fetchWeather(saved.district, {
            lat: coords.lat,
            lon: coords.lon,
            forceRefresh: true,
            syncFromGps: true,
          })
        } else if (explicitClick) {
          setGpsAccuracyMeters(null)
          setGpsNotice(buildGpsUnavailableMessage())
          loadSavedHierarchy()
        }
      }

      let fallbackTriggered = false
      const tryCoarseFallbackOrFinish = () => {
        if (settled || bestPos || !explicitClick || fallbackTriggered || lastGeoErrCode === 1) {
          finishGeo()
          return
        }
        fallbackTriggered = true
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!bestPos || (pos.coords.accuracy ?? 99999) < (bestPos.coords.accuracy ?? 99999)) {
                bestPos = pos
              }
              finishGeo()
            },
            (err) => {
              lastGeoErrCode = err?.code ?? lastGeoErrCode
              finishGeo()
            },
            { enableHighAccuracy: false, maximumAge: 60000, timeout: 2500 }
          )
        } catch {
          finishGeo()
        }
      }

      try {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            if (!bestPos || (pos.coords.accuracy ?? 99999) < (bestPos.coords.accuracy ?? 99999)) {
              bestPos = pos
            }
            if ((pos.coords.accuracy ?? 99999) <= instantLockMeters) {
              finishGeo()
            }
          },
          (err) => {
            lastGeoErrCode = err?.code ?? null
            tryCoarseFallbackOrFinish()
          },
          {
            enableHighAccuracy: true,
            maximumAge: explicitClick ? 15000 : 0,
            timeout: isMobileDevice ? 8500 : (explicitClick ? 4500 : 4000),
          }
        )
        watchTimerRef.current = setTimeout(tryCoarseFallbackOrFinish, gpsWatchMs)
      } catch {
        finishGeo()
      }
    },
    [clearGeoWatch, fetchWeather, loadTalukasFor, loadVillagesFor]
  )

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("tab") === "mandi") {
        router.replace("/dashboard/mandi")
        return
      }

      let initDist = "Nashik"
      let initTal = ""
      let initVil = ""

      let profDist = "Nashik"
      let profTal = ""
      const stored = localStorage.getItem("krishimitra_user")
      if (stored) {
        try {
          const u = JSON.parse(stored)
          if (u?.district) {
            initDist = u.district
            profDist = u.district
          }
          if (u?.taluka) {
            initTal = u.taluka
            profTal = u.taluka
          }
        } catch {}
      }
      profilePlaceRef.current = { district: profDist, taluka: profTal, village: "" }
      const savedPlace = localStorage.getItem("krishimitra_weather_place")
      if (savedPlace) {
        try {
          const sp = JSON.parse(savedPlace)
          if (sp?.district) initDist = sp.district
          if (typeof sp?.taluka === "string") initTal = sp.taluka
          if (typeof sp?.village === "string") initVil = sp.village
        } catch {}
      }

      savedPlaceRef.current = { district: initDist, taluka: initTal, village: initVil }
      setSelectedDistrict(initDist)
      setSelectedTaluka(initTal)
      setSelectedVillage(initVil)
    }

    apiClient
      .getDistricts()
      .then((res) => {
        if (res?.districts?.length) setDistricts(res.districts)
      })
      .catch(() => {})

    if (!initializedRef.current) {
      initializedRef.current = true
      detectLocationAndLoad(false)
    }
  }, [router, detectLocationAndLoad])

  const prevLangRef = useRef(language)
  useEffect(() => {
    if (prevLangRef.current === language) return
    prevLangRef.current = language
    if (locationMode === "gps" && gpsCoords) {
      fetchWeather(selectedDistrict || savedPlaceRef.current.district, {
        lat: gpsCoords.lat,
        lon: gpsCoords.lon,
        forceRefresh: true,
        syncFromGps: true,
      })
    } else if (selectedDistrict) {
      fetchWeather(selectedDistrict, {
        taluka: selectedTaluka,
        village: selectedVillage,
        forceRefresh: true,
      })
    }
  }, [language, locationMode, gpsCoords, selectedDistrict, selectedTaluka, selectedVillage, fetchWeather])

  const handleSelectDistrict = (districtName: string) => {
    setDistOpen(false)
    setGpsNotice(null)
    setTalukaQuery("")
    setVillageQuery("")
    setGpsCoords(null)
    setLocationMode("manual")
    setSelectedDistrict(districtName)
    setSelectedTaluka("")
    setSelectedVillage("")
    setVillages([])
    persistWeatherPlace(districtName, "", "")
    loadTalukasFor(districtName)
    fetchWeather(districtName, { forceRefresh: true })
  }

  const handleSelectTaluka = (talukaName: string) => {
    setTalukaOpen(false)
    setGpsNotice(null)
    setTalukaQuery("")
    setVillageQuery("")
    const dist = selectedDistrict || savedPlaceRef.current.district
    setGpsCoords(null)
    setLocationMode("manual")
    setSelectedTaluka(talukaName)
    setSelectedVillage("")
    setVillages([])
    persistWeatherPlace(dist, talukaName, "")
    if (talukaName) loadVillagesFor(dist, talukaName)
    fetchWeather(dist, { taluka: talukaName, forceRefresh: true })
  }

  const handleSelectVillage = (villageName: string) => {
    setVillageOpen(false)
    setGpsNotice(null)
    setVillageQuery("")
    const dist = selectedDistrict || savedPlaceRef.current.district
    setGpsCoords(null)
    setLocationMode("manual")
    setSelectedVillage(villageName)
    persistWeatherPlace(dist, selectedTaluka, villageName)
    fetchWeather(dist, {
      taluka: selectedTaluka,
      village: villageName,
      forceRefresh: true,
    })
  }

  const handleResetToProfilePlace = () => {
    const prof = profilePlaceRef.current
    setGpsNotice(null)
    setGpsCoords(null)
    setLocationMode("manual")
    setSelectedDistrict(prof.district)
    setSelectedTaluka(prof.taluka)
    setSelectedVillage("")
    setVillages([])
    persistWeatherPlace(prof.district, prof.taluka, "")
    loadTalukasFor(prof.district, prof.taluka)
    if (prof.taluka) loadVillagesFor(prof.district, prof.taluka)
    fetchWeather(prof.district, { taluka: prof.taluka, forceRefresh: true })
  }

  const handleManualRefresh = () => {
    if (locationMode === "gps" && gpsCoords) {
      detectLocationAndLoad(false)
    } else if (selectedDistrict) {
      fetchWeather(selectedDistrict, {
        taluka: selectedTaluka,
        village: selectedVillage,
        forceRefresh: true,
      })
    }
  }

  const sprayBadgeStyle = (status?: string) => {
    if (status === "avoid") return "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
    if (status === "caution") return "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
    return "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
  }

  const fallbackDistLabel = t(`districts.${selectedDistrict}`, selectedDistrict) || "Nashik"
  const manualParts = [selectedVillage, selectedTaluka, fallbackDistLabel].filter(Boolean)
  const headerLocationLabel =
    liveWeather?.location_label || (manualParts.length ? manualParts.join(", ") : fallbackDistLabel)

  const districtOptions =
    districts.length > 0 ? districts : MAHARASHTRA_DISTRICTS_LIST

  const getDistrictDisplay = (dName: string) => {
    const found = districtOptions.find((d) => d.name === dName)
    if (found) return language === "mr" ? found.mr : language === "hi" ? found.hi : found.en
    return t(`districts.${dName}`, dName)
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Header & 3-Level Cascading Maharashtra Location Controls */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                {language === "mr"
                  ? "हवामान अंदाज व फवारणी सल्ला"
                  : language === "hi"
                  ? "मौसम पूर्वानुमान और छिड़काव सलाह"
                  : "Weather Forecast & Spray Advisory"}
              </h1>
              <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                <span>
                  {locationMode === "detecting" && !liveWeather
                    ? language === "mr"
                      ? "तुमचे अचूक स्थान शोधत आहे..."
                      : language === "hi"
                      ? "आपकी सटीक लोकेशन पहचानी जा रही है..."
                      : "Detecting your exact location..."
                    : `${headerLocationLabel}, Maharashtra`}
                </span>
                {locationMode === "gps" && gpsCoords && (
                  <Badge variant="secondary" className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                    <span>
                      GPS ({gpsCoords.lat.toFixed(3)}°, {gpsCoords.lon.toFixed(3)}°)
                      {gpsAccuracyMeters !== null
                        ? gpsAccuracyMeters < 1000
                          ? ` · ±${gpsAccuracyMeters}m`
                          : ` · ±${(gpsAccuracyMeters / 1000).toFixed(1)}km`
                        : ""}
                    </span>
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={locationMode === "gps" ? "default" : "outline"}
                size="sm"
                onClick={() => detectLocationAndLoad(true)}
                disabled={loading && locationMode === "detecting"}
              >
                <LocateFixed className="w-4 h-4 mr-1.5" />
                <span>
                  {language === "mr" ? "अचूक GPS शोधा" : language === "hi" ? "सटीक GPS खोजें" : "Auto-Detect GPS"}
                </span>
              </Button>
              <Button variant="outline" size="icon" onClick={handleManualRefresh} disabled={loading}>
                <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
              </Button>
            </div>
          </div>

          {/* District -> Taluka -> Village Cascading Selector Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-2xl border border-border bg-card/60">
            {/* 1. District (All 36) */}
            <Popover open={distOpen} onOpenChange={setDistOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="justify-between w-full h-10 text-xs font-medium">
                  <span className="truncate">
                    <span className="text-muted-foreground mr-1">
                      {language === "mr" ? "जिल्हा:" : language === "hi" ? "ज़िला:" : "District:"}
                    </span>
                    {selectedDistrict ? getDistrictDisplay(selectedDistrict) : "Nashik"}
                  </span>
                  <ChevronsUpDown className="ml-2 h-3.5 w-3.5 opacity-50 flex-shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-0" align="start">
                <Command>
                  <CommandInput
                    placeholder={
                      language === "mr" ? "जिल्हा शोधा..." : language === "hi" ? "ज़िला खोजें..." : "Search district..."
                    }
                  />
                  <CommandList>
                    <CommandEmpty>No district found.</CommandEmpty>
                    <CommandGroup>
                      {districtOptions.map((d: any) => {
                        const label = language === "mr" ? d.mr : language === "hi" ? d.hi : d.en
                        return (
                          <CommandItem
                            key={d.key}
                            value={`${d.en} ${d.mr} ${d.hi}`}
                            onSelect={() => handleSelectDistrict(d.name)}
                          >
                            <Check
                              className={cn("mr-2 h-3.5 w-3.5", selectedDistrict === d.name ? "opacity-100" : "opacity-0")}
                            />
                            <span>{label}</span>
                          </CommandItem>
                        )
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {/* 2. Taluka (All Talukas of Selected District) */}
            <Popover open={talukaOpen} onOpenChange={setTalukaOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  disabled={!selectedDistrict || talukasLoading}
                  className="justify-between w-full h-10 text-xs font-medium"
                >
                  <span className="truncate">
                    <span className="text-muted-foreground mr-1">
                      {language === "mr" ? "तालुका:" : language === "hi" ? "तहसील:" : "Taluka:"}
                    </span>
                    {talukasLoading
                      ? language === "mr"
                        ? "लोड होत आहे..."
                        : language === "hi"
                        ? "लोड हो रहा है..."
                        : "Loading..."
                      : selectedTaluka ||
                        (language === "mr" ? "सर्व / मुख्य केंद्र" : language === "hi" ? "सभी / मुख्यालय" : "All / District HQ")}
                  </span>
                  {talukasLoading ? (
                    <Loader2 className="ml-2 h-3.5 w-3.5 animate-spin flex-shrink-0" />
                  ) : (
                    <ChevronsUpDown className="ml-2 h-3.5 w-3.5 opacity-50 flex-shrink-0" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-0" align="start">
                <Command>
                  <CommandInput
                    value={talukaQuery}
                    onValueChange={setTalukaQuery}
                    placeholder={
                      language === "mr" ? "तालुका शोधा..." : language === "hi" ? "तहसील खोजें..." : "Search taluka..."
                    }
                  />
                  <CommandList>
                    <CommandEmpty>
                      {talukaQuery.trim() ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start text-xs"
                          onClick={() => handleSelectTaluka(talukaQuery.trim())}
                        >
                          <MapPin className="w-3.5 h-3.5 mr-1.5 text-primary" />
                          <span>Use &ldquo;{talukaQuery.trim()}&rdquo;</span>
                        </Button>
                      ) : (
                        <span>
                          {language === "mr" ? "तालुका सापडला नाही." : language === "hi" ? "तहसील नहीं मिली।" : "No taluka found."}
                        </span>
                      )}
                    </CommandEmpty>
                    <CommandGroup>
                      <CommandItem value="all-district-hq" onSelect={() => handleSelectTaluka("")}>
                        <Check className={cn("mr-2 h-3.5 w-3.5", !selectedTaluka ? "opacity-100" : "opacity-0")} />
                        <span>
                          {language === "mr" ? "सर्व / जिल्हा केंद्र" : language === "hi" ? "सभी / ज़िला मुख्यालय" : "All / District HQ"}
                        </span>
                      </CommandItem>
                      {talukas.map((tal) => (
                        <CommandItem
                          key={tal}
                          value={tal}
                          onSelect={() => handleSelectTaluka(tal)}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-3.5 w-3.5",
                              selectedTaluka.toLowerCase() === tal.toLowerCase() ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <span>{tal}</span>
                        </CommandItem>
                      ))}
                      {talukaQuery.trim() &&
                        !talukas.some((tal) => tal.toLowerCase() === talukaQuery.trim().toLowerCase()) && (
                          <CommandItem
                            value={talukaQuery.trim()}
                            onSelect={() => handleSelectTaluka(talukaQuery.trim())}
                          >
                            <MapPin className="mr-2 h-3.5 w-3.5 text-primary" />
                            <span>Use &ldquo;{talukaQuery.trim()}&rdquo;</span>
                          </CommandItem>
                        )}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {/* 3. Village (All Villages of Selected Taluka + Custom Hamlet Support) */}
            <Popover open={villageOpen} onOpenChange={setVillageOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  disabled={!selectedTaluka || villagesLoading}
                  className="justify-between w-full h-10 text-xs font-medium"
                >
                  <span className="truncate">
                    <span className="text-muted-foreground mr-1">
                      {language === "mr" ? "गाव:" : language === "hi" ? "गाँव:" : "Village:"}
                    </span>
                    {!selectedTaluka
                      ? language === "mr"
                        ? "प्रथम तालुका निवडा"
                        : language === "hi"
                        ? "पहले तहसील चुनें"
                        : "Select Taluka first"
                      : villagesLoading
                      ? language === "mr"
                        ? "गावे लोड होत आहेत..."
                        : language === "hi"
                        ? "गाँव लोड हो रहे हैं..."
                        : "Loading villages..."
                      : selectedVillage ||
                        (language === "mr" ? "सर्व / तालुका केंद्र" : language === "hi" ? "सभी / तहसील केंद्र" : "All / Taluka HQ")}
                  </span>
                  {villagesLoading ? (
                    <Loader2 className="ml-2 h-3.5 w-3.5 animate-spin flex-shrink-0" />
                  ) : (
                    <ChevronsUpDown className="ml-2 h-3.5 w-3.5 opacity-50 flex-shrink-0" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-0" align="start">
                <Command>
                  <CommandInput
                    value={villageQuery}
                    onValueChange={setVillageQuery}
                    placeholder={
                      language === "mr" ? "गावाचे नाव शोधा..." : language === "hi" ? "गाँव खोजें..." : "Search village..."
                    }
                  />
                  <CommandList>
                    <CommandEmpty>
                      {villageQuery.trim() ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start text-xs"
                          onClick={() => handleSelectVillage(villageQuery.trim())}
                        >
                          <MapPin className="w-3.5 h-3.5 mr-1.5 text-primary" />
                          <span>Use &ldquo;{villageQuery.trim()}&rdquo;</span>
                        </Button>
                      ) : (
                        <span>No village found.</span>
                      )}
                    </CommandEmpty>
                    <CommandGroup>
                      <CommandItem value="all-taluka-hq" onSelect={() => handleSelectVillage("")}>
                        <Check className={cn("mr-2 h-3.5 w-3.5", !selectedVillage ? "opacity-100" : "opacity-0")} />
                        <span>
                          {language === "mr" ? "सर्व / तालुका केंद्र" : language === "hi" ? "सभी / तहसील केंद्र" : "All / Taluka HQ"}
                        </span>
                      </CommandItem>
                      {villages.map((v) => (
                        <CommandItem
                          key={v.name}
                          value={v.name}
                          onSelect={() => handleSelectVillage(v.name)}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-3.5 w-3.5",
                              selectedVillage.toLowerCase() === v.name.toLowerCase() ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <span>{v.name}</span>
                        </CommandItem>
                      ))}
                      {villageQuery.trim() &&
                        !villages.some((v) => v.name.toLowerCase() === villageQuery.trim().toLowerCase()) && (
                          <CommandItem
                            value={villageQuery.trim()}
                            onSelect={() => handleSelectVillage(villageQuery.trim())}
                          >
                            <MapPin className="mr-2 h-3.5 w-3.5 text-primary" />
                            <span>Use &ldquo;{villageQuery.trim()}&rdquo;</span>
                          </CommandItem>
                        )}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          {gpsNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <div className="flex items-start gap-2">
                <LocateFixed className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{gpsNotice}</span>
              </div>
              <div className="flex items-center gap-1.5 ml-auto">
                {profilePlaceRef.current.district &&
                  profilePlaceRef.current.district.toLowerCase() !== (selectedDistrict || "").toLowerCase() && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs border-amber-500/40 bg-background/80"
                      onClick={handleResetToProfilePlace}
                    >
                      <span>
                        {language === "mr"
                          ? `माझे प्रोफाइल (${getDistrictDisplay(profilePlaceRef.current.district)})`
                          : language === "hi"
                          ? `मेरी प्रोफ़ाइल (${getDistrictDisplay(profilePlaceRef.current.district)})`
                          : `Use Profile (${getDistrictDisplay(profilePlaceRef.current.district)})`}
                      </span>
                    </Button>
                  )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-amber-800 dark:text-amber-300"
                  onClick={() => setGpsNotice(null)}
                  aria-label="Dismiss notice"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
          {directoryNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{directoryNotice}</span>
            </div>
          )}
        </div>

        {/* Dedicated Weather Content */}
        {(locationMode === "detecting" || (loading && !liveWeather)) ? (
          <div className="grid lg:grid-cols-3 gap-6">
            <Card className="border-border/50 lg:col-span-2">
              <CardContent className="p-6 space-y-4">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-24 w-full" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/50">
              <CardContent className="p-6 space-y-3">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          </div>
        ) : fetchError || (liveWeather && !liveWeather.is_live && !liveWeather.current) ? (
          <ErrorState
            title={
              language === "mr"
                ? "थेट हवामान सेवा तात्पुरती अनुपलब्ध"
                : language === "hi"
                ? "लाइव मौसम सेवा अस्थायी रूप से अनुपलब्ध"
                : "Live Weather Service Temporarily Unavailable"
            }
            description={liveWeather?.spray_advisory || t("weather.mandiUnavailableDesc")}
            retryLabel={t("common.retry")}
            onRetry={handleManualRefresh}
            isRetrying={loading}
            source={liveWeather?.data_source || "Open-Meteo API"}
            lastUpdated={liveWeather?.last_updated}
          />
        ) : (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Current Weather */}
              <Card className="border-border/50 lg:col-span-2">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-lg">{t("weather.currentTitle")}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formatDate(new Date(), language)}</span>
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-medium",
                          liveWeather?.is_live
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-800 border-amber-300"
                        )}
                      >
                        <span>{liveWeather?.is_live ? t("weather.liveBadge") : "Offline"}</span>
                      </Badge>
                      <Badge variant="secondary" className="bg-primary/10 text-primary">
                        <span>{headerLocationLabel}</span>
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col sm:flex-row items-center gap-8">
                    <div className="text-center">
                      <WeatherGlyph icon={liveWeather?.current?.icon} className="w-24 h-24 mx-auto" />
                      <p className="text-sm text-muted-foreground mt-2 font-medium">
                        {liveWeather?.current?.condition || "—"}
                      </p>
                    </div>
                    <div className="flex-1 w-full">
                      <p className="text-6xl font-bold text-foreground">
                        {liveWeather?.current?.temp !== undefined ? Math.round(liveWeather.current.temp) : "—"}°C
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        <span>{t("weather.feelsLike")} </span>
                        <span>
                          {liveWeather?.current?.feels_like !== undefined ? Math.round(liveWeather.current.feels_like) : "—"}°C
                        </span>
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Droplets className="w-5 h-5 text-blue-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.humidity ?? "—"}%</p>
                          <p className="text-xs text-muted-foreground">{t("weather.humidity")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Wind className="w-5 h-5 text-teal-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">{liveWeather?.current?.wind_speed_kmh ?? "—"} km/h</p>
                          <p className="text-xs text-muted-foreground">{t("weather.wind")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Sun className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">
                            {liveWeather?.current?.uv_index !== null && liveWeather?.current?.uv_index !== undefined
                              ? `${liveWeather.current.uv_index} UV`
                              : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{t("weather.uvLevel")}</p>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-muted/50">
                          <Gauge className="w-5 h-5 text-purple-500 mx-auto mb-1" />
                          <p className="text-lg font-semibold">
                            {liveWeather?.current?.pressure_hpa ? `${Math.round(liveWeather.current.pressure_hpa)} hPa` : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">{t("weather.pressure")}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Agro Advisories */}
              <Card className="border-border/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-primary" />
                    <span>{t("weather.sprayTitle")}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className={cn("p-3.5 rounded-xl border space-y-1", sprayBadgeStyle(liveWeather?.agro_alerts?.spray_status))}>
                    <p className="text-xs font-bold uppercase tracking-wider">{t("weather.agroGuidance")}</p>
                    <p className="text-xs leading-relaxed">
                      {liveWeather?.agro_alerts?.spray_advisory || liveWeather?.spray_advisory}
                    </p>
                  </div>

                  {liveWeather?.agro_alerts?.disease_risk_advisory && (
                    <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-1">
                      <p className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                          {language === "mr" ? "हवामानजन्य रोग धोका" : language === "hi" ? "मौसम जनित रोग जोखिम" : "Fungal Disease Risk"}:{" "}
                        </span>
                        <span className="uppercase">{liveWeather.agro_alerts.disease_risk_level}</span>
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {liveWeather.agro_alerts.disease_risk_advisory}
                      </p>
                    </div>
                  )}

                  {liveWeather?.agro_alerts?.irrigation_advisory && (
                    <div className="p-3.5 rounded-xl border border-border bg-blue-500/5 space-y-1">
                      <p className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                        <Droplets className="w-3.5 h-3.5 text-blue-500" />
                        <span>
                          {language === "mr" ? "सिंचन सल्ला" : language === "hi" ? "सिंचाई सलाह" : "Irrigation Advisory"}
                        </span>
                        {liveWeather.agro_alerts.et0_mm !== null && (
                          <span className="font-mono text-[10px] text-muted-foreground ml-auto">
                            ET₀: {liveWeather.agro_alerts.et0_mm} mm
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {liveWeather.agro_alerts.irrigation_advisory}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 24-Hour Temperature & Rain Trend Chart */}
            {liveWeather?.hourly_24h?.length > 0 && (
              <Card className="border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {language === "mr"
                      ? "पुढील २४ तासांचा तापमान व पाऊस अंदाज"
                      : language === "hi"
                      ? "अगले 24 घंटे का तापमान और बारिश ग्राफ"
                      : "Next 24-Hour Temperature & Rain Probability"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={liveWeather.hourly_24h}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 12 }} unit="°C" />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} unit="%" domain={[0, 100]} />
                      <Tooltip />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="temp" name="Temp (°C)" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.2} />
                      <Area yAxisId="right" type="monotone" dataKey="rain_prob" name="Rain %" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.18} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* 7-Day Forecast */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-lg">{t("weather.forecastTitle")}</CardTitle>
                <CardDescription>{t("weather.forecastSubtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                {liveWeather?.forecast_7day?.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
                    {liveWeather.forecast_7day.map((day: any, index: number) => (
                      <div
                        key={day.date || `${day.day}-${index}`}
                        className={cn(
                          "text-center p-4 rounded-xl border transition-all hover:shadow-md",
                          index === 0 ? "bg-primary/5 border-primary/20" : "bg-muted/30 border-border"
                        )}
                      >
                        <p className="text-sm font-semibold text-foreground">{day.day}</p>
                        <WeatherGlyph icon={day.icon} className="w-8 h-8 mx-auto my-2" />
                        <p className="text-xs text-muted-foreground font-medium mb-1 truncate">{day.condition}</p>
                        <div className="flex items-center justify-center gap-2 text-sm">
                          <span className="font-semibold">{Math.round(day.max_temp)}°</span>
                          <span className="text-muted-foreground">{Math.round(day.min_temp)}°</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-2">
                          <Droplets className="w-3 h-3 text-blue-500" />
                          <span className="text-xs text-muted-foreground">
                            {day.rain_prob}% {day.rain_mm > 0 ? `(${day.rain_mm}mm)` : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    7-day forecast temporarily unavailable offline. Click refresh to retry.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
