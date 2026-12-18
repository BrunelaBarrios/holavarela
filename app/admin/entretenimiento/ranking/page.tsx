import { CircuitRanking } from "../../../components/CircuitRanking"
import { AdminPageHeader } from "../../components/AdminUI"

export default function CircuitAdminRanking() {
  return <div className="mx-auto max-w-7xl"><AdminPageHeader title="Circuito y ranking mensual" description="Consultá las posiciones actuales y los primeros lugares de meses anteriores. El cambio de mes es automático, sin borrar resultados." /><CircuitRanking /></div>
}
