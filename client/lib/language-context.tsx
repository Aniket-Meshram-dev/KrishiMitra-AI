"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { Language, LOCALES, LocaleConfig, translate, formatNumber as fmtNum, formatCurrency as fmtCurr, formatDate as fmtDate } from "@/lib/i18n"

interface LanguageContextType {
  lang: Language
  language: Language
  isInitialized: boolean
  locale: LocaleConfig
  setLanguage: (l: Language) => void
  setLang: (l: Language) => void
  t: (key: string, fallback?: string) => string
  formatNumber: (val: number) => string
  formatCurrency: (val: number) => string
  formatDate: (date: Date | string | number) => string
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en")
  const [isInitialized, setIsInitialized] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("krishimitra_lang") as Language
      if (stored && (stored === "mr" || stored === "hi" || stored === "en")) {
        setLangState(stored)
        document.documentElement.lang = stored
      } else {
        // Default to English for new visitors
        localStorage.setItem("krishimitra_lang", "en")
        document.documentElement.lang = "en"
      }
      setIsInitialized(true)
    }
  }, [])

  const setLanguage = useCallback((newLang: Language) => {
    setLangState(newLang)
    if (typeof window !== "undefined") {
      localStorage.setItem("krishimitra_lang", newLang)
      document.documentElement.lang = newLang
      window.dispatchEvent(new Event("languageChanged"))

      // Update stored user profile if available
      try {
        const userStr = localStorage.getItem("krishimitra_user")
        if (userStr) {
          const user = JSON.parse(userStr)
          user.preferred_language = newLang
          localStorage.setItem("krishimitra_user", JSON.stringify(user))
        }
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    const handleLangChange = () => {
      const stored = localStorage.getItem("krishimitra_lang") as Language
      if (stored && stored !== lang) {
        setLangState(stored)
      }
    }
    window.addEventListener("languageChanged", handleLangChange)
    return () => window.removeEventListener("languageChanged", handleLangChange)
  }, [lang])

  const t = useCallback((key: string, fallback?: string) => {
    return translate(lang, key, fallback)
  }, [lang])

  const formatNumber = useCallback((val: number) => {
    return fmtNum(val, lang)
  }, [lang])

  const formatCurrency = useCallback((val: number) => {
    return fmtCurr(val, lang)
  }, [lang])

  const formatDate = useCallback((date: Date | string | number) => {
    return fmtDate(date, lang)
  }, [lang])

  const value: LanguageContextType = {
    lang,
    language: lang,
    isInitialized,
    locale: LOCALES[lang] || LOCALES.en,
    setLanguage,
    setLang: setLanguage,
    t,
    formatNumber,
    formatCurrency,
    formatDate,
  }

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    // Graceful fallback for components outside of provider (e.g. testing or static builds)
    const fallbackLang: Language = "en"
    return {
      lang: fallbackLang,
      language: fallbackLang,
      isInitialized: true,
      locale: LOCALES.en,
      setLanguage: () => {},
      setLang: () => {},
      t: (key: string, fallback?: string) => translate(fallbackLang, key, fallback),
      formatNumber: (v: number) => fmtNum(v, fallbackLang),
      formatCurrency: (v: number) => fmtCurr(v, fallbackLang),
      formatDate: (d: any) => fmtDate(d, fallbackLang),
    }
  }
  return context
}
