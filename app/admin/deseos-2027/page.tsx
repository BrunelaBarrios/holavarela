"use client"
import { useEffect, useState } from "react"
import type { Stats } from "../../deseos-2027/model"
import { postAdminAction } from "../lib/adminActions"
const api = <T,>(action: string, data = {}) =>
  postAdminAction<T>(
    "/api/admin/deseos-2027",
    { action, ...data },
    "No se pudo consultar la campaña.",
  )
const fields = [
  ["starts", "Inicio de recepción"],
  ["closes", "Cierre de recepción"],
  ["unlock", "Apertura de mensajes"],
] as const
const local = (v: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Montevideo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(v))
    .replace(" ", "T")
export default function Campaign() {
  const [data, set] = useState<Stats>()
  const [status, notice] = useState("")
  const [busy, block] = useState(false)
  useEffect(() => {
    void api<Stats>("stats")
      .then(set)
      .catch(() => notice("No se pudo cargar el resumen."))
  }, [])
  async function update(action: string, body: object) {
    block(true)
    notice("")
    try {
      await api(action, body)
      set(await api<Stats>("stats"))
      notice("Cambios guardados.")
    } catch {
      notice("No se pudo actualizar. Revisá las fechas e intentá de nuevo.")
    } finally {
      block(false)
    }
  }
  const button =
    "rounded-xl bg-indigo-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold">Un 2027 lleno de deseos</h1>
      <div role="status">{status}</div>
      {data && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ["Espacios", data.trees + data.skies],
              ["Árboles", data.trees],
              ["Cielos", data.skies],
              ["Deseos enviados", data.sent],
              ["Deseos abiertos", data.opened],
            ].map(([label, n]) => (
              <div className="rounded-2xl bg-white p-4" key={label}>
                {label}
                <b className="block text-3xl">{n}</b>
              </div>
            ))}
          </section>
          <form
            key={data.now}
            className="space-y-4 rounded-2xl bg-white p-6"
            onSubmit={(e) => {
              e.preventDefault()
              const v = Object.fromEntries(new FormData(e.currentTarget))
              if (String(v.starts) >= String(v.closes))
                return notice("El cierre debe ser posterior al inicio.")
              void update("schedule", v)
            }}
          >
            <h2 className="text-xl font-semibold">
              Fechas en horario de Uruguay
            </h2>
            <p>
              El cierre detiene la creación y el envío. La lectura no puede
              empezar antes del 1.º de enero de 2027.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              {fields.map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    className="mt-2 block w-full rounded-xl border p-3"
                    required
                    type="datetime-local"
                    name={k}
                    min={k === "unlock" ? "2027-01-01T00:00" : undefined}
                    defaultValue={local(data[k])}
                  />
                </label>
              ))}
            </div>
            <button className={button} disabled={busy}>
              Guardar fechas
            </button>
          </form>
          <section
            className="space-y-3 rounded-2xl bg-white p-6"
            data-clarity-mask="true"
          >
            <h2 className="text-xl font-semibold">
              Denuncias pendientes · {data.pending}
            </h2>
            {data.reports.map((r) => (
              <article className="border-t py-4" key={r.id}>
                <p className="mb-4 whitespace-pre-wrap break-words">{r.body}</p>
                <button
                  className={button}
                  disabled={busy}
                  onClick={() =>
                    void update("resolve", { note: r.id, remove: false })
                  }
                >
                  Desestimar
                </button>
                <button
                  className="ml-4 font-semibold text-red-800"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("¿Eliminar el mensaje denunciado?"))
                      void update("resolve", { note: r.id, remove: true })
                  }}
                >
                  Eliminar mensaje
                </button>
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  )
}
