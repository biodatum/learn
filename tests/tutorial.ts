// Usage: node tests/tutorial.ts <tutorial.md> <empty work directory>
// Runs the ```bash run blocks in order in one directory (tools must be on PATH) and compares each following
// ```text expect block with what the commands print. The Nextflow steps are not run here.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'

const [file, work] = process.argv.slice(2)
mkdirSync(work, { recursive: true })
if (readdirSync(work).length) throw new Error(`${work} is not empty`)
const blocks = [...readFileSync(file, 'utf8').matchAll(/^```(bash run|text expect)\n([\s\S]*?)^```$/gm)]
let output = ''
let checked = 0
let failed = 0
for (const [, kind, body] of blocks) {
  if (kind === 'bash run') {
    output = execFileSync('bash', ['-eu', '-c', body], { cwd: work, encoding: 'utf8' })
  } else {
    checked++
    const trim = (s: string) => s.split('\n').map((l) => l.trimEnd()).join('\n').trim()
    if (trim(output) !== trim(body)) {
      failed++
      console.log(`expected:\n${trim(body)}\nprinted:\n${trim(output)}\n`)
    }
  }
}
console.log(`${blocks.length - checked} command blocks run, ${checked} outputs compared, ${failed} different`)
process.exit(failed || !checked ? 1 : 0)
