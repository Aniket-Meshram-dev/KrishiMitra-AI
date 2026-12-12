"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion"
import {
  Camera,
  Cloud,
  Mic,
  ArrowRight,
  CheckCircle2,
  Sprout,
  TrendingUp,
  HelpCircle,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { apiClient } from "@/lib/api-client"
import { useAuthSession } from "@/lib/auth-utils"

export function PlatformShowcase() {
  const { lang } = useLanguage()
  const { portalHref } = useAuthSession()
  const [activeTab, setActiveTab] = useState<"vision" | "mandi" | "voice">("vision")
  const [stats, setStats] = useState<any>(null)
  const [mandi, setMandi] = useState<any>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  })
  const imageParallax = useTransform(scrollYProgress, [0, 1], shouldReduceMotion ? [0, 0] : [20, -20])

  useEffect(() => {
    let active = true
    apiClient.getPublicStats().then((res) => { if (active && res) setStats(res) }).catch(() => {})
    apiClient.getMandiPrices("Amravati", lang, undefined, false).then((res) => { if (active && res) setMandi(res) }).catch(() => {})
    return () => { active = false }
  }, [lang])

  const tabs = [
    {
      id: "vision" as const,
      icon: Camera,
      label: lang === "mr" ? "AI रोग व माती तपासणी" : lang === "hi" ? "AI रोग व मृदा जांच" : "AI Disease & Soil",
      badge: stats?.disease_classes ? `${stats.disease_classes} Classes` : "ConvNeXt + ICAR",
      image: "/images/landing-disease-ai.webp",
      alt: "Vibrant citrus leaves and healthy black cotton soil macro view",
      title:
        lang === "mr"
          ? "पानाचा फोटो काढा — २ सेकंदांत अचूक निदान व खत प्रमाण"
          : lang === "hi"
            ? "पत्ती की फोटो लें — सेकंडों में सटीक रोग पहचान व खाद गणना"
            : "Snap Any Leaf — Instant Pathology & Soil Card Dosage",
      desc:
        lang === "mr"
          ? "९०% खात्री सुरक्षा गेटसह ३९ पिकांची रोग ओळख आणि तुमच्या शेताच्या एकरनुसार युरिया, DAP व पोटाशची नेमकी मात्रा."
          : lang === "hi"
            ? "90% सुरक्षा जांच के साथ 39 फसलों की रोग पहचान और आपके खेत की एकड़ ज़मीन के अनुसार यूरिया-DAP-पोटाश की सटीक मात्रा।"
            : "Closed-scope 90% safety-gated disease diagnosis across 39 Maharashtra crops paired with exact per-acre ICAR fertilizer dosages.",
      points:
        lang === "mr"
          ? [
              "३९ महाराष्ट्र पिके व फळबागांचा समावेश",
              "सेंद्रिय व रासायनिक फवारणीचे अचूक प्रमाण",
              "मृदा आरोग्य पत्रिका OCR व थेट पीक शिफारस",
            ]
          : lang === "hi"
            ? [
                "39 प्रमुख फसलें और बागवानी का पूरा कवरेज",
                "जैविक व रासायनिक छिड़काव की सटीक मात्रा",
                "मृदा स्वास्थ्य कार्ड OCR से सीधे उर्वरक योजना",
              ]
            : [
                "Supports 39 Maharashtra horticulture & field crops",
                "Verified organic + chemical spray dosages per liter",
                "OCR Soil Card parser auto-syncs farm acreage plans",
              ],
      ctaHref: "/dashboard/disease-detection",
      ctaLabel: lang === "mr" ? "रोग स्कॅनर उघडा" : lang === "hi" ? "रोग स्कैनर खोलें" : "Try Disease Scanner",
    },
    {
      id: "mandi" as const,
      icon: TrendingUp,
      label: lang === "mr" ? "APMC बाजारभाव व हवामान" : lang === "hi" ? "APMC मंडी व मौसम" : "Live Mandi & Weather",
      badge: mandi?.commodities?.length ? `${mandi.commodities.length} Live Lots` : "Agmarknet",
      image: "/images/landing-mandi-field.webp",
      alt: "Nagpur Santra oranges, red onions, and golden grain at Maharashtra APMC market",
      title:
        lang === "mr"
          ? "तुमच्या जिल्ह्यातील थेट APMC दर आणि सुरक्षित फवारणी वेळ"
          : lang === "hi"
            ? "आपके जिले के लाइव APMC मंडी भाव व सुरक्षित छिड़काव विंडो"
            : "Real-Time District APMC Rates & Spray-Window Forecast",
      desc:
        lang === "mr"
          ? "कोणतेही अंदाजे दर नाहीत — सरकारी Agmarknet वरून थेट आवक दर आणि गाव-पातळीवर ७ दिवसांचा पाऊस व वाऱ्याचा अंदाज."
          : lang === "hi"
            ? "कोई अनुमानित भाव नहीं — सरकारी Agmarknet से सीधे ताज़ा भाव और गांव-स्तर पर 7-दिन का बारिश-हवा पूर्वानुमान।"
            : "Zero mock prices — genuine daily Agmarknet arrivals with 7-day trend charts paired with hourly rain and wind spray safety windows.",
      points:
        lang === "mr"
          ? [
              "३६ जिल्हे व गाव-पातळीवर अचूक GPS हवामान",
              "किमान, कमाल व सर्वसाधारण (Modal) प्रतिक्विंटल दर",
              "फवारणीसाठी हिरवा / सावधान / टाळा संकेत",
            ]
          : lang === "hi"
            ? [
                "सभी 36 जिलों व गांवों के लिए GPS सटीक मौसम",
                "न्यूनतम, अधिकतम और मॉडल मंडी दर व रुझान चार्ट",
                "हवा और बारिश के आधार पर छिड़काव सुरक्षा सलाह",
              ]
            : [
                "Pinpoint village & GPS forecast across all 36 districts",
                "Min / Modal / Max ₹ per quintal rates + CSV export",
                "Auto-highlights your saved profile crops first",
              ],
      ctaHref: "/dashboard/mandi",
      ctaLabel: lang === "mr" ? "बाजारभाव पहा" : lang === "hi" ? "मंडी भाव देखें" : "Explore Mandi Rates",
    },
    {
      id: "voice" as const,
      icon: Mic,
      label: lang === "mr" ? "आवाज AI व सोपे मार्गदर्शक" : lang === "hi" ? "आवाज़ AI व गाइड" : "Voice AI & Guide",
      badge: lang === "mr" ? "ऑडिओ मदत" : lang === "hi" ? "बोलकर पूछें" : "Voice First",
      image: "/images/landing-hero-farm.webp",
      alt: "Farmer using smartphone voice assistant in citrus farm",
      title:
        lang === "mr"
          ? "टाईप न करता थेट बोलून प्रश्न विचारा आणि आवाजात उत्तरे ऐका"
          : lang === "hi"
            ? "बिना टाइप किए बोलकर सवाल पूछें और स्पष्ट आवाज़ में उत्तर सुनें"
            : "Speak Naturally Without Typing & Listen Step-by-Step",
      desc:
        lang === "mr"
          ? "नवीन आणि कमी शिकलेल्या शेतकरी बांधवांसाठी प्रत्येक पानावर स्पीकर बटण, व्हॉइस चॅट आणि संपूर्ण अ‍ॅप मार्गदर्शक."
          : lang === "hi"
            ? "नए व कम पढ़े-लिखे किसान भाइयों के लिए हर पेज पर स्पीकर बटन, वॉइस चैट और आसान ऐप गाइड उपलब्ध है।"
            : "Designed for every farmer — ask questions via microphone, listen cleanly via built-in voice playback, and follow beginner audio guides.",
      points:
        lang === "mr"
          ? [
              "माईक दाबून मराठी, हिंदी किंवा इंग्रजीत विचारा",
              "प्रत्येक मार्गदर्शक व FAQ वर १-टॅप ऑडिओ प्लेबॅक",
              "कृषी अधिकारी सल्ला व सरकारी योजना पात्रता तपासणी",
            ]
          : lang === "hi"
            ? [
                "माइक दबाकर मराठी, हिंदी या अंग्रेजी में पूछें",
                "हर गाइड और सवाल-जवाब पर 1-टैप ऑडियो प्लेबैक",
                "किसान कॉल सेंटर 1800-180-1551 व अधिकारी संपर्क",
              ]
            : [
                "Hands-free voice Q&A with official citations",
                "Dedicated Beginner Manual & Audio FAQ Center",
                "Installable mobile app (PWA) for Android & iPhone",
              ],
      ctaHref: "/dashboard/help",
      ctaLabel: lang === "mr" ? "वापर मार्गदर्शक पहा" : lang === "hi" ? "ऐप गाइड देखें" : "Open App Guide",
    },
  ]

  const current = tabs.find((tb) => tb.id === activeTab) || tabs[0]

  return (
    <section id="showcase" ref={sectionRef} className="py-16 sm:py-24 bg-background relative overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <motion.div
          className="text-center max-w-3xl mx-auto space-y-3"
          initial={shouldReduceMotion ? false : { opacity: 1, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.45 }}
        >
          <Badge variant="pill" className="px-3.5 py-1">
            <Sprout className="w-3.5 h-3.5" />
            <span>
              {lang === "mr" ? "थेट व्यासपीठ दर्शन" : lang === "hi" ? "प्लेटफॉर्म झलक" : "Platform Showcase"}
            </span>
          </Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-foreground tracking-tight text-balance">
            {lang === "mr"
              ? "शेतीच्या प्रत्येक निर्णयासाठी एकच स्मार्ट व्यासपीठ"
              : lang === "hi"
                ? "खेती के हर फैसले के लिए एक स्मार्ट डिजिटल साथी"
                : "One Cohesive Workspace Built for Real Field Decisions"}
          </h2>
        </motion.div>

        {/* Pill Tab Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {tabs.map((tb) => {
            const active = activeTab === tb.id
            return (
              <Button
                key={tb.id}
                type="button"
                variant={active ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab(tb.id)}
                className="rounded-full px-4 h-10 gap-2 text-xs sm:text-sm font-semibold transition-all"
              >
                <tb.icon className="w-4 h-4" />
                <span>{tb.label}</span>
              </Button>
            )
          })}
        </div>

        {/* Interactive Showcase Split Card */}
        <Card className="border-border/70 bg-gradient-to-br from-card via-card to-primary/[0.03] shadow-xl rounded-3xl overflow-hidden">
          <CardContent className="p-4 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="grid lg:grid-cols-12 gap-8 items-center"
              >
                {/* Nano Banana Showcase Visual with Subtle Scroll Parallax */}
                <div className="lg:col-span-6">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border/60 shadow-lg bg-muted">
                    <motion.img
                      style={{ y: imageParallax, scale: 1.05 }}
                      src={current.image}
                      alt={current.alt}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge className="bg-background/90 text-foreground backdrop-blur-md border border-border/60 shadow-sm">
                        {current.badge}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Feature Details */}
                <div className="lg:col-span-6 space-y-5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                    <current.icon className="w-4 h-4" />
                    <span>{current.label}</span>
                  </div>

                  <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground leading-snug">
                    {current.title}
                  </h3>

                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {current.desc}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {current.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/90">
                        <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <Button asChild className="rounded-xl font-semibold gap-1.5">
                      <Link href={portalHref(current.ctaHref)}>
                        <span>{current.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" className="rounded-xl gap-1.5 text-muted-foreground hover:text-primary">
                      <Link href={portalHref("/dashboard/help")}>
                        <HelpCircle className="w-4 h-4" />
                        <span>{lang === "mr" ? "कसे वापरावे?" : lang === "hi" ? "कैसे चलाएं?" : "See Guide"}</span>
                      </Link>
                    </Button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
