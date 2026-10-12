"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sprout, Home, ArrowLeft } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export default function NotFound() {
  const { language } = useLanguage()

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glowing backdrop */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative z-10 max-w-md w-full text-center space-y-6 p-8 rounded-3xl border border-border/60 bg-card/80 backdrop-blur-xl shadow-xl">
        <div className="w-20 h-20 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto text-primary shadow-inner">
          <Sprout className="w-10 h-10 animate-bounce" />
        </div>

        <div className="space-y-2">
          <Badge variant="outline" className="border-primary text-primary px-3 py-1 font-mono text-sm">
            404 — {language === "mr" ? "पृष्ठ आढळले नाही" : language === "hi" ? "पृष्ठ नहीं मिला" : "Page Not Found"}
          </Badge>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">
            {language === "mr" ? "हे पृष्ठ उपलब्ध नाही" : language === "hi" ? "यह पृष्ठ उपलब्ध नहीं है" : "Lost in the Fields"}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {language === "mr"
              ? "आपण शोधत असलेले पृष्ठ अस्तित्वात नाही किंवा दुसरीकडे हलवण्यात आले आहे."
              : language === "hi"
              ? "आप जो पृष्ठ खोज रहे हैं वह मौजूद नहीं है या हटा दिया गया है।"
              : "The page you are looking for does not exist or has been moved to a new route."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link href="/" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2 font-medium">
              <Home className="w-4 h-4" />
              {language === "mr" ? "मुख्यपृष्ठावर जा" : language === "hi" ? "मुख्य पृष्ठ" : "Go to Homepage"}
            </Button>
          </Link>
          <Link href="/dashboard" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2">
              <ArrowLeft className="w-4 h-4" />
              {language === "mr" ? "डॅशबोर्ड" : language === "hi" ? "डैशबोर्ड" : "Dashboard"}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
