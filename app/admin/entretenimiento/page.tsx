'use client'

import { useEffect, useState } from "react"
import Link from "next/link"
import { CIRCUIT_GAMES, DEFAULT_CIRCUIT_CONFIG, type CircuitConfig, type PuzzleLogo } from "../../lib/entertainmentCircuit"
import { postAdminAction } from "../lib/adminActions"
import { AdminPageHeader } from "../components/AdminUI"

export default function EntertainmentAdminPage() {
  const [config, setConfig] = useState<CircuitConfig>(DEFAULT_CIRCUIT_CONFIG)
  const [logos, setLogos] = useState<PuzzleLogo[]>([])
  const [logoSearch, setLogoSearch] = useState("")
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let mounted = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    setError("")
    void fetch("/api/admin/entretenimiento", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      if (mounted) { setConfig(result.config); setLogos(result.logos || []); setLoaded(true) }
    }).catch((error) => { if (mounted) setError(error.message || "No se pudo cargar el circuito.") })
    .finally(() => window.clearTimeout(timeout))
    return () => { mounted = false; controller.abort(); window.clearTimeout(timeout) }
  }, [revision])
  const move = (index: number, direction: number) => {
    const games = [...config.games]
    const next = index + direction
    if (next < 0 || next >= games.length) return
    ;[games[index], games[next]] = [games[next], games[index]]
    setConfig({ ...config, games }); setNotice("")
  }
  const save = async () => {
    setBusy(true); setError(""); setNotice("")
    try {
      const result = await postAdminAction<{ config: CircuitConfig }>("/api/admin/entretenimiento", config, "No se pudo guardar.")
      setConfig(result.config); setNotice("Circuito guardado. El nuevo orden se aplica a los próximos intentos.")
    } catch (error) { setError(error instanceof Error ? error.message : "No se pudo guardar.") }
    finally { setBusy(false) }
  }
  return <div className="mx-auto max-w-5xl">
    <AdminPageHeader title="Circuito de entretenimiento" description="Gol y todos los desafíos en un mismo recorrido. Cada juego aporta al puntaje final del mes." />
    {error && <div role="alert" className="mb-5 rounded-xl bg-amber-50 p-4 text-amber-900">{error}{!loaded && <button type="button" onClick={() => setRevision((value) => value + 1)} className="ml-3 underline">Reintentar carga</button>}</div>}
    {notice && <p role="status" className="mb-5 rounded-xl bg-emerald-50 p-4 text-emerald-900">{notice}</p>}
    <form onSubmit={(event) => { event.preventDefault(); void save() }} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <fieldset disabled={!loaded || busy} className="space-y-6 disabled:opacity-60">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <label className="block text-sm font-semibold text-slate-700">Nombre del circuito<input required minLength={2} maxLength={80} value={config.title} onChange={(event) => { setConfig({ ...config, title: event.target.value }); setNotice("") }} className="mt-2 block w-full rounded-xl border p-3 sm:w-96" /></label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={config.active} onChange={(event) => { setConfig({ ...config, active: event.target.checked }); setNotice("") }} />Aceptar nuevos intentos</label>
        </div>
        <div><h2 className="text-xl font-bold">Orden de los juegos</h2><p className="mt-2 text-sm leading-6 text-slate-600">Se juegan consecutivamente. Mové las etapas hacia arriba o abajo para armar el recorrido. Todos completan los mismos seis juegos y compiten en un único ranking.</p></div>
        <ol className="space-y-3">{config.games.map((key, index) => <li key={key} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-800">{index + 1}</span>
          <div className="min-w-0 flex-1"><h3 className="font-semibold">{CIRCUIT_GAMES.find((game) => game.key === key)?.label}</h3><p className="text-xs text-slate-500">{key === "gol" ? "10 puntos por gol · hasta 1.000 puntos" : "Suma los puntos obtenidos en el desafío"}</p></div>
          <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Subir ${key}`} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-30">↑</button>
          <button type="button" disabled={index === config.games.length - 1} onClick={() => move(index, 1)} aria-label={`Bajar ${key}`} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-30">↓</button>
        </li>)}</ol>
        <section className="space-y-4 border-t border-slate-200 pt-6">
          <h2 className="text-xl font-bold">Logos para el puzzle</h2>
          <p className="text-sm text-slate-600">Elegí logos de comercios y servicios publicados. Cada intento usa uno al azar y muestra su nombre. Sin selección se usa el logo de Hola Varela.</p>
          <label className="block text-sm font-semibold">Buscar comercio o servicio<input type="search" value={logoSearch} onChange={(event) => setLogoSearch(event.target.value)} placeholder="Nombre del comercio o servicio" className="mt-2 block w-full rounded-xl border p-3" /></label>
          <p className="text-sm text-slate-500">{config.puzzle_profiles.length} seleccionados (máximo 100)</p>
          {config.puzzle_profiles.filter((id) => !logos.some((logo) => logo.id === id)).map((id) => <div key={id} className="flex items-center justify-between rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><span>Logo no disponible: {id}</span><button type="button" onClick={() => { setConfig({ ...config, puzzle_profiles: config.puzzle_profiles.filter((value) => value !== id) }); setNotice("") }} className="underline">Quitar</button></div>)}
          <div className="grid max-h-80 gap-3 overflow-y-auto sm:grid-cols-2">
            {logos.filter((logo) => logo.name.toLocaleLowerCase('es').includes(logoSearch.trim().toLocaleLowerCase('es'))).map((logo) => <label key={logo.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3">
              <input type="checkbox" checked={config.puzzle_profiles.includes(logo.id)} disabled={!config.puzzle_profiles.includes(logo.id) && config.puzzle_profiles.length >= 100} onChange={(event) => { setConfig({ ...config, puzzle_profiles: event.target.checked ? [...config.puzzle_profiles, logo.id] : config.puzzle_profiles.filter((id) => id !== logo.id) }); setNotice("") }} />
              {/* User-selected public logos retain their original aspect ratio. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo.imageUrl} alt="" loading="lazy" className="h-14 w-14 rounded-lg bg-slate-50 object-contain" />
              <span><span className="block text-sm font-semibold">{logo.name}</span><span className="text-xs capitalize text-slate-500">{logo.kind}</span></span>
            </label>)}
          </div>
          {!logos.some((logo) => logo.name.toLocaleLowerCase('es').includes(logoSearch.trim().toLocaleLowerCase('es'))) && <p className="text-sm text-slate-500">No hay logos publicados que coincidan con la búsqueda.</p>}
        </section>
        <p className="text-sm text-slate-500">Los intentos que ya empezaron conservan su orden. Pausar impide comenzar nuevos intentos, pero permite terminar los que están en curso.</p>
        <button className="rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white">{busy ? "Guardando…" : "Guardar circuito"}</button>
      </fieldset>
      {!loaded && !error && <p role="status" className="mt-4 text-sm">Cargando configuración…</p>}
    </form>
    <section className="mt-6 rounded-2xl bg-indigo-50 p-6"><h2 className="text-lg font-bold">Un puntaje final y un ranking mensual</h2><p className="mt-2 text-sm leading-6 text-slate-600">Se suma el resultado de todas las etapas. Cuenta la mejor marca completa de cada persona; cada mes comienza una nueva clasificación y el historial queda disponible.</p><Link href="/admin/entretenimiento/ranking" className="mt-4 inline-block font-semibold text-indigo-800 underline">Ver ranking e historial</Link></section>
    <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer font-semibold text-slate-700">Ediciones y resultados anteriores</summary><p className="mt-3 text-sm text-slate-500">Las ediciones independientes conservan sus participantes y su configuración. Estos ajustes no modifican el circuito mensual.</p><div className="mt-4 flex flex-wrap gap-4">{[{ href: "/admin/desafios", label: "Ediciones de desafíos" }, { href: "/admin/juego-gol", label: "Gol independiente" }].map((item) => <Link key={item.href} href={item.href} className="text-sm font-semibold text-indigo-700 underline">{item.label}</Link>)}</div></details>
  </div>
}
