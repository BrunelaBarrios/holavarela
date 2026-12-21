import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import ts from "typescript"

const require = createRequire(import.meta.url)
function load(path, mocks = {}) {
  const source = readFileSync(
    new URL("../app/" + path + ".ts", import.meta.url),
    "utf8",
  )
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText
  const result = {}
  new Function("exports", "require", code)(
    result,
    (name) => mocks[name] ?? require(name),
  )
  return result
}
const model = load("deseos-2027/model")
const { handleWishes } = load("lib/wishServer", {
  "server-only": {},
  "../deseos-2027/model": model,
  "./supabaseAdmin": {
    getSupabaseAdmin: () => ({
      rpc: async (_, { p }) => ({ data: p }),
    }),
  },
})
const id = "01234567-0123-4123-8123-012345678901"
function request(data) {
  return handleWishes({
    headers: new Headers({ "content-type": "application/json" }),
    cookies: new Map(),
    text: async () => JSON.stringify({ id, ...data }),
  })
}
test("El visitante no puede inyectar permisos ni invocar acciones administrativas", async () => {
  for (const action of ["stats", "schedule", "resolve"]) {
    assert.equal((await request({ action })).status, 400)
  }
  const response = await request({
    action: "open",
    note: id,
    owner: "falso",
    unlocked: true,
  })
  assert.deepEqual(await response.json(), { id, note: id })
  assert.match(response.headers.get("cache-control"), /no-store/)
})
test("Solo se publican atributos visuales válidos", async () => {
  const send = {
    action: "send",
    body: " Hola ",
    scene: "tree",
    decoration: model.defaultDeco,
  }
  for (const patch of [
    { body: " " },
    { body: "x".repeat(901) },
    { website: "spam" },
    ...[
      { shape: 4 },
      { light: -1 },
      { pattern: 5 },
      { extra: 3 },
      { signature: "privado" },
    ].map((values) => ({ decoration: { ...send.decoration, ...values } })),
  ]) {
    assert.equal((await request({ ...send, ...patch })).status, 400)
  }
  for (const scene of ["tree", "sky"]) {
    const data = await (await request({ ...send, scene })).json()
    assert.equal(data.signature, null)
    assert.equal(data.body, "Hola")
    assert.deepEqual(data.decoration, send.decoration)
  }
})
