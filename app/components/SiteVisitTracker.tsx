'use client'

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { recordSiteEntry } from "../lib/contentVisits"

export function SiteVisitTracker() {
  const pathname = usePathname()
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    const path = pathname.startsWith("/deseos-2027/") ? "/deseos-2027/espacio" : pathname.replace(/\/$/, "") || "/"
    const isPublic = path !== "/admin" && !path.startsWith("/admin/") &&
      path !== "/api" && !path.startsWith("/api/")
    if (lastPath.current !== path) {
      lastPath.current = path
      if (isPublic) void recordSiteEntry(path)
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && isPublic) void recordSiteEntry(path)
    }
    window.addEventListener("pageshow", onPageShow)
    return () => window.removeEventListener("pageshow", onPageShow)
  }, [pathname])

  return null
}
