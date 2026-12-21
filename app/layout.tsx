import type { Metadata } from "next"
import { SiteAnalytics } from "./components/SiteAnalytics"
import "./globals.css"
import { SiteVisitTracker } from "./components/SiteVisitTracker"
import { JsonLd } from "./components/JsonLd"
import { buildOrganizationSchema, buildWebsiteSchema } from "./lib/schema"
import { defaultSiteMetadata } from "./lib/seo"

export const metadata: Metadata = {
  ...defaultSiteMetadata,
  icons: {
    icon: "/logo-varela-chico.png",
    shortcut: "/logo-varela-chico.png",
    apple: "/logo-varela-chico.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <body>
        {children}
        <SiteVisitTracker />
        <JsonLd data={[buildWebsiteSchema(), buildOrganizationSchema()]} />
        <SiteAnalytics />
      </body>
    </html>
  )
}
