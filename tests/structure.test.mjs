import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const files = dir => readdirSync(new URL(dir, root)).map(f => dir + f)
const references = files('skills/harness/references/').filter(f => f.endsWith('.md'))
const skills = ['harness', 'evolve'].map(name => 'skills/' + name + '/SKILL.md')
const readmes = ['README.md', 'README_KO.md']
const fenced = (s, language) => [...s.matchAll(/^```(\w*)\n([\s\S]*?)^``` *$/gm)]
  .filter(m => m[1] === language).map(m => m[2])
const templates = fenced(read('skills/harness/references/orchestrator-template.md'), 'markdown')

test('plugin identity, marketplace, changelog, install commands and badges agree', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
  const market = JSON.parse(read('.claude-plugin/marketplace.json'))
  assert.ok(market.description.trim() && plugin.description.trim())
  const entry = market.plugins.find(p => p.name === plugin.name && p.source === './')
  assert.equal(entry.version, plugin.version)
  const released = read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m)
  assert.equal(released?.[1], plugin.version)
  for (const file of readmes) {
    const s = read(file)
    assert.ok(s.includes('Version-' + plugin.version + '-'))
    assert.ok(s.includes('/plugin install ' + plugin.name + '@' + market.name))
    for (const name of ['/harness:harness', '/harness:evolve', '/harness', '/harness-evolve'])
      assert.ok(s.includes('`' + name + '`'), file + ' lacks ' + name)
  }
})

test('skill names match folders, descriptions are present and references resolve', () => {
  for (const file of skills) {
    const s = read(file)
    const meta = s.match(/^---\n([\s\S]*?)\n---\n/)
    assert.ok(meta, file)
    assert.equal(meta[1].match(/^name: (.+)$/m)?.[1], file.split('/')[1])
    assert.match(meta[1], /^description: .+\S$/m)
    assert.ok(s.trim().split('\n').length < 500, file)
  }
  const main = read(skills[0])
  for (const ref of references) assert.ok(main.includes(ref.slice('skills/harness/'.length)), ref)
  for (const [, ref] of main.matchAll(/`((?:references|assets)\/[\w.-]+\.(?:md|m?js))`/g))
    assert.ok(existsSync(new URL('skills/harness/' + ref, root)), ref)
})

test('local documentation links and bundled assets exist outside illustrative code blocks', () => {
  for (const file of [...skills, ...references, ...readmes, 'CONTRIBUTING.md',
    ...files('docs/').filter(f => f.endsWith('.md'))]) {
    const source = read(file).replace(/^```[^\n]*\n[\s\S]*?^``` *$/gm, '')
    for (const [, link] of source.matchAll(/(?:\]\(|(?:src|href)=")([^)"#\s]+)/g)) {
      if (/^[a-z]+:/i.test(link)) continue
      assert.ok(existsSync(new URL(link, new URL(file, root))), file + ' → ' + link)
    }
  }
})

test('each mode can be copied alone with state tracking, fallback and both test scenarios', () => {
  assert.equal(templates.length, 3)
  for (const s of templates) {
    for (const marker of ['name: {domain}-orchestrator', 'description:', '## 실행 모드', '### 0단계',
      '최초 실행', '새 입력', '부분 재실행', '_workspace/runs/<id>/', 'run_meta.json', 'SHA-256',
      '## 오류 처리', '권한 거부', '## 테스트 시나리오', '### 정상 흐름', '### 오류 흐름'])
      assert.ok(s.includes(marker), s.split('\n')[6] + ' lacks ' + marker)
    assert.doesNotMatch(s, /TeamCreate|TeamDelete|team_name|depends_on|템플릿 [ABC]|_workspace_</)
  }
  assert.match(templates[0], /scripts\/review\.js/)
  assert.match(templates[0], /resumeFromRunId/)
  assert.match(templates[0], /새 세션/)
  assert.match(templates[1], /TaskGet|TaskList/)
  assert.match(templates[2], /Agent가 없으면/)
})

test('team dependencies use returned IDs and the draft completes before reviewer assignment', () => {
  const calls = [...templates[1].matchAll(/(TaskCreate|TaskUpdate|SendMessage)\((\{.+?\})\)/g)]
    .map(([, name, input]) => ({ name, input: JSON.parse(input) }))
  const inputs = tool => calls.filter(c => c.name === tool).map(c => c.input)
  assert.equal(inputs('TaskCreate').length, 2)
  for (const input of inputs('TaskCreate')) {
    assert.deepEqual(Object.keys(input).sort(), ['description', 'subject'])
    assert.ok(input.subject && input.description)
  }
  assert.equal(inputs('SendMessage').length, 1)
  assert.deepEqual(Object.keys(inputs('SendMessage')[0]).sort(), ['message', 'to'])
  const updates = inputs('TaskUpdate')
  assert.deepEqual(updates[0], { taskId: '{reviewId}', addBlockedBy: ['{draftId}'] })
  assert.ok(updates[1].taskId === '{draftId}' && updates[1].owner)
  assert.deepEqual(updates[2], { taskId: '{draftId}', status: 'completed' })
  assert.ok(updates[3].taskId === '{reviewId}' && updates[3].owner)
})

test('static reviewer templates grant only reading tools', () => {
  for (const file of ['qa-agent-guide.md', 'team-patterns.md']) {
    const s = read('skills/harness/references/' + file)
    const tools = s.match(/^tools: ([^#\n]+)/m)[1]
    assert.deepEqual(tools.trim().split(/,\s*/).sort(), ['Glob', 'Grep', 'Read'])
  }
})

test('JSON examples parse and workflow phases are declared in metadata', () => {
  const scripts = [read('skills/harness/assets/review.js')]
  for (const file of references) {
    const s = read(file)
    for (const block of fenced(s, 'json')) assert.doesNotThrow(() => JSON.parse(block), file)
    scripts.push(...fenced(s, 'javascript'))
  }
  const AsyncFunction = (async () => {}).constructor
  for (const script of scripts) {
    assert.match(script, /^export const meta = \{/)
    assert.doesNotMatch(script, /Date\.now\(|Math\.random\(/)
    assert.doesNotThrow(() => new AsyncFunction(script.replace(/^export /, '')))
    const phases = [...script.matchAll(/title: '([^']+)'/g)].map(m => m[1])
    assert.ok(phases.length)
    for (const [, phase] of script.matchAll(/(?:phase: |phase\()'([^']+)'/g))
      assert.ok(phases.includes(phase), 'undeclared phase ' + phase)
  }
})

test('shell example passes dollar amounts literally as one single-quoted argument', () => {
  const s = read('docs/quickstart.md')
  assert.match(s, /^claude 'Ticket [^']*\$80M[^']*\$5M[^']*'$/m)
})
