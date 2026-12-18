import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function load(file, dependencies, globals = {}) {
  const source = ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const exports = {}
  vm.runInNewContext(source, { exports, require: name => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`)
    return dependencies[name]
  }, console: { error() {} }, ...globals })
  return exports
}

function api(error = null) {
  const rows = []
  const { POST } = load('../app/api/metricas/visitas/route.ts', {
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
    '../../../lib/supabaseServer': { supabaseServer: { from: table => {
      assert.equal(table, 'content_visits')
      return { insert: async row => { rows.push(row); return { error } } }
    } } },
  })
  return { POST, rows }
}
const request = body => ({ json: async () => body })

test('counts repeated entries for the same browser and page', async () => {
  const { POST, rows } = api()
  for (let i = 0; i < 3; i++) {
    assert.equal((await POST(request({ pathname: '/comercios/12', browserKey: 'same-browser' }))).status, 200)
  }
  assert.equal(rows.length, 3)
  assert.equal(rows[0].section, 'site_entries')
  assert.equal(rows[0].item_id, '/comercios/12')
})

test('rejects administration, API paths, malformed URLs and invalid bodies without inserting', async () => {
  const { POST, rows } = api()
  for (const pathname of ['/admin', '/admin/metricas', '/api/metricas/visitas', '//external.com', '/?token=secret', '/a#b', '/with space', '/back\\slash', 'https://external.com']) {
    assert.equal((await POST(request({ pathname, browserKey: 'browser' }))).status, 400, pathname)
  }
  for (const body of [null, {}, { pathname: '/', browserKey: '' }, { pathname: '/', browserKey: 'x'.repeat(201) }]) {
    assert.equal((await POST(request(body))).status, 400)
  }
  assert.equal((await POST({ json: async () => { throw Error('Malformed JSON') } })).status, 400)
  assert.equal(rows.length, 0)
})

test('reports storage failures instead of success', async () => {
  const { POST } = api({ message: 'unavailable' })
  assert.equal((await POST(request({ pathname: '/', browserKey: 'browser' }))).status, 500)
})

test('global tracker handles strict effect replay, navigation, admin and restored pages', () => {
  let pathname = '/'
  let effect
  let cleanup
  const ref = { current: null }
  const visits = []
  const listeners = new Map()
  const { SiteVisitTracker } = load('../app/components/SiteVisitTracker.tsx', {
    react: { useRef: () => ref, useEffect: fn => { effect = fn } },
    'next/navigation': { usePathname: () => pathname },
    '../lib/contentVisits': { recordSiteEntry: path => { visits.push(path); return Promise.resolve() } },
  }, { window: { addEventListener: (event, fn) => listeners.set(event, fn), removeEventListener: event => listeners.delete(event) } })
  const render = path => { cleanup?.(); pathname = path; SiteVisitTracker(); cleanup = effect() }
  render('/')
  render('/') // Strict Mode replay must not duplicate an entry.
  render('/comercios')
  render('/') // Returning to the same page counts again.
  listeners.get('pageshow')({ persisted: false })
  listeners.get('pageshow')({ persisted: true })
  render('/admin/metricas')
  listeners.get('pageshow')({ persisted: true })
  render('/api/test')
  render('/entretenimiento')
  render('/entretenimiento/')
  render('/eventos/15')
  assert.deepEqual(visits, ['/', '/comercios', '/', '/', '/entretenimiento', '/eventos/15'])
  cleanup()
  assert.equal(listeners.size, 0)
})
