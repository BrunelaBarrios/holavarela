import "server-only"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseAdmin } from "./supabaseAdmin"
import { clean, validDeco, patterns, extras } from "../deseos-2027/model"

const errors: Record<number, string> = {
  400: "Revisá los datos ingresados.",
  403: "No se pudo verificar tu acceso privado.",
  404: "No encontramos ese espacio o deseo.",
  410: "La recepción de deseos no está abierta.",
  423: "Todavía no llegó la hora de abrir los deseos.",
  429: "Llegaste al límite de envíos. Probá en diez minutos.",
  503: "No pudimos conectar. Volvé a intentar.",
}
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  })
const fail = (code: number) => json({ error: errors[code] }, code)
const idOk = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
    v,
  )
function hex(buf: ArrayBuffer) {
  return Array.from(new Uint8Array(buf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("")
}
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
const hash = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))
export async function handleWishes(req: NextRequest, admin = false) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(400)
  if (Number(req.headers.get("content-length")) > 24000) return fail(400)
  const input = await req.text()
  if (input.length > 6000) return fail(400)
  try {
    const b = JSON.parse(input)
    const action = b?.action
    if (
      !(
        admin
          ? ["stats", "schedule", "resolve"]
          : [
              "dates",
              "list",
              "send",
              "create",
              "recover",
              "open",
              "delete",
              "report",
              "logout",
            ]
      ).includes(action)
    )
      return fail(400)
    const p: Record<string, unknown> = {}
    const key = secret()
    const recovery = secret()
    if (["send", "create", "recover"].includes(action)) {
      const ip =
        req.headers.get("cf-connecting-ip") ||
        req.headers.get("x-real-ip") ||
        "local"
      p.bucket = await hash(
        process.env.SUPABASE_SERVICE_ROLE_KEY + "|wish27|" + ip,
      )
    }
    if (!admin && !["dates", "create"].includes(action)) {
      if (!idOk(b.id)) return fail(400)
      p.id = b.id
      const cookie = req.cookies.get("hv27_" + b.id)?.value
      if (cookie) p.owner = await hash(cookie)
    }
    if (["open", "report", "delete", "resolve"].includes(action)) {
      if (!idOk(b.note)) return fail(400)
      p.note = b.note
    }
    if (action === "list")
      p.page =
        Number.isInteger(b.page) && b.page > 0 ? Math.min(b.page, 1000000) : 0
    if (action === "logout") p.replacement = await hash(key)
    if (action === "create") {
      const name = clean(b.name, 36)
      if (
        !name ||
        !["tree", "sky"].includes(b.scene) ||
        ![0, 1, 2].includes(b.backdrop)
      )
        return fail(400)
      Object.assign(p, {
        name,
        scene: b.scene,
        backdrop: b.backdrop,
        owner: await hash(key),
        rescue: await hash(recovery),
      })
    }
    if (action === "recover") {
      if (typeof b.code !== "string" || !/^[a-f0-9]{64}$/.test(b.code))
        return fail(403)
      Object.assign(p, { owner: await hash(key), rescue: await hash(b.code) })
    }
    if (action === "send") {
      const body = clean(b.body, 900),
        signature = clean(b.signature, 36)
      const d = b.decoration
      if (
        !body ||
        !validDeco(d) ||
        b.website ||
        !["tree", "sky"].includes(b.scene)
      )
        return fail(400)
      const scene = b.scene === "tree" ? "tree" : "sky"
      if (
        d.pattern >= patterns[scene].length ||
        d.extra >= extras[scene].length
      )
        return fail(400)
      Object.assign(p, { body, signature: signature || null, decoration: d })
    }
    if (action === "resolve") {
      if (typeof b.remove !== "boolean") return fail(400)
      p.remove = b.remove
    }
    if (action === "schedule") {
      for (const field of ["starts", "closes", "unlock"]) {
        if (
          typeof b[field] !== "string" ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b[field])
        )
          return fail(400)
        p[field] = b[field] + ":00-03:00"
      }
    }
    const { data, error } = await getSupabaseAdmin().rpc("wish27", {
      action,
      p,
    })
    if (error || !data) return fail(action === "schedule" ? 400 : 503)
    if (data.error) return fail(data.error)
    if (action === "create" || action === "recover" || action === "logout") {
      const id = data.id || p.id
      const response = json(
        action === "create" ? { id, code: id + "." + recovery } : { id },
      )
      response.cookies.set("hv27_" + id, key, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/api/deseos-2027",
        maxAge: action === "logout" ? 0 : 31536000,
      })
      return response
    }
    return json(data)
  } catch (e) {
    return fail(e instanceof SyntaxError ? 400 : 503)
  }
}
