import { EntertainmentCircuit } from "../../components/EntertainmentCircuit"
import { buildPageMetadata } from "../../lib/seo"

export const metadata = buildPageMetadata({ path: "/entretenimiento/circuito", title: "Circuito Varela y ranking mensual", description: "Jugá los seis desafíos, sumá puntos y descubrí los mejores lugares de cada mes." })

export default function CircuitPage() {
  return <div className="min-h-screen bg-slate-50"><EntertainmentCircuit /></div>
}
