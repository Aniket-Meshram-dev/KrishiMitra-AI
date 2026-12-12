"use client"

import { AuthGuard } from "@/components/auth/auth-guard"

const ADMIN_PORTAL_ROLES = ["admin"]

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AuthGuard allowedRoles={ADMIN_PORTAL_ROLES}>{children}</AuthGuard>
}
