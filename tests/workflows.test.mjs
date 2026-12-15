import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../skills/harness/', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const blocks = file => [...read('references/' + file + '.md').matchAll(/^```javascript\n([\s\S]*?)^```/gm)].map(m => m[1])
const recipes = blocks('workflow-recipes')
const review = read('assets/review.js')
const migration = blocks('team-examples')[0]
const ab = blocks('skill-testing-guide')[0]

// Run the exact Claude Code script body with predictable, offline tool responses.
const AsyncFunction = (async () => {}).constructor
async function run(source, args, respond, budget = { remaining: () => Infinity }) {
  const calls = [], logs = []
  const agent = async (prompt, options) => {
    assert.ok(calls.length < 100, 'unbounded test workflow')
    calls.push({ prompt, ...options })
    return respond(prompt, options)
  }
  const pipeline = (items, ...stages) => Promise.all(items.map(async (item, index) => {
    let value = item
    for (const stage of stages) {
      value = await stage(value, item, index)
      if (value == null) return null
    }
    return value
  }))
  const parallel = tasks => Promise.all(tasks.map(task => task()))
  const globals = { args, agent, parallel, pipeline, phase() {}, log: s => logs.push(s), budget }
  const fn = new AsyncFunction(...Object.keys(globals), source.replace(/^export const meta/, 'const meta'))
  const result = await fn(...Object.values(globals))
  return { ...result, calls, logs }
}

const a = { key: 'a', prompt: 'first' }, b = { key: 'b', prompt: 'second' }
const finding = { title: 'mismatch', file: 'foo.ts', evidence: 'line 4' }
const ok = { status: 'confirmed', reason: 'checked' }
const empty = { findings: [] }, found = { findings: [finding] }

test('empty success and failed collection have distinct results and logs', async () => {
  const good = await run(review, { dimensions: [a] }, () => empty)
  const bad = await run(review, { dimensions: [a] }, () => null)
  assert.notDeepEqual(good.logs, bad.logs)
  assert.equal(good.status, 'complete')
  assert.equal(good.coverage.completed, 1)
  assert.equal(bad.status, 'failed')
  assert.equal(bad.coverage.completed, 0)
  assert.deepEqual(bad.missing.map(x => x.id), ['a'])
})

test('a failed source stays identifiable even when other findings pass', async () => {
  const r = await run(review, { dimensions: [a, b] }, p => p.startsWith(a.prompt) ? null : p.startsWith(b.prompt) ? found : ok)
  assert.equal(r.status, 'partial')
  assert.equal(r.confirmed.length, 1)
  assert.deepEqual(r.confirmed[0].sources, ['b'])
  assert.deepEqual(r.missing.map(x => x.id), ['a'])
  assert.equal(r.coverage.requested, 2)
})

test('failed, refuted, and uncertain verdicts retain the candidate and evidence', async () => {
  for (const status of [null, 'refuted', 'uncertain']) {
    const r = await run(review, { dimensions: [a] }, p => p.startsWith(a.prompt) ? found : status && { status, reason: 'why' })
    const [item] = r[status ?? 'unverified']
    assert.equal(item.evidence, finding.evidence)
    assert.equal(r.confirmed.length, 0)
    if (status) assert.equal(item.verdict.reason, 'why')
    else {
      assert.equal(r.status, 'partial')
      assert.equal(r.missing[0].id, item.id)
    }
  }
})

test('same-round duplicate is verified once with both sources retained', async () => {
  const r = await run(review, { finders: [a, b] }, p => [a.prompt, b.prompt].some(q => p.startsWith(q)) ? found : ok)
  assert.equal(r.confirmed.length, 1)
  assert.deepEqual(r.confirmed[0].sources, ['a', 'b'])
  assert.equal(r.calls.filter(x => x.phase === '검증').length, 1)
  assert.equal(r.stopReason, 'dry')
  assert.equal(r.rounds, 3)
})

test('failed rounds never count as dry, unknown failures are not retried blindly', async () => {
  const r = await run(review, { finders: [a, b] }, () => null)
  assert.equal(r.status, 'failed')
  assert.equal(r.stopReason, 'collection_failed')
  assert.equal(r.dry, 0)
  assert.equal(r.calls.length, 2)
})

test('failed verification never disappears into the seen set', async () => {
  const r = await run(review, { finders: [a] }, p => p.startsWith(a.prompt) ? found : null)
  assert.equal(r.status, 'partial')
  assert.equal(r.unverified.length, 1)
  assert.equal(r.dry, 0)
  assert.equal(r.stopReason, 'verification_failed')
})

test('round and call limits preserve incomplete work', async () => {
  let count = 0
  const endless = p => p.startsWith(a.prompt) ? { findings: [{ ...finding, title: String(++count) }] } : ok
  const r = await run(review, { finders: [a], maxRounds: 2 }, endless)
  assert.equal(r.stopReason, 'max_rounds')
  assert.equal(r.status, 'partial')
  assert.equal(r.confirmed.length, 2)
  const limited = await run(review, { finders: [a], maxCalls: 1 }, endless)
  assert.equal(limited.stopReason, 'max_calls')
  assert.equal(limited.calls.length, 1)
  assert.equal(limited.unverified.length, 1)
})

test('exhausted token budget starts no work and reports pending sources', async () => {
  const r = await run(review, { finders: [a] }, () => empty, { total: 1000, remaining: () => 0 })
  assert.equal(r.stopReason, 'budget')
  assert.equal(r.calls.length, 0)
  assert.equal(r.missing[0].id, 'a')
})

test('migration returns every batch and separates unverified work from rejected work', async () => {
  const batches = ['missing','approved','rejected','unsure','unchecked'].map(id => ({ id, files: [id + '.ts'] }))
  const r = await run(migration, { batches }, (p, o) => {
    const batch = batches.find(b => p.includes(b.files[0]))
    if (o.agentType === 'migrator') return batch.id === 'missing' ? null : { worktreePath: '/tmp/' + batch.id, changedFiles: batch.files }
    const status = { approved: 'confirmed', rejected: 'refuted', unsure: 'uncertain' }[batch.id]
    return status ? { status, reason: 'inspected' } : null
  })
  assert.deepEqual(r.confirmed.map(x => x.id), ['approved'])
  assert.deepEqual(r.refuted.map(x => x.id), ['rejected'])
  assert.deepEqual(r.uncertain.map(x => x.id), ['unsure'])
  assert.deepEqual(r.missing.map(x => x.id), ['missing', 'unchecked'])
  assert.equal(r.missing[1].worktreePath, '/tmp/unchecked')
  assert.equal(r.status, 'partial')
})

const slot = passed => ({ expectations: [{ text: 'source', passed, evidence: 'line 2' }] })
const grade = { available: true, reason: '', A: slot(false), B: slot(true),
  comparison: { preferred: 'B', reason: 'present' } }
const saved = prompt => ({ saved: true, files: [...prompt.matchAll(/\S+\/outputs\//g)].map(m => m[0] + 'result.md') })
const example = { id: 'valid', prompt: 'write', skillPath: 'current/SKILL.md',
  baselineSkillPath: 'old/SKILL.md', withSkillSlot: 'B', assertions: ['source'] }
const evaluate = (evals, respond, mode = 'update') => run(ab,
  { evals, ws: '_workspace/runs/one/iteration-1', mode }, respond)

test('change evaluation loads the previous version and reverses blind slots', async () => {
  const r = await evaluate([example], (p, o) => o.phase === '실행' ? saved(p) : grade)
  assert.match(r.calls.find(c => c.label === '기준:valid').prompt, /old\/SKILL.md/)
  assert.match(r.calls.find(c => c.label === '적용:valid').prompt, /current\/SKILL.md/)
  const [comparison] = r.results
  assert.equal(comparison.comparison.preferred, 'with_skill')
  assert.equal(comparison.withSkill.summary.passed, 1)
  assert.equal(comparison.baseline.summary.passed, 0)
  assert.equal(r.summary.graded, 1)
  assert.equal(r.summary.unmeasured, 0)
})

test('a missing baseline never silently changes the comparison to no-skill', async () => {
  const noOld = { ...example, baselineSkillPath: undefined }
  const r = await evaluate([noOld], () => null)
  assert.equal(r.calls.length, 0)
  assert.equal(r.skipped[0].reason, 'missing_baseline')
  const fresh = await evaluate([noOld], (p, o) => o.phase === '실행' ? saved(p) : grade, 'new')
  assert.equal(fresh.results.length, 1)
  assert.doesNotMatch(fresh.calls.find(c => c.label === '기준:valid').prompt, /old\/SKILL.md|current\/SKILL.md/)
})

test('incomplete runs and failed grading keep their IDs and reasons in the denominator', async () => {
  const ids = ['valid','absent','no-grade','missing-files','invalid-grade']
  const r = await evaluate(ids.map(id => ({ ...example, id })), (p, o) => {
    if (o.label === '기준:absent') return null
    if (o.phase === '실행') return saved(p)
    if (o.label === '채점:no-grade') return null
    if (o.label === '채점:missing-files') return { available: false, reason: 'missing B file' }
    if (o.label === '채점:invalid-grade') return { ...grade, A: { expectations: [] } }
    return grade
  })
  assert.equal(r.summary.total, 5)
  assert.equal(r.summary.graded, 1)
  assert.equal(r.summary.unmeasured, 4)
  assert.deepEqual(r.skipped.map(x => x.evalId), ids.slice(1))
  assert.ok(r.skipped.every(x => x.reason))
  assert.ok(!r.calls.some(x => x.label === '채점:absent'))
})

test('panel preserves original draft IDs and excludes duplicate scores', async () => {
  const r = await run(recipes[1], { brief: 'task', angles: ['x', 'y', 'z'], judgeCount: 2 }, (p, o = {}) => {
    if (p.startsWith('x')) return null
    if (p.startsWith('y') || p.startsWith('z')) return p[0]
    if (o.label === '심사:0') return { scores: [{index:1,score:10},{index:1,score:9}] }
    if (o.label === '심사:1') return { scores: [{index:1,score:7},{index:2,score:9}] }
    return 'final'
  })
  assert.equal(r.status, 'partial')
  assert.equal(r.winner, 2)
  assert.deepEqual(r.missing, [{stage:'draft',index:0},{stage:'judge',index:0}])
})

test('a partial inspection retains usable findings without counting the source as complete', async () => {
  const r = await run(review, { finders: [a] }, (_, o) => o.phase === '탐색'
    ? { ...found, incompleteReason: 'data.csv unavailable' } : ok)
  assert.equal(r.status, 'partial')
  assert.equal(r.coverage.completed, 0)
  assert.equal(r.coverage.missing, 1)
  assert.equal(r.missing[0].reason, 'data.csv unavailable')
  assert.equal(r.confirmed.length, 1)
  assert.equal(r.dry, 0)
  const none = await run(review, { dimensions: [a] }, () => ({ ...empty, incompleteReason: 'missing' }))
  assert.equal(none.status, 'failed')
})

test('malformed results are never counted as complete or lost', async () => {
  const r = await run(review, { dimensions: [a] }, (_, o) => o.phase === '탐색'
    ? { findings: [null, {}, finding] } : { status: 'pass', reason: 'unknown value' })
  assert.equal(r.coverage.completed, 0)
  assert.equal(r.coverage.candidates, 1)
  assert.equal(r.coverage.verified, 0)
  assert.equal(r.unverified.length, 1)
  assert.deepEqual(r.missing.map(x => x.reason), ['invalid_result', 'invalid_result'])
})

test('later sources join an existing candidate, differing evidence is verified separately', async () => {
  const r = await run(review, { finders: [a, b], dryRuns: 1 }, (_, o) => {
    if (o.phase === '검증') return ok
    if (o.label === '탐색:a:1') return found
    if (o.label === '탐색:b:2') return { findings: [finding, { ...finding, evidence: 'line 10' }] }
    return empty
  })
  assert.equal(r.stopReason, 'dry')
  assert.equal(r.rounds, 3)
  assert.equal(r.coverage.verified, 2)
  assert.deepEqual(r.confirmed.map(x => x.sources), [['a','b'], ['b']])
})

test('default cap, reserved budget and truncated collections preserve every unscheduled ID', async () => {
  const findings = Array.from({ length: 14 }, (_, i) => ({ ...finding, title: String(i) }))
  const r = await run(review, { dimensions: [a] }, (_, o) => o.phase === '탐색' ? { findings } : ok)
  assert.equal(r.coverage.calls, 12)
  assert.equal(r.confirmed.length, 11)
  assert.deepEqual(r.missing.map(x => x.id), ['f12','f13','f14'])
  const cut = await run(review, { dimensions: [a, b], maxCalls: 1 }, () => empty)
  assert.equal(cut.status, 'partial')
  assert.deepEqual(cut.missing.map(x => x.id), ['b'])
  let tokens = 500
  const reserved = await run(review, { dimensions: [a], reserveTokens: 50 }, () => {
    tokens = 50
    return found
  }, { total: 500, remaining: () => tokens })
  assert.equal(reserved.stopReason, 'budget')
  assert.equal(reserved.unverified[0].id, 'f1')
  assert.equal(reserved.calls.length, 1)
})

test('ambiguous review input and unsafe limits fail before any agent runs', async () => {
  for (const args of [
    {}, { dimensions: [] }, { dimensions: [a, a] }, { dimensions: [a], finders: [b] },
    { finders: [a], maxRounds: -1 }, { finders: [a], dryRuns: 0 },
    { dimensions: [a], maxCalls: 1001 }, { dimensions: [a], maxCalls: '2' },
    { dimensions: [a], reserveTokens: -1 }, { dimensions: [{ prompt: ' ' }] },
  ]) {
    const r = await run(review, args, () => empty)
    assert.equal(r.status, 'failed')
    assert.equal(r.calls.length, 0)
  }
})

test('invalid or colliding case folders never run, skipped cases have reasons', async () => {
  for (const cases of [[{ ...example, id: undefined }], [{ ...example, id: '../x' }],
    [example, { ...example, id: 'VALID' }]]) {
    const r = await evaluate(cases, saved)
    assert.equal(r.status, 'failed')
    assert.equal(r.summary.unmeasured, cases.length)
    assert.equal(r.skipped.length, cases.length)
    assert.equal(r.calls.length, 0)
  }
  for (const patch of [{ withSkillSlot: 'D' }, { assertions: 'yes' }, { assertions: [''] }]) {
    const r = await evaluate([{ ...example, ...patch }], saved)
    assert.equal(r.skipped[0].reason, 'invalid_case')
    assert.equal(r.calls.length, 0)
  }
  const r = await evaluate([example], (p, o) => o.phase === '실행' ? saved(p) :
    { ...grade, comparison: { preferred: 'other', reason: 'unknown' } })
  assert.equal(r.skipped[0].reason, 'invalid_grade')
})

test('a missing blind copy is unmeasured even when the agent reports two saved files', async () => {
  const r = await evaluate([example], (p, o) => {
    if (o.phase === '채점') assert.fail('no blind copy to grade')
    if (o.label === '기준:valid') return { saved: true, files: ['a.md', 'b.md'] }
    return saved(p)
  })
  assert.equal(r.summary.unmeasured, 1)
  assert.equal(r.skipped[0].reason, 'baseline_failed')
})

test('migration does not verify absent worktrees or accept unknown verdicts', async () => {
  const batches = [{ id: 'one', files: ['a'] }, { id: 'two', files: ['b'] }]
  const r = await run(migration, { batches }, (_, o) => {
    if (o.label === '변경:one') return { changedFiles: ['a'] }
    if (o.label === '변경:two') return { worktreePath: '/tmp/two', changedFiles: ['b'] }
    return { status: 'done' }
  })
  assert.equal(r.calls.length, 3)
  assert.deepEqual(r.missing.map(x => [x.id, x.stage]), [['one','migrate'], ['two','verify']])
  assert.equal(r.confirmed.length, 0)
})

test('collection keeps failed IDs and rejects duplicate or excessive input before starting', async () => {
  const items = [{ id: 'a', prompt: 'first' }, { id: 'b', prompt: 'second' }]
  const r = await run(recipes[0], { items }, p => p === 'first' ? ' ' : 'done')
  assert.equal(r.status, 'partial')
  assert.deepEqual(r.missing, ['a'])
  assert.deepEqual(r.completed, [{ id: 'b', result: 'done' }])
  const large = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), prompt: 'p' }))
  for (const bad of [[items[0], items[0]], large]) {
    const rejected = await run(recipes[0], { items: bad }, () => 'bad')
    assert.equal(rejected.status, 'failed')
    assert.equal(rejected.calls.length, 0)
  }
})

test('no usable panel votes means no winner and no synthesis', async () => {
  const r = await run(recipes[1], { brief: 'task', angles: ['one'], judgeCount: 2 },
    (_, o) => o?.label ? {} : 'draft')
  assert.equal(r.status, 'partial')
  assert.equal(r.winner, undefined)
  assert.equal(r.calls.length, 3)
  assert.deepEqual(r.missing.map(x => x.index), [0, 1])
})

test('overlapping migration batches fail before changing any files', async () => {
  const batches = [{ id: 'one', files: ['a'] }, { id: 'two', files: ['a'] }]
  const r = await run(migration, { batches }, () => null)
  assert.equal(r.status, 'failed')
  assert.equal(r.calls.length, 0)
})
