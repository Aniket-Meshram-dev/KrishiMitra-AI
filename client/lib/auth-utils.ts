"use client"

import { useEffect, useState } from "react"

export interface AuthUser {
  id?: number
  name?: string
  phone?: string
  role?: string
  district?: string
  taluka?: string
  village?: string
  preferred_language?: string
  crops?: string[]
  [key: string]: any
}

export function getRoleHomePath(role?: string | null): string {
  if (role === "admin") return "/admin"
  if (role === "officer") return "/officer"
  return "/dashboard"
}

export function getSafeRedirectTarget(rawNext?: string | null, role?: string | null): string {
  const fallback = getRoleHomePath(role)
  if (!rawNext || typeof rawNext !== "string") return fallback
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback
  if (trimmed.startsWith("/login") || trimmed.startsWith("/register")) return fallback
  if (trimmed.startsWith("/admin") && role !== "admin") return fallback
  if (trimmed.startsWith("/officer") && role !== "officer" && role !== "admin") return "/dashboard"
  return trimmed
}

const VERIFIED_SESSION_KEY = "krishimitra_verified_token"
let verifiedTokenInMemory: string | null = null

export function markSessionVerified(token?: string | null): void {
  if (!token) return
  verifiedTokenInMemory = token
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(VERIFIED_SESSION_KEY, token)
    } catch {}
  }
}

export function isSessionVerified(token?: string | null): boolean {
  if (!token) return false
  if (verifiedTokenInMemory === token) return true
  if (typeof window !== "undefined") {
    try {
      if (sessionStorage.getItem(VERIFIED_SESSION_KEY) === token) {
        verifiedTokenInMemory = token
        return true
      }
    } catch {}
  }
  return false
}

export function clearAuthSession(): void {
  verifiedTokenInMemory = null
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(VERIFIED_SESSION_KEY)
  } catch {}
  const savedLang = localStorage.getItem("krishimitra_lang")
  localStorage.removeItem("krishimitra_token")
  localStorage.removeItem("krishimitra_user")
  Object.keys(localStorage)
    .filter((k) => k.startsWith("krishimitra_") && k !== "krishimitra_lang")
    .forEach((k) => localStorage.removeItem(k))
  if (savedLang) localStorage.setItem("krishimitra_lang", savedLang)
  window.dispatchEvent(new Event("profileUpdated"))
}

export function useAuthSession() {
  const [hydrated, setHydrated] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    const readSession = () => {
      try {
        const token = localStorage.getItem("krishimitra_token")
        const rawUser = localStorage.getItem("krishimitra_user")
        if (token && rawUser) {
          setIsAuthenticated(true)
          setUser(JSON.parse(rawUser))
        } else {
          setIsAuthenticated(false)
          setUser(null)
        }
      } catch {
        setIsAuthenticated(false)
        setUser(null)
      } finally {
        setHydrated(true)
      }
    }

    readSession()
    window.addEventListener("profileUpdated", readSession)
    window.addEventListener("authExpired", readSession)
    window.addEventListener("storage", readSession)
    return () => {
      window.removeEventListener("profileUpdated", readSession)
      window.removeEventListener("authExpired", readSession)
      window.removeEventListener("storage", readSession)
    }
  }, [])

  const portalHref = (targetPath: string) => {
    if (hydrated && isAuthenticated) return targetPath
    return `/login?next=${encodeURIComponent(targetPath)}`
  }

  return { hydrated, isAuthenticated, user, portalHref }
}
