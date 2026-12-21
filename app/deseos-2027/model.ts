export const root = "/deseos-2027"
export const shareText =
  "¡Estoy preparando mi 2027! Dejá tu deseo en mi espacio y lo descubriré cuando comience el nuevo año."
export const title = "Un 2027 lleno de deseos"
export const intro =
  "Creá tu espacio de deseos, compartilo con las personas que querés y descubrí sus mensajes cuando comience el nuevo año."
export type Scene = "tree" | "sky"
export const backgrounds = ["Luna azul", "Aurora violeta", "Último sol"]
export const colors = [
  "#ffd068",
  "#ff9160",
  "#ff6988",
  "#be91ff",
  "#69c9ff",
  "#60e2c1",
  "#fff3cc",
]
export const tones = [
  "Dorado",
  "Mandarina",
  "Rosa",
  "Lavanda",
  "Celeste",
  "Menta",
  "Marfil",
]
export const forms = ["Redondo", "Cilíndrico", "Rectangular", "Corazón"]
export const patterns = {
  tree: ["Lisa", "Brillante", "Estrellada", "Degradada", "Estampada"],
  sky: ["Estrellas", "Flores", "Corazones", "Líneas", "Degradado", "Clásico"],
}
export const extras = {
  tree: ["Sin halo", "Resplandor", "Destellos"],
  sky: ["Sin adorno", "Borla", "Cintas", "Cristal"],
}
export type Deco = {
  color: number
  light: number
  shape: number
  pattern: number
  extra: number
}
export const defaultDeco = {
  color: 1,
  light: 0,
  shape: 0,
  pattern: 0,
  extra: 1,
}
export type Item = { id: string; decoration: Deco; seen: boolean }
export type Dates = {
  now: string
  starts: string
  closes: string
  unlock: string
  accepting: boolean
  unlocked: boolean
}
export type Space = Dates & {
  name: string
  scene: Scene
  backdrop: number
  amount: number
  page: number
  owner: boolean
  items: Item[]
}
export type Stats = Dates & {
  trees: number
  skies: number
  sent: number
  opened: number
  pending: number
  reports: { id: string; body: string }[]
}
export function validDeco(d: unknown): d is Deco {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false
  const opts = d as Record<string, unknown>
  return (
    Object.keys(opts).length === 5 &&
    Object.entries({
      color: 7,
      light: 7,
      shape: 4,
      pattern: 6,
      extra: 4,
    }).every(([k, n]) => {
      const x = opts[k]
      return typeof x === "number" && Number.isInteger(x) && x >= 0 && x < n
    })
  )
}
export function clean(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  const s = value
    .normalize("NFC")
    .replace(
      /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,
      "",
    )
    .trim()
  return s.length <= max ? s : ""
}
