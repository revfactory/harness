// Optional, read-only helper. Run from the project root with Node.js.
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, sep } from 'node:path'

const root = realpathSync('.')
function localFile(name) {
  if (!name || isAbsolute(name)) throw Error('Expected a project-relative path')
  const file = realpathSync(name)
  const path = relative(root, file)
  if (path === '..' || path.startsWith('..' + sep) || isAbsolute(path) || !statSync(file).isFile())
    throw Error('Expected a file within the project')
  return file
}

async function digest(name) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(localFile(name))) hash.update(chunk)
  return hash.digest('hex')
}

async function checkFiles(files, group, reasons) {
  if (!files || typeof files !== 'object' || Array.isArray(files) || !Object.keys(files).length) {
    reasons.push({ group, reason: 'missing_manifest' })
    return
  }
  for (const [path, expected] of Object.entries(files)) {
    if (typeof expected !== 'string' || !/^[a-f0-9]{64}$/i.test(expected)) {
      reasons.push({ group, path, reason: 'invalid_hash' })
      continue
    }
    try {
      if (await digest(path) !== expected.toLowerCase()) reasons.push({ group, path, reason: 'changed' })
    } catch {
      reasons.push({ group, path, reason: 'unavailable' })
    }
  }
}

async function verify(manifest, requested) {
  const { stages } = JSON.parse(readFileSync(localFile(manifest), 'utf8'))
  if (!Array.isArray(stages) || !stages.length) throw Error('Missing stages')
  const ready = new Map(), rerun = []
  for (const stage of stages) {
    const { id, status, needs, inputs, outputs } = stage
    if (typeof id !== 'string' || !id.trim() || ready.has(id)) throw Error('Missing or duplicate stage ID')
    if (!Array.isArray(needs) || !needs.every(key => ready.has(key)))
      throw Error('List each dependency before its consumer')
    const reasons = []
    if (requested.includes(id)) reasons.push({ reason: 'requested' })
    if (status !== 'complete') reasons.push({ reason: 'incomplete' })
    for (const dep of needs) if (!ready.get(dep)) reasons.push({ reason: 'dependency', id: dep })
    await checkFiles(inputs, 'inputs', reasons)
    await checkFiles(outputs, 'outputs', reasons)
    ready.set(id, !reasons.length)
    if (reasons.length) rerun.push({ id, reasons })
  }
  if (requested.some(id => !ready.has(id))) throw Error('Unknown requested stage')
  return { reusable: [...ready.keys()].filter(id => ready.get(id)), rerun }
}

try {
  const [mode, ...args] = process.argv.slice(2)
  if (mode === 'hash' && args.length) {
    const hashes = Object.create(null)
    for (const path of args) hashes[path] = await digest(path)
    console.log(JSON.stringify(hashes, null, 2))
  } else if (mode === 'verify' && args.length) {
    const plan = await verify(args[0], args.slice(1))
    console.log(JSON.stringify(plan, null, 2))
    if (plan.rerun.length) process.exitCode = 2
  } else throw Error('Usage: check-reuse.mjs hash <files...> | verify <run_meta.json> [stage IDs...]')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
