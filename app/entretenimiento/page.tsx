import { EntertainmentCircuit } from "../components/EntertainmentCircuit"
import { PublicHeader } from "../components/PublicHeader"
import { buildPageMetadata } from "../lib/seo"

export const metadata = buildPageMetadata({ path: "/entretenimiento", title: "Circuito de juegos de Varela", description: "Todos los juegos en un recorrido: completá cada etapa, sumá puntos y participá del ranking mensual." })
export default function EntertainmentPage() {
  return <div className="min-h-screen bg-slate-50"><PublicHeader items={[{ href: "/", label: "Inicio" }, { href: "/entretenimiento", label: "Entretenimiento", active: true }, { href: "/eventos", label: "Agenda" }]} /><EntertainmentCircuit /></div>
}
