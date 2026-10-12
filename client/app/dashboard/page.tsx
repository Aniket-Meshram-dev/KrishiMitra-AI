import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { FarmerDashboardContent } from "@/components/dashboard/farmer-dashboard-content"

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <FarmerDashboardContent />
    </DashboardLayout>
  )
}
