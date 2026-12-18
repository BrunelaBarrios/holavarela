import { getSupabaseAdmin } from './supabaseAdmin'
import type { PuzzleLogo } from './entertainmentCircuit'

// Only expose public names and logo images, never contact or subscription data.
export async function loadCircuitPuzzleLogos(selected?: string[]): Promise<PuzzleLogo[]> {
  const db = getSupabaseAdmin()
  const groups = await Promise.all(([['comercios', 'comercio'], ['servicios', 'servicio']] as const).map(async ([table, kind]) => {
    const ids = selected?.filter((id) => id.startsWith(`${kind}:`)).map((id) => Number(id.split(':')[1]))
    if (ids && !ids.length) return []
    const rows: Record<string, unknown>[] = []
    for (let offset = 0; ; offset += 250) {
      // imagen_url is absent in some older commerce schemas.
      const query = (withUrl: boolean) => {
        let builder = db.from(table).select(withUrl ? 'id,nombre,imagen,imagen_url' : 'id,nombre,imagen').or('estado.is.null,estado.eq.activo').order('id').range(offset, offset + 249)
        if (ids) builder = builder.in('id', ids)
        return builder
      }
      let result = await query(table === 'comercios')
      if (table === 'comercios' && (result.error?.code === '42703' || result.error?.message.includes('imagen_url'))) result = await query(false)
      if (result.error) throw new Error('No se pudieron cargar los logos publicados.')
      rows.push(...(result.data || []) as unknown as Record<string, unknown>[])
      if (!result.data || result.data.length < 250) break
    }
    return rows.flatMap((row): PuzzleLogo[] => {
      const raw = String(row.imagen_url || row.imagen || '').trim()
      if (!raw || /["\\\r\n]/.test(raw)) return []
      if (!(raw.startsWith('/') && !raw.startsWith('//')) && !/^https?:\/\//i.test(raw)) return []
      return [{ id: `${kind}:${row.id}`, name: String(row.nombre || (kind === 'comercio' ? 'Comercio' : 'Servicio')), imageUrl: raw, kind }]
    })
  }))
  return groups.flat().sort((a, b) => a.name.localeCompare(b.name, 'es'))
}
