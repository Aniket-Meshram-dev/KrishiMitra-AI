"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Download, X } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export function PwaRegister() {
  const { t } = useLanguage()
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => {
            console.log("[PWA] Service Worker registered successfully:", reg.scope)
          })
          .catch((err) => {
            console.log("[PWA] Service Worker registration failed:", err)
          })
      })

      window.addEventListener("beforeinstallprompt", (e: any) => {
        e.preventDefault()
        setDeferredPrompt(e)
        setShowInstallBanner(true)
      })
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === "accepted") {
      setShowInstallBanner(false)
    }
    setDeferredPrompt(null)
  }

  if (!showInstallBanner) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 p-4 bg-background/95 border border-border/70 shadow-2xl backdrop-blur-xl rounded-2xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-5">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-lg shadow-sm">
          🌱
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground">{t("pwa.installTitle")}</h4>
          <p className="text-xs text-muted-foreground">{t("pwa.installDesc")}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Button size="sm" onClick={handleInstall} className="gap-1.5 min-h-[44px] text-xs rounded-xl font-medium">
          <Download className="w-4 h-4" /> {t("pwa.installBtn")}
        </Button>
        <Button size="icon" variant="ghost" className="min-h-[44px] min-w-[44px] rounded-xl" aria-label={t("pwa.dismiss")} onClick={() => setShowInstallBanner(false)}>
          <X className="w-4 h-4 text-muted-foreground" />
        </Button>
      </div>
    </div>
  )
}
