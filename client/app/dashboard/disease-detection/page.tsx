"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Camera,
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Leaf,
  Droplets,
  History,
  Info,
  ImageIcon,
  ShieldAlert,
  Sprout,
  Sparkles,
  Microscope,
  SwitchCamera,
  Video,
  Check,
  ChevronsUpDown,
  Volume2,
  VolumeX,
  ArrowRight,
  Bot,
  Stethoscope,
  Printer,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { useLanguage } from "@/lib/language-context"
import { useSpeechTts } from "@/lib/use-speech-tts"

interface TopPred {
  label: string
  crop: string
  disease_name: string
  confidence: number
}

interface DiseaseResult {
  status: string
  crop: string
  disease_name: string
  marathi_name?: string
  hindi_name?: string
  confidence: number
  is_uncertain: boolean
  threshold_applied: number
  severity?: string
  affected_area_pct?: number | null
  symptoms: string[]
  causes: string[]
  organic_treatment: string[]
  chemical_treatment: string[]
  prevention: string[]
  message?: string
  escalation_available?: boolean
  model_engine?: string
  second_opinion_used?: boolean
  dual_ai_verified?: boolean
  image_url?: string
  top_predictions?: TopPred[]
}

const CROP_OPTIONS = [
  { key: "Auto", mr: "स्वयंचलित ओळख", hi: "स्वतः पहचानें", en: "Auto Detect" },
  { key: "Orange", mr: "संत्रा / मोसंबी", hi: "संतरा / मौसंबी", en: "Orange / Mosambi" },
  { key: "Pomegranate", mr: "डाळिंब", hi: "अनार", en: "Pomegranate" },
  { key: "Banana", mr: "केळी", hi: "केला", en: "Banana" },
  { key: "Mango", mr: "आंबा", hi: "आम", en: "Mango" },
  { key: "Guava", mr: "पेरू", hi: "अमरूद", en: "Guava" },
  { key: "Papaya", mr: "पपई", hi: "पपीता", en: "Papaya" },
  { key: "Grape", mr: "द्राक्ष", hi: "अंगूर", en: "Grape" },
  { key: "Custard Apple", mr: "सीताफळ", hi: "शरीफा (सीताफल)", en: "Custard Apple" },
  { key: "Chikoo", mr: "चिकू", hi: "चीकू", en: "Chikoo (Sapota)" },
  { key: "Lemon", mr: "लिंबू", hi: "नींबू", en: "Lemon" },
  { key: "Watermelon", mr: "कलिंगड", hi: "तरबूज", en: "Watermelon" },
  { key: "Muskmelon", mr: "खरबूज", hi: "खरबूजा", en: "Muskmelon" },
  { key: "Strawberry", mr: "स्ट्रॉबेरी", hi: "स्ट्रॉबेरी", en: "Strawberry" },
  { key: "Coconut", mr: "नारळ", hi: "नारियल", en: "Coconut" },
  { key: "Apple", mr: "सफरचंद", hi: "सेब", en: "Apple" },
  { key: "Tomato", mr: "टोमॅटो", hi: "टमाटर", en: "Tomato" },
  { key: "Potato", mr: "बटाटा", hi: "आलू", en: "Potato" },
  { key: "Onion", mr: "कांदा", hi: "प्याज", en: "Onion" },
  { key: "Cotton", mr: "कापूस", hi: "कपास", en: "Cotton" },
  { key: "Soybean", mr: "सोयाबीन", hi: "सोयाबीन", en: "Soybean" },
  { key: "Sugarcane", mr: "ऊस", hi: "गन्ना", en: "Sugarcane" },
  { key: "Corn", mr: "मका", hi: "मक्का", en: "Maize / Corn" },
  { key: "Chilli", mr: "मिरची", hi: "मिर्च", en: "Chilli / Pepper" },
  { key: "Turmeric", mr: "हळद", hi: "हल्दी", en: "Turmeric" },
  { key: "Ginger", mr: "आले", hi: "अदरक", en: "Ginger" },
  { key: "Rice", mr: "भात", hi: "धान", en: "Rice" },
  { key: "Wheat", mr: "गहू", hi: "गेहूं", en: "Wheat" },
  { key: "Jowar", mr: "ज्वारी", hi: "ज्वार", en: "Jowar (Sorghum)" },
  { key: "Bajra", mr: "बाजरी", hi: "बाजरा", en: "Bajra (Pearl Millet)" },
  { key: "Groundnut", mr: "भुईमूग", hi: "मूंगफली", en: "Groundnut" },
  { key: "Chickpea", mr: "हरभरा", hi: "चना", en: "Chickpea (Gram)" },
  { key: "Pigeonpea", mr: "तूर", hi: "अरहर (तूर)", en: "Pigeonpea (Tur)" },
  { key: "Mungbean", mr: "मूग", hi: "मूंग", en: "Green Gram (Moong)" },
  { key: "Blackgram", mr: "उडीद", hi: "उड़द", en: "Black Gram (Urad)" },
  { key: "Lentil", mr: "मसूर", hi: "मसूर", en: "Lentil" },
  { key: "Kidney Bean", mr: "घेवडा / राजमा", hi: "राजमा", en: "Kidney Bean" },
  { key: "Moth Bean", mr: "मटकी", hi: "मोठ", en: "Moth Bean" },
  { key: "Squash", mr: "भोपळा", hi: "कद्दू", en: "Squash" },
]

const DEFAULT_QUICK_CROP_KEYS = ["Auto", "Orange", "Cotton", "Soybean", "Tomato", "Pomegranate", "Mango"]

function mapProfileCropToScannerKey(raw: string): string | null {
  const s = String(raw || "").toLowerCase().trim()
  if (!s) return null
  if (s.includes("maize") || s.includes("corn")) return "Corn"
  if (s.includes("orange") || s.includes("santra") || s.includes("mosambi") || s.includes("citrus")) return "Orange"
  if (s.includes("kidney")) return "Kidney Bean"
  if (s.includes("moth")) return "Moth Bean"
  if (s.includes("custard")) return "Custard Apple"
  if (s.includes("chilli") || s.includes("pepper")) return "Chilli"
  const exact = CROP_OPTIONS.find(
    (c) =>
      c.key.toLowerCase() === s ||
      c.en.toLowerCase().includes(s) ||
      s.includes(c.key.toLowerCase())
  )
  return exact ? exact.key : null
}

export default function DiseaseDetectionPage() {
  const { lang, t } = useLanguage()
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedCrop, setSelectedCrop] = useState<string>("Auto")
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [result, setResult] = useState<DiseaseResult | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [scanHistory, setScanHistory] = useState<any[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment")
  const [cropMenuOpen, setCropMenuOpen] = useState(false)
  const [publicStats, setPublicStats] = useState<any>(null)
  const [farmerCropKeys, setFarmerCropKeys] = useState<string[]>([])
  const tts = useSpeechTts(lang)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const nativeCameraInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const prevLangRef = useRef(lang)
  const cameraAutoTriggeredRef = useRef(false)

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOpen(false)
    setCameraStarting(false)
  }

  useEffect(() => {
    apiClient.getPublicStats().then((st) => setPublicStats(st)).catch(() => {})
    const hydrateCrops = () => {
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("krishimitra_user")
          if (stored) {
            const u = JSON.parse(stored)
            const rawList: string[] = Array.isArray(u?.crops) && u.crops.length > 0
              ? u.crops
              : u?.primary_crop
              ? [String(u.primary_crop)]
              : []
            const mapped = rawList.map(mapProfileCropToScannerKey).filter((k): k is string => Boolean(k))
            if (mapped.length > 0) setFarmerCropKeys(Array.from(new Set(mapped)))
          }
        } catch {}
      }
      apiClient.getFullProfile(lang).then((fp) => {
        if (Array.isArray(fp?.crops)) {
          const mapped = (fp.crops as string[]).map(mapProfileCropToScannerKey).filter((k): k is string => Boolean(k))
          setFarmerCropKeys(Array.from(new Set(mapped)))
        }
      }).catch(() => {})
    }
    hydrateCrops()
    if (typeof window !== "undefined") {
      window.addEventListener("profileUpdated", hydrateCrops)
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("profileUpdated", hydrateCrops)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [cameraOpen])

  const loadHistory = async (explicitLang?: string) => {
    try {
      const history = await apiClient.getScanHistory(explicitLang || lang)
      setScanHistory(history || [])
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadHistory(lang)
  }, [lang])

  useEffect(() => {
    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang
      tts.stop()
      if (result && selectedFile && !isAnalyzing) {
        setResult(null)
        setIsAnalyzing(true)
        apiClient
          .detectDisease(selectedFile, selectedCrop, lang)
          .then((response) => {
            setResult(response)
            loadHistory(lang)
          })
          .catch(() => {})
          .finally(() => setIsAnalyzing(false))
      }
    }
  }, [lang])

  const handleImageUpload = (file: File) => {
    setSelectedFile(file)
    setErrorMsg(null)
    const reader = new FileReader()
    reader.onloadend = () => {
      setSelectedImage(reader.result as string)
      setResult(null)
    }
    reader.readAsDataURL(file)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleImageUpload(file)
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0])
    }
  }

  const analyzeFile = async (fileToAnalyze: File) => {
    setIsAnalyzing(true)
    setErrorMsg(null)
    try {
      const response = await apiClient.detectDisease(fileToAnalyze, selectedCrop, lang)
      setResult(response)
      loadHistory(lang)
    } catch (err: any) {
      setErrorMsg(err.message || t("common.error"))
    } finally {
      setIsAnalyzing(false)
    }
  }

  const analyzeImage = async () => {
    if (!selectedFile) return
    await analyzeFile(selectedFile)
  }

  const startCamera = async (facingOverride?: "environment" | "user") => {
    const targetFacing = facingOverride || cameraFacing
    setErrorMsg(null)
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      nativeCameraInputRef.current?.click()
      return
    }
    setCameraStarting(true)
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream
      setCameraFacing(targetFacing)
      setSelectedImage(null)
      setSelectedFile(null)
      setResult(null)
      setCameraOpen(true)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play().catch(() => {})
      }
    } catch (err: any) {
      const msg =
        err?.name === "NotAllowedError"
          ? lang === "mr"
            ? "कॅमेरा परवानगी नाकारली गेली. कृपया ब्राउझर सेटिंग्जमध्ये कॅमेरा परवानगी द्या किंवा थेट फोटो निवडा."
            : lang === "hi"
            ? "कैमरा अनुमति अस्वीकार की गई। कृपया ब्राउज़र सेटिंग में अनुमति दें या गैलरी से फ़ोटो चुनें।"
            : "Camera permission was denied. Allow camera access or capture using your device picker below."
          : lang === "mr"
          ? "लाइव्ह कॅमेरा सुरू करता आला नाही (मोबाईलवर Pinggy HTTPS वापरा किंवा खालील फोटो निवडा)."
          : lang === "hi"
          ? "लाइव कैमरा शुरू नहीं हो सका (मोबाइल पर Pinggy HTTPS का उपयोग करें या नीचे से फ़ोटो चुनें)।"
          : "Could not start live camera stream. Opening device camera fallback instead."
      setErrorMsg(msg)
      if (err?.name !== "NotAllowedError") {
        nativeCameraInputRef.current?.click()
      }
    } finally {
      setCameraStarting(false)
    }
  }

  const switchCamera = () => {
    const nextFacing = cameraFacing === "environment" ? "user" : "environment"
    startCamera(nextFacing)
  }

  const capturePhotoAndAnalyze = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const width = video.videoWidth || 1280
    const height = video.videoHeight || 720
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.drawImage(video, 0, 0, width, height)
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const capturedFile = new File([blob], `camera_leaf_${Date.now()}.jpg`, {
          type: "image/jpeg",
        })
        stopCamera()
        setSelectedFile(capturedFile)
        setSelectedImage(dataUrl)
        setResult(null)
        analyzeFile(capturedFile)
      },
      "image/jpeg",
      0.92
    )
  }

  const isSpeaking = tts.speakingId === "disease-result"

  const toggleSpeakResult = () => {
    if (!result) return
    const sections: string[] = [
      `${localizeCropName(result.crop)} — ${getLocalizedDiseaseName(result)}`,
    ]
    if (result.status === "rejected" || result.is_uncertain) {
      if (result.message) sections.push(result.message)
    }
    if (result.symptoms?.length) {
      sections.push(`${t("disease.symptomsTitle")} ${result.symptoms.join(". ")}`)
    }
    if (result.causes?.length) {
      sections.push(`${t("disease.causesTitle")} ${result.causes.join(". ")}`)
    }
    if (result.organic_treatment?.length) {
      sections.push(`${t("disease.organicTitle")} ${result.organic_treatment.join(". ")}`)
    }
    if (result.chemical_treatment?.length) {
      sections.push(`${t("disease.chemicalTitle")} ${result.chemical_treatment.join(". ")}`)
    }
    if (result.prevention?.length) {
      sections.push(`${t("disease.preventionTitle")} ${result.prevention.join(". ")}`)
    }
    tts.speak("disease-result", sections.join(". "))
  }

  const resetAnalysis = () => {
    tts.stop()
    stopCamera()
    setSelectedImage(null)
    setSelectedFile(null)
    setResult(null)
    setErrorMsg(null)
  }

  useEffect(() => {
    if (typeof window === "undefined" || cameraAutoTriggeredRef.current) return
    const params = new URLSearchParams(window.location.search)
    if (params.get("camera") === "1") {
      cameraAutoTriggeredRef.current = true
      window.history.replaceState({}, "", window.location.pathname)
      startCamera()
    }
  }, [])

  const getLocalizedDiseaseName = (res: DiseaseResult) => {
    if (lang === "mr" && res.marathi_name) return res.marathi_name
    if (lang === "hi" && res.hindi_name) return res.hindi_name
    return res.disease_name
  }

  const localizeCropName = (cropVal?: string) => {
    if (!cropVal) return cropVal
    const low = cropVal.toLowerCase().trim()
    const match = CROP_OPTIONS.find(
      (c) =>
        c.key.toLowerCase() === low ||
        c.en.toLowerCase() === low ||
        low.includes(c.key.toLowerCase())
    )
    if (match) return lang === "mr" ? match.mr : lang === "hi" ? match.hi : match.en
    if (low === "unknown") return lang === "mr" || lang === "hi" ? "अज्ञात" : "Unknown"
    return cropVal
  }

  const localizeSeverity = (sev?: string) => {
    const s = (sev || "").toLowerCase()
    const map: Record<string, { mr: string; hi: string; en: string }> = {
      none: { mr: "निरोगी", hi: "स्वस्थ", en: "Healthy (None)" },
      low: { mr: "कमी तीव्रता", hi: "कम गंभीरता", en: "Severity: Low" },
      medium: { mr: "मध्यम तीव्रता", hi: "मध्यम गंभीरता", en: "Severity: Medium" },
      high: { mr: "जास्त तीव्रता", hi: "अधिक गंभीरता", en: "Severity: High" },
      critical: { mr: "अतिगंभीर", hi: "अत्यधिक गंभीर", en: "Severity: Critical" },
    }
    return map[s] ? map[s][lang] : sev
  }

  const severityBadgeColor = (sev?: string) => {
    if (sev === "critical" || sev === "high") return "bg-red-500/15 text-red-600 border-red-500/30"
    if (sev === "medium") return "bg-amber-500/15 text-amber-600 border-amber-500/30"
    if (sev === "none" || sev === "low") return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
    return "bg-muted text-muted-foreground"
  }

  const quickCropKeys = Array.from(
    new Set(["Auto", ...farmerCropKeys, ...DEFAULT_QUICK_CROP_KEYS])
  ).slice(0, 7)

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge variant="outline" className="text-primary border-primary">
              <span>🌱 {t("disease.inScopeBadge")}</span>
            </Badge>
            <Badge variant="secondary">{t("disease.safetyBadge")}</Badge>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{t("disease.title")}</h1>
          <p className="text-muted-foreground text-sm">{t("disease.subtitle")}</p>
        </div>

        {/* Compact Crop Selector Bar + Searchable 39-Crop Combobox */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-card/70 border border-border/60">
          <span className="text-xs font-semibold text-muted-foreground mr-1">{t("disease.selectCrop")}</span>
          {quickCropKeys.map((key) => {
            const c = CROP_OPTIONS.find((item) => item.key === key)
            if (!c) return null
            const isFarmerCrop = farmerCropKeys.includes(c.key)
            return (
              <Button
                key={c.key}
                variant={selectedCrop === c.key ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCrop(c.key)}
                className={cn(
                  "text-xs h-8 rounded-full",
                  isFarmerCrop && selectedCrop !== c.key && "border-primary/40 bg-primary/5"
                )}
              >
                <Sprout className="w-3.5 h-3.5 mr-1" />
                {lang === "mr" ? c.mr : lang === "hi" ? c.hi : c.en}
              </Button>
            )
          })}

          <Popover open={cropMenuOpen} onOpenChange={setCropMenuOpen}>
            <PopoverTrigger asChild>
              <Button
                variant={!quickCropKeys.includes(selectedCrop) ? "default" : "outline"}
                role="combobox"
                aria-expanded={cropMenuOpen}
                size="sm"
                className="text-xs h-8 rounded-full gap-1.5"
              >
                <Sprout className="w-3.5 h-3.5" />
                <span>
                  {!quickCropKeys.includes(selectedCrop)
                    ? (() => {
                        const sel = CROP_OPTIONS.find((item) => item.key === selectedCrop)
                        return sel ? (lang === "mr" ? sel.mr : lang === "hi" ? sel.hi : sel.en) : selectedCrop
                      })()
                    : t("disease.allCropsBtn")}
                </span>
                <ChevronsUpDown className="w-3.5 h-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[260px] p-0" align="start">
              <Command>
                <CommandInput placeholder={t("disease.searchCropPlaceholder")} />
                <CommandList>
                  <CommandEmpty>{t("disease.noCropFound")}</CommandEmpty>
                  <CommandGroup>
                    {CROP_OPTIONS.map((c) => {
                      const label = lang === "mr" ? c.mr : lang === "hi" ? c.hi : c.en
                      return (
                        <CommandItem
                          key={c.key}
                          value={`${c.key} ${c.en} ${c.mr} ${c.hi}`}
                          onSelect={() => {
                            setSelectedCrop(c.key)
                            setCropMenuOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedCrop === c.key ? "opacity-100 text-primary" : "opacity-0"
                            )}
                          />
                          <span className="truncate">{label}</span>
                        </CommandItem>
                      )
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {errorMsg && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t("common.error")}</p>
              <p className="text-xs mt-0.5 opacity-90">{errorMsg}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Upload Area */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-lg">{t("disease.uploadTitle")}</CardTitle>
              <CardDescription>{t("disease.uploadDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <canvas ref={canvasRef} className="hidden" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileInput}
                className="hidden"
              />
              <input
                ref={nativeCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileInput}
                className="hidden"
              />

              {cameraOpen ? (
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden aspect-video bg-black border-2 border-primary/50">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl border-2 border-dashed border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.22)]" />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      className="absolute top-2.5 left-2.5 rounded-full w-9 h-9 bg-background/85 backdrop-blur"
                      onClick={switchCamera}
                      title={lang === "mr" ? "कॅमेरा बदला" : lang === "hi" ? "कैमरा बदलें" : "Switch camera"}
                    >
                      <SwitchCamera className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2.5 right-2.5 rounded-full w-9 h-9"
                      onClick={stopCamera}
                      title={t("common.cancel")}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" className="flex-1 min-h-[44px]" onClick={capturePhotoAndAnalyze}>
                      <Camera className="w-4 h-4 mr-2" />
                      <span>
                        {lang === "mr"
                          ? "फोटो काढा व तपासणी करा"
                          : lang === "hi"
                          ? "फोटो खींचें और जांचें"
                          : "Capture & Check Disease"}
                      </span>
                    </Button>
                    <Button type="button" variant="outline" className="min-h-[44px]" onClick={stopCamera}>
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              ) : !selectedImage ? (
                <div className="space-y-3">
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-colors",
                      dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/50"
                    )}
                  >
                    <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto mb-3 border border-primary/20 shadow-sm bg-primary/5 flex items-center justify-center p-1">
                      <img
                        src="/images/empty_leaf_healthy.webp"
                        alt="Sample leaf"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">{t("disease.dropTitle")}</h3>
                    <p className="text-sm text-muted-foreground mb-4">{t("disease.maxSizeNotice")}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <Button
                        variant="default"
                        size="sm"
                        type="button"
                        className="min-h-[40px]"
                        disabled={cameraStarting}
                        onClick={(e) => {
                          e.stopPropagation()
                          startCamera()
                        }}
                      >
                        {cameraStarting ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Video className="w-4 h-4 mr-2" />
                        )}
                        <span>
                          {lang === "mr"
                            ? "लाइव्ह कॅमेरा उघडा"
                            : lang === "hi"
                            ? "लाइव कैमरा खोलें"
                            : "Open Live Camera"}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        className="min-h-[40px]"
                        onClick={(e) => {
                          e.stopPropagation()
                          fileInputRef.current?.click()
                        }}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        <span>{t("disease.browsePhotos")}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/5 border border-border">
                    <img src={selectedImage} alt="Crop leaf preview" className="w-full h-full object-contain" />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 rounded-full w-8 h-8"
                      onClick={resetAnalysis}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={analyzeImage} disabled={isAnalyzing}>
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {t("disease.analyzing")}
                        </>
                      ) : (
                        <>
                          <Leaf className="w-4 h-4 mr-2" />
                          {t("disease.btnAnalyze")}
                        </>
                      )}
                    </Button>
                    <Button variant="outline" onClick={resetAnalysis} disabled={isAnalyzing}>
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              )}

              {/* Instructions */}
              <div className="p-4 rounded-xl bg-muted/50 border border-border space-y-2 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-primary" />
                  {t("disease.tipsTitle")}
                </p>
                <ul className="list-disc list-inside space-y-1">
                  <li>{t("disease.tip1")}</li>
                  <li>{t("disease.tip2")}</li>
                  <li>{t("disease.tip3")}</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Diagnostic Result */}
          <div className="space-y-6">
            {result ? (
              <Card
                className={cn(
                  "border-2 transition-all",
                  result.status === "rejected"
                    ? "border-destructive bg-destructive/5"
                    : result.is_uncertain
                    ? "border-amber-500 bg-amber-50/20"
                    : "border-primary/50"
                )}
              >
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={result.is_uncertain ? "destructive" : "default"}>
                          <span>{localizeCropName(result.crop)}</span>
                        </Badge>
                        <Badge variant="outline" className="font-mono font-bold">
                          <span>{(result.confidence * 100).toFixed(1)}% {t("disease.confidence")}</span>
                        </Badge>
                        {result.severity && result.severity !== "uncertain" && (
                          <Badge variant="outline" className={cn("text-xs", severityBadgeColor(result.severity))}>
                            <span>{localizeSeverity(result.severity)}</span>
                          </Badge>
                        )}
                        {(result.second_opinion_used || result.dual_ai_verified) && (
                          <Badge className="bg-emerald-600 text-white text-xs gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t("disease.expertVerifiedBadge")}</span>
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <CardTitle className="text-xl text-foreground">
                          {getLocalizedDiseaseName(result)}
                        </CardTitle>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={toggleSpeakResult}
                          className="h-8 px-3 text-xs gap-1.5 rounded-full flex-shrink-0"
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5 text-destructive" />
                              <span>{t("disease.stopAudio")}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 text-primary" />
                              <span>{t("disease.listenResult")}</span>
                            </>
                          )}
                        </Button>
                      </div>
                      {!(result.second_opinion_used || result.dual_ai_verified) && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Microscope className="w-3 h-3" />
                          {t("disease.verifiedScanLabel")}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Confidence Bar & Affected Leaf Area */}
                  <div className="mt-3 space-y-2.5">
                    <div>
                      <div className="flex justify-between text-xs mb-1 font-medium">
                        <span>{t("disease.confidence")}</span>
                        <span className={result.is_uncertain ? "text-amber-600 font-bold" : "text-emerald-600 font-bold"}>
                          {(result.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                      <Progress value={result.confidence * 100} className="h-2.5" />
                    </div>
                    {result.affected_area_pct !== null && result.affected_area_pct !== undefined && !result.is_uncertain && (
                      <div>
                        <div className="flex justify-between text-xs mb-1 font-medium">
                          <span>
                            {lang === "mr" ? "पानावरील बाधित क्षेत्र" : lang === "hi" ? "पत्ती का प्रभावित क्षेत्र" : "Estimated Affected Leaf Area"}
                          </span>
                          <span className="font-mono font-bold text-amber-600">{result.affected_area_pct}%</span>
                        </div>
                        <Progress value={result.affected_area_pct} className="h-2" />
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  {result.status === "rejected" ? (
                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
                        <span>{getLocalizedDiseaseName(result) || t("disease.nonLeafTitle")}</span>
                      </div>
                      <p className="text-xs leading-relaxed font-semibold">{result.message}</p>
                      <p className="text-xs opacity-90">{result.causes?.[0] || t("disease.nonLeafDesc")}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-destructive/40 text-destructive hover:bg-destructive/10 text-xs"
                        onClick={resetAnalysis}
                      >
                        <Camera className="w-3.5 h-3.5 mr-1" />
                        <span>{t("disease.resetBtn")}</span>
                      </Button>
                    </div>
                  ) : result.is_uncertain ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-2.5">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0" />
                        <span>{t("disease.uncertainTitle")}</span>
                      </div>
                      <p className="text-xs leading-relaxed">{result.message || t("disease.uncertainDesc")}</p>
                      {(result.escalation_available ?? publicStats?.auto_escalate_uncertain ?? true) && (
                        <Link
                          href={`/dashboard/expert-consult?crop=${encodeURIComponent(result.crop || "Orange")}&subject=${encodeURIComponent(
                            lang === "mr"
                              ? `${localizeCropName(result.crop)} पान तपासणी सल्ला (${Math.round((result.confidence || 0) * 100)}% खात्री)`
                              : lang === "hi"
                                ? `${localizeCropName(result.crop)} पत्ती जांच परामर्श (${Math.round((result.confidence || 0) * 100)}% सटीकता)`
                                : `${localizeCropName(result.crop)} uncertain leaf scan (${Math.round((result.confidence || 0) * 100)}% confidence)`
                          )}`}
                          className="inline-block"
                        >
                          <Button size="sm" variant="default" className="rounded-xl text-xs gap-1.5 shadow-sm">
                            <Stethoscope className="w-3.5 h-3.5" />
                            {t("sidebar.expertConsult")}
                          </Button>
                        </Link>
                      )}
                    </div>
                  ) : null}

                  {/* Differential Probabilities (only shown when coherent with the diagnosed crop) */}
                  {!result.second_opinion_used &&
                    result.top_predictions &&
                    result.top_predictions.length > 1 &&
                    (() => {
                      const mainCrop = (result.crop || "").toLowerCase().split("/")[0].trim()
                      const top1Crop = (result.top_predictions[0]?.crop || "").toLowerCase().split("/")[0].trim()
                      return !mainCrop || !top1Crop || top1Crop.includes(mainCrop) || mainCrop.includes(top1Crop)
                    })() && (
                    <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        {lang === "mr" ? "संभाव्य वर्गीकरण (Top 3)" : lang === "hi" ? "शीर्ष 3 संभावनाएं" : "Top 3 Differential Probabilities"}
                      </p>
                      {result.top_predictions.map((tp, i) => (
                        <div key={i} className="flex items-center justify-between text-xs gap-3">
                          <span className="truncate font-medium">
                            {localizeCropName(tp.crop)} — {tp.disease_name}
                          </span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="font-mono font-semibold">{(tp.confidence * 100).toFixed(1)}%</span>
                            <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div className="h-full bg-primary" style={{ width: `${tp.confidence * 100}%` }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {result.symptoms && result.symptoms.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Leaf className="w-4 h-4 text-primary" />
                        {t("disease.symptomsTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.symptoms.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.causes && result.causes.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Info className="w-4 h-4 text-amber-500" />
                        {t("disease.causesTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.causes.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.organic_treatment && result.organic_treatment.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Sprout className="w-4 h-4 text-green-600" />
                        {t("disease.organicTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.organic_treatment.map((tr, idx) => (
                          <li key={idx}>{tr}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.chemical_treatment && result.chemical_treatment.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Droplets className="w-4 h-4 text-blue-600" />
                        {t("disease.chemicalTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.chemical_treatment.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.prevention && result.prevention.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {t("disease.preventionTitle")}
                      </h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.prevention.map((p, idx) => (
                          <li key={idx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Quick Next Actions after Diagnosis */}
                  <div className="pt-3 border-t border-border/60 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/chatbot?q=${encodeURIComponent(
                        lang === "mr"
                          ? `${localizeCropName(result.crop)} पिकावरील ${getLocalizedDiseaseName(result)} बाबत मार्गदर्शन द्या.`
                          : lang === "hi"
                          ? `${localizeCropName(result.crop)} फसल में ${getLocalizedDiseaseName(result)} के बारे में विस्तार से सलाह दें।`
                          : `Give detailed management advice for ${getLocalizedDiseaseName(result)} in ${localizeCropName(result.crop)}.`
                      )}`}
                    >
                      <Button size="sm" variant="outline" className="rounded-xl text-xs gap-1.5">
                        <Bot className="w-3.5 h-3.5 text-primary" />
                        {t("sidebar.chatbot")}
                      </Button>
                    </Link>
                    <Link
                      href={`/dashboard/expert-consult?crop=${encodeURIComponent(result.crop || "Orange")}&subject=${encodeURIComponent(
                        lang === "mr"
                          ? `${localizeCropName(result.crop)} — ${getLocalizedDiseaseName(result)}`
                          : lang === "hi"
                            ? `${localizeCropName(result.crop)} — ${getLocalizedDiseaseName(result)}`
                            : `${localizeCropName(result.crop)} — ${getLocalizedDiseaseName(result)}`
                      )}`}
                    >
                      <Button
                        size="sm"
                        variant={
                          (result.is_uncertain && (result.escalation_available ?? publicStats?.auto_escalate_uncertain ?? true)) ||
                          result.severity === "high" ||
                          result.severity === "critical"
                            ? "default"
                            : "outline"
                        }
                        className="rounded-xl text-xs gap-1.5"
                      >
                        <Stethoscope className="w-3.5 h-3.5" />
                        {t("sidebar.expertConsult")}
                      </Button>
                    </Link>
                    <Link href="/dashboard/queries?type=scan">
                      <Button size="sm" variant="ghost" className="rounded-xl text-xs gap-1.5">
                        <Printer className="w-3.5 h-3.5" />
                        {t("dashboard.viewAllQueries")}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border border-dashed min-h-[300px] flex items-center justify-center p-6 sm:p-8">
                <div className="space-y-4 max-w-sm w-full">
                  <div className="text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                    <h3 className="font-semibold text-foreground text-sm">{t("disease.howItWorksTitle")}</h3>
                  </div>
                  <div className="space-y-2.5 text-left text-xs text-muted-foreground">
                    {[t("disease.howStep1"), t("disease.howStep2"), t("disease.howStep3")].map((stepText, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-muted/40 border border-border/50">
                        <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{stepText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>

        {scanHistory.length > 0 && (
          <Card className="border-border">
            <CardHeader className="py-3.5 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <History className="w-4 h-4 text-primary" />
                {t("disease.historyTitle")}
              </CardTitle>
              <Link
                href="/dashboard/queries?type=scan"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                {t("dashboard.viewAllQueries")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="pt-0 pb-4 grid sm:grid-cols-2 gap-2.5">
              {scanHistory.slice(0, 4).map((scan: any, idx: number) => {
                const isHealthy = (scan.disease_predicted || "").toLowerCase().includes("healthy") ||
                  (scan.disease_predicted || "").includes("निरोगी") ||
                  (scan.disease_predicted || "").includes("स्वस्थ")
                return (
                  <Link
                    key={scan.id || idx}
                    href={`/dashboard/queries?id=SCN-${scan.id}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 hover:border-primary/40 transition-colors text-xs group"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {scan.crop} — {scan.disease_predicted}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {scan.is_uncertain
                          ? `⚠️ ${t("disease.uncertainTitle")}`
                          : `✓ ${(scan.confidence * 100).toFixed(0)}% ${t("disease.confidence")}`}
                      </p>
                    </div>
                    <Badge
                      variant={scan.is_uncertain ? "warning" : isHealthy ? "success" : "secondary"}
                      className="flex-shrink-0 text-[10px]"
                    >
                      {scan.is_uncertain
                        ? t("statuses.uncertain")
                        : isHealthy
                        ? t("statuses.healthy")
                        : t("statuses.resolved")}
                    </Badge>
                  </Link>
                )
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
