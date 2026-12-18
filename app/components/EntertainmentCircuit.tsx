'use client'

import Link from "next/link"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { supabase } from "../supabase"
import { choosePuzzleLogo, circuitScore, CIRCUIT_GAMES, DEFAULT_CIRCUIT_CONFIG, type CircuitConfig, type CircuitRun } from "../lib/entertainmentCircuit"
import { DEFAULT_GOAL_GAME_CONFIG } from "../lib/goalGame"
import { CircuitRanking } from "./CircuitRanking"

const Challenges = dynamic(() => import("./JugaYGanaExperience").then((module) => module.JugaYGanaExperience), { ssr: false, loading: () => <p className="p-6">Preparando juego…</p> })
const Goal = dynamic(() => import("./GoalGameExperience").then((module) => module.GoalGameExperience), { ssr: false, loading: () => <p className="p-6">Preparando penales…</p> })

export function EntertainmentCircuit() {
  const [config, setConfig] = useState<CircuitConfig>(DEFAULT_CIRCUIT_CONFIG)
  const [configReady, setConfigReady] = useState(false)
  const [practiceOnly, setPracticeOnly] = useState(false)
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
      if (mounted && result.practiceOnly) { setPracticeOnly(true); return }
      if (mounted) { setConfig(result.config); setConfigReady(true) }
    }).catch(() => { if (mounted) setConfigError("El circuito todavía no está disponible. Intentá nuevamente en unos minutos.") })
    .finally(() => window.clearTimeout(timeout))
    return () => { mounted = false; controller.abort(); window.clearTimeout(timeout) }
  }, [reload])
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)
  const [name, setName] = useState("")
  const [run, setRun] = useState<CircuitRun | null>(null)
  const [pendingScore, setPendingScore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setAuthenticated(Boolean(data.session)))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setAuthenticated(Boolean(session)))
    return () => data.subscription.unsubscribe()
  }, [])

  const send = async (body: object) => {
    setBusy(true)
    setError("")
    try {
      const { data } = await supabase.auth.getSession()
      if (!data.session) { setAuthenticated(false); throw new Error("Ingresá a tu cuenta para continuar.") }
      const response = await fetch("/api/entretenimiento/circuito", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(body) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar el resultado.")
      setRun(result.run)
      setPendingScore(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo conectar. Reintentá sin cerrar esta página.")
    } finally { setBusy(false) }
  }
  const finishStep = (score: number) => setPendingScore(score)
  const step = run?.scores.length || 0
  const games = (run?.games || config.games).map((key) => CIRCUIT_GAMES.find((game) => game.key === key)!)
  const currentGame = games[step]
  const total = run?.scores.reduce((sum, score) => sum + score, 0) || 0

  if (practiceOnly || (configReady && authenticated === false && config.active && !run)) {
    return <GuestCircuit config={config} showRanking={configReady} />
  }
  if (!configReady && !configError) return <p role="status" className="p-8">Preparando juegos…</p>

  return <>
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm font-semibold text-indigo-700">← Inicio</Link>
      <h1 className="mt-5 text-3xl font-black text-slate-950">{config.title}</h1>
      <p className="mt-3 max-w-3xl leading-7 text-slate-600">Todos los juegos juntos, uno después del otro. Un puntaje final. Completá el recorrido y entrá al ranking del mes. Podés volver a jugar: cuenta tu mejor circuito completo.</p>
      <ol aria-label="Progreso del circuito" className="my-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {games.map((game, index) => <li key={game.key} aria-current={run && index === step ? "step" : undefined} className={`rounded-xl border p-3 text-sm ${run && index < step ? "border-emerald-200 bg-emerald-50 text-emerald-900" : run && index === step ? "border-indigo-400 bg-indigo-50 text-indigo-900" : "border-slate-200 bg-white text-slate-600"}`}>
          <span aria-hidden="true" className="mb-3 block text-3xl">{{ sopa: "🔤", memoria: "🧠", pelicula: "🎬", puzzle: "🧩", laberinto: "🌀", gol: "⚽" }[game.key]}</span><span className="block font-semibold">{index + 1}. {game.label}</span>{run && index < step && <span>{run.scores[index]} pts</span>}
        </li>)}
      </ol>
      {error && <p role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-amber-900">{error}</p>}
      {configError && <div role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-amber-900">{configError}<button onClick={() => setReload((value) => value + 1)} className="ml-3 underline">Reintentar</button></div>}
      {!run ? <div className="rounded-2xl border border-slate-200 bg-white p-6">
        {!configReady ? <p>{configError ? "Podés ver las etapas del recorrido arriba." : "Preparando circuito…"}</p> : authenticated === null ? <p>Comprobando sesión…</p> : !authenticated ? <p>El circuito está pausado.</p> : <form onSubmit={(event) => { event.preventDefault(); void send({ action: "start", name }) }} className="flex flex-wrap items-end gap-4">
          {!config.active && <p className="w-full text-amber-800">El circuito está pausado para nuevos intentos. Si ya habías empezado, podés retomarlo.</p>}
          <label className="text-sm font-semibold text-slate-700">Nombre público<input required minLength={2} maxLength={30} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 block rounded-xl border border-slate-300 px-4 py-3" placeholder="Tu nombre o apodo" /></label>
          <button disabled={busy} className="rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Preparando…" : "Empezar o retomar circuito"}</button>
        </form>}
        <p className="mt-5 text-xs leading-5 text-slate-500">Tenés dos horas para completar cada intento. Conservamos los juegos ya guardados si volvés a entrar. Cada gol suma 10 puntos (hasta 1.000); los otros juegos mantienen sus puntos. Omitir un desafío suma 0.</p>
      </div> : run.completed_at ? <div className="rounded-2xl bg-indigo-950 p-7 text-white">
        <h2 className="text-2xl font-bold">¡Circuito completo, {run.nombre}!</h2><p className="my-4 text-4xl font-black">{total} puntos</p><p>Tu resultado quedó guardado. Si mejora tu marca del mes, actualiza tu lugar en el ranking.</p>
        <button onClick={() => { setRun(null); setName(run.nombre) }} className="mt-5 rounded-xl bg-white px-5 py-3 font-semibold text-indigo-950">Jugar otro circuito</button>
      </div> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-indigo-50 p-4 text-indigo-950"><p className="font-semibold">Juego {step + 1} de {games.length} · {currentGame?.label} · {total} puntos acumulados</p><button onClick={() => { setRun(null); setPendingScore(null) }} className="text-sm underline">Volver al inicio</button></div>}
      {run && !run.completed_at && pendingScore !== null && <div className="mt-6 rounded-2xl border border-emerald-200 bg-white p-6"><h2 className="text-xl font-bold">Juego terminado</h2><p className="mt-2 text-slate-600">{currentGame.key === "gol" ? Math.min(pendingScore, 100) * 10 : pendingScore} puntos para el circuito.</p><button disabled={busy} onClick={() => void send({ action: "step", runId: run.id, step, score: pendingScore })} className="mt-4 rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Guardando…" : error ? "Reintentar guardado" : step === games.length - 1 ? "Guardar puntaje final" : "Guardar y jugar el siguiente"}</button></div>}
    </section>
    {run && !run.completed_at && currentGame && pendingScore === null && (currentGame.key === "gol" ? <Goal key={`${run.id}-${step}`} config={{ ...DEFAULT_GOAL_GAME_CONFIG, activo: true }} initialRanking={[]} circuitName={run.nombre} onCircuitComplete={finishStep} /> : <Challenges key={`${run.id}-${step}`} circuitPuzzleLogo={choosePuzzleLogo(config.puzzleLogos || [], run.id)} circuitStep={step + 1} circuitGame={currentGame.key} onCircuitComplete={finishStep} />)}
    {configReady && <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><CircuitRanking key={run?.completed_at || "ranking"} /></div>}
  </>
}

function GuestCircuit({ config, showRanking }: { config: CircuitConfig; showRanking: boolean }) {
  const [step, setStep] = useState(0)
  const [scores, setScores] = useState<Record<string, number>>({})
  const games = config.games.map(key => CIRCUIT_GAMES.find(game => game.key === key)!)
  const game = games[step]
  const total = Object.values(scores).reduce((sum, score) => sum + score, 0)
  const done = Object.keys(scores).length === games.length
  const next = games.findIndex((candidate, i) => i > step && scores[candidate.key] === undefined)
  const finish = (raw: number) => {
    const points = circuitScore(game.key, raw)
    setScores(previous => ({ ...previous, [game.key]: points }))
  }

  return <main>
    <section className="mx-auto max-w-6xl px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black text-slate-950">{config.title}</h1>
        <span className="font-bold text-indigo-800">{total} puntos</span>
      </div>
      <p className="my-3 text-sm text-slate-600">Partida de invitado. Los puntos duran hasta que salgas de la página y no se publican en el ranking.</p>
      <nav aria-label="Elegir juego" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {games.map(({ key, label }, i) => <button key={key} aria-pressed={step === i}
          onClick={() => setStep(i)}
          className="cursor-pointer rounded-xl border border-indigo-100 bg-white px-1 py-3 text-sm font-semibold text-indigo-950 hover:bg-indigo-50 aria-pressed:bg-indigo-700 aria-pressed:text-white">
          {label}{scores[key] !== undefined && <span className="block">{scores[key]} pts</span>}
        </button>)}
      </nav>
      {scores[game.key] !== undefined && <div role="status" className="mt-5 rounded-xl bg-indigo-950 p-6 text-white">
        <h2 className="text-xl font-bold">{done ? `¡Circuito completo! ${total} puntos` : `${game.label} · ${scores[game.key]} puntos`}</h2>
        <button className="mt-4 rounded-xl bg-white px-4 py-3 font-bold text-indigo-950" onClick={() => {
          if (done) { setScores({}); setStep(0) }
          else setStep(next >= 0 ? next : games.findIndex(candidate => scores[candidate.key] === undefined))
        }}>{done ? "Volver a jugar" : "Siguiente juego"}</button>
      </div>}
    </section>
    {scores[game.key] === undefined && (game.key === "gol"
      ? <Goal config={{ ...DEFAULT_GOAL_GAME_CONFIG, activo: true }} initialRanking={[]} circuitName="Invitado" onCircuitComplete={finish} />
      : <Challenges key={game.key} circuitPuzzleLogo={choosePuzzleLogo(config.puzzleLogos || [], "guest")} circuitGame={game.key} circuitStep={step + 1} onCircuitComplete={finish} />)}
    {showRanking && <div className="mx-auto max-w-6xl px-4 py-8"><CircuitRanking /></div>}
  </main>
}
