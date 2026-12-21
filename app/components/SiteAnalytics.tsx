"use client"
import { usePathname } from "next/navigation"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { AnalyticsScripts } from "./AnalyticsScripts"
export function SiteAnalytics() {
  const path = usePathname()
  if (path.startsWith("/deseos-2027") || path.startsWith("/admin/deseos-2027"))
    return null
  return (
    <>
      <AnalyticsScripts />
      <Analytics />
      <SpeedInsights />
    </>
  )
}
