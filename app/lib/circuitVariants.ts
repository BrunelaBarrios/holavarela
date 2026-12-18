type Game = "sopa" | "pelicula" | "laberinto"
const fallback = new Map<Game, number[]>()
const key = (game: Game) => "hola-varela-variantes-v1-" + game

function historyFor(game: Game, count: number): number[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(key(game)) || "[]")
    if (Array.isArray(saved)) {
      return [...new Set<number>(saved.filter(n => Number.isInteger(n) && n >= 0 && n < count))]
    }
  } catch { /* Storage can be blocked. */ }
  return fallback.get(game) ?? []
}

// Reading a candidate must not consume it during a discarded React render.
export function nextVariant(game: Game, count: number) {
  const used = historyFor(game, count)
  const remaining = Array.from({ length: count }, (_, i) => i).filter(i =>
    used.length < count ? !used.includes(i) : i !== used.at(-1)
  )
  return remaining[Math.floor(Math.random() * remaining.length)] ?? 0
}

export function rememberVariant(game: Game, count: number, index: number) {
  const used = historyFor(game, count)
  if (used.at(-1) === index) return
  const updated = used.length >= count ? [index] : [...used.filter(n => n !== index), index]
  fallback.set(game, updated)
  try {
    window.localStorage.setItem(key(game), JSON.stringify(updated))
  } catch { /* Keep rotating in memory. */ }
}
