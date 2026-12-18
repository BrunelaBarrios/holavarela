'use client'

import Link from "next/link"
import { usePathname } from "next/navigation"

const sections = [
  { href: "/admin/desafios", label: "Desafíos" },
  { href: "/admin/juego-gol", label: "Gol" },
  { href: "/admin/entretenimiento", label: "Circuito de juegos" },
  { href: "/admin/entretenimiento/ranking", label: "Ranking mensual" },
]

export function EntertainmentNav() {
  const pathname = usePathname()
  if (!sections.map((item) => item.href).some((href) => pathname === href || pathname.startsWith(`${href}/`))) return null

  return (
    <nav aria-label="Entretenimiento" className="mx-auto mb-6 flex max-w-7xl flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2">
      {sections.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${pathname === href ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          {label}
        </Link>
      ))}
      <Link href="/entretenimiento" target="_blank" rel="noopener noreferrer" className="ml-auto rounded-xl px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">Ver en la web ↗</Link>
    </nav>
  )
}
