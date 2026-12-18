'use client'

import Link from "next/link"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { supabase } from "../supabase"
import { choosePuzzleLogo, CIRCUIT_GAMES, DEFAULT_CIRCUIT_CONFIG, type CircuitConfig, type CircuitRun } from "../lib/entertainmentCircuit"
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

  if (practiceOnly) return <PracticeGames />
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
        {!configReady ? <p>{configError ? "Podés ver las etapas del recorrido arriba." : "Preparando circuito…"}</p> : authenticated === null ? <p>Comprobando sesión…</p> : !authenticated ? <><p className="mb-4 text-slate-600">Ingresá a tu cuenta para guardar tus puntos y reconocer tu mejor marca desde cualquier dispositivo. En el ranking solo se muestra tu nombre público.</p><Link href="/usuarios/login?next=/entretenimiento/circuito" className="inline-block rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white">Ingresar para jugar</Link></> : <form onSubmit={(event) => { event.preventDefault(); void send({ action: "start", name }) }} className="flex flex-wrap items-end gap-4">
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

function PracticeGames() {
  const [index, setIndex] = useState<number | null>(null)
  const [score, setScore] = useState<number | null>(null)
  const game = index === null ? null : CIRCUIT_GAMES[index]
  return <main>
    <section className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/" className="font-semibold text-indigo-700">← Inicio</Link>
      <h1 className="mt-5 text-3xl font-black text-slate-950">{game?.label ?? "Divertite en Varela"}</h1>
      <p className="mt-3 text-slate-600">Modo práctica. Los resultados no se guardan en el ranking mensual.</p>
      {game ? <>
        {score !== null && <p role="status" className="mt-6 text-xl font-bold">Resultado de práctica: {score} {game.key === "gol" ? (score === 1 ? "gol" : "goles") : "pts"}</p>}
        <button className="mt-5 rounded-xl bg-indigo-700 px-5 py-3 font-bold text-white" onClick={() => { setIndex(null); setScore(null) }}>Elegir otro juego</button>
      </> : <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {CIRCUIT_GAMES.map(({ key, label }, i) => <button key={key} onClick={() => setIndex(i)}
          className="cursor-pointer rounded-2xl border border-indigo-100 bg-white p-6 font-bold text-indigo-950 shadow-sm hover:bg-indigo-50">
          <span aria-hidden="true" className="mb-3 block text-4xl">{["🔤", "🧠", "🎬", "🧩", "🌀", "⚽"][i]}</span>{label}
        </button>)}
      </div>}
    </section>
    {game && index !== null && score === null && (game.key === "gol"
      ? <Goal config={{ ...DEFAULT_GOAL_GAME_CONFIG, activo: true }} initialRanking={[]} circuitName="Práctica" onCircuitComplete={setScore} />
      : <Challenges circuitGame={game.key} circuitStep={index + 1} onCircuitComplete={setScore} />)}
  </main>
}
