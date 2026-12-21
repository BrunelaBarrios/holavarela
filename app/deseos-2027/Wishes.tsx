"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  LockKeyhole,
  Send,
  Share2,
  Sparkles,
  X,
} from "lucide-react"
import {
  backgrounds,
  colors,
  defaultDeco,
  extras,
  forms,
  intro,
  patterns,
  root,
  shareText,
  title,
  tones,
  type Dates,
  type Deco,
  type Item,
  type Scene,
  type Space,
} from "./model"
import { Ornament, SceneView } from "./Scene"
import c from "./wishes.module.css"

async function call<T>(action: string, body: object = {}): Promise<T> {
  const res = await fetch("/api/deseos-2027", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout(16000),
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error)
  return result
}
const problem = (e: unknown) =>
  e instanceof Error &&
  e.message &&
  !e.message.includes("fetch") &&
  e.name === "Error"
    ? e.message
    : "No pudimos conectar. Probá de nuevo."
const date = (s: string) =>
  new Date(s).toLocaleString("es-UY", {
    timeZone: "America/Montevideo",
    day: "numeric",
    month: "long",
    year: "numeric",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  })
const names = { tree: "El árbol de los deseos", sky: "El cielo de los deseos" }
const demos = Array.from({ length: 9 }, (_, i) => ({
  id: "demo" + i,
  seen: false,
  decoration: {
    color: [0, 2, 4, 1, 3, 0, 5, 0, 2][i],
    light: 6,
    shape: i % 4,
    pattern: i % 5,
    extra: (i % 2) + 1,
  },
}))
const storage = "hv27-spaces"
function remember(id: string, name: string) {
  try {
    const entries = JSON.parse(localStorage.getItem(storage) || "{}")
    if (name) entries[id] = name
    else delete entries[id]
    localStorage.setItem(storage, JSON.stringify(entries))
  } catch {}
}
function Modal({
  children,
  close,
}: {
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      className={c.modal}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label="Deseos de 2027"
    >
      <button type="button" className={c.x} aria-label="Cerrar" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}
function Countdown({ dates, reload }: { dates: Dates; reload: () => void }) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    const end = Date.now() + Date.parse(dates.unlock) - Date.parse(dates.now)
    const tick = () =>
      setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    tick()
    const interval = setInterval(() => {
      tick()
      if (Date.now() >= end) {
        clearInterval(interval)
        reload()
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [dates, reload])
  return (
    <div className={c.clock}>
      {[86400, 3600, 60, 1].map((n, i) => (
        <span key={n}>
          <b>
            {String(Math.floor(left / n) % [10000, 24, 60, 60][i]).padStart(
              2,
              "0",
            )}
          </b>
          {["días", "horas", "min", "seg"][i]}
        </span>
      ))}
    </div>
  )
}
function Options({
  label,
  options,
  value,
  change,
  palette = false,
}: {
  label: string
  options: string[]
  value: number
  change: (v: number) => void
  palette?: boolean
}) {
  return (
    <fieldset className={c.options}>
      <legend>{label}</legend>
      <div>
        {options.map((option, i) => (
          <button
            key={option}
            type="button"
            title={option}
            aria-label={option}
            aria-pressed={i === value}
            onClick={() => change(i)}
            className={palette ? c.dot : c.chip}
            style={palette ? { backgroundColor: colors[i] } : {}}
          >
            {palette ? i === value ? <Check size={17} /> : null : option}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
function Share({ id }: { id: string }) {
  const [status, setStatus] = useState("")
  const url = () => location.origin + root + "/" + id
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url())
      setStatus("Enlace público copiado.")
    } catch {
      setStatus(url())
    }
  }
  return (
    <>
      <div className={c.actions}>
        <button
          className={c.primary}
          onClick={async () => {
            if (!navigator.share) return copy()
            try {
              await navigator.share({ title, text: shareText, url: url() })
            } catch (e) {
              if ((e as Error).name !== "AbortError") await copy()
            }
          }}
        >
          <Share2 size={18} />
          Compartir
        </button>
        <a
          className={c.secondary}
          target="_blank"
          rel="noreferrer"
          href={
            "https://wa.me/?text=" + encodeURIComponent(shareText + " " + url())
          }
        >
          WhatsApp
        </a>
        <button className={c.secondary} onClick={copy}>
          <Copy size={16} />
          Copiar enlace
        </button>
      </div>
      <p role="status">{status}</p>
    </>
  )
}
function Welcome() {
  const [scene, pick] = useState<Scene | null>(null)
  const [bg, setBg] = useState(0)
  const [name, setName] = useState("")
  const [rescue, setRescue] = useState(false)
  const [code, setCode] = useState("")
  const [created, setCreated] = useState<{ id: string; code: string } | null>(
    null,
  )
  const [stored, setStored] = useState<Record<string, string>>({})
  const [dates, setDates] = useState<Dates>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void call<Dates>("dates")
      .then(setDates)
      .catch((e) => setError(problem(e)))
    try {
      setStored(JSON.parse(localStorage.getItem(storage) || "{}"))
    } catch {}
  }, [])
  const submit = async (recover: boolean) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      if (recover) {
        const [id, key] = code.trim().split(".")
        if (!id || !key)
          throw new Error(
            "Pegá el código completo de tu archivo de recuperación.",
          )
        const result = await call<{ id: string }>("recover", { id, code: key })
        location.assign(root + "/" + result.id)
      } else {
        const result = await call<{ id: string; code: string }>("create", {
          name,
          scene,
          backdrop: bg,
        })
        remember(result.id, name)
        setCreated(result)
      }
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  if (created)
    return (
      <section className={c.panel} data-clarity-mask="true">
        <KeyRound className={c.gold} size={34} />
        <h1>Tu espacio está listo</h1>
        <p>
          Guardá este código privado ahora. Es la única forma de recuperar tu
          espacio si cambiás de dispositivo o borrás las cookies. No lo
          compartas.
        </p>
        <code>{created.code}</code>
        <div className={c.actions}>
          <a
            download="acceso-deseos-2027.txt"
            className={c.primary}
            href={
              "data:text/plain;charset=utf-8," +
              encodeURIComponent(
                "Hola Varela · Código privado. No lo compartas.\nRecuperá tu espacio en " +
                  location.origin +
                  root +
                  " → Recuperar acceso\n\n" +
                  created.code,
              )
            }
          >
            <Download size={18} />
            Guardar código
          </a>
          <a className={c.secondary} href={root + "/" + created.id}>
            Ir a mi espacio <ArrowRight size={17} />
          </a>
        </div>
      </section>
    )
  return (
    <>
      {!scene ? (
        <>
          <header className={c.intro}>
            <div className={c.kicker}>
              <Sparkles size={15} /> Año Nuevo · Hola Varela
            </div>
            <h1>
              Un <em>2027</em> lleno de deseos
            </h1>
            <p>{intro}</p>
          </header>
          <div className={c.choices}>
            {(["tree", "sky"] as const).map((s, i) => (
              <button
                className={c.choice}
                key={s}
                onClick={() => {
                  pick(s)
                  setBg(i)
                  window.scrollTo(0, 0)
                }}
              >
                <SceneView scene={s} bg={i} items={demos} preview />
                <span className={c.caption}>
                  <strong>{names[s]}</strong>
                  <span>
                    {i
                      ? "Cada mensaje enciende un farolito."
                      : "Cada mensaje cuelga de una estrella."}
                  </span>
                  <ArrowRight />
                </span>
              </button>
            ))}
          </div>
          <p className={c.muted}>
            Elegí un escenario para empezar. Es gratis y no necesitás una
            cuenta.
          </p>
          {Object.entries(stored).map(([id, n]) => (
            <a key={id} className={c.secondary} href={root + "/" + id}>
              Mi espacio · {n} <ArrowRight size={16} />
            </a>
          ))}
        </>
      ) : (
        <div className={c.duo}>
          <SceneView scene={scene} bg={bg} items={demos} preview />
          <form
            className={c.panel}
            onSubmit={(e) => {
              e.preventDefault()
              void submit(false)
            }}
          >
            <button type="button" className={c.link} onClick={() => pick(null)}>
              <ArrowLeft size={16} />
              Cambiar escenario
            </button>
            <h1>{names[scene]}</h1>
            <label>
              Tu nombre o apodo
              <input
                required
                maxLength={36}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cómo querés que te llamen"
              />
            </label>
            <Options
              label="Fondo"
              options={backgrounds}
              value={bg}
              change={setBg}
            />
            <p>
              El nombre y las decoraciones se verán al abrir el enlace público.
              Solo vos podrás leer los mensajes.
            </p>
            <button disabled={busy || !dates?.accepting} className={c.primary}>
              {busy ? "Creando…" : "Crear mi espacio"}
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      )}
      {dates && !dates.accepting && (
        <p>
          Recepción de deseos del {date(dates.starts)} al {date(dates.closes)}{" "}
          (Uruguay).
        </p>
      )}
      <div>
        <button
          className={c.link}
          onClick={() => {
            setError("")
            setRescue(true)
          }}
        >
          <KeyRound size={16} />
          Recuperar acceso
        </button>
      </div>
      {rescue && (
        <Modal
          close={() => {
            setRescue(false)
            setCode("")
            setError("")
          }}
        >
          <h2>Recuperá tu espacio</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit(true)
            }}
          >
            <label>
              Código privado
              <input
                required
                autoComplete="off"
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value.trim())}
              />
            </label>
            <p>
              Al recuperar el acceso se cierra la sesión anterior. Conservá tu
              código en un lugar seguro.
            </p>
            <button disabled={busy} className={c.primary}>
              Recuperar acceso
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Modal>
      )}
      {!rescue && error && <p role="alert">{error}</p>}
    </>
  )
}

function Composer({
  space,
  send,
  busy,
  error,
  close,
}: {
  space: Space
  send: (data: object) => void
  busy: boolean
  error: string
  close: () => void
}) {
  const tree = space.scene === "tree"
  const [d, set] = useState<Deco>({
    ...defaultDeco,
    color: tree ? 0 : 1,
    light: 6,
    pattern: tree ? 1 : 0,
  })
  const bind = (key: keyof Deco) => ({
    value: d[key],
    change: (v: number) => set((old) => ({ ...old, [key]: v })),
  })
  return (
    <Modal close={close}>
      <h2>Un deseo para {space.name}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          send({
            body: f.get("body"),
            signature: f.get("signature"),
            website: f.get("website"),
            decoration: d,
            scene: space.scene,
          })
        }}
      >
        <div className={c.sample}>
          {tree && <i style={{ background: colors[d.light] }} />}
          <Ornament scene={space.scene} d={d} size={98} />
        </div>
        <Options
          label={tree ? "Color de la estrella" : "Color del farolito"}
          options={tones}
          palette
          {...bind("color")}
        />
        {!tree && <Options label="Forma" options={forms} {...bind("shape")} />}
        <Options
          label="Diseño"
          options={patterns[space.scene]}
          {...bind("pattern")}
        />
        <Options
          label={tree ? "Color del hilo" : "Luz interior"}
          options={tones}
          palette
          {...bind("light")}
        />
        <Options
          label={tree ? "Efecto luminoso" : "Detalle"}
          options={extras[space.scene]}
          {...bind("extra")}
        />
        <label>
          Tu deseo
          <textarea
            name="body"
            required
            maxLength={900}
            rows={4}
            placeholder="Para este nuevo año te deseo…"
          />
        </label>
        <label>
          Firma opcional
          <input
            name="signature"
            maxLength={36}
            placeholder="Dejala vacía para enviar sin firma"
          />
        </label>
        <input name="website" hidden tabIndex={-1} autoComplete="off" />
        <p>
          Solo {space.name} podrá leerlo desde el {date(space.unlock)}{" "}
          (Uruguay). Si denuncia el mensaje, el equipo podrá revisarlo.
        </p>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className={c.primary}>
          <Send size={16} />
          {busy ? "Enviando…" : "Enviar deseo"}
        </button>
      </form>
    </Modal>
  )
}

function Room({ id }: { id: string }) {
  const [space, setSpace] = useState<Space>()
  const [compose, setCompose] = useState(false)
  const [sent, setSent] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [note, setNote] = useState<{
    item: Item
    body: string
    signature: string
    flagged: boolean
  } | null>(null)
  const [deleting, confirmDelete] = useState(false)
  const page = useRef(0)
  const version = useRef(0)
  const load = useCallback(
    async (target = page.current) => {
      const v = ++version.current
      try {
        const s = await call<Space>("list", { id, page: target })
        if (v !== version.current) return
        page.current = s.page
        setSpace(s)
        if (s.owner) remember(id, s.name)
        else {
          setNote(null)
          remember(id, "")
        }
        if (!s.unlocked) setNote(null)
      } catch (e) {
        if (v === version.current) setError(problem(e))
      }
    },
    [id],
  )
  const refresh = useCallback(() => {
    void load()
  }, [load])
  useEffect(() => {
    refresh()
    const tick = () => {
      if (!document.hidden) refresh()
    }
    const interval = setInterval(tick, 30000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [refresh])
  const act = async (action: string, options: object = {}, item?: Item) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const result = await call<{
        id: string
        body: string
        signature: string
        flagged: boolean
      }>(action, { id, ...options })
      if (action === "open" && item) {
        confirmDelete(false)
        setNote({ ...result, item })
      }
      if (action === "send") {
        setSent(result.id)
        setCompose(false)
        window.scrollTo(0, 0)
      }
      if (action === "delete") setNote(null)
      if (action === "report")
        setNote((old) => (old ? { ...old, flagged: true } : null))
      if (action === "logout") {
        remember(id, "")
        location.replace(root)
        return
      }
      await load(action === "send" ? 0 : page.current)
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  if (!space)
    return (
      <div className={c.panel}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className={c.secondary} onClick={refresh}>
              Reintentar
            </button>
          </>
        ) : (
          <p role="status">Encendiendo las luces…</p>
        )}
        <a href={root} className={c.link}>
          Volver al inicio
        </a>
      </div>
    )
  const s = space
  const pages = Math.ceil(s.amount / 12)
  const label = s.amount === 1 ? "1 deseo" : s.amount + " deseos"
  return (
    <div className={c.duo}>
      <div>
        <SceneView
          scene={s.scene}
          bg={s.backdrop}
          items={s.items}
          fresh={sent}
          onPick={
            s.owner && s.unlocked
              ? (item) => void act("open", { note: item.id }, item)
              : undefined
          }
        />
        {pages > 1 && (
          <div className={c.actions}>
            <button
              className={c.secondary}
              disabled={!s.page}
              onClick={() => void load(s.page - 1)}
              aria-label="Anterior"
            >
              <ChevronLeft />
            </button>
            <span>
              {s.page + 1} de {pages}
            </span>
            <button
              className={c.secondary}
              disabled={s.page + 1 >= pages}
              onClick={() => void load(s.page + 1)}
              aria-label="Siguiente"
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <section className={c.panel}>
        <div className={c.kicker}>
          <Sparkles size={16} />
          {label}
        </div>
        {sent ? (
          <>
            <h1>¡Tu deseo ya está esperando el 2027!</h1>
            <p>
              Tu {s.scene === "tree" ? "estrella" : "farolito"} ya forma parte
              del espacio de {s.name}.
            </p>
            <a href={root} className={c.primary}>
              Crear mi propio espacio <ArrowRight size={18} />
            </a>
          </>
        ) : s.owner ? (
          <>
            <h1>
              {names[s.scene]} de <em>{s.name}</em>
            </h1>
            {s.unlocked ? (
              <p>
                {s.amount
                  ? "Tocá cada decoración para descubrir su mensaje. La marca ✓ indica que ya lo leíste."
                  : "Todavía no hay mensajes."}
              </p>
            ) : (
              <>
                <p>
                  <LockKeyhole size={16} /> Se abrirán el {date(s.unlock)}{" "}
                  (Uruguay).
                </p>
                <Countdown dates={s} reload={refresh} />
              </>
            )}
            <p>
              {s.accepting
                ? "Compartí tu enlace público para recibir deseos."
                : "La recepción de deseos está cerrada."}
            </p>
            <Share id={id} />
            <button
              className={c.link}
              onClick={() => {
                if (
                  window.confirm(
                    "Para volver vas a necesitar tu código privado. ¿Cerrar el acceso?",
                  )
                )
                  void act("logout")
              }}
            >
              Cerrar acceso privado
            </button>
          </>
        ) : (
          <>
            <h1>
              Dejale un deseo a <em>{s.name}</em> para este 2027.
            </h1>
            <p>
              Sumá{" "}
              {s.scene === "tree"
                ? "una estrella al árbol"
                : "un farolito al cielo"}
              . Tu mensaje será privado.
            </p>
            {s.accepting ? (
              <button
                className={c.primary}
                onClick={() => {
                  setError("")
                  setCompose(true)
                }}
              >
                Escribir un deseo <Send size={17} />
              </button>
            ) : (
              <p>La recepción de deseos está cerrada.</p>
            )}
            <div>
              <a href={root} className={c.link}>
                Crear mi propio espacio
              </a>
            </div>
          </>
        )}
        {error && !compose && !note && <p role="alert">{error}</p>}
      </section>
      {compose && (
        <Composer
          space={s}
          send={(data) => void act("send", data)}
          busy={busy}
          error={error}
          close={() => {
            if (!busy) setCompose(false)
          }}
        />
      )}
      {note && (
        <Modal
          close={() => {
            if (!busy) setNote(null)
          }}
        >
          <div className={s.scene === "tree" ? c.shine : c.approach}>
            <Ornament scene={s.scene} d={note.item.decoration} />
          </div>
          <div className={c.kicker}>Un deseo para vos</div>
          <blockquote>{note.body}</blockquote>
          {note.signature && <p>— {note.signature}</p>}
          {error && <p role="alert">{error}</p>}
          {deleting ? (
            <>
              <p>¿Eliminar este deseo? No podrás recuperarlo.</p>
              <button
                className={c.secondary}
                disabled={busy}
                onClick={() => void act("delete", { note: note.item.id })}
              >
                Sí, eliminar
              </button>
              <button className={c.link} onClick={() => confirmDelete(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <div className={c.actions}>
              <button
                className={c.link}
                disabled={busy || note.flagged}
                onClick={() => {
                  if (
                    window.confirm(
                      "¿Enviar este mensaje al equipo para su revisión?",
                    )
                  )
                    void act("report", { note: note.item.id })
                }}
              >
                {note.flagged ? "Denunciado" : "Denunciar"}
              </button>
              <button
                className={c.link}
                disabled={busy}
                onClick={() => confirmDelete(true)}
              >
                Eliminar
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
export default function Wishes({ id }: { id?: string }) {
  return (
    <div className={c.page} data-clarity-mask="true">
      <nav className={c.nav}>
        <Link href="/" className={c.brand}>
          <span>hola</span> Varela!
        </Link>
        <a href={id ? root : "/"}>
          <ArrowLeft size={16} />
          {id ? "Un 2027 lleno de deseos" : "Volver a Hola Varela"}
        </a>
      </nav>
      <main>{id ? <Room id={id} /> : <Welcome />}</main>
      <footer>José Pedro Varela · Uruguay</footer>
    </div>
  )
}
