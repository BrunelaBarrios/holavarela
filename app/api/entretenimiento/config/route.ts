import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'
import { validCircuitOrder } from '../../../lib/entertainmentCircuit'

async function memoryLogos() {
  const db = getSupabaseAdmin()
  const [settings, businesses, services] = await Promise.all([
    db.from("desafio_config").select("memoria_logos").eq("id", 1).maybeSingle(),
    db.from("comercios").select("id,nombre").or("estado.is.null,estado.eq.activo")
      .like("imagen_url", "data:image/%").order("id"),
    db.from("servicios").select("id,nombre").or("estado.is.null,estado.eq.activo")
      .like("imagen", "data:image/%").order("id"),
  ])
  const selected = new Set(settings.data?.memoria_logos || [])
  const available = [
    ...(businesses.data || []).map(row => ({ id: "comercio:" + row.id, name: row.nombre || "Comercio",
      kind: "comercio", imageUrl: "/api/comercios/" + row.id + "/image" })),
    ...(services.data || []).map(row => ({ id: "servicio:" + row.id, name: row.nombre || "Servicio",
      kind: "servicio", imageUrl: "/api/servicios/" + row.id + "/image" })),
  ]
  const chosen = available.filter(row => selected.has(row.id))
  return chosen.length >= 2 ? chosen : available
}

export async function GET() {
  try {
    const { data, error } = await getSupabaseAdmin().from('entertainment_circuit_config').select('title,active,games,puzzle_profiles').eq('id', 1).single()
    if (error?.code === "PGRST205") {
      return NextResponse.json({ practiceOnly: true }, { headers: { "Cache-Control": "no-store" } })
    }
    if (error || !data || !validCircuitOrder(data.games)) throw new Error()
    return NextResponse.json({ config: { ...data, memoryLogos: await memoryLogos() } }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'No pudimos cargar el circuito. Volvé a intentar en unos minutos.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
