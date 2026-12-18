import { NextRequest, NextResponse } from 'next/server'
import { readAdminSessionFromRequest } from '../../../lib/adminSession'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'
import { loadCircuitPuzzleLogos } from '../../../lib/circuitPuzzleLogos'
import { validPuzzleProfiles, validCircuitOrder } from '../../../lib/entertainmentCircuit'

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export async function GET(request: NextRequest) {
  const session = await readAdminSessionFromRequest(request)
  if (session?.role !== 'superadmin') return json({ error: 'No autorizado.' }, 403)
  try {
    const { data, error } = await getSupabaseAdmin().from('entertainment_circuit_config').select('title,active,games,puzzle_profiles').eq('id', 1).single()
    if (error || !data || !validCircuitOrder(data.games)) throw new Error()
    return json({ config: data, logos: await loadCircuitPuzzleLogos() })
  } catch { return json({ error: 'No se pudo cargar el circuito. Verificá que estén aplicadas las migraciones de entretenimiento.' }, 503) }
}
export async function POST(request: NextRequest) {
  const session = await readAdminSessionFromRequest(request)
  if (session?.role !== 'superadmin') return json({ error: 'No autorizado.' }, 403)
  const body = await request.json().catch(() => null)
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  if (title.length < 2 || title.length > 80 || typeof body?.active !== 'boolean' || !validCircuitOrder(body?.games) || !validPuzzleProfiles(body?.puzzle_profiles)) return json({ error: 'Indicá un título y los seis juegos, sin repetir, en el orden deseado.' }, 400)
  try {
    const available = await loadCircuitPuzzleLogos(body.puzzle_profiles)
    if (available.length !== body.puzzle_profiles.length) return json({ error: 'Algún logo ya no está publicado o no tiene imagen. Actualizá la lista y quitá esa selección.' }, 400)
    const { data, error } = await getSupabaseAdmin().from('entertainment_circuit_config').update({ title, active: body.active, games: body.games, puzzle_profiles: body.puzzle_profiles }).eq('id', 1).select('title,active,games,puzzle_profiles').single()
    if (error || !data) throw new Error()
    return json({ config: data })
  } catch { return json({ error: 'No se pudo guardar el circuito. Conservamos tus cambios en pantalla.' }, 503) }
}
