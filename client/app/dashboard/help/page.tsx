"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import {
  HelpCircle,
  Volume2,
  Square,
  Search,
  Globe,
  User as UserIcon,
  Camera,
  TrendingUp,
  Bot,
  Cloud,
  FileSpreadsheet,
  Sprout,
  Stethoscope,
  Award,
  History,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  XCircle,
  Smartphone,
  BookOpen,
  MessageCircleQuestion,
  Loader2,
  Building2,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { useSpeechTts } from "@/lib/use-speech-tts"
import { apiClient } from "@/lib/api-client"
import { cn } from "@/lib/utils"

interface QuickStartStep {
  step: number
  icon: string
  route: string
  title: string
  desc: string
  cta: string
  audio_script: string
}

interface FeatureManual {
  id: string
  category: string
  icon: string
  route: string
  title: string
  tagline: string
  steps: string[]
  cta: string
  audio_script: string
}

interface FaqItem {
  id: string
  category: string
  question: string
  answer: string
  audio_script: string
}

interface HelpGuidePayload {
  lang: string
  platform_specs: {
    districts_covered: number
    supported_crops: number
    disease_classes: number
    confidence_threshold_pct: number
    kisan_call_centre: string
    user_district: string
    agro_zone: string
    dominant_soil: string
  }
  full_intro_audio: string
  quick_start_steps: QuickStartStep[]
  categories: { id: string; label: string }[]
  feature_manuals: FeatureManual[]
  faqs: FaqItem[]
  photo_tips: {
    do: string[]
    dont: string[]
  }
}

function GuideIcon({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case "globe":
      return <Globe className={className} />
    case "user":
      return <UserIcon className={className} />
    case "camera":
      return <Camera className={className} />
    case "trending-up":
      return <TrendingUp className={className} />
    case "bot":
      return <Bot className={className} />
    case "cloud":
      return <Cloud className={className} />
    case "file-spreadsheet":
      return <FileSpreadsheet className={className} />
    case "sprout":
      return <Sprout className={className} />
    case "stethoscope":
      return <Stethoscope className={className} />
    case "award":
      return <Award className={className} />
    case "history":
      return <History className={className} />
    default:
      return <BookOpen className={className} />
  }
}

export default function HelpGuidePage() {
  const { lang } = useLanguage()
  const tts = useSpeechTts(lang)
  const prevLangRef = useRef(lang)

  const [guideData, setGuideData] = useState<HelpGuidePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [activeTab, setActiveTab] = useState("guides")

  useEffect(() => {
    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang
      tts.stop()
    }
  }, [lang, tts])

  useEffect(() => {
    let active = true
    const cacheKey = `krishimitra_help_guide_${lang}`

    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(cacheKey)
        if (cached) {
          const parsed = JSON.parse(cached)
          if (parsed?.quick_start_steps) {
            setGuideData(parsed)
            setLoading(false)
          }
        }
      } catch {}
    }

    apiClient
      .getHelpGuide(lang)
      .then((res) => {
        if (!active || !res) return
        setGuideData(res)
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(res))
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [lang])

  const filteredManuals = useMemo(() => {
    if (!guideData?.feature_manuals) return []
    const q = searchQuery.trim().toLowerCase()
    return guideData.feature_manuals.filter((item) => {
      const catOk = selectedCategory === "all" || item.category === selectedCategory
      if (!catOk) return false
      if (!q) return true
      return `${item.title} ${item.tagline} ${item.steps.join(" ")}`.toLowerCase().includes(q)
    })
  }, [guideData, selectedCategory, searchQuery])

  const filteredFaqs = useMemo(() => {
    if (!guideData?.faqs) return []
    const q = searchQuery.trim().toLowerCase()
    return guideData.faqs.filter((item) => {
      const catOk = selectedCategory === "all" || item.category === selectedCategory
      if (!catOk) return false
      if (!q) return true
      return `${item.question} ${item.answer}`.toLowerCase().includes(q)
    })
  }, [guideData, selectedCategory, searchQuery])

  const labels = useMemo(() => {
    if (lang === "mr") {
      return {
        badge: "सुलभ मार्गदर्शक आणि मदत केंद्र",
        title: "कृषी मित्र कसे वापरावे? (संपूर्ण मार्गदर्शक व FAQ)",
        subtitle:
          "नवीन वापरकर्ते आणि ज्यांना वाचायची किंवा टाईप करायची सवय नाही त्यांच्यासाठी प्रत्येक पावलावर स्पष्ट आवाज (Audio) व चित्रमय मदत.",
        listenAll: "संपूर्ण ओळख आवाजात ऐका",
        stopAudio: "आवाज थांबवा",
        listenBtn: "ऐका",
        quickStartTitle: "सुरुवात करण्याचे ४ सोपे टप्पे",
        searchPlaceholder: "प्रश्न किंवा सुविधा शोधा (उदा. आवाज, फोटो, मंडी, हवामान)...",
        tabGuides: "पायरी-पायरीने मार्गदर्शक",
        tabFaqs: "नेहमी विचारले जाणारे प्रश्न (FAQ)",
        tabPhoto: "फोटो नियम व मोबाईल ॲप",
        tryFeature: "ही सुविधा उघडा",
        noMatches: "तुमच्या शोधाशी जुळणारी माहिती सापडली नाही. कृपया दुसरा शब्द तपासा किंवा सर्व विषय निवडा.",
        resetFilter: "सर्व विषय दाखवा",
        goodPhotoTitle: "चांगला फोटो कसा काढावा (अचूक निकालासाठी)",
        badPhotoTitle: "असे फोटो काढणे टाळा",
        installAppTitle: "मोबाईलवर ॲपसारखे कसे सेव्ह करावे (Android / iPhone)",
        installAndroidTitle: "Android (Google Chrome)",
        installAndroidSteps: [
          "Chrome मध्ये वर उजवीकडे ३ टिंब (⋮) वर दाबा.",
          "'Add to Home screen' किंवा 'Install app' निवडा.",
          "आता तुमच्या फोनच्या स्क्रीनवर KrishiMitra चे आयकॉन दिसेल.",
        ],
        installIosTitle: "iPhone (Safari)",
        installIosSteps: [
          "खालील Share (चौकोन व वर बाण) बटण दाबा.",
          "खाली स्क्रोल करून 'Add to Home Screen' निवडा.",
          "वर उजवीकडे 'Add' दाबा.",
        ],
        stillHelpTitle: "अजून काही शंका आहे का?",
        stillHelpDesc: "आमच्या बोलणाऱ्या AI सहाय्यकाला थेट प्रश्न विचारा किंवा सरकारी कृषी अधिकाऱ्यांशी संपर्क साधा.",
        askVoiceBtn: "AI ला बोलून विचारा",
        officerBtn: "तज्ज्ञ सल्ला घ्या",
        helplineLabel: "टोल-फ्री किसान कॉल सेंटर",
      }
    }
    if (lang === "hi") {
      return {
        badge: "आसान गाइड और सहायता केंद्र",
        title: "कृषि मित्र कैसे चलाएं? (शुरुआती गाइड व FAQ)",
        subtitle:
          "नए किसानों और जो भाई पढ़ या टाइप नहीं कर सकते उनके लिए हर कदम पर साफ हिंदी आवाज़ (Audio) और आसान निर्देश।",
        listenAll: "पूरी शुरुआत आवाज़ में सुनें",
        stopAudio: "आवाज़ रोकें",
        listenBtn: "सुनें",
        quickStartTitle: "शुरू करने के 4 सबसे आसान कदम",
        searchPlaceholder: "सवाल या सुविधा खोजें (जैसे: आवाज़, फोटो, मंडी, मौसम)...",
        tabGuides: "स्टेप-बाय-स्टेप ऐप गाइड",
        tabFaqs: "सामान्य सवाल-जवाब (FAQ)",
        tabPhoto: "फोटो नियम व मोबाइल ऐप",
        tryFeature: "यह सुविधा खोलें",
        noMatches: "आपकी खोज से जुड़ा कोई परिणाम नहीं मिला। कृपया शब्द बदलें या 'सभी विषय' चुनें।",
        resetFilter: "सभी विषय दिखाएं",
        goodPhotoTitle: "सही और साफ फोटो कैसे लें (सटीक जांच के लिए)",
        badPhotoTitle: "ऐसी फोटो लेने से बचें",
        installAppTitle: "मोबाइल स्क्रीन पर ऐप की तरह कैसे जोड़ें (Android / iPhone)",
        installAndroidTitle: "Android (Google Chrome)",
        installAndroidSteps: [
          "Chrome में ऊपर दाईं ओर 3 बिंदु (⋮) पर टैप करें।",
          "'Add to Home screen' या 'Install app' चुनें।",
          "अब आपके फोन की मुख्य स्क्रीन पर KrishiMitra आइकन जुड़ जाएगा।",
        ],
        installIosTitle: "iPhone (Safari)",
        installIosSteps: [
          "नीचे Share (तीर वाला बॉक्स) बटन दबाएं।",
          "नीचे स्क्रॉल करके 'Add to Home Screen' चुनें।",
          "ऊपर दाईं ओर 'Add' पर टैप करें।",
        ],
        stillHelpTitle: "अभी भी कोई सवाल बाकी है?",
        stillHelpDesc: "हमारे बोलकर समझने वाले AI सहायक से पूछें या सीधे कृषि अधिकारी से संपर्क करें।",
        askVoiceBtn: "AI से बोलकर पूछें",
        officerBtn: "अधिकारी से पूछें",
        helplineLabel: "टोल-फ्री किसान कॉल सेंटर",
      }
    }
    return {
      badge: "Beginner Manual & Help Center",
      title: "How to Use KrishiMitra (App Guide & FAQs)",
      subtitle:
        "Simple step-by-step instructions and one-tap Hindi audio playback designed for beginners and farmers who prefer listening or speaking over typing.",
      listenAll: "Listen Full Quick Guide",
      stopAudio: "Stop Audio",
      listenBtn: "Listen",
      quickStartTitle: "4 Easy Steps to Get Started",
      searchPlaceholder: "Search question or feature (e.g. voice, camera, mandi, GPS)...",
      tabGuides: "Step-by-Step App Guide",
      tabFaqs: "Frequently Asked Questions (FAQ)",
      tabPhoto: "Photo Tips & Phone App",
      tryFeature: "Open Feature",
      noMatches: "No matching guide or FAQ found. Try another keyword or switch back to All Topics.",
      resetFilter: "Show All Topics",
      goodPhotoTitle: "How to Take a Clear Photo (Best Accuracy)",
      badPhotoTitle: "What to Avoid When Taking Photos",
      installAppTitle: "Save KrishiMitra Like a Mobile App (Android & iPhone)",
      installAndroidTitle: "Android (Google Chrome)",
      installAndroidSteps: [
        "Tap the 3-dot menu (⋮) at top-right in Chrome.",
        "Tap 'Add to Home screen' or 'Install app'.",
        "KrishiMitra will appear on your phone home screen like a native app.",
      ],
      installIosTitle: "iPhone (Safari)",
      installIosSteps: [
        "Tap the Share button at the bottom of Safari.",
        "Scroll down and tap 'Add to Home Screen'.",
        "Tap 'Add' at the top-right corner.",
      ],
      stillHelpTitle: "Still Have a Question?",
      stillHelpDesc: "Ask our voice-enabled AI Assistant anytime or reach your Agricultural Extension Officer.",
      askVoiceBtn: "Ask AI by Voice",
      officerBtn: "Ask Agri Officer",
      helplineLabel: "Toll-Free Kisan Call Centre",
    }
  }, [lang])

  const specs = guideData?.platform_specs

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        {/* Top Hero Banner with One-Tap Voice Guide */}
        <Card className="border-primary/20 bg-gradient-to-br from-primary/10 via-emerald-500/5 to-card shadow-sm">
          <CardContent className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-2">
                <Badge variant="outline" className="border-primary/40 text-primary bg-background/70 gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  {labels.badge}
                </Badge>
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                  {labels.title}
                </h1>
                <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
                  {labels.subtitle}
                </p>
              </div>

              {tts.isSupported && guideData?.full_intro_audio && (
                <Button
                  size="lg"
                  onClick={() => tts.speak("help-intro", guideData.full_intro_audio)}
                  variant={tts.speakingId === "help-intro" ? "destructive" : "default"}
                  className="rounded-2xl gap-2 font-semibold shadow-md shrink-0 min-h-[48px]"
                >
                  {tts.speakingId === "help-intro" ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      {labels.stopAudio}
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-5 h-5" />
                      {labels.listenAll}
                    </>
                  )}
                </Button>
              )}
            </div>

            {specs && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="secondary" className="text-xs font-medium">
                  {specs.districts_covered}{" "}
                  {lang === "mr" ? "जिल्हे" : lang === "hi" ? "जिले" : "Districts"}
                </Badge>
                <Badge variant="secondary" className="text-xs font-medium">
                  {specs.supported_crops}{" "}
                  {lang === "mr" ? "समर्थित पिके" : lang === "hi" ? "समर्थित फसलें" : "Supported Crops"}
                </Badge>
                {specs.disease_classes > 0 && (
                  <Badge variant="secondary" className="text-xs font-medium">
                    {specs.disease_classes}{" "}
                    {lang === "mr" ? "रोग वर्ग" : lang === "hi" ? "रोग श्रेणियां" : "Disease Classes"}
                  </Badge>
                )}
                <a href={`tel:${specs.kisan_call_centre.replace(/[^0-9]/g, "")}`}>
                  <Badge variant="outline" className="text-xs font-semibold border-primary/40 bg-background/80 hover:bg-primary/10 gap-1.5 cursor-pointer">
                    <PhoneCall className="w-3 h-3 text-primary" />
                    {labels.helplineLabel}: {specs.kisan_call_centre}
                  </Badge>
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        {loading && !guideData ? (
          <Card>
            <CardContent className="p-12 flex items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm">
                {lang === "mr" ? "मार्गदर्शक लोड होत आहे..." : lang === "hi" ? "गाइड लोड हो रहा है..." : "Loading Farmer Guide..."}
              </span>
            </CardContent>
          </Card>
        ) : guideData ? (
          <>
            {/* 4 Visual Quick-Start Picture Cards */}
            <div className="space-y-3">
              <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                {labels.quickStartTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {guideData.quick_start_steps.map((step) => {
                  const speaking = tts.speakingId === `qs-${step.step}`
                  return (
                    <Card key={step.step} className="flex flex-col justify-between border-border/70 hover:border-primary/40 transition-colors">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                              {step.step}
                            </span>
                            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                              <GuideIcon name={step.icon} className="w-4 h-4" />
                            </div>
                          </div>
                          {tts.isSupported && (
                            <Button
                              type="button"
                              size="sm"
                              variant={speaking ? "destructive" : "outline"}
                              onClick={() => tts.speak(`qs-${step.step}`, step.audio_script)}
                              className="h-7 px-2.5 text-xs rounded-full gap-1"
                              aria-label={`${labels.listenBtn} ${step.title}`}
                            >
                              {speaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                              <span>{speaking ? labels.stopAudio : labels.listenBtn}</span>
                            </Button>
                          )}
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-bold text-sm text-foreground leading-snug">{step.title}</h3>
                          <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                        </div>
                      </CardContent>
                      <div className="px-4 pb-4 pt-0">
                        <Link href={step.route}>
                          <Button variant="secondary" size="sm" className="w-full justify-between text-xs h-8 rounded-xl font-semibold">
                            <span>{step.cta}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>

            {/* Unified Search & Category Filters */}
            <Card className="border-border/70">
              <CardContent className="p-4 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={labels.searchPlaceholder}
                    className="pl-10 pr-9 h-10 text-sm rounded-xl"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground hover:text-foreground"
                      aria-label="Clear search"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {guideData.categories.map((cat) => (
                    <Button
                      key={cat.id}
                      type="button"
                      size="sm"
                      variant={selectedCategory === cat.id ? "default" : "outline"}
                      onClick={() => setSelectedCategory(cat.id)}
                      className="h-7 text-xs rounded-full px-3"
                    >
                      {cat.label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Main Content Tabs: Feature Manuals | FAQs | Photo & Phone Tips */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
              <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3 h-auto gap-1 p-1 bg-muted/60 rounded-2xl">
                <TabsTrigger value="guides" className="rounded-xl py-2.5 text-xs sm:text-sm font-semibold gap-2">
                  <BookOpen className="w-4 h-4" />
                  <span>{labels.tabGuides}</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {filteredManuals.length}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="faqs" className="rounded-xl py-2.5 text-xs sm:text-sm font-semibold gap-2">
                  <MessageCircleQuestion className="w-4 h-4" />
                  <span>{labels.tabFaqs}</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {filteredFaqs.length}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="photo" className="rounded-xl py-2.5 text-xs sm:text-sm font-semibold gap-2">
                  <Smartphone className="w-4 h-4" />
                  <span>{labels.tabPhoto}</span>
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Visual Feature Manuals */}
              <TabsContent value="guides" className="space-y-4">
                {filteredManuals.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="p-8 text-center space-y-3">
                      <p className="text-sm text-muted-foreground">{labels.noMatches}</p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {filteredFaqs.length > 0 && (
                          <Button size="sm" onClick={() => setActiveTab("faqs")} className="gap-1.5">
                            <span>
                              {lang === "mr"
                                ? `${filteredFaqs.length} संबंधित प्रश्न पहा`
                                : lang === "hi"
                                ? `${filteredFaqs.length} मिलते सवाल-जवाब देखें`
                                : `View ${filteredFaqs.length} matching FAQ(s)`}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCategory("all")
                            setSearchQuery("")
                          }}
                        >
                          {labels.resetFilter}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredManuals.map((manual) => {
                      const speaking = tts.speakingId === `man-${manual.id}`
                      return (
                        <Card key={manual.id} className="flex flex-col justify-between border-border/70">
                          <CardHeader className="pb-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                  <GuideIcon name={manual.icon} className="w-5 h-5" />
                                </div>
                                <div>
                                  <CardTitle className="text-base">{manual.title}</CardTitle>
                                  <CardDescription className="text-xs mt-0.5 leading-relaxed">
                                    {manual.tagline}
                                  </CardDescription>
                                </div>
                              </div>
                              {tts.isSupported && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={speaking ? "destructive" : "outline"}
                                  onClick={() => tts.speak(`man-${manual.id}`, manual.audio_script)}
                                  className="h-8 px-2.5 rounded-full text-xs gap-1 shrink-0"
                                >
                                  {speaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                                  <span>{speaking ? labels.stopAudio : labels.listenBtn}</span>
                                </Button>
                              )}
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                            <ol className="space-y-2.5">
                              {manual.steps.map((stepText, idx) => (
                                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground/90 leading-relaxed">
                                  <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <span>{stepText}</span>
                                </li>
                              ))}
                            </ol>
                            <Link href={manual.route} className="block pt-1">
                              <Button variant="outline" size="sm" className="w-full justify-between rounded-xl font-semibold text-xs h-9 hover:bg-primary/5 hover:border-primary/40">
                                <span>{manual.cta || labels.tryFeature}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-primary" />
                              </Button>
                            </Link>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </TabsContent>

              {/* Tab 2: Searchable Audio FAQs */}
              <TabsContent value="faqs" className="space-y-4">
                {filteredFaqs.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="p-8 text-center space-y-3">
                      <p className="text-sm text-muted-foreground">{labels.noMatches}</p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {filteredManuals.length > 0 && (
                          <Button size="sm" onClick={() => setActiveTab("guides")} className="gap-1.5">
                            <span>
                              {lang === "mr"
                                ? `${filteredManuals.length} संबंधित मार्गदर्शक पहा`
                                : lang === "hi"
                                ? `${filteredManuals.length} मिलते ऐप गाइड देखें`
                                : `View ${filteredManuals.length} matching Guide(s)`}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCategory("all")
                            setSearchQuery("")
                          }}
                        >
                          {labels.resetFilter}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-4 sm:p-6">
                      <Accordion type="single" collapsible className="w-full">
                        {filteredFaqs.map((faq) => {
                          const speaking = tts.speakingId === `faq-${faq.id}`
                          return (
                            <AccordionItem key={faq.id} value={faq.id}>
                              <AccordionTrigger className="text-sm sm:text-base font-semibold text-left hover:no-underline hover:text-primary py-4">
                                <span className="pr-3">{faq.question}</span>
                              </AccordionTrigger>
                              <AccordionContent className="space-y-3 pb-4">
                                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                  {faq.answer}
                                </p>
                                {tts.isSupported && (
                                  <div>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={speaking ? "destructive" : "outline"}
                                      onClick={() => tts.speak(`faq-${faq.id}`, faq.audio_script)}
                                      className="h-7 px-3 rounded-full text-xs gap-1.5"
                                    >
                                      {speaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                                      <span>{speaking ? labels.stopAudio : labels.listenBtn}</span>
                                    </Button>
                                  </div>
                                )}
                              </AccordionContent>
                            </AccordionItem>
                          )
                        })}
                      </Accordion>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Tab 3: Photo Do's/Don'ts + Install App on Phone */}
              <TabsContent value="photo" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="border-emerald-500/30 bg-emerald-500/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-5 h-5" />
                        {labels.goodPhotoTitle}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {guideData.photo_tips.do.map((tip, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground/90">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-destructive/30 bg-destructive/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2 text-destructive">
                        <XCircle className="w-5 h-5" />
                        {labels.badPhotoTitle}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {guideData.photo_tips.dont.map((tip, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground/90">
                          <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>

                {/* PWA Phone Installation Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Smartphone className="w-5 h-5 text-primary" />
                      {labels.installAppTitle}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                      <h3 className="text-sm font-bold text-foreground">{labels.installAndroidTitle}</h3>
                      <ol className="space-y-1.5 text-xs sm:text-sm text-muted-foreground list-decimal list-inside">
                        {labels.installAndroidSteps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                      <h3 className="text-sm font-bold text-foreground">{labels.installIosTitle}</h3>
                      <ol className="space-y-1.5 text-xs sm:text-sm text-muted-foreground list-decimal list-inside">
                        {labels.installIosSteps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Footer Helpline & Direct Action Card */}
            <Card className="border-primary/25 bg-card/90">
              <CardContent className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Building2 className="w-4 h-4 text-primary" />
                    <span>{labels.stillHelpTitle}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{labels.stillHelpDesc}</p>
                  {specs?.agro_zone && (
                    <p className="text-[11px] font-medium text-primary">
                      {specs.user_district}: {specs.agro_zone}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link href="/dashboard/chatbot">
                    <Button size="sm" className="rounded-xl gap-1.5 font-semibold">
                      <Bot className="w-4 h-4" />
                      {labels.askVoiceBtn}
                    </Button>
                  </Link>
                  <Link href="/dashboard/expert-consult">
                    <Button size="sm" variant="outline" className="rounded-xl gap-1.5 font-semibold">
                      <Stethoscope className="w-4 h-4 text-primary" />
                      {labels.officerBtn}
                    </Button>
                  </Link>
                  {specs?.kisan_call_centre && (
                    <a href={`tel:${specs.kisan_call_centre.replace(/[^0-9]/g, "")}`}>
                      <Button size="sm" variant="secondary" className="rounded-xl gap-1.5 font-semibold">
                        <PhoneCall className="w-4 h-4 text-primary" />
                        {specs.kisan_call_centre}
                      </Button>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
