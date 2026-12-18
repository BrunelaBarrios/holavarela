import { NextResponse } from "next/server"
import { supabaseServer } from "../../../lib/supabaseServer"

export async function POST(request: Request) {
  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 })
  }
  const pathname = typeof body?.pathname === "string" ? body.pathname.trim() : ""
  const browserKey = typeof body?.browserKey === "string" ? body.browserKey.trim() : ""
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.length > 2000 ||
      /[?#\\\s]/.test(pathname) || /^\/(admin|api)(\/|$)/.test(pathname) ||
      !browserKey || browserKey.length > 200) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 })
  }
  try {
    const { error } = await supabaseServer.from("content_visits").insert({
      section: "site_entries",
      item_id: pathname,
      item_title: null,
      browser_key: browserKey,
    })
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("No se pudo registrar la visita:", error)
    return NextResponse.json({ error: "No se pudo registrar la visita." }, { status: 500 })
  }
}
