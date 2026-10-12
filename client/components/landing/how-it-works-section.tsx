"use client"

import { Badge } from "@/components/ui/badge"
import { 
  MessageSquare, 
  Brain, 
  Lightbulb, 
  Save,
  ArrowRight
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export function HowItWorksSection() {
  const { t } = useLanguage()

  const steps = [
    {
      step: 1,
      icon: MessageSquare,
      title: t("landing.step1Title"),
      description: t("landing.step1Desc"),
      color: "bg-blue-500",
    },
    {
      step: 2,
      icon: Brain,
      title: t("landing.step2Title"),
      description: t("landing.step2Desc"),
      color: "bg-purple-500",
    },
    {
      step: 3,
      icon: Lightbulb,
      title: t("landing.step3Title"),
      description: t("landing.step3Desc"),
      color: "bg-amber-500",
    },
    {
      step: 4,
      icon: Save,
      title: t("landing.step4Title"),
      description: t("landing.step4Desc"),
      color: "bg-green-500",
    }
  ]

  return (
    <section id="how-it-works" className="py-20 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <Badge variant="outline" className="mb-4 bg-primary/5 text-primary border-primary/20">
            {t("landing.howBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6 text-balance">
            {t("landing.howTitle")}
          </h2>
          <p className="text-lg text-muted-foreground text-pretty">
            {t("landing.howSubtitle")}
          </p>
        </div>

        {/* Steps */}
        <div className="relative">
          {/* Connection Line - Desktop */}
          <div className="hidden lg:block absolute top-24 left-[12.5%] right-[12.5%] h-0.5 bg-gradient-to-r from-blue-500 via-purple-500 via-amber-500 to-green-500" />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, index) => (
              <div key={index} className="relative group">
                {/* Step Card */}
                <div className="bg-card rounded-2xl border border-border p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-2 h-full">
                  {/* Step Number with Icon */}
                  <div className="flex items-center justify-center mb-6">
                    <div className={`relative w-16 h-16 rounded-2xl ${step.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                      <step.icon className="w-8 h-8 text-white" />
                      <div className="absolute -top-2 -right-2 w-7 h-7 bg-card rounded-full border-2 border-border flex items-center justify-center text-sm font-bold text-foreground">
                        {step.step}
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <h3 className="text-xl font-semibold text-card-foreground text-center mb-3">
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground text-center text-sm leading-relaxed">
                    {step.description}
                  </p>
                </div>

                {/* Arrow - Mobile/Tablet */}
                {index < steps.length - 1 && (
                  <div className="flex justify-center py-4 lg:hidden">
                    <ArrowRight className="w-6 h-6 text-muted-foreground rotate-90 md:rotate-0" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
