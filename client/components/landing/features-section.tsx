"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  Bot, 
  Camera, 
  Cloud, 
  TrendingUp, 
  Mic, 
  Languages, 
  LayoutDashboard, 
  Shield, 
  History, 
  Bell, 
  Smartphone
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"

export function FeaturesSection() {
  const { t } = useLanguage()

  const features = [
    {
      icon: Bot,
      title: t("landing.feat1Title"),
      description: t("landing.feat1Desc"),
      badge: t("landing.feat1Badge"),
      color: "bg-primary/10 text-primary",
      badgeColor: "bg-primary/10 text-primary border-primary/20"
    },
    {
      icon: Camera,
      title: t("landing.feat2Title"),
      description: t("landing.feat2Desc"),
      badge: t("landing.feat2Badge"),
      color: "bg-red-500/10 text-red-500",
      badgeColor: "bg-red-500/10 text-red-600 border-red-500/20"
    },
    {
      icon: Cloud,
      title: t("landing.feat3Title"),
      description: t("landing.feat3Desc"),
      badge: t("landing.feat3Badge"),
      color: "bg-blue-500/10 text-blue-500",
      badgeColor: "bg-blue-500/10 text-blue-600 border-blue-500/20"
    },
    {
      icon: TrendingUp,
      title: t("landing.feat4Title"),
      description: t("landing.feat4Desc"),
      badge: t("landing.feat4Badge"),
      color: "bg-green-500/10 text-green-500",
      badgeColor: "bg-green-500/10 text-green-600 border-green-500/20"
    },
    {
      icon: Mic,
      title: t("landing.feat5Title"),
      description: t("landing.feat5Desc"),
      badge: t("landing.feat5Badge"),
      color: "bg-purple-500/10 text-purple-500",
      badgeColor: "bg-purple-500/10 text-purple-600 border-purple-500/20"
    },
    {
      icon: Languages,
      title: t("landing.feat6Title"),
      description: t("landing.feat6Desc"),
      badge: t("landing.feat6Badge"),
      color: "bg-amber-500/10 text-amber-500",
      badgeColor: "bg-amber-500/10 text-amber-600 border-amber-500/20"
    },
    {
      icon: LayoutDashboard,
      title: t("landing.feat7Title"),
      description: t("landing.feat7Desc"),
      badge: t("landing.feat7Badge"),
      color: "bg-teal-500/10 text-teal-500",
      badgeColor: "bg-teal-500/10 text-teal-600 border-teal-500/20"
    },
    {
      icon: Shield,
      title: t("landing.feat8Title"),
      description: t("landing.feat8Desc"),
      badge: t("landing.feat8Badge"),
      color: "bg-slate-500/10 text-slate-500",
      badgeColor: "bg-slate-500/10 text-slate-600 border-slate-500/20"
    },
    {
      icon: History,
      title: t("landing.feat9Title"),
      description: t("landing.feat9Desc"),
      badge: t("landing.feat9Badge"),
      color: "bg-indigo-500/10 text-indigo-500",
      badgeColor: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20"
    },
    {
      icon: Bell,
      title: t("landing.feat10Title"),
      description: t("landing.feat10Desc"),
      badge: t("landing.feat10Badge"),
      color: "bg-orange-500/10 text-orange-500",
      badgeColor: "bg-orange-500/10 text-orange-600 border-orange-500/20"
    },
    {
      icon: Smartphone,
      title: t("landing.pwaReady"),
      description: t("landing.installPhone"),
      badge: t("pwa.installBtn"),
      color: "bg-pink-500/10 text-pink-500",
      badgeColor: "bg-pink-500/10 text-pink-600 border-pink-500/20"
    }
  ]

  return (
    <section id="features" className="py-20 lg:py-32 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <Badge variant="outline" className="mb-4 bg-primary/5 text-primary border-primary/20">
            {t("landing.featuresBadge")}
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6 text-balance">
            {t("landing.featuresTitle")}
          </h2>
          <p className="text-lg text-muted-foreground text-pretty">
            {t("landing.featuresSubtitle")}
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <Card 
              key={index}
              className="group relative overflow-hidden border-border/50 bg-card hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1"
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl ${feature.color} flex items-center justify-center transition-transform group-hover:scale-110`}>
                    <feature.icon className="w-6 h-6" />
                  </div>
                  <Badge variant="outline" className={`text-xs ${feature.badgeColor}`}>
                    {feature.badge}
                  </Badge>
                </div>
                <h3 className="text-lg font-semibold text-card-foreground mb-2 group-hover:text-primary transition-colors">
                  {feature.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </CardContent>
              {/* Hover gradient */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
