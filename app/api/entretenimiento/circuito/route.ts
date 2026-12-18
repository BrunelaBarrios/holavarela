import { NextResponse } from "next/server"
import { getSupabaseAdmin } from "../../../lib/supabaseAdmin"
import { CIRCUIT_GAMES, circuitMonth, circuitScore } from "../../../lib/entertainmentCircuit"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

function runResponse(data: unknown) {
  const run = (Array.isArray(data) ? data[0] : data) as { id?: string; nombre?: string; scores?: number[]; completed_at?: string | null; month?: string | null; expires_at?: string; games?: string[] } | null
  if (!run?.id || !Array.isArray(run.scores)) throw new Error("Invalid run response")
  return json({ run: { id: run.id, nombre: run.nombre, scores: run.scores, completed_at: run.completed_at, month: run.month, expires_at: run.expires_at, games: run.games } })
}

export async function GET(request: Request) {
  const month = new URL(request.url).searchParams.get("month") || circuitMonth()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return json({ error: "Mes inválido." }, 400)
  try {
    const db = getSupabaseAdmin()
    const [ranking, months] = await Promise.all([db.rpc("circuit_ranking", { p_month: month }), db.rpc("circuit_months")])
    if (ranking.error || months.error) throw new Error("Ranking unavailable")
    return json({ month, currentMonth: circuitMonth(), ranking: ranking.data || [], months: months.data?.map((row: { month: string }) => row.month) || [] })
  } catch {
    return json({ error: "El ranking todavía no está disponible. Intentá nuevamente en unos minutos." }, 503)
  }
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "")
    if (!token) return json({ error: "Ingresá a tu cuenta para jugar el circuito." }, 401)
    const db = getSupabaseAdmin()
    const { data, error: authError } = await db.auth.getUser(token)
    if (authError || !data.user) return json({ error: "Tu sesión venció. Volvé a ingresar." }, 401)
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") return json({ error: "Solicitud inválida." }, 400)
    if (body.action === "start") {
      const name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim() : ""
      if (name.length < 2 || name.length > 30) return json({ error: "Elegí un nombre público de 2 a 30 caracteres." }, 400)
      const result = await db.rpc("circuit_start", { p_user: data.user.id, p_name: name })
      if (result.error) throw result.error
      return runResponse(result.data)
    }
    if (body.action !== "step" || !Number.isInteger(body.step) || body.step < 0 || body.step >= CIRCUIT_GAMES.length || typeof body.runId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.runId)) return json({ error: "Paso inválido." }, 400)
    let score: number
    try { score = circuitScore("sopa", body.score) } catch { return json({ error: "Puntaje inválido." }, 400) }
    const result = await db.rpc("circuit_step_raw", { p_user: data.user.id, p_run: body.runId, p_step: body.step, p_score: score })
    if (result.error?.code === "P0001") return json({ error: "El circuito venció o el paso no corresponde. Volvé al inicio para retomar." }, 409)
    if (result.error) throw result.error
    return runResponse(result.data)
  } catch {
    return json({ error: "No pudimos guardar el circuito. Tu resultado sigue en pantalla; intentá nuevamente." }, 503)
  }
}
