'use client'

import { useEffect, useState } from "react"
import { circuitMonth, circuitMonthLabel, type CircuitRankingEntry } from "../lib/entertainmentCircuit"

export function CircuitRanking({ refresh = 0 }: { refresh?: number }) {
  const [month, setMonth] = useState(() => circuitMonth())
  const [months, setMonths] = useState<string[]>([])
  const [entries, setEntries] = useState<CircuitRankingEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => { setError("La consulta demoró demasiado. Volvé a intentar."); setLoading(false); controller.abort() }, 15000)
    const load = async () => {
      setLoading(true)
      setError("")
      try {
        const response = await fetch(`/api/entretenimiento/circuito?month=${month}`, { signal: controller.signal, cache: "no-store" })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error)
        setEntries(result.ranking)
        setMonths([...new Set<string>([result.currentMonth, month, ...result.months])].sort().reverse())
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "No se pudo cargar el ranking.")
      } finally {
        window.clearTimeout(timeout)
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [month, refresh, attempt])

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="circuit-ranking-title">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 id="circuit-ranking-title" className="text-2xl font-bold text-slate-950">Ranking mensual</h2><p className="mt-2 text-sm text-slate-600">Mejor circuito completo por persona. En empate, queda primero quien alcanzó el puntaje antes.</p></div>
      <label className="text-sm font-semibold text-slate-700">Ver mes
        <select value={month} onChange={(event) => setMonth(event.target.value)} className="ml-3 rounded-xl border border-slate-300 bg-white px-3 py-2">
          {[...new Set([month, ...months])].sort().reverse().map((value) => <option key={value} value={value}>{circuitMonthLabel(value)}</option>)}
        </select>
      </label>
    </div>
    {loading ? <p role="status" className="mt-6 text-slate-600">Cargando posiciones…</p> : error ? <div role="alert" className="mt-6 text-amber-800">{error}<button onClick={() => setAttempt((value) => value + 1)} className="ml-3 font-semibold underline">Reintentar</button></div> : entries.length ? <ol className="mt-6 divide-y divide-slate-100">
      {entries.map((entry) => <li key={entry.position} className="flex items-center gap-4 py-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold ${entry.position <= 3 ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`}>{entry.position}</span>
        <span className="min-w-0 flex-1 break-words font-semibold text-slate-900">{entry.nombre}</span>
        <span className="shrink-0 font-bold text-indigo-700">{entry.total} pts</span>
      </li>)}
    </ol> : <p className="mt-6 rounded-xl bg-slate-50 p-5 text-slate-600">Todavía no hay circuitos completos en {circuitMonthLabel(month)}.</p>}
    <p className="mt-5 text-xs leading-5 text-slate-500">El mes se asigna al finalizar, según la hora de Uruguay. Cada mes empieza un ranking nuevo y los resultados anteriores quedan disponibles acá.</p>
  </section>
}
