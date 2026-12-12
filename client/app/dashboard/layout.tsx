"use client"

import { AuthGuard } from "@/components/auth/auth-guard"

const FARMER_PORTAL_ROLES = ["farmer", "officer", "admin"]

export default function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AuthGuard allowedRoles={FARMER_PORTAL_ROLES}>{children}</AuthGuard>
}
