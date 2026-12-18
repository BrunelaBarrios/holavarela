'use client'

import { Play } from "lucide-react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { supabase } from "../supabase"
import { CIRCUIT_GAMES, DEFAULT_CIRCUIT_CONFIG, type CircuitConfig, type CircuitRun } from "../lib/entertainmentCircuit"
import { DEFAULT_GOAL_GAME_CONFIG } from "../lib/goalGame"
import { CircuitRanking } from "./CircuitRanking"

const Challenges = dynamic(() => import("./JugaYGanaExperience").then((module) => module.JugaYGanaExperience), { ssr: false, loading: () => <p className="p-6">Preparando juego…</p> })
const Goal = dynamic(() => import("./GoalGameExperience").then((module) => module.GoalGameExperience), { ssr: false, loading: () => <p className="p-6">Preparando penales…</p> })

const guide = {
  sopa: ["🔤", "Encontrá las palabras ocultas.", "5 puntos por letra encontrada a tiempo, más los segundos que te sobren."],
  memoria: ["🧠", "Encontrá los pares de logos de comercios y servicios.", "30 puntos más 1 por segundo restante y 1 por cada carácter del nombre de cada pareja."],
  pelicula: ["🎬", "Adiviná el título letra por letra.", "40 puntos más 1 por carácter del título y 4 por cada fallo permitido que no uses."],
  laberinto: ["🌀", "Buscá el camino hasta la salida.", "35 puntos más los segundos restantes y hasta 50 por usar menos movimientos."],
  gol: ["⚽", "Pateá penales y superá al arquero.", "10 puntos por gol. Podés sumar hasta 1.000 puntos en esta etapa."],
}

export function EntertainmentCircuit() {
  const [config, setConfig] = useState<CircuitConfig>(DEFAULT_CIRCUIT_CONFIG)
  const [configReady, setConfigReady] = useState(false)
  const sending = useRef(false)
  const [configError, setConfigError] = useState("")
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let mounted = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    setConfigError("")
    void fetch("/api/entretenimiento/config", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      if (result.practiceOnly) throw new Error("Circuito no disponible")
      if (mounted) { setConfig(result.config); setConfigReady(true) }
    }).catch(() => { if (mounted) setConfigError("El circuito todavía no está disponible. Intentá nuevamente en unos minutos.") })
    .finally(() => window.clearTimeout(timeout))
    return () => { mounted = false; controller.abort(); window.clearTimeout(timeout) }
  }, [reload])
  const [name, setName] = useState("")
  const [run, setRun] = useState<CircuitRun | null>(null)
  const [pendingScore, setPendingScore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const send = async (body: object) => {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError("")
    try {
      const { data } = await supabase.auth.getSession()
      const headers = new Headers({ "Content-Type": "application/json" })
      if (data.session) headers.set("Authorization", "Bearer " + data.session.access_token)
      const response = await fetch("/api/entretenimiento/circuito", {
        method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar el resultado.")
      setRun(result.run)
      window.scrollTo(0, 0)
      setPendingScore(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo conectar. Reintentá sin cerrar esta página.")
    } finally { sending.current = false; setBusy(false) }
  }
  const finishStep = (score: number) => {
    if (!run || sending.current) return
    setPendingScore(score)
    window.scrollTo(0, 0)
    void send({ action: "step", runId: run.id, step: run.scores.length, score })
  }
  const step = run?.scores.length || 0
  const games = (run?.games || config.games).map((key) => CIRCUIT_GAMES.find((game) => game.key === key)!)
  const currentGame = games[step]
  const total = run?.scores.reduce((sum, score) => sum + score, 0) || 0

  if (!run) {
    if (configError) return <div role="alert" className="p-8">{configError} <button className="underline" onClick={() => setReload(value => value + 1)}>Reintentar</button></div>
    if (!configReady) return <p role="status" className="p-8">Preparando juegos…</p>
    return <main className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <header className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-700">Entretenimiento</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950">{config.title}</h1>
        <p className="mt-3 text-slate-600">Sumá los puntos de los cinco juegos para obtener tu puntaje final. Si omitís una etapa, suma 0.</p>
      </header>
      <ol className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {games.map(({ key, label }, i) => {
          const [icon, goal, points] = guide[key]
          return <li key={key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-3 text-lg font-bold text-slate-950">
              <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-2xl">{icon}</span>
              {i + 1}. {label}
            </h2>
            <p className="mt-3 text-sm font-medium text-slate-800">{goal}</p>
            <p className="mt-1 text-sm leading-5 text-slate-600">{points}</p>
          </li>
        })}
      </ol>
      <form className="flex flex-col items-center gap-3 text-center" onSubmit={event => {
        event.preventDefault()
        void send({ action: "start", name })
      }}>
        <label className="font-semibold">Apodo para el ranking<input required minLength={2} maxLength={30} value={name} onChange={event => setName(event.target.value)} className="mt-2 block rounded-xl border border-slate-300 bg-white px-4 py-3" placeholder="Tu apodo" /></label>
        {!config.active && <p>El circuito está pausado para nuevos intentos.</p>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="flex w-full max-w-xs cursor-pointer items-center justify-center gap-3 rounded-full bg-indigo-700 py-4 text-xl font-black tracking-widest text-white shadow-lg hover:bg-indigo-800 disabled:opacity-50">
          <Play aria-hidden="true" fill="currentColor" />{busy ? "Preparando…" : "JUGAR"}
        </button>
        <p className="text-sm text-slate-600">Tu apodo y tus puntos se publican al completar los cinco juegos. Tenés dos horas para terminar. Sin cuenta, usá el mismo navegador para retomar tu partida. Cuenta tu mejor resultado del mes.</p>
      </form>
      {configReady && <div className="mt-10"><CircuitRanking /></div>}
    </main>
  }

  return <>
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm font-semibold text-indigo-700">← Inicio</Link>
      <h1 className="mt-5 text-3xl font-black text-slate-950">{config.title}</h1>
      <p className="mt-3 max-w-3xl leading-7 text-slate-600">Todos los juegos juntos, uno después del otro. Un puntaje final. Completá el recorrido y entrá al ranking del mes. Podés volver a jugar: cuenta tu mejor circuito completo.</p>
      <ol aria-label="Progreso del circuito" className="my-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {games.map((game, index) => <li key={game.key} aria-current={run && index === step ? "step" : undefined} className={`rounded-xl border p-3 text-sm ${run && index < step ? "border-emerald-200 bg-emerald-50 text-emerald-900" : run && index === step ? "border-indigo-400 bg-indigo-50 text-indigo-900" : "border-slate-200 bg-white text-slate-600"}`}>
          <span aria-hidden="true" className="mb-3 block text-3xl">{{ sopa: "🔤", memoria: "🧠", pelicula: "🎬", laberinto: "🌀", gol: "⚽" }[game.key]}</span><span className="block font-semibold">{index + 1}. {game.label}</span>{run && index < step && <span>{run.scores[index]} pts</span>}
        </li>)}
      </ol>
      {error && <p role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-amber-900">{error}</p>}
      {run.completed_at ? <div className="rounded-2xl bg-indigo-950 p-7 text-white">
        <h2 className="text-2xl font-bold">¡Circuito completo, {run.nombre}!</h2><p className="my-4 text-4xl font-black">{total} puntos</p><p>Tu resultado quedó guardado. Si mejora tu marca del mes, actualiza tu lugar en el ranking.</p>
        <button onClick={() => { setRun(null); setName(run.nombre) }} className="mt-5 rounded-xl bg-white px-5 py-3 font-semibold text-indigo-950">Jugar otro circuito</button>
      </div> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-indigo-50 p-4 text-indigo-950"><p className="font-semibold">{run.nombre} · Juego {step + 1} de {games.length} · {currentGame?.label} · {total} puntos acumulados</p><button disabled={busy} onClick={() => { setRun(null); setPendingScore(null); setError("") }} className="text-sm underline">Volver al inicio</button></div>}
      {busy && <p role="status" className="mt-5">Guardando puntos…</p>}
      {error && !busy && !run.completed_at && pendingScore !== null && <div className="mt-6 rounded-2xl border border-emerald-200 bg-white p-6"><h2 className="text-xl font-bold">Juego terminado</h2><p className="mt-2 text-slate-600">{currentGame.key === "gol" ? Math.min(pendingScore, 100) * 10 : pendingScore} puntos para el circuito.</p><button disabled={busy} onClick={() => void send({ action: "step", runId: run.id, step, score: pendingScore })} className="mt-4 rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white disabled:opacity-50">Reintentar guardado</button></div>}
    </section>
    {run && !run.completed_at && currentGame && pendingScore === null && (currentGame.key === "gol" ? <Goal key={`${run.id}-${step}`} config={{ ...DEFAULT_GOAL_GAME_CONFIG, activo: true }} initialRanking={[]} finalStep={step === games.length - 1} circuitName={run.nombre} onCircuitComplete={finishStep} /> : <Challenges key={`${run.id}-${step}`} circuitMemoryLogos={config.memoryLogos} circuitStep={step + 1} circuitGame={currentGame.key} onCircuitComplete={finishStep} />)}
    {configReady && <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><CircuitRanking key={run?.completed_at || "ranking"} /></div>}
  </>
}
