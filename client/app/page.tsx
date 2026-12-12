import { Navbar } from "@/components/landing/navbar"
import { HeroSection } from "@/components/landing/hero-section"
import { PlatformShowcase } from "@/components/landing/platform-showcase"
import { FeaturesSection } from "@/components/landing/features-section"
import { HowItWorksSection } from "@/components/landing/how-it-works-section"
import { ContactSection, Footer } from "@/components/landing/contact-footer"

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <Navbar />
      <HeroSection />
      <PlatformShowcase />
      <FeaturesSection />
      <HowItWorksSection />
      <ContactSection />
      <Footer />
    </main>
  )
}
