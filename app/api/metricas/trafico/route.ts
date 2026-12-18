import { NextResponse } from "next/server"
import { getSupabaseAdmin } from "../../../lib/supabaseAdmin"

export const dynamic = "force-dynamic"

export async function GET() {
  const headers = { "Cache-Control": "no-store" }
  try {
    const { data, error } = await getSupabaseAdmin().rpc("site_traffic_30d").single()
    if (error || !data) throw error
    const row = data as Record<string, string | number>
    return NextResponse.json({
      configured: true,
      visitors: row.visitors,
      pageViews: row.page_views,
      gamesVisitors: row.games_visitors,
      gamesViews: row.games_views,
      periodLabel: "Últimos 30 días",
      periodStart: row.period_start,
      periodEnd: row.period_end,
      sourceLabel: "Supabase",
      updatedAt: row.measured_at,
    }, { headers })
  } catch {
    return NextResponse.json({ error: "No se pudo consultar el tráfico." }, { status: 503, headers })
  }
}
