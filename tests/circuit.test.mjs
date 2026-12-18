import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function load(path, mocks = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, crypto, URL, require: (name) => { if (!(name in mocks)) throw new Error(name); return mocks[name] } })
  return exports
}
const rules = load('../app/lib/entertainmentCircuit.ts')
test('practice is offered only when the configuration table is missing', async () => {
  for (const code of ['PGRST205', '42501']) {
    const query = { select: () => query, eq: () => query, single: async () => ({ error: { code } }) }
    const api = load('../app/api/entretenimiento/config/route.ts', {
      'next/server': { NextResponse: { json: (body, options) => ({ body, status: options.status ?? 200 }) } },
      '../../../lib/supabaseAdmin': { getSupabaseAdmin: () => ({ from: () => query }) },
      '../../../lib/circuitPuzzleLogos': {},
      '../../../lib/entertainmentCircuit': rules,
    })
    const response = await api.GET()
    assert.equal(response.status, code === 'PGRST205' ? 200 : 503)
    assert.equal(response.body.practiceOnly, code === 'PGRST205' ? true : undefined)
  }
})
test('month rollover uses Uruguay time, including the year boundary', () => {
  assert.equal(rules.circuitMonth(new Date('2027-01-01T02:59:59Z')), '2026-12')
  assert.equal(rules.circuitMonth(new Date('2027-01-01T03:00:00Z')), '2027-01')
})
test('scores reject malformed values and convert goals consistently', () => {
  for (const input of [-1, 1.5, '100', null, NaN, Infinity, 1001]) assert.throws(() => rules.circuitScore('sopa', input))
  assert.equal(rules.circuitScore('gol', 8), 80)
  assert.equal(rules.circuitScore('gol', 101), 1000)
  assert.equal(rules.circuitScore('memoria', 157), 157)
})

function api(db) {
  return load('../app/api/entretenimiento/circuito/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => new Response(JSON.stringify(body), init) } },
    '../../../lib/supabaseAdmin': { getSupabaseAdmin: () => db },
    '../../../lib/entertainmentCircuit': rules,
  })
}
const request = (body, token = 'valid') => new Request('https://example.test/api/entretenimiento/circuito', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {}, body: JSON.stringify(body) })
test('guest gets an HttpOnly cookie and cannot choose an identity in the body', async () => {
  let owner
  const id = '11111111-1111-4111-8111-111111111111'
  const { POST } = api({ rpc: async (fn, args) => {
    assert.equal(fn, 'circuit_guest')
    if (args.p_run === null) owner = args.p_guest
    else assert.equal(args.p_guest, owner)
    return { data: { id, guest_id: owner, scores: [] } }
  } })
  const guestRequest = body => new Request('https://example.test/api/entretenimiento/circuito', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  const response = await POST(guestRequest({ action: 'start', name: 'Player' }))
  assert.equal(response.status, 200)
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly.*Secure/)
  assert.ok(!(await response.text()).includes(owner))
  const step = guestRequest({ action: 'step', runId: id, step: 0, score: 33, guest_id: 'forged' })
  assert.equal((await POST(step.clone())).status, 401)
  step.headers.set('cookie', cookie.split(';')[0])
  assert.equal((await POST(step)).status, 200)
})
test('server chooses identity and score; client totals and user IDs are ignored', async () => {
  const db = { auth: { getUser: async () => ({ data: { user: { id: 'real-user' } } }) }, rpc: async (name, args) => {
    assert.equal(name, 'circuit_step_raw')
    assert.equal(args.p_user, 'real-user')
    assert.equal(args.p_score, 7)
    assert.equal(args.p_step, 4)
    return { data: [{ id: '11111111-1111-4111-8111-111111111111', user_id: 'real-user', scores: [0, 0, 0, 0, 70] }] }
  } }
  const response = await api(db).POST(request({ action: 'step', user_id: 'forged', total: 999999, runId: '11111111-1111-4111-8111-111111111111', step: 4, score: 7 }))
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.ok(!('user_id' in body.run))
  assert.deepEqual(body.run.scores, [0, 0, 0, 0, 70])
})
test('invalid steps never reach the database', async () => {
  const db = { auth: { getUser: async () => ({ data: { user: { id: 'real-user' } } }) }, rpc: () => { throw new Error('Must not write') } }
  for (const step of [-1, 5, 6, 0.5, '2']) assert.equal((await api(db).POST(request({ action: 'step', runId: '11111111-1111-4111-8111-111111111111', step, score: 4 }))).status, 400)
})
test('ranking errors stay retryable and never expose private database errors', async () => {
  const { GET } = api({ rpc: async () => ({ error: { message: 'secret internal detail' } }) })
  const response = await GET(new Request('https://example.test/?month=2026-10'))
  assert.equal(response.status, 503)
  assert.ok(!(await response.text()).includes('secret'))
  assert.equal((await GET(new Request('https://example.test/?month=2026-13'))).status, 400)
})


test('circuit order must contain all five games exactly once', () => {
  const keys = rules.CIRCUIT_GAMES.map((game) => game.key)
  assert.deepEqual([...keys], ['sopa','memoria','pelicula','laberinto','gol'])
  assert.equal(rules.validCircuitOrder(keys), true)
  assert.equal(rules.validCircuitOrder([...keys].reverse()), true)
  for (const value of [[], null, keys.slice(1), [...keys, 'gol'], keys.map(() => 'gol'), [...keys.slice(0, 5), 'unknown']]) assert.equal(rules.validCircuitOrder(value), false)
})


function adminApi(role, db = {}) {
  return load('../app/api/admin/entretenimiento/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => new Response(JSON.stringify(body), init) } },
    '../../../lib/circuitPuzzleLogos': { loadCircuitPuzzleLogos: async () => [] },
    '../../../lib/adminSession': { readAdminSessionFromRequest: async () => role ? { role } : null },
    '../../../lib/supabaseAdmin': { getSupabaseAdmin: () => db },
    '../../../lib/entertainmentCircuit': rules,
  })
}
test('only superadmins can read or edit the unified circuit', async () => {
  for (const role of [null, 'admin']) {
    assert.equal((await adminApi(role).GET(request({}))).status, 403)
    assert.equal((await adminApi(role).POST(request({}))).status, 403)
  }
})
test('admin rejects duplicate games before saving', async () => {
  assert.equal((await adminApi('superadmin').POST(request({ title: 'Circuito', active: true, games: Array(6).fill('gol') }))).status, 400)
})


test('puzzle selection validates IDs and selects a stable logo for each attempt', () => {
  assert.equal(rules.validPuzzleProfiles(['comercio:1', 'servicio:2']), true)
  assert.equal(rules.validPuzzleProfiles([]), true)
  for (const input of [null, ['comercio:1', 'comercio:1'], ['usuario:1'], ['servicio:-1'], Array.from({length:101}, (_, i) => `comercio:${i+1}`)]) assert.equal(rules.validPuzzleProfiles(input), false)
  const logos = [{ id: 'comercio:1' }, { id: 'servicio:2' }]
  assert.equal(rules.choosePuzzleLogo([], 'run'), undefined)
  assert.equal(rules.choosePuzzleLogo(logos, 'run'), rules.choosePuzzleLogo(logos, 'run'))
  assert.equal(new Set(Array.from({length:20}, (_, i) => rules.choosePuzzleLogo(logos, `run-${i}`).id)).size, 2)
})


test('logo resolver restricts queries to selected public profiles and returns only public image data', async () => {
  const filters = []
  const db = { from: (table) => {
    const q = { select: () => q, or: (filter) => { assert.equal(filter, 'estado.is.null,estado.eq.activo'); return q }, order: () => q, range: () => q, in: (field, ids) => { filters.push([table, field, Array.from(ids)]); return q }, then: (resolve) => resolve({ data: [{ id: table === 'comercios' ? 1 : 2, nombre: 'Local', imagen: 'https://example.com/logo.png', telefono: 'private' }, { id: 3, nombre: 'Bad', imagen: 'javascript:bad' }], error: null }) }
    return q
  } }
  const { loadCircuitPuzzleLogos } = load('../app/lib/circuitPuzzleLogos.ts', { './supabaseAdmin': { getSupabaseAdmin: () => db } })
  const logos = await loadCircuitPuzzleLogos(['comercio:1', 'servicio:2'])
  assert.equal(logos.length, 2)
  assert.ok(logos.every((logo) => !('telefono' in logo)))
  assert.deepEqual(filters, [['comercios', 'id', [1]], ['servicios', 'id', [2]]])
  assert.equal((await loadCircuitPuzzleLogos([])).length, 0)
})
