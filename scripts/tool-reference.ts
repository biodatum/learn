// Usage: npm run reference
// Rewrites the generated part of every tool page from the pinned builder's catalogue and the module's meta.yml.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
// BUILDER_DIR: use a local copy of the builder (for work that is not published yet) instead of the pinned one.
const builder = process.env.BUILDER_DIR ?? join(root, '.cache', 'builder')
const { script } = await import(join(builder, 'src/generator/commands.ts'))
const { loadCatalogue, loadSources } = await import(join(builder, 'src/load.ts'))

const PAGES = ['fastp:nf-core/fastp', 'bwa-mem:nf-core/bwa/mem', 'haplotypecaller:nf-core/gatk4/haplotypecaller', 'yak:biodatum/yak/qv', 'inspector:biodatum/inspector', 'craq:biodatum/craq', 'markduplicates:nf-core/picard/markduplicates', 'mosdepth:nf-core/mosdepth', 'multiqc:nf-core/multiqc'].map((entry) => {
  const [name, module] = entry.split(':')
  return { module, pipeline: `pipelines/${name}.json`, page: `src/content/docs/tools/${name}/index.md` }
})

for (const { module, pipeline, page } of PAGES) {
  const spec = loadCatalogue()[module]
  const [org] = module.split('/')
  const meta = readFileSync(join(builder, '.cache', org, 'modules', module, 'meta.yml'), 'utf8')
  const field = (name: string) =>
    meta.match(new RegExp(`^ +${name}: (.+)$`, 'm'))?.[1].replace(/^\[?"|"\]?$/g, '') ??
    meta.match(new RegExp(`^ +${name}:\\n +- "?([^"\\n]+)"?$`, 'm'))?.[1] ?? 'not stated'
  const doi = field('doi')
  const source = loadSources()[org]
  const command: string[] = script(JSON.parse(readFileSync(join(root, pipeline), 'utf8')), loadCatalogue()).split('\n')
  const start = command.findIndex((line) => line.startsWith('# ') && line.includes(module))
  // up to the next step, if the pipeline has more
  const next = command.findIndex((line, i) => i > start && /^# [a-z0-9_]+: /.test(line))
  const options: { label: string; flag: string; default: unknown; help: string }[] = spec.options ?? []

  const generated = `| | |
|---|---|
| Version | ${spec.version} |
| Tool licence | ${field('licence')} |
| Documentation | ${field('documentation')} |
| Publication | ${doi === 'not stated' ? 'no journal article; see the documentation' : `https://doi.org/${doi}`} |
| Module | [${module}](${source.url.replace(/\.git$/, '')}/tree/${source.commit}/modules/${module}) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
${options.map((o) => `| ${o.label} | \`${o.flag}\` | ${o.default === false ? 'off' : o.default} | ${o.help} |`).join('\n')}

### Command the pipeline runs (default settings)
\`\`\`bash
${command.slice(start + 1, next < 0 ? undefined : next).join('\n').trim()}
\`\`\``

  const path = join(root, page)
  const text = readFileSync(path, 'utf8')
  const [begin, end] = ['<!-- generated: start -->', '<!-- generated: end -->']
  const [a, z] = [text.indexOf(begin), text.indexOf(end)]
  if (a < 0 || z < a) throw new Error(`${page} has no generated block`)
  writeFileSync(path, `${text.slice(0, a + begin.length)}\n${generated}\n${text.slice(z)}`)
  console.log(`wrote ${page}`)
}
