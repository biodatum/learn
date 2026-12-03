// Usage: npm run reference
// Rewrites the generated part of every tool page from the pinned builder's catalogue and the module's meta.yml.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const builder = join(root, '.cache', 'builder')
const { script } = await import(join(builder, 'src/generator/commands.ts'))
const { loadCatalogue, loadSources } = await import(join(builder, 'src/load.ts'))

const PAGES = [{ module: 'nf-core/fastp', pipeline: 'pipelines/fastp.json', page: 'src/content/docs/tools/fastp/index.md' }]

for (const { module, pipeline, page } of PAGES) {
  const spec = loadCatalogue()[module]
  const [org] = module.split('/')
  const meta = readFileSync(join(builder, '.cache', org, 'modules', module, 'meta.yml'), 'utf8')
  const field = (name: string) => meta.match(new RegExp(`^ +${name}: (.+)$`, 'm'))?.[1].replace(/^\[?"|"\]?$/g, '') ?? 'not stated'
  const source = loadSources()[org]
  const command: string[] = script(JSON.parse(readFileSync(join(root, pipeline), 'utf8')), loadCatalogue()).split('\n')
  const start = command.findIndex((line) => line.startsWith('# ') && line.includes(module))
  const options: { label: string; flag: string; default: unknown; help: string }[] = spec.options ?? []

  const generated = `| | |
|---|---|
| Version | ${spec.version} |
| Tool licence | ${field('licence')} |
| Documentation | ${field('documentation')} |
| Publication | https://doi.org/${field('doi')} |
| Module | [${module}](${source.url.replace(/\.git$/, '')}/tree/${source.commit}/modules/${module}) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
${options.map((o) => `| ${o.label} | \`${o.flag}\` | ${o.default === false ? 'off' : o.default} | ${o.help} |`).join('\n')}

### Command the pipeline runs (default settings)
\`\`\`bash
${command.slice(start + 1).join('\n').trim()}
\`\`\``

  const path = join(root, page)
  const text = readFileSync(path, 'utf8')
  const [begin, end] = ['<!-- generated: start -->', '<!-- generated: end -->']
  const [a, z] = [text.indexOf(begin), text.indexOf(end)]
  if (a < 0 || z < a) throw new Error(`${page} has no generated block`)
  writeFileSync(path, `${text.slice(0, a + begin.length)}\n${generated}\n${text.slice(z)}`)
  console.log(`wrote ${page}`)
}
