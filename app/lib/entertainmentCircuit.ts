export const CIRCUIT_GAMES = [
  { key: "sopa", label: "Sopa de letras" },
  { key: "memoria", label: "Memoria" },
  { key: "pelicula", label: "Películas" },
  { key: "puzzle", label: "Puzzle" },
  { key: "laberinto", label: "Laberinto" },
  { key: "gol", label: "Penales" },
] as const

export type CircuitGame = (typeof CIRCUIT_GAMES)[number]["key"]
export type CircuitRun = {
  games: CircuitGame[]
  id: string
  nombre: string
  scores: number[]
  completed_at: string | null
  month: string | null
  expires_at: string
}

export type CircuitConfig = { title: string; active: boolean; games: CircuitGame[]; puzzle_profiles: string[]; memoryLogos?: PuzzleLogo[]; puzzleLogos?: PuzzleLogo[] }
export const DEFAULT_CIRCUIT_CONFIG: CircuitConfig = { title: 'Circuito Varela', active: true, puzzle_profiles: [], games: CIRCUIT_GAMES.map((game) => game.key) }
export function validCircuitOrder(value: unknown): value is CircuitGame[] {
  return Array.isArray(value) && value.length === CIRCUIT_GAMES.length && new Set(value).size === value.length && value.every((key) => CIRCUIT_GAMES.some((game) => game.key === key))
}
export type CircuitRankingEntry = { position: number; nombre: string; total: number; scores: number[] }

export function circuitMonth(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Montevideo", year: "numeric", month: "2-digit" }).formatToParts(date)
  return `${parts.find((part) => part.type === "year")!.value}-${parts.find((part) => part.type === "month")!.value}`
}

export function circuitMonthLabel(month: string) {
  return new Intl.DateTimeFormat("es-UY", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`))
}

export function circuitScore(game: CircuitGame, raw: unknown) {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 1000) throw new Error("Puntaje inválido.")
  // Los cinco desafíos conservan sus puntos; cada gol aporta diez al circuito.
  return game === "gol" ? Math.min(raw, 100) * 10 : raw
}

export type PuzzleLogo = { id: string; name: string; imageUrl: string; kind: "comercio" | "servicio" }
export function validPuzzleProfiles(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 100 && new Set(value).size === value.length && value.every((id) => typeof id === "string" && /^(comercio|servicio):[1-9][0-9]*$/.test(id))
}
export function choosePuzzleLogo(logos: PuzzleLogo[], runId: string): PuzzleLogo | undefined {
  let hash = 0
  for (const character of runId) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0
  return logos.length ? logos[hash % logos.length] : undefined
}
