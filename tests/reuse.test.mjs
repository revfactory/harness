import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../skills/harness/assets/check-reuse.mjs', import.meta.url))
const hash = text => createHash('sha256').update(text).digest('hex')

function fixture(t) {
  const folder = mkdtempSync(join(tmpdir(), 'harness-reuse-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const write = (file, text) => writeFileSync(join(folder, file), text)
  const run = (...args) => {
    const r = spawnSync(process.execPath, [script, ...args], { cwd: folder, encoding: 'utf8' })
    assert.ifError(r.error)
    return { code: r.status, data: r.stdout && JSON.parse(r.stdout), error: r.stderr }
  }
  const stages = ['draft', 'qa', 'summary', 'independent'].map((id, i) => {
    const input = id + '.in', output = id + '.md'
    write(input, id)
    write(output, 'ok')
    return { id, status: 'complete', needs: [[], ['draft'], ['qa'], []][i],
      inputs: { [input]: hash(id) }, outputs: { [output]: hash('ok') } }
  })
  const verify = (...args) => {
    const saved = JSON.stringify({ id: 'prev', stages })
    write('run_meta.json', saved)
    const result = run('verify', 'run_meta.json', ...args)
    assert.equal(readFileSync(join(folder, 'run_meta.json'), 'utf8'), saved)
    return result
  }
  return { folder, write, run, stages, verify }
}

test('hashes match SHA-256 and unchanged files qualify for reuse without writing the manifest', t => {
  const { run, verify } = fixture(t)
  const snapshot = run('hash', 'draft.in', 'qa.md')
  assert.equal(snapshot.code, 0)
  assert.deepEqual(snapshot.data, { 'draft.in': hash('draft'), 'qa.md': hash('ok') })
  const r = verify()
  assert.equal(r.code, 0)
  assert.deepEqual(r.data.reusable, ['draft', 'qa', 'summary', 'independent'])
})

test('changed input at the same path invalidates only that stage and transitive consumers', t => {
  const { write, verify } = fixture(t)
  write('draft.in', 'new contents')
  const r = verify()
  assert.equal(r.code, 2)
  assert.deepEqual(r.data.reusable, ['independent'])
  assert.deepEqual(r.data.rerun.map(s => s.id), ['draft', 'qa', 'summary'])
  assert.deepEqual(r.data.rerun[0].reasons, [{ group: 'inputs', path: 'draft.in', reason: 'changed' }])
  assert.deepEqual(r.data.rerun[2].reasons, [{ reason: 'dependency', id: 'qa' }])
})

test('a requested revision, missing output, or unmeasured stage prevents stale reuse', t => {
  const { folder, stages, verify } = fixture(t)
  assert.deepEqual(verify('qa').data.reusable, ['draft', 'independent'])
  rmSync(join(folder, 'qa.md'))
  stages[2].status = 'partial'
  stages[3].inputs = {}
  const r = verify()
  assert.equal(r.code, 2)
  assert.deepEqual(r.data.reusable, ['draft'])
  assert.deepEqual(r.data.rerun.map(x => x.reasons[0].reason), ['unavailable', 'incomplete', 'missing_manifest'])
})

test('bad metadata, cycles and external files cannot qualify for reuse', t => {
  const { folder, run, verify, stages } = fixture(t)
  assert.equal(verify('unknown').code, 1)
  stages[0].needs = ['summary']
  assert.equal(verify().code, 1)
  stages[0].needs = []
  stages[0].outputs['draft.md'] = 'not a hash'
  assert.equal(verify().data.rerun[0].reasons[0].reason, 'invalid_hash')
  symlinkSync(script, join(folder, 'outside'))
  assert.equal(run('hash', 'outside').code, 1)
  assert.equal(run('hash', script).code, 1)
})
