"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, ShieldCheck } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { apiClient } from "@/lib/api-client"
import { clearAuthSession, getRoleHomePath, isSessionVerified, markSessionVerified } from "@/lib/auth-utils"
import { useLanguage } from "@/lib/language-context"

interface AuthGuardProps {
  children: React.ReactNode
  allowedRoles?: string[]
  loginPath?: string
}

/**
 * Route-level authentication & RBAC guard mounted at the layout root.
 * Verifies the session token once per session so switching tabs within the portal is instant.
 */
export function AuthGuard({
  children,
  allowedRoles = ["farmer", "officer", "admin"],
  loginPath = "/login",
}: AuthGuardProps) {
  const router = useRouter()
  const { language } = useLanguage()
  const [status, setStatus] = useState<"checking" | "authorized" | "unauthorized">("checking")

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    const redirectToLogin = () => {
      if (!active || typeof window === "undefined") return
      const currentTarget = `${window.location.pathname}${window.location.search}`
      const nextQuery = currentTarget && currentTarget !== "/" ? `?next=${encodeURIComponent(currentTarget)}` : ""
      router.replace(`${loginPath}${nextQuery}`)
    }

    const verify = async () => {
      if (typeof window === "undefined") return
      const token = localStorage.getItem("krishimitra_token")
      const stored = localStorage.getItem("krishimitra_user")
      if (!token || !stored) {
        clearAuthSession()
        if (active) setStatus("unauthorized")
        redirectToLogin()
        return
      }

      // Fast path: once verified during this login/session, authorize immediately with zero spinner
      if (isSessionVerified(token)) {
        try {
          const parsed = JSON.parse(stored)
          if (parsed?.role) {
            if (!allowedRoles.includes(parsed.role)) {
              setStatus("unauthorized")
              router.replace(getRoleHomePath(parsed.role))
              return
            }
            setStatus("authorized")
            return
          }
        } catch {}
      }

      try {
        const me = await apiClient.getMe(controller.signal)
        if (!active || controller.signal.aborted) return
        if (!me || !me.role) {
          clearAuthSession()
          setStatus("unauthorized")
          redirectToLogin()
          return
        }
        if (!allowedRoles.includes(me.role)) {
          setStatus("unauthorized")
          router.replace(getRoleHomePath(me.role))
          return
        }
        markSessionVerified(token)
        setStatus("authorized")
      } catch (err: any) {
        if (!active || controller.signal.aborted || err?.name === "AbortError") {
          return
        }
        // Only invalidate session if token is actually absent; do not wipe localStorage on navigation aborts/network blips
        const stillHasToken = localStorage.getItem("krishimitra_token")
        const stillHasUser = localStorage.getItem("krishimitra_user")
        if (!stillHasToken || !stillHasUser) {
          clearAuthSession()
          setStatus("unauthorized")
          redirectToLogin()
          return
        }
        try {
          const parsed = JSON.parse(stillHasUser)
          if (parsed?.role && allowedRoles.includes(parsed.role)) {
            setStatus("authorized")
          } else {
            setStatus("unauthorized")
            router.replace(getRoleHomePath(parsed?.role))
          }
        } catch {
          clearAuthSession()
          setStatus("unauthorized")
          redirectToLogin()
        }
      }
    }

    verify()

    const handleAuthExpired = () => {
      if (!active) return
      clearAuthSession()
      setStatus("unauthorized")
      redirectToLogin()
    }

    window.addEventListener("authExpired", handleAuthExpired)
    return () => {
      active = false
      controller.abort()
      window.removeEventListener("authExpired", handleAuthExpired)
    }
  }, [allowedRoles, loginPath, router])

  if (status !== "authorized") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 gap-4">
        <BrandLogo size="lg" />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {status === "checking" ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-primary" />
          )}
          <span>
            {status === "checking"
              ? language === "mr"
                ? "सत्र तपासत आहे..."
                : language === "hi"
                  ? "सत्र सत्यापित हो रहा है..."
                  : "Verifying secure session..."
              : language === "mr"
                ? "लॉगिन पृष्ठावर पाठवत आहे..."
                : language === "hi"
                  ? "लॉगिन पृष्ठ पर ले जाया जा रहा है..."
                  : "Redirecting to sign in..."}
          </span>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
