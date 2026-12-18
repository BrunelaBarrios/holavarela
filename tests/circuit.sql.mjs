// Run with CIRCUIT_TEST_RUNTIME pointing to the temporary directory containing PGlite.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const require = createRequire(join(process.env.CIRCUIT_TEST_RUNTIME, 'package.json'))
const { PGlite } = require('@electric-sql/pglite')
const configMigration = readFileSync(new URL('../supabase/migrations/20261006_entertainment_circuit_config.sql', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/20261005_entertainment_circuit.sql', import.meta.url), 'utf8')

test('SQL circuit: sequence, retries, ownership, expiry, monthly history and best result', async () => {
  const db = new PGlite()
  try {
    await db.exec('create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role;')
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(configMigration)
    await db.exec(configMigration)
    const logosMigration = readFileSync(new URL('../supabase/migrations/20261006_entertainment_puzzle_logos.sql', import.meta.url), 'utf8')
    await db.exec(logosMigration)
    await db.exec(logosMigration)
    assert.deepEqual((await db.query('select puzzle_profiles from entertainment_circuit_config')).rows[0].puzzle_profiles, [])
    const user = '11111111-1111-4111-8111-111111111111'
    const other = '22222222-2222-4222-8222-222222222222'
    await db.query('insert into auth.users values ($1), ($2)', [user, other])
    const start = async (id = user) => (await db.query('select * from circuit_start($1,$2)', [id, id === user ? 'Ana' : 'Luis'])).rows[0]
    const step = async (run, index, score, id = user) => (await db.query('select * from circuit_step($1,$2,$3,$4)', [id, run.id, index, score])).rows[0]
    const first = await start()
    await db.query("update entertainment_circuit_config set games=array['gol','sopa','memoria','pelicula','puzzle','laberinto'] where id=1")
    assert.equal((await start()).id, first.id)
    assert.equal((await start()).games[0], 'sopa')
    await assert.rejects(() => step(first, 1, 50))
    await assert.rejects(() => step(first, 0, 50, other))
    await assert.rejects(() => step(first, 0, 1001))
    const once = await step(first, 0, 50)
    const retry = await step(first, 0, 999)
    assert.equal(retry.total, once.total)
    assert.deepEqual(retry.scores, [50])
    assert.equal((await db.query('select count(*)::int as count from entertainment_circuit_runs where month is not null')).rows[0].count, 0)
    let done
    for (let i = 1; i < 6; i++) done = await step(first, i, 50)
    assert.equal(done.total, 300)
    assert.ok(done.completed_at)
    assert.match(done.month, /^\d{4}-\d{2}$/)
    // Put the completed round in a historical month without altering another player's data.
    await db.query("update entertainment_circuit_runs set month='2026-01', completed_at='2026-01-10T12:00:00Z' where id=$1", [first.id])
    const second = await start()
    assert.equal(second.games[0], 'gol')
    const raw = (await db.query('select * from circuit_step_raw($1,$2,0,7)', [user, second.id])).rows[0]
    assert.equal(raw.scores[0], 70)
    for (let i = 1; i < 6; i++) await step(second, i, 70)
    await db.query("update entertainment_circuit_runs set month='2026-01', completed_at='2026-01-11T12:00:00Z' where id=$1", [second.id])
    const rival = await start(other)
    for (let i = 0; i < 6; i++) await step(rival, i, 70, other)
    await db.query("update entertainment_circuit_runs set month='2026-01', completed_at='2026-01-12T12:00:00Z' where id=$1", [rival.id])
    const rank = (await db.query("select * from circuit_ranking('2026-01')")).rows
    assert.equal(rank.length, 2)
    assert.equal(rank[0].nombre, 'Ana')
    assert.equal(rank[0].total, 420)
    assert.equal(rank[1].nombre, 'Luis')
    assert.equal((await db.query("select * from circuit_ranking('2026-02')")).rows.length, 0)
    assert.deepEqual((await db.query('select * from circuit_months()')).rows, [{ month: '2026-01' }])
    const expired = await start()
    await db.query("update entertainment_circuit_runs set expires_at=now()-interval '1 second' where id=$1", [expired.id])
    await assert.rejects(() => step(expired, 0, 12))
    assert.notEqual((await start()).id, expired.id)
    const privileges = (await db.query("select has_table_privilege('anon','entertainment_circuit_runs','SELECT') as can_read, has_function_privilege('authenticated','circuit_step(uuid,uuid,integer,integer)','EXECUTE') as can_write")).rows[0]
    assert.equal(privileges.can_read, false)
    assert.equal(privileges.can_write, false)
    await db.query('update entertainment_circuit_config set active=false where id=1')
    const active = await start()
    await db.query("update entertainment_circuit_runs set expires_at=now()-interval '1 second' where id=$1", [active.id])
    await assert.rejects(() => start())
    await assert.rejects(() => db.query("update entertainment_circuit_config set games=array['gol','gol','gol','gol','gol','gol'] where id=1"))
    const permission = (await db.query("select has_function_privilege('authenticated','circuit_step_raw(uuid,uuid,integer,integer)','EXECUTE') as allowed")).rows[0]
    assert.equal(permission.allowed, false)
  } finally { await db.close() }
})
