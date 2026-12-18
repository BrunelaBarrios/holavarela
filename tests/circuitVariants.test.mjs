import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"
import ts from "typescript"

const source = readFileSync(new URL("../app/lib/circuitVariants.ts", import.meta.url), "utf8")
const script = new vm.Script(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)

function load(localStorage) {
  const exports = {}
  script.runInNewContext({ exports, window: { localStorage } })
  return exports
}

test("independent cycles survive reloads, repeated effects and cycle boundaries", () => {
  const values = new Map()
  const storage = { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) }
  for (const [game, count] of [["sopa", 12], ["pelicula", 88], ["laberinto", 10]]) {
    let previous
    for (let cycle = 0; cycle < 3; cycle++) {
      const seen = new Set()
      for (let i = 0; i < count; i++) {
        const { nextVariant, rememberVariant } = load(storage)
        nextVariant(game, count)
        const index = nextVariant(game, count)
        assert.notEqual(index, previous)
        assert.ok(!seen.has(index))
        seen.add(index)
        rememberVariant(game, count, index)
        rememberVariant(game, count, index)
        previous = index
      }
    }
  }
  assert.equal(values.size, 3)
})

test("blocked storage still rotates during the session", () => {
  const { nextVariant, rememberVariant } = load(undefined)
  const first = nextVariant("sopa", 2)
  rememberVariant("sopa", 2, first)
  assert.notEqual(nextVariant("sopa", 2), first)
})
