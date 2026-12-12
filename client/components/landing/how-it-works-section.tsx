"use client"

import { Badge } from "@/components/ui/badge"
import { motion, useReducedMotion } from "framer-motion"
import {
  Camera,
  Cpu,
  Lightbulb,
  CheckCircle2,
  ArrowRight,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export function HowItWorksSection() {
  const { t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()

  const steps = [
    {
      step: 1,
      icon: Camera,
      title: t("landing.step1Title"),
      description: t("landing.step1Desc"),
      color: "bg-primary text-primary-foreground shadow-primary/25",
    },
    {
      step: 2,
      icon: Cpu,
      title: t("landing.step2Title"),
      description: t("landing.step2Desc"),
      color: "bg-emerald-600 text-white shadow-emerald-600/25",
    },
    {
      step: 3,
      icon: Lightbulb,
      title: t("landing.step3Title"),
      description: t("landing.step3Desc"),
      color: "bg-amber-600 text-white shadow-amber-600/25",
    },
    {
      step: 4,
      icon: CheckCircle2,
      title: t("landing.step4Title"),
      description: t("landing.step4Desc"),
      color: "bg-teal-600 text-white shadow-teal-600/25",
    },
  ]

  return (
    <section id="how-it-works" className="py-20 lg:py-28 bg-background relative overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          className="text-center max-w-3xl mx-auto mb-16"
          initial={shouldReduceMotion ? false : { opacity: 1, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.45 }}
        >
          <Badge variant="pill" className="mb-4 px-3.5 py-1">
            {t("landing.howBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-5 text-balance tracking-tight">
            {t("landing.howTitle")}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground text-pretty">
            {t("landing.howSubtitle")}
          </p>
        </motion.div>

        {/* Steps */}
        <div className="relative">
          {/* Smooth Animated Connection Line - Desktop */}
          <motion.div
            initial={shouldReduceMotion ? false : { scaleX: 0.3 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.75, ease: "easeOut" }}
            style={{ transformOrigin: "left" }}
            className="hidden lg:block absolute top-14 left-[12.5%] right-[12.5%] h-0.5 bg-gradient-to-r from-primary via-emerald-500 via-amber-500 to-teal-500 opacity-60"
          />

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {steps.map((step, index) => (
              <motion.div
                key={index}
                initial={shouldReduceMotion ? false : { opacity: 1, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                className="relative group"
              >
                <div className="bg-card rounded-2xl border border-border/70 p-6 hover:border-primary/40 hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 h-full">
                  <div className="flex items-center justify-center mb-6">
                    <div
                      className={`relative w-16 h-16 rounded-2xl ${step.color} flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-110`}
                    >
                      <step.icon className="w-8 h-8" />
                      <div className="absolute -top-2 -right-2 w-7 h-7 bg-card rounded-full border-2 border-border flex items-center justify-center text-xs font-bold text-foreground shadow-xs">
                        {step.step}
                      </div>
                    </div>
                  </div>

                  <h3 className="text-lg sm:text-xl font-semibold text-card-foreground text-center mb-2.5">
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground text-center text-sm leading-relaxed">
                    {step.description}
                  </p>
                </div>

                {index < steps.length - 1 && (
                  <div className="flex justify-center py-3 lg:hidden">
                    <ArrowRight className="w-5 h-5 text-muted-foreground rotate-90 md:rotate-0" />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
