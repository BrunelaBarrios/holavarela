import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin'
import { loadCircuitPuzzleLogos } from '../../../lib/circuitPuzzleLogos'
import { validCircuitOrder } from '../../../lib/entertainmentCircuit'

export async function GET() {
  try {
    const { data, error } = await getSupabaseAdmin().from('entertainment_circuit_config').select('title,active,games,puzzle_profiles').eq('id', 1).single()
    if (error?.code === "PGRST205") {
      return NextResponse.json({ practiceOnly: true }, { headers: { "Cache-Control": "no-store" } })
    }
    if (error || !data || !validCircuitOrder(data.games)) throw new Error()
    return NextResponse.json({ config: { ...data, puzzleLogos: await loadCircuitPuzzleLogos(data.puzzle_profiles) } }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'No pudimos cargar el circuito. Volvé a intentar en unos minutos.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
