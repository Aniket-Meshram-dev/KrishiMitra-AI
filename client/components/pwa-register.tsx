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
      const registerServiceWorker = () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .then((reg) => {
            console.log("[PWA] Service Worker registered successfully:", reg.scope)
          })
          .catch((err) => {
            console.log("[PWA] Service Worker registration failed:", err)
          })
      }

      if (document.readyState === "complete") {
        registerServiceWorker()
      } else {
        window.addEventListener("load", registerServiceWorker, { once: true })
      }

      window.addEventListener("beforeinstallprompt", (e: any) => {
        e.preventDefault()
        setDeferredPrompt(e)
        try {
          if (localStorage.getItem("krishimitra_pwa_dismissed") !== "1") {
            setShowInstallBanner(true)
          }
        } catch {
          setShowInstallBanner(true)
        }
      })
    }
  }, [])

  const handleDismiss = () => {
    setShowInstallBanner(false)
    try {
      localStorage.setItem("krishimitra_pwa_dismissed", "1")
    } catch {}
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === "accepted") {
      handleDismiss()
    }
    setDeferredPrompt(null)
  }

  if (!showInstallBanner) return null

  return (
    <div className="fixed bottom-4 right-4 z-40 px-3 py-2 bg-background/95 border border-border/70 shadow-lg backdrop-blur-xl rounded-full flex items-center gap-2.5 max-w-[calc(100vw-2rem)] animate-in fade-in slide-in-from-bottom-4">
      <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm flex-shrink-0">
        🌱
      </div>
      <span className="text-xs font-medium text-foreground truncate max-w-[130px] sm:max-w-[170px]">
        {t("pwa.installTitle")}
      </span>
      <Button size="sm" onClick={handleInstall} className="h-7 px-2.5 gap-1 text-xs rounded-full font-medium">
        <Download className="w-3.5 h-3.5" /> {t("pwa.installBtn")}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="h-7 w-7 rounded-full flex-shrink-0"
        aria-label={t("pwa.dismiss")}
        onClick={handleDismiss}
      >
        <X className="w-3.5 h-3.5 text-muted-foreground" />
      </Button>
    </div>
  )
}
